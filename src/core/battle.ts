import {
  allowsLifeSteal, clamp, COMBAT_RULES, DEFAULT_ENERGY_RULES, damageRoll, falloffMultiplier, gainEnergy, healRoll, resolveStatBreakdown, resolveStats,
  shieldRoll, skillEnergyCapacity, statusChance,
} from './attributes'
import type { SkillSnapshot } from './attributes'
import { distance, getCells, hasClearLaneAhead, isCell } from './grid'
import { activeLowHpDirectDamage, PassiveRuleCooldowns } from './passiveRules'
import type { SkillAction } from './passiveRules'
import { SeededRng } from './random'
import { meetsConditions, selectLockedTargets, selectTargets } from './targeting'
import type { TargetSelection } from './targeting'
import type {
  ActiveStatus, BattleConfig, BattleEvent, BattleResult, BattleTelegraph, BattleUnit, BattleUnitConfig, Cell, CombatReaction,
  DamageCalculation, DamageSource, DamageType, Effect, EnergyRule, EnergySource, FocusMarkView, Modifier, PassiveDefinition, PassiveRules, SkillDefinition,
  StatusDefinition, Team,
} from './types'

type DamageEffect = Extract<Effect, { type: 'damage' }>
type HealEffect = Extract<Effect, { type: 'heal' }>
type ShieldEffect = Extract<Effect, { type: 'shield' }>
type StatusEffect = Extract<Effect, { type: 'status' }>
type EventInput = Omit<BattleEvent, 'seq' | 'time'>

interface EffectContext {
  skillId?: string
  hitIndex?: number
  sourceKind?: DamageSource
  inheritedSource?: DamageSource
  scheduled?: boolean
  action?: SkillAction
  snapshot?: SkillSnapshot
  recoveryKind?: BattleEvent['recoveryKind']
  focusFollowUp?: boolean
  interceptedHit?: { reduction: number; landed: boolean }
}

function equipmentEffectSource(source: DamageSource | undefined): PassiveDefinition['source'] {
  return source === 'accessory' || source === 'weapon' || source === 'set' ? source : undefined
}

function effectOrigin(context: EffectContext, source = context.sourceKind): DamageSource | undefined {
  return equipmentEffectSource(context.sourceKind) ?? equipmentEffectSource(context.inheritedSource)
    ?? (context.scheduled ? 'special' : source)
}

interface DelayedHit {
  tick: number
  source: BattleUnit
  target: BattleUnit
  effect: DamageEffect
  context: EffectContext
}

interface QueuedSkill {
  source: BattleUnit
  skill: SkillDefinition
  area: BattleTelegraph['area']
  dueAt: number
  pauseWhileStatus?: readonly string[]
}

interface ShieldLayer {
  amount: number
  group: string
  sourceId: string
  skillId?: string
  effectSource?: DamageSource
  expiresAt: number
  onBreak?: Effect[]
}

interface FocusMark {
  source: BattleUnit
  target: BattleUnit
  skillId: string
  expiresAt: number
  responders: Set<string>
  rule: NonNullable<PassiveRules['focusMark']>
}

interface ArcaneChargeState {
  passiveId: string
  rule: NonNullable<PassiveRules['arcaneCharges']>
  attackProgress: number
}

type FocusMarkEnd = 'expired' | 'replaced' | 'consumed' | 'source-death' | 'target-death' | 'finish'

function focusMarkView(mark: FocusMark): FocusMarkView {
  return { sourceId: mark.source.id, targetId: mark.target.id, expiresAt: mark.expiresAt,
    responders: [...mark.responders], requiredAllies: mark.rule.requiredAllies }
}

const EPSILON = 1e-8
const hpRatio = (unit: BattleUnit) => unit.hp / unit.attributes.maxHp
const weakestFirst = (left: BattleUnit, right: BattleUnit) => hpRatio(left) - hpRatio(right)

export class Battle {
  readonly units: BattleUnit[]
  readonly events: BattleEvent[] = []
  readonly skills: BattleConfig['skills']
  readonly statuses: NonNullable<BattleConfig['statuses']>
  readonly timeLimit: number
  readonly seed: number
  result?: BattleResult
  paused = false
  autoSkills: boolean

  private readonly rng: SeededRng
  private readonly byId: Map<string, BattleUnit>
  private readonly attackProgress = new Map<string, number>()
  private readonly triggered = new Map<string, number>()
  private readonly triggerPause = new Map<string, number>()
  private readonly queuedSkills = new Map<BattleUnit, QueuedSkill[]>()
  private readonly reactionCooldown = new WeakMap<BattleUnit | ActiveStatus, Map<CombatReaction, number>>()
  private readonly reactionUses = new WeakMap<BattleUnit, Map<CombatReaction, number>>()
  private readonly pendingHits: DelayedHit[] = []
  private readonly passiveRuleCooldowns = new PassiveRuleCooldowns()
  private readonly pendingEnergyRefunds: { unit: BattleUnit; dueAt: number; amount: number; context: EffectContext }[] = []
  private readonly customEffects: NonNullable<BattleConfig['customEffects']>
  private readonly energyRules: Record<EnergySource, EnergyRule>
  private readonly shields = new WeakMap<BattleUnit, ShieldLayer[]>()
  private readonly focusMarks = new Map<BattleUnit, FocusMark>()
  private readonly arcaneCharges = new Map<BattleUnit, ArcaneChargeState>()
  private readonly volleyProgress = new WeakMap<BattleUnit, number>()
  private tick = 0
  private accumulator = 0
  private eventDepth = 0
  private chainEvents = 0
  private effectDepth = 0
  private chainEffects = 0
  private chainWarned = false
  private starting = true

  constructor(config: BattleConfig) {
    this.validate(config)
    this.timeLimit = config.timeLimit
    this.seed = (config.seed ?? 1) >>> 0
    this.rng = new SeededRng(this.seed)
    this.skills = config.skills
    this.statuses = config.statuses ?? {}
    this.customEffects = config.customEffects ?? {}
    const energy = DEFAULT_ENERGY_RULES
    this.energyRules = {
      natural: { ...energy.natural, ...config.energyRules?.natural },
      attack: { ...energy.attack, ...config.energyRules?.attack },
      hit: { ...energy.hit, ...config.energyRules?.hit },
      effect: { ...energy.effect, ...config.energyRules?.effect },
    }
    for (const [source, rule] of Object.entries(this.energyRules)) {
      if (!Number.isFinite(rule.amount) || rule.amount < 0) throw new Error(`Invalid energy amount for ${source}`)
    }
    this.autoSkills = config.autoSkills ?? true
    this.units = config.units.map(unit => this.makeUnit(unit))
    this.byId = new Map(this.units.map(unit => [unit.id, unit]))
    for (const unit of this.units) {
      const passive = unit.passives?.find(passive => passive.rules?.arcaneCharges)
      const rule = passive?.rules?.arcaneCharges
      if (passive && rule) this.arcaneCharges.set(unit, { passiveId: passive.id, rule, attackProgress: 0 })
    }
    this.emit({ type: 'start' })
    this.starting = false
    this.finishIfNeeded()
  }

  get elapsed(): number {
    return this.tick / (1 / COMBAT_RULES.tickSeconds)
  }

  getTelegraphs(): BattleTelegraph[] {
    if (this.result) return []
    return [...this.queuedSkills.values()].flatMap(entries => entries.flatMap(({ source, skill, area, dueAt, pauseWhileStatus }) => {
      if (!source.alive) return []
      // A fixed deadline covered by an uncleansable stun will be skipped by resolveQueuedSkills.
      if (!pauseWhileStatus?.length && source.statuses.some(status => {
        const definition = this.statuses[status.id]
        return definition?.stun && definition.cleansable === false && status.expiresAt > dueAt + EPSILON
      })) return []
      return [{
        sourceId: source.id, skillId: skill.id, dueAt, paused: this.hasAnyStatus(source, pauseWhileStatus),
        area: { team: area.team, cells: area.cells.map(cell => ({ ...cell })) },
        targetId: selectLockedTargets(source, skill, this.units, area).units[0]?.id,
      }]
    }))
  }

  getFocusMarks(): FocusMarkView[] {
    return [...this.focusMarks.values()].filter(mark => mark.source.alive && mark.target.alive && mark.expiresAt > this.elapsed + EPSILON)
      .map(focusMarkView)
  }

  getArcaneAttackProgress(unitId: string): number {
    const unit = this.byId.get(unitId)
    return unit ? this.arcaneCharges.get(unit)?.attackProgress ?? 0 : 0
  }

  getShieldWindow(unitId: string, group: string): { amount: number; expiresAt: number } | undefined {
    const unit = this.byId.get(unitId)
    if (!unit?.alive || this.result) return
    const shield = this.shields.get(unit)?.find(layer => layer.group === group)
    if (shield) return { amount: shield.amount, expiresAt: shield.expiresAt }
  }

  setPaused(paused: boolean) {
    this.paused = paused
  }

  setAutoSkills(enabled: boolean) {
    this.autoSkills = enabled
  }

  unitStats(id: string) {
    return this.byId.get(id)?.attributes
  }

  unitStatBreakdown(id: string) {
    const unit = this.byId.get(id)
    if (!unit) return undefined
    const breakdown = resolveStatBreakdown(unit.stats, this.collectModifiers(unit), unit.ignoreStatCaps)
    breakdown.initialEnergy.value = unit.attributes.initialEnergy
    return breakdown
  }

  /** Converts presentation time into fixed simulation steps. */
  advance(seconds: number, speed: 1 | 2 | 4 = 1): BattleResult | undefined {
    if (this.paused || this.result || !Number.isFinite(seconds) || seconds <= 0) return this.result
    this.accumulator += seconds * speed
    const ticks = Math.floor((this.accumulator + EPSILON) / COMBAT_RULES.tickSeconds)
    this.accumulator -= ticks * COMBAT_RULES.tickSeconds
    return this.step(ticks)
  }

  /** Advances an explicit number of logic steps, including in a paused test session. */
  step(ticks = 1): BattleResult | undefined {
    for (let i = 0; i < ticks && !this.result; i++) this.nextTick()
    return this.result
  }

  run(): BattleResult {
    while (!this.result) this.nextTick()
    return this.result
  }

  canCast(id: string, cell?: Cell): boolean {
    const unit = this.byId.get(id)
    if (this.result || this.paused || unit?.team !== 'ally' || !unit.skill) return false
    const skill = this.skills[unit.skill]
    return Boolean(this.canUse(unit, skill) && selectTargets(unit, skill, this.units, () => 0, cell))
  }

  cast(id: string, cell?: Cell): boolean {
    if (!this.canCast(id, cell)) return false
    const unit = this.byId.get(id)!
    const cast = this.executeSkill(unit, this.skills[unit.skill!], 'active', cell)
    this.finishIfNeeded()
    return cast
  }

  private validate({ units, timeLimit }: BattleConfig) {
    if (!Number.isFinite(timeLimit) || timeLimit <= 0) throw new Error('Battle time limit must be positive and finite')
    if (units.filter(unit => unit.team === 'ally').length > 5) throw new Error('A party can deploy at most five allies')
    const ids = new Set<string>()
    const occupied = new Set<string>()
    for (const unit of units) {
      if (ids.has(unit.id)) throw new Error(`Duplicate battle unit ID: ${unit.id}`)
      ids.add(unit.id)
      const cells = getCells(unit.cell, unit.footprint)
      const size = (unit.footprint?.lanes ?? 1) * (unit.footprint?.depths ?? 1)
      if (!isCell(unit.cell.lane, unit.cell.depth) || cells.length !== size || !cells.length) {
        throw new Error(`Unit footprint exceeds grid: ${unit.id}`)
      }
      for (const cell of cells) {
        const key = `${unit.team}:${cell.lane}:${cell.depth}`
        if (occupied.has(key)) throw new Error(`Unit overlaps an occupied cell: ${unit.id}`)
        occupied.add(key)
      }
    }
  }

  private activeSkillIds(unit: BattleUnitConfig): string[] {
    return unit.team === 'enemy' && unit.skills ? unit.skills : unit.skill ? [unit.skill] : []
  }

  private makeUnit(config: BattleUnitConfig): BattleUnit {
    const attributes = resolveStats(config.stats, this.collectModifiers(config), config.ignoreStatCaps)
    const capacities = this.activeSkillIds(config).map(id => skillEnergyCapacity(this.skills[id]))
    const energyCap = capacities.length ? Math.max(...capacities) : COMBAT_RULES.maxEnergy
    attributes.initialEnergy = clamp(attributes.initialEnergy, 0, energyCap)
    return {
      ...config, cell: { ...config.cell }, attributes, hp: attributes.maxHp,
      energy: attributes.initialEnergy, energyCap,
      shield: 0, statuses: [], alive: true, metrics: { damage: 0, taken: 0, healing: 0, overhealing: 0 },
    }
  }

  private nextTick() {
    this.tick++
    if (this.elapsed > this.timeLimit + EPSILON) {
      this.finishIfNeeded()
      return
    }
    for (const mark of this.focusMarks.values()) {
      if (mark.expiresAt <= this.elapsed + EPSILON) this.removeFocusMark(mark, 'expired')
    }
    for (const unit of this.units) {
      if (!unit.alive) {
        this.queuedSkills.delete(unit)
        continue
      }
      this.expireShields(unit)
      this.updateStatuses(unit)
    }
    this.resolveDelayedHits()
    for (const unit of this.units) {
      if (!this.living('ally').length || !this.living('enemy').length) break
      if (!unit.alive) continue
      this.resetChain()
      this.regenerateHp(unit)
      if (!unit.alive) continue
      this.addEnergy(unit, 'natural', this.energyRules.natural.amount * COMBAT_RULES.tickSeconds)
      if (!unit.alive) continue
      if (!this.stunned(unit)) this.runTriggers(unit)
      this.resolveQueuedSkills(unit)
      if (!unit.alive || this.stunned(unit)) continue
      this.runActiveSkills(unit)
      if (unit.alive && !this.stunned(unit)) this.runAttack(unit)
    }
    this.finishIfNeeded()
  }

  private runAttack(unit: BattleUnit) {
    const progress = (this.attackProgress.get(unit.id) ?? 0) + unit.attributes.attackSpeed * COMBAT_RULES.tickSeconds
    if (progress + EPSILON < 1) {
      this.attackProgress.set(unit.id, progress)
      return
    }
    const skill = this.skills[unit.attack]
    const cast = this.canUse(unit, skill, true) && this.executeSkill(unit, skill, 'attack')
    this.attackProgress.set(unit.id, cast ? Math.max(0, progress - 1) : 1)
  }

  private runActiveSkills(unit: BattleUnit) {
    if (unit.team === 'ally' && !this.autoSkills) return
    for (const id of this.activeSkillIds(unit)) {
      const skill = this.skills[id]
      if (this.canUse(unit, skill) && (!skill.autoNeedsInterception || this.hasInterceptionOpportunity(unit)) &&
        this.executeSkill(unit, skill, 'active')) return
    }
  }

  private hasInterceptionOpportunity(unit: BattleUnit) {
    if (!this.living(unit.team).some(ally => Math.abs(ally.cell.lane - unit.cell.lane) === 1)) return false
    const enemies = this.living(unit.team === 'ally' ? 'enemy' : 'ally')
    return enemies.some(enemy => [...this.activeSkillIds(enemy), ...(enemy.triggers ?? []).map(trigger => trigger.skill)]
      .some(id => {
        const skill = this.skills[id]
        return skill?.interceptable || (skill?.followUp && this.skills[skill.followUp.skill]?.interceptable)
      }))
  }

  private runTriggers(unit: BattleUnit) {
    for (const [index, trigger] of (unit.triggers ?? []).entries()) {
      const key = `${unit.id}:${index}`
      const times = this.triggered.get(key) ?? 0
      const condition = trigger.when
      const paused = this.triggerPause.get(key) ?? 0
      if (this.hasAnyStatus(unit, trigger.pauseWhileStatus)) {
        this.triggerPause.set(key, paused + 1)
        continue
      }
      const ready = 'at' in condition
        ? (times === 0 || Boolean(condition.every)) &&
          this.elapsed + EPSILON >= condition.at + (condition.every ?? 0) * times + paused * COMBAT_RULES.tickSeconds
        : times === 0 && unit.hp / unit.attributes.maxHp <= condition.hpBelow
      const skill = this.skills[trigger.skill]
      if (!ready || !this.canUse(unit, skill, true)) continue
      const cast = skill.telegraph
        ? this.queueSkill(unit, skill, skill.telegraph, trigger.pauseWhileStatus)
        : this.executeSkill(unit, skill, 'scheduled')
      if (cast) {
        this.triggered.set(key, times + 1)
      }
    }
  }

  private hasAnyStatus(unit: BattleUnit, statuses?: readonly string[]) {
    return Boolean(statuses?.some(id => unit.statuses.some(status => status.id === id)))
  }

  private queueSkill(source: BattleUnit, skill: SkillDefinition, delay: number, pauseWhileStatus?: readonly string[], area?: BattleTelegraph['area']) {
    const target = area ?? selectTargets(source, skill, this.units, this.rng.next)
    if (!target) return false
    const { team, cells } = target
    const entries = this.queuedSkills.get(source) ?? []
    entries.push({ source, skill, area: { team, cells }, dueAt: this.elapsed + delay, pauseWhileStatus })
    this.queuedSkills.set(source, entries)
    return true
  }

  private resolveQueuedSkills(unit: BattleUnit) {
    const entries = this.queuedSkills.get(unit)
    if (!entries) return
    for (const queued of [...entries]) {
      if (this.hasAnyStatus(unit, queued.pauseWhileStatus)) {
        queued.dueAt += COMBAT_RULES.tickSeconds
      } else if (queued.dueAt <= this.elapsed + EPSILON) {
        entries.splice(entries.indexOf(queued), 1)
        if (!this.canUse(unit, queued.skill, true)) continue
        const selected = selectLockedTargets(unit, queued.skill, this.units, queued.area)
        if (selected.units.length) this.resolveSkill(unit, queued.skill, 'scheduled', selected)
      }
    }
    if (!entries.length) this.queuedSkills.delete(unit)
  }

  private canUse(unit: BattleUnit, skill: SkillDefinition | undefined, skipEnergy = false): skill is SkillDefinition {
    return Boolean(skill && unit.alive && !this.stunned(unit) &&
      (!skill.positions || skill.positions.includes(unit.cell.depth)) &&
      (skipEnergy || unit.energy + EPSILON >= (skill.energy ?? COMBAT_RULES.maxEnergy)))
  }

  private executeSkill(unit: BattleUnit, skill: SkillDefinition, mode: 'attack' | 'active' | 'scheduled', cell?: Cell): boolean {
    const selected = selectTargets(unit, skill, this.units, this.rng.next, cell)
    if (!selected) return false
    return this.resolveSkill(unit, skill, mode, selected)
  }

  private resolveSkill(unit: BattleUnit, skill: SkillDefinition, mode: 'attack' | 'active' | 'scheduled', selected: TargetSelection) {
    this.resetChain()
    const action: SkillAction = { rulesUsed: new Set(), cleansedAllies: new Set(), pendingDamageHits: 0 }
    const clearLane = mode !== 'scheduled' && unit.passives?.find(passive => passive.rules?.clearLaneDamage)?.rules?.clearLaneDamage
    if (clearLane && hasClearLaneAhead(unit.cell, this.living(unit.team).flatMap(ally => getCells(ally.cell, ally.footprint)))) {
      action.clearLaneDamageBonus = clearLane.bonus
    }
    if (mode !== 'attack' && unit.passives?.some(passive => passive.rules?.magicFollowUp)) action.magicTargets = new Set()
    const spentStatus = mode === 'active' ? skill.spendStatus : undefined
    const snapshot = spentStatus ? {
      stats: { ...unit.attributes },
      layers: unit.statuses.reduce((sum, status) => sum + (status.id === spentStatus ? status.layers : 0), 0),
    } : undefined
    const context = {
      skillId: skill.id, sourceKind: mode === 'attack' ? 'normal' : 'skill', scheduled: mode === 'scheduled', action, snapshot,
    } satisfies EffectContext
    if (spentStatus && snapshot?.layers) this.consumeStatus(unit, spentStatus, snapshot.layers, context)
    if (mode === 'active') {
      this.addEnergy(unit, 'effect', -(skill.energy ?? COMBAT_RULES.maxEnergy), unit, context, false)
      if (skill.hpCost && unit.alive) this.payHpCost(unit, skill.hpCost, context)
    }
    const event = {
      sourceId: unit.id, targetId: selected.units[0]?.id, skillId: skill.id,
      area: { team: selected.team, cells: selected.cells }, visual: skill.visual,
      effectSource: effectOrigin(context),
      ...(snapshot && { spentStatusLayers: snapshot.layers }),
    }
    this.emit({ ...event, type: mode === 'attack' ? 'attackBefore' : 'skillBefore' })
    if (unit.alive) {
      for (const [hitIndex, target] of selected.units.entries()) {
        if (!target.alive) continue
        const interception = hitIndex === 0 && mode !== 'attack' && skill.interceptable && unit.team !== target.team
          ? this.interceptLaneStrike(unit, target, skill) : undefined
        this.applyEffects(skill.effects, unit, interception?.target ?? target, { ...context, hitIndex, interceptedHit: interception?.hit })
      }
      if (skill.selfEffects && unit.alive) this.applyEffects(skill.selfEffects, unit, unit, context)
      this.applyCleanseWard(unit, context)
      this.applyTriageWard(unit, action)
      if (mode === 'attack' && unit.alive) this.addEnergy(unit, 'attack', this.energyRules.attack.amount, unit, context)
    }
    this.emit({ ...event, type: mode === 'attack' ? 'attackAfter' : 'skillAfter' })
    if (mode === 'active' && unit.alive) this.rallyAlly(unit)
    this.applyMagicFollowUp(unit, action)
    if (skill.followUp && unit.alive) {
      const followUp = this.skills[skill.followUp.skill]
      if (followUp) this.queueSkill(unit, followUp, skill.followUp.after, undefined, event.area)
    }
    return true
  }

  private interceptLaneStrike(attacker: BattleUnit, original: BattleUnit, skill: SkillDefinition) {
    for (const target of this.living(original.team)) {
      if (target.cell.depth !== 0 || Math.abs(target.cell.lane - original.cell.lane) !== 1) continue
      const guard = target.passives?.find(passive => passive.rules?.bridgeGuard)?.rules?.bridgeGuard
      const stance = guard && target.statuses.find(status => status.id === guard.stance && status.expiresAt > this.elapsed + EPSILON)
      if (!guard || !stance) continue
      const spentPosture = Number(target.statuses.some(status => status.id === guard.posture && status.layers > 0))
      const context = { sourceKind: 'passive' } as const
      this.removeStatus(target, stance, context)
      if (spentPosture) this.consumeStatus(target, guard.posture, spentPosture, context)
      this.emit({ type: 'intercept', sourceId: target.id, targetId: original.id, skillId: skill.id, effectSource: 'passive',
        interception: { originalTargetId: original.id, attackerId: attacker.id, spentPosture } })
      return { target, hit: { reduction: spentPosture ? guard.reduction : 0, landed: false } }
    }
  }

  private payHpCost(unit: BattleUnit, cost: NonNullable<SkillDefinition['hpCost']>, context: EffectContext) {
    const before = unit.hp
    const amount = Math.min(before * cost.fraction, Math.max(0, before - cost.minHp))
    unit.hp -= amount
    const event = { sourceId: unit.id, targetId: unit.id, skillId: context.skillId, effectSource: effectOrigin(context),
      hpCostCalculation: { before, after: unit.hp, maxHp: unit.attributes.maxHp } }
    this.emit({ type: 'hpCost', ...event, amount })
    if (amount > 0) this.emit({ type: 'hpChanged', ...event, amount: -amount })
  }

  private applyEffects(effects: Effect[], source: BattleUnit, target: BattleUnit, context: EffectContext = {}) {
    for (const effect of effects) {
      if (!target.alive && effect.type !== 'revive') return
      this.applyEffect(effect, source, target, context)
    }
  }

  private applyEffect(effect: Effect, source: BattleUnit, target: BattleUnit, context: EffectContext) {
    if (this.effectDepth >= COMBAT_RULES.maxReactionDepth || this.chainEffects >= COMBAT_RULES.maxChainEvents) {
      this.warnChain()
      return
    }
    this.chainEffects++
    this.effectDepth++
    try {
      switch (effect.type) {
        case 'damage': this.applyDamageEffect(source, target, effect, context); break
        case 'revive': this.revive(source, target, effect.hpRatio, context); break
        case 'heal': this.applyHeal(source, target, effect, context); break
        case 'shield': this.applyShield(source, target, effect, context); break
        case 'status':
          if (!context.interceptedHit || context.interceptedHit.landed) this.applyStatus(source, target, effect, context)
          break
        case 'cleanse': this.cleanse(source, target, effect, context); break
        case 'energy': this.addEnergy(target, 'effect', effect.amount, source, context, effect.useRecharge); break
        case 'consume': this.consumeStatus(target, effect.status, effect.layers ?? 1, context); break
        case 'custom': {
          const handler = this.customEffects[effect.id]
          if (!handler) {
            this.logDebug(`Unknown custom effect: ${effect.id}`)
            break
          }
          handler({
            source, target, elapsed: this.elapsed, random: this.rng.next,
            apply: next => { if (target.alive) this.applyEffect(next, source, target, context) },
          }, effect.params)
          break
        }
      }
    } finally {
      this.effectDepth--
    }
  }

  private applyDamageEffect(source: BattleUnit, target: BattleUnit, effect: DamageEffect, context: EffectContext) {
    const hits = clamp(Math.floor(effect.hits ?? 1) || 1, 1, COMBAT_RULES.maxEffectHits)
    const interval = Math.max(0, Math.ceil(((effect.interval ?? 0) - EPSILON) / COMBAT_RULES.tickSeconds))
    for (let hit = 0; hit < hits && target.alive; hit++) {
      if (hit && interval) {
        this.pendingHits.push({ tick: this.tick + hit * interval, source, target, effect, context })
        if (context.action?.magicTargets) context.action.pendingDamageHits++
      } else this.rollHit(source, target, effect, context)
    }
  }

  private resolveDelayedHits() {
    const due = this.pendingHits.filter(hit => hit.tick <= this.tick)
    for (const hit of due) {
      this.pendingHits.splice(this.pendingHits.indexOf(hit), 1)
      if (hit.source.alive && hit.target.alive) {
        this.resetChain()
        this.rollHit(hit.source, hit.target, hit.effect, hit.context)
      }
      const action = hit.context.action
      if (action?.magicTargets && --action.pendingDamageHits === 0) {
        this.resetChain()
        this.applyMagicFollowUp(hit.source, action)
      }
    }
    for (const refund of this.pendingEnergyRefunds.filter(refund => refund.dueAt <= this.elapsed + EPSILON)) {
      this.pendingEnergyRefunds.splice(this.pendingEnergyRefunds.indexOf(refund), 1)
      if (!refund.unit.alive) continue
      this.resetChain()
      this.addEnergy(refund.unit, 'effect', refund.amount, refund.unit, refund.context, false)
    }
  }

  private rollHit(source: BattleUnit, target: BattleUnit, effect: DamageEffect, context: EffectContext) {
    const damageType = effect.damageType ?? 'physical'
    const immune = this.damageImmune(target, damageType)
    const equipmentSource = equipmentEffectSource(context.sourceKind)
    const damageSource = equipmentSource ?? effect.source ?? context.sourceKind
    const hostile = source.team !== target.team
    const direct = hostile && context.action && (damageSource === 'normal' || damageSource === 'skill')
    const skill = context.sourceKind === 'skill' && context.skillId ? this.skills[context.skillId] : undefined
    const skillAction = direct && damageSource === 'skill' ? context.action : undefined
    const area = skill?.area
    const areaDamage = skill?.rule === 'adjacentLaneFronts' || area && area.shape !== 'single' && area.maxTargets !== 1
    const resisted = hostile && areaDamage
      ? this.passiveRuleCooldowns.available(target, 'areaDamageReduction', this.elapsed, context.action) : undefined
    const ward = direct ? target.statuses.find(status => this.statuses[status.id]?.firstDirectHitReduction) : undefined
    const damageWard = ward ? this.statuses[ward.id].firstDirectHitReduction! : 0
    const focus = skillAction?.fractureFocus
    const fracture = skillAction && damageType === 'physical' && !focus
      ? this.passiveRuleCooldowns.available(source, 'fractureFocus', this.elapsed, skillAction) : undefined
    const marked = fracture && target.statuses.some(status => status.id === fracture.rule.status) ? fracture.rule : undefined
    const fractureBonus = damageType === 'physical' && focus?.target === target ? focus.bonus : marked?.bonus ?? 0
    const interceptReduction = context.interceptedHit?.reduction ?? 0
    const conditionalDamageBonus = direct
      ? (context.action?.clearLaneDamageBonus ?? 0) + (activeLowHpDirectDamage(source)?.rules?.lowHpDirectDamage?.bonus ?? 0)
      : undefined
    const damage = resisted || ward || fractureBonus || equipmentSource || interceptReduction ? {
      ...effect,
      source: equipmentSource ?? effect.source,
      specialMultiplier: (effect.specialMultiplier ?? 1) * (1 - (resisted?.rule.fraction ?? 0)) * (1 - damageWard) * (1 + fractureBonus) * (1 - interceptReduction),
    } : effect
    const roll = damageRoll(source.attributes, target.attributes, damage, falloffMultiplier(effect.falloff, context.hitIndex ?? 0), this.rng.next,
      { source: context.sourceKind, inheritedSource: context.inheritedSource, immune, snapshot: context.snapshot, conditionalDamageBonus })
    const { calculation } = roll
    const effectSource = effectOrigin(context, calculation.damageSource)
    if (calculation.outcome !== 'hit') {
      this.emit({ type: 'damageAvoided', sourceId: source.id, targetId: target.id, skillId: context.skillId, effectSource, amount: 0, calculation })
      return
    }
    if (context.interceptedHit) context.interceptedHit.landed = calculation.base > 0 && calculation.falloff > 0
    if (marked && skillAction && calculation.base > 0 && calculation.falloff > 0) {
      this.passiveRuleCooldowns.use(source, 'fractureFocus', this.elapsed, marked.cooldown, skillAction)
      skillAction.fractureFocus = { target, bonus: marked.bonus }
    }
    if (!roll.amount) {
      if (direct && calculation.blocked) this.applyBlockEscort(target, context)
      return
    }
    if (resisted) this.passiveRuleCooldowns.use(target, 'areaDamageReduction', this.elapsed, resisted.rule.cooldown, context.action)
    if (ward) this.removeStatus(target, ward)
    const share = this.findShare(target)
    const shared = share ? roll.amount * share.fraction : 0
    const focusHit = Boolean(direct && !context.scheduled)
    const { amount: dealt, killed } = this.applyDamage(source, target, roll.amount - shared, roll.critical, { ...calculation, shared }, context,
      { directSkill: Boolean(skill), focusHit })
    if (damageType === 'magic' && dealt > 0) skillAction?.magicTargets?.add(target)
    let redirected = 0
    if (share?.unit.alive && shared) {
      if (!effect.ignoreImmunity && this.damageImmune(share.unit, damageType)) {
        this.emit({ type: 'damageAvoided', sourceId: source.id, targetId: share.unit.id, skillId: context.skillId, effectSource, amount: 0,
          calculation: { ...calculation, outcome: 'immune' } })
      } else {
        // The roll belongs to the original defender. Sharing its result does not roll a second block.
        redirected = this.applyDamage(source, share.unit, shared, false,
          { ...calculation, blocked: false, blockChance: 0, blockMultiplier: 1 }, context).amount
      }
    }
    // A death reaction may already have brought the defender back. The lethal hit still ended their previous life.
    if (!killed && direct && dealt > 0 && target.alive) this.applyLowHpBarrier(target)
    if (!killed && direct && context.action && (effect.canBlock ?? damageType !== 'true') && roll.amount > shared && target.alive) {
      this.applyHitMomentum(target, context.action, calculation.blocked)
    }
    if (!killed && skillAction && roll.amount > shared && target.alive) this.recordBridgePosture(target, skillAction)
    if (!killed && direct && calculation.blocked && target.alive) this.applyBlockEscort(target, context)
    if (direct && effect.healFromDamage && dealt > 0) {
      this.applyHeal(source, source, { type: 'heal', flat: dealt * effect.healFromDamage, applyHealingBonus: false },
        { skillId: context.skillId, sourceKind: context.sourceKind, recoveryKind: 'damageConversion' })
    }
    if (source.alive && target.team !== source.team && source.attributes.lifeSteal > 0 && dealt + redirected > 0 &&
      allowsLifeSteal(effect, calculation.damageSource)) {
      this.applyHeal(source, source, {
        type: 'heal', flat: (dealt + redirected) * source.attributes.lifeSteal,
        applyHealingBonus: effect.lifeStealUsesHealingBonus ?? false, applyReceivedHealingBonus: false,
      }, { skillId: context.skillId, sourceKind: equipmentEffectSource(effectSource) ?? 'passive' })
    }
    if (!killed && target.alive && source.team !== target.team &&
      (calculation.damageSource === 'normal' || calculation.damageSource === 'skill')) {
      this.addEnergy(target, 'hit', this.energyRules.hit.amount, source, context)
    }
    const ownAction = direct && !context.scheduled && damageSource === context.sourceKind ? context.action : undefined
    if (ownAction && damageSource) this.recordArcaneHit(source, ownAction, damageSource, damageType)
    if (!killed && focusHit && target.alive) this.recordFocusHit(source, target, skillAction ? skill?.id : undefined)
    if (ownAction && dealt > 0 && source.alive) {
      if (damageSource === 'normal') this.recordVolleyHit(source, ownAction, killed ? undefined : target)
      else if (damageType === 'magic') this.refundMagicHit(source, ownAction)
    }
  }

  private recordBridgePosture(owner: BattleUnit, action: SkillAction) {
    if (owner.cell.depth !== 0) return
    const passive = owner.passives?.find(passive => passive.rules?.bridgeGuard)
    const guard = passive?.rules?.bridgeGuard
    if (!passive || !guard) return
    const checked = (action.bridgePostureChecked ??= new Set())
    if (checked.has(owner)) return
    checked.add(owner)
    const current = owner.statuses.find(status => status.id === guard.posture)?.layers ?? 0
    if (current >= (this.statuses[guard.posture]?.maxStacks ?? 1)) return
    this.applyEffect({ type: 'status', status: guard.posture, guaranteed: true }, owner, owner,
      { skillId: passive.id, sourceKind: 'passive' })
  }

  private recordArcaneHit(source: BattleUnit, action: SkillAction, kind: DamageSource, type: DamageType) {
    if (!this.arcaneCharges.size || action.arcaneHitCounted) return
    if (kind === 'normal') {
      const charges = this.arcaneCharges.get(source)
      if (!charges || !source.alive) return
      action.arcaneHitCounted = true
      if (++charges.attackProgress >= charges.rule.attacksPerCharge) {
        charges.attackProgress = 0
        this.addArcaneCharge(source, charges)
      }
    } else if (kind === 'skill' && type === 'magic' && source.countsAsPartyMember !== false && this.byId.get(source.id) === source) {
      action.arcaneHitCounted = true
      for (const [owner, charges] of this.arcaneCharges) {
        if (owner !== source && owner.team === source.team && owner.alive) this.addArcaneCharge(owner, charges)
      }
    }
  }

  private addArcaneCharge(owner: BattleUnit, { rule, passiveId }: ArcaneChargeState) {
    const definition = this.statuses[rule.status]
    if (!definition) return
    const layers = owner.statuses.find(status => status.id === rule.status)?.layers ?? 0
    if (layers >= (definition.maxStacks ?? 1)) {
      this.emit({ type: 'arcaneChargeOverflow', sourceId: owner.id, targetId: owner.id, skillId: passiveId,
        statusId: rule.status, amount: 1, effectSource: 'passive' })
      return
    }
    this.applyEffect({ type: 'status', status: rule.status, guaranteed: true }, owner, owner,
      { skillId: passiveId, sourceKind: 'passive' })
  }

  private clearArcaneCharges(owner: BattleUnit, charges: ArcaneChargeState) {
    charges.attackProgress = 0
    const { rule, passiveId } = charges
    this.consumeStatus(owner, rule.status, Infinity, { skillId: passiveId, sourceKind: 'passive' })
  }

  private recordFocusHit(source: BattleUnit, target: BattleUnit, skillId?: string) {
    const rule = skillId && source.alive
      ? source.passives?.find(passive => passive.rules?.focusMark?.skills.includes(skillId))?.rules?.focusMark : undefined
    if (rule && skillId) {
      const old = this.focusMarks.get(source)
      if (old && old.target !== target) this.removeFocusMark(old, 'replaced')
      const refresh = old?.target === target
      const mark: FocusMark = { source, target, rule, skillId, expiresAt: this.elapsed + rule.duration,
        responders: refresh ? old.responders : new Set() }
      this.focusMarks.set(source, mark)
      this.emit({ type: refresh ? 'focusMarkRefreshed' : 'focusMarkApplied', sourceId: source.id, targetId: target.id, skillId,
        effectSource: 'passive', focusMark: focusMarkView(mark) })
    }

    if (!this.focusMarks.size || source.countsAsPartyMember === false || this.byId.get(source.id) !== source) return
    const lethal = !target.alive
    for (const mark of [...this.focusMarks.values()]) {
      if ((!target.alive && !lethal) || !mark.source.alive || mark.target !== target || mark.source.team !== source.team ||
        mark.source === source || mark.responders.has(source.id) || mark.expiresAt <= this.elapsed + EPSILON ||
        this.focusMarks.get(mark.source) !== mark) continue
      mark.responders.add(source.id)
      this.emit({ type: 'focusMarkResponded', sourceId: mark.source.id, targetId: target.id, skillId: mark.skillId,
        effectSource: 'passive', focusMark: focusMarkView(mark), responderId: source.id })
      if (!target.alive || mark.responders.size < mark.rule.requiredAllies || this.focusMarks.get(mark.source) !== mark) continue
      this.removeFocusMark(mark, 'consumed')
      if (mark.source.alive && target.alive) this.fireFocusFollowUp(mark)
    }
  }

  private removeFocusMark(mark: FocusMark, detail: FocusMarkEnd) {
    if (this.focusMarks.get(mark.source) !== mark) return
    this.focusMarks.delete(mark.source)
    this.emit({ type: 'focusMarkRemoved', sourceId: mark.source.id, targetId: mark.target.id, skillId: mark.skillId,
      effectSource: 'passive', focusMark: focusMarkView(mark), detail })
  }

  private fireFocusFollowUp(mark: FocusMark) {
    const { source, target } = mark
    const skill = this.skills[mark.rule.followUp]
    if (!skill) return
    this.emit({ type: 'focusFollowUp', sourceId: source.id, targetId: target.id, skillId: skill.id,
      effectSource: 'passive', visual: skill.visual })
    if (source.alive && target.alive) {
      this.applyEffects(skill.effects, source, target, { skillId: skill.id, sourceKind: 'passive', focusFollowUp: true })
    }
  }

  private applyHitMomentum(owner: BattleUnit, action: SkillAction, blocked: boolean) {
    if (!owner.passives?.some(passive => passive.rules?.hitMomentum)) return
    const checked = (action.momentumChecked ??= new Set())
    if (checked.has(owner)) return
    // The first eligible segment uses this action's only opportunity, even during the cooldown.
    checked.add(owner)
    const momentum = this.passiveRuleCooldowns.available(owner, 'hitMomentum', this.elapsed)
    if (!momentum) return
    this.passiveRuleCooldowns.use(owner, 'hitMomentum', this.elapsed, momentum.rule.cooldown)
    this.applyEffect({ type: 'status', status: momentum.rule.status, guaranteed: true,
      layers: blocked ? momentum.rule.blockedStacks : momentum.rule.stacks }, owner, owner,
    { skillId: momentum.passive.id, sourceKind: 'passive' })
  }

  private applyBlockEscort(owner: BattleUnit, context: EffectContext) {
    const escort = this.passiveRuleCooldowns.available(owner, 'blockEscort', this.elapsed, context.action)
    if (!escort) return
    const behind = this.living(owner.team).filter(ally =>
      ally.cell.depth === owner.cell.depth + 1 && Math.abs(ally.cell.lane - owner.cell.lane) <= 1,
    ).sort(weakestFirst)[0]
    if (!behind) return
    this.passiveRuleCooldowns.use(owner, 'blockEscort', this.elapsed, escort.rule.cooldown, context.action)
    this.applyEffect({
      type: 'shield', terms: [{ stat: 'maxHp', scale: escort.rule.fraction }], duration: escort.rule.duration,
      group: 'set-block-escort', stacking: 'strongest',
    }, owner, behind, { skillId: escort.passive.id, sourceKind: escort.passive.source ?? 'set' })
  }

  private applyLowHpBarrier(owner: BattleUnit) {
    const barrier = this.passiveRuleCooldowns.available(owner, 'lowHpBarrier', this.elapsed)
    if (!barrier || hpRatio(owner) > barrier.rule.hpAtMost) return
    this.passiveRuleCooldowns.use(owner, 'lowHpBarrier', this.elapsed, barrier.rule.cooldown)
    this.applyEffect({
      type: 'shield', terms: [{ stat: 'maxHp', scale: barrier.rule.fraction }], duration: barrier.rule.duration,
      group: 'set-low-hp-barrier', stacking: 'strongest',
    }, owner, owner, { skillId: barrier.passive.id, sourceKind: barrier.passive.source ?? 'set' })
  }

  private recordVolleyHit(owner: BattleUnit, action: SkillAction, target?: BattleUnit) {
    if (action.volleyCounted) return
    const passive = owner.passives?.find(passive => passive.rules?.normalVolley)
    const rule = passive?.rules?.normalVolley
    if (!passive || !rule) return
    action.volleyCounted = true
    const count = (this.volleyProgress.get(owner) ?? 0) + 1
    this.volleyProgress.set(owner, count % rule.attacks)
    if (count < rule.attacks || !target?.alive) return
    this.applyEffect({ type: 'damage', damageType: 'physical', scale: rule.scale, canCrit: false },
      owner, target, { skillId: passive.id, sourceKind: passive.source ?? 'set' })
  }

  private refundMagicHit(owner: BattleUnit, action: SkillAction) {
    const refund = this.passiveRuleCooldowns.available(owner, 'magicRefund', this.elapsed, action)
    if (!refund) return
    this.passiveRuleCooldowns.use(owner, 'magicRefund', this.elapsed, refund.rule.cooldown, action)
    this.addEnergy(owner, 'effect', refund.rule.amount, owner,
      { skillId: refund.passive.id, sourceKind: refund.passive.source ?? 'set' }, false)
  }

  private rallyAlly(owner: BattleUnit) {
    const rally = this.passiveRuleCooldowns.available(owner, 'rallyAlly', this.elapsed)
    if (!rally) return
    const target = this.living(owner.team).filter(ally => ally !== owner)
      .sort((a, b) => b.attributes.attack - a.attributes.attack)[0]
    if (!target) return
    this.passiveRuleCooldowns.use(owner, 'rallyAlly', this.elapsed, rally.rule.cooldown)
    this.applyEffect({ type: 'status', status: rally.rule.status, guaranteed: true }, owner, target,
      { skillId: rally.passive.id, sourceKind: rally.passive.source ?? 'set' })
  }

  private applyMagicFollowUp(source: BattleUnit, action: SkillAction) {
    const { magicTargets, pendingDamageHits } = action
    if (!magicTargets?.size || pendingDamageHits || !source.alive) return
    const burst = this.passiveRuleCooldowns.available(source, 'magicFollowUp', this.elapsed, action)
    if (!burst || magicTargets.size < burst.rule.minTargets) return
    const target = [...magicTargets].filter(unit => unit.alive).sort(weakestFirst)[0]
    if (!target) return
    this.passiveRuleCooldowns.use(source, 'magicFollowUp', this.elapsed, burst.rule.cooldown, action)
    this.applyEffect({
      type: 'damage', damageType: 'magic', scale: burst.rule.scale, canCrit: false,
    }, source, target, { skillId: burst.passive.id, sourceKind: burst.passive.source ?? 'set' })
  }

  private damageImmune(unit: BattleUnit, type: DamageType) {
    return unit.damageImmunities?.includes(type) || this.hasStatusRule(unit, config => config.damageImmunities?.includes(type))
  }

  private hasStatusRule(unit: BattleUnit, matches: (status: StatusDefinition) => boolean | undefined) {
    return unit.statuses.some(status => {
      const config = this.statuses[status.id]
      return config && matches(config)
    })
  }

  private findShare(target: BattleUnit) {
    for (const status of target.statuses) {
      const config = this.statuses[status.id]?.share
      if (!config) continue
      const unit = config.recipient === 'source'
        ? this.byId.get(status.sourceId)
        : this.living(target.team).filter(ally => ally !== target).sort((a, b) => distance(target, a) - distance(target, b))[0]
      if (unit?.alive && unit !== target && unit.team === target.team) return { unit, fraction: clamp(config.fraction, 0, 1) }
    }
    return undefined
  }

  private applyDamage(source: BattleUnit, target: BattleUnit, raw: number, critical: boolean, calculation: DamageCalculation,
    context: EffectContext, { directSkill, focusHit }: { directSkill?: boolean; focusHit?: boolean } = {}) {
    const absorbed = this.absorbShield(target, raw)
    const breaker = directSkill && absorbed > 0 && target.shield > 0 && source.team !== target.team
      ? this.passiveRuleCooldowns.available(source, 'extraShieldDamage', this.elapsed, context.action) : undefined
    let extraShieldDamage = 0
    if (breaker) {
      const { cap, fraction, cooldown } = breaker.rule
      this.passiveRuleCooldowns.use(source, 'extraShieldDamage', this.elapsed, cooldown, context.action)
      extraShieldDamage = this.absorbShield(target, Math.min(cap, absorbed * fraction))
    }
    const amount = Math.min(target.hp, raw - absorbed)
    target.hp -= amount
    const killed = target.hp <= 0
    if (killed) target.alive = false
    source.metrics.damage += amount
    target.metrics.taken += amount
    const event = { sourceId: source.id, targetId: target.id, skillId: context.skillId,
      calculation: { ...calculation, absorbed, ...(extraShieldDamage > 0 && { extraShieldDamage }),
        ...(context.focusFollowUp && { overkill: Math.max(0, raw - absorbed - amount) }) }, amount, critical,
      effectSource: effectOrigin(context, calculation.damageSource) }
    this.emit({ type: 'damage', ...event })
    this.emit({ type: 'damaged', ...event })
    if (critical) this.emit({ type: 'crit', ...event })
    if (amount) this.emit({ type: 'hpChanged', ...event, amount: -amount })
    if (killed) {
      this.volleyProgress.delete(target)
      const charges = this.arcaneCharges.get(target)
      if (charges) this.clearArcaneCharges(target, charges)
      if (focusHit) this.recordFocusHit(source, target)
      for (const mark of this.focusMarks.values()) {
        if (mark.source === target) this.removeFocusMark(mark, 'source-death')
        else if (mark.target === target) this.removeFocusMark(mark, 'target-death')
      }
      this.emit({ type: 'kill', ...event })
      this.emit({ type: 'death', ...event })
    }
    return { amount, killed }
  }

  private canRevive(source: BattleUnit, target: BattleUnit) {
    return source.alive && !target.alive && source.team === target.team && target.countsAsPartyMember !== false
  }

  private revive(source: BattleUnit, target: BattleUnit, ratio: number, context: EffectContext) {
    if (!this.canRevive(source, target) || !(ratio > 0 && ratio <= 1)) return
    target.hp = target.attributes.maxHp * ratio
    target.alive = true
    source.metrics.healing += target.hp
    const event = { sourceId: source.id, targetId: target.id, skillId: context.skillId, amount: target.hp, effectSource: effectOrigin(context) }
    this.emit({ type: 'revive', ...event })
    this.emit({ type: 'hpChanged', ...event })
  }

  private supportMultiplier(source: BattleUnit, target: BattleUnit, context: EffectContext) {
    const { skillId } = context
    if (!skillId || !context.action || context.sourceKind !== 'skill' || context.scheduled || source.team !== target.team) return 1
    const passive = source.passives?.find(passive => passive.rules?.lowHpSupport?.skills.includes(skillId))
    const rule = passive?.rules?.lowHpSupport
    return rule && hpRatio(target) <= rule.hpAtMost ? 1 + rule.bonus : 1
  }

  private applyHeal(source: BattleUnit, target: BattleUnit, effect: HealEffect, context: EffectContext) {
    if (!target.alive) return
    const roll = healRoll(source.attributes, target.attributes, effect, this.rng.next, this.supportMultiplier(source, target, context))
    if (roll.amount <= 0) return
    const amount = Math.min(Math.max(0, target.attributes.maxHp - target.hp), roll.amount)
    const overhealing = roll.amount - amount
    const action = context.sourceKind === 'skill' && source.team === target.team ? context.action : undefined
    if (action && amount > 0) {
      const ward = this.passiveRuleCooldowns.available(source, 'triageWard', this.elapsed, action)
      const ratio = hpRatio(target)
      if (ward && ratio < ward.rule.hpBelow) {
        action.triageTargets ??= new Map()
        action.triageTargets.set(target, Math.min(ratio, action.triageTargets.get(target) ?? 1))
      }
    }
    target.hp += amount
    source.metrics.healing += amount
    source.metrics.overhealing += overhealing
    const event = { sourceId: source.id, targetId: target.id, skillId: context.skillId, effectSource: effectOrigin(context), amount, critical: roll.critical,
      healingCalculation: { ...roll.calculation, overhealing }, ...(context.recoveryKind && { recoveryKind: context.recoveryKind }) }
    if (amount > 0) {
      this.emit({ type: 'heal', ...event })
      this.emit({ type: 'hpChanged', ...event })
    } else {
      this.emit({ type: 'overheal', ...event, amount: overhealing })
    }
  }

  private applyTriageWard(source: BattleUnit, action: SkillAction) {
    if (!action.triageTargets?.size || !source.alive) return
    const ward = this.passiveRuleCooldowns.available(source, 'triageWard', this.elapsed, action)
    if (!ward) return
    const target = [...action.triageTargets].filter(([unit]) => unit.alive).sort((a, b) => a[1] - b[1])[0]?.[0]
    if (!target) return
    this.passiveRuleCooldowns.use(source, 'triageWard', this.elapsed, ward.rule.cooldown, action)
    this.applyEffect({ type: 'status', status: ward.rule.status, guaranteed: true }, source, target,
      { skillId: ward.passive.id, sourceKind: ward.passive.source ?? 'set' })
  }

  private regenerateHp(unit: BattleUnit) {
    const amount = Math.min(unit.attributes.maxHp - unit.hp, unit.attributes.hpRegen * COMBAT_RULES.tickSeconds)
    if (amount <= 0) return
    unit.hp += amount
    const event = { sourceId: unit.id, targetId: unit.id, amount }
    this.emit({ type: 'hpRegen', ...event })
    this.emit({ type: 'hpChanged', ...event })
  }

  private applyShield(source: BattleUnit, target: BattleUnit, effect: ShieldEffect, context: EffectContext) {
    const falloff = falloffMultiplier(effect.falloff, context.hitIndex ?? 0)
    const roll = shieldRoll(source.attributes, effect, this.rng.next, falloff, context.snapshot, this.supportMultiplier(source, target, context))
    if (roll.amount <= 0) return
    const layers = this.shields.get(target) ?? []
    const group = effect.group ?? context.skillId ?? 'shield'
    let kept = layers
    if (effect.stacking === 'strongest' || effect.stacking === 'replace') {
      const sameGroup = (layer: ShieldLayer) => layer.group === group && (effect.groupScope !== 'caster' || layer.sourceId === source.id)
      const occupied = layers.filter(sameGroup).reduce((sum, layer) => sum + layer.amount, 0)
      if (effect.stacking === 'strongest' && occupied > roll.amount) return
      kept = layers.filter(layer => !sameGroup(layer))
    }
    const effectSource = effectOrigin(context)
    kept.push({ amount: roll.amount, group, sourceId: source.id, skillId: context.skillId, effectSource, onBreak: effect.onBreak,
      expiresAt: effect.duration === undefined ? Infinity : this.elapsed + Math.max(COMBAT_RULES.tickSeconds, effect.duration) })
    // Shields closest to expiring absorb first. JavaScript's stable sort preserves grant order for ties.
    kept.sort((left, right) => {
      if (left.expiresAt === right.expiresAt) return 0
      return left.expiresAt - right.expiresAt
    })
    this.setShields(target, kept)
    this.emit({ type: 'shield', sourceId: source.id, targetId: target.id, skillId: context.skillId, effectSource, amount: roll.amount,
      critical: roll.critical, shieldCalculation: roll.calculation })
  }

  private setShields(unit: BattleUnit, layers: ShieldLayer[]) {
    this.shields.set(unit, layers)
    unit.shield = Math.min(Number.MAX_VALUE, layers.reduce((sum, layer) => sum + layer.amount, 0))
  }

  private absorbShield(unit: BattleUnit, damage: number) {
    const layers = this.shields.get(unit)
    if (!layers?.length) return 0
    const broken: ShieldLayer[] = []
    let total = 0
    for (const layer of layers) {
      const remainder = damage - total
      if (remainder <= 0) break
      const absorbed = Math.min(layer.amount, remainder)
      layer.amount -= absorbed
      total += absorbed
      if (layer.amount <= 0 && layer.onBreak?.length) broken.push(layer)
    }
    this.setShields(unit, layers.filter(layer => layer.amount > 0))
    for (const layer of broken) {
      const source = this.byId.get(layer.sourceId)
      if (source && layer.onBreak) this.applyEffects(layer.onBreak, source, unit, {
        skillId: layer.skillId, sourceKind: layer.effectSource,
      })
    }
    return Math.min(total, damage)
  }

  private expireShields(unit: BattleUnit) {
    const layers = this.shields.get(unit)
    if (!layers?.length) return
    const expired = layers.filter(layer => layer.expiresAt <= this.elapsed + EPSILON)
    if (!expired.length) return
    this.setShields(unit, layers.filter(layer => layer.expiresAt > this.elapsed + EPSILON))
    for (const layer of expired) {
      this.resetChain()
      this.emit({ type: 'shieldExpired', sourceId: layer.sourceId, targetId: unit.id, skillId: layer.skillId, effectSource: layer.effectSource, amount: layer.amount })
    }
  }

  private addEnergy(unit: BattleUnit, kind: EnergySource, amount: number, source = unit, context: EffectContext = {},
    useRecharge = this.energyRules[kind].useRecharge) {
    const old = unit.energy
    const gain = gainEnergy(amount, unit.attributes, useRecharge)
    unit.energy = clamp(unit.energy + gain, 0, unit.energyCap)
    if (unit.energy !== old) {
      if (kind === 'effect' && source.team !== unit.team && unit.energy < old) {
        const refund = this.passiveRuleCooldowns.available(unit, 'energyLossRefund', this.elapsed)
        if (refund) {
          const { delay, cap, fraction, cooldown } = refund.rule
          this.passiveRuleCooldowns.use(unit, 'energyLossRefund', this.elapsed, cooldown)
          this.pendingEnergyRefunds.push({ unit, dueAt: this.elapsed + delay,
            amount: Math.min(cap, (old - unit.energy) * fraction),
            context: { skillId: refund.passive.id, sourceKind: refund.passive.source ?? 'passive' } })
        }
      }
      this.emit({ type: 'energy', sourceId: source.id, targetId: unit.id, skillId: context.skillId, effectSource: effectOrigin(context), amount: unit.energy - old,
        energyCalculation: { source: kind, base: amount, rechargeMultiplier: amount > 0 && useRecharge ? unit.attributes.energyRecharge : 1,
          capacity: unit.energyCap } })
    }
  }

  private living(team: Team) {
    return this.units.filter(unit => unit.alive && unit.team === team)
  }

  private stunned(unit: BattleUnit) {
    return unit.statuses.some(status => this.statuses[status.id]?.stun)
  }

  private collectModifiers(unit: BattleUnitConfig | BattleUnit): Modifier[] {
    const statuses = 'statuses' in unit ? unit.statuses : []
    return [
      ...(unit.modifiers ?? []),
      ...(unit.passives ?? []).flatMap(passive => (passive.modifiers ?? []).map(modifier => ({
        ...modifier, source: modifier.source ?? { type: 'passive', id: passive.id, label: passive.name },
      }))),
      ...statuses.flatMap(status => {
        const config = this.statuses[status.id]
        return (config?.modifiers ?? []).map(modifier => ({
          ...modifier, value: modifier.mode === 'multiply' ? modifier.value ** status.layers : modifier.value * status.layers,
          source: { type: 'status' as const, id: status.sourceId, label: config.name },
        }))
      }),
    ]
  }

  private refreshAttributes(unit: BattleUnit, effectSource?: DamageSource) {
    const previous = unit.attributes.maxHp
    const previousOpeningEnergy = unit.attributes.initialEnergy
    unit.attributes = resolveStats(unit.stats, this.collectModifiers(unit), unit.ignoreStatCaps)
    unit.attributes.initialEnergy = clamp(unit.attributes.initialEnergy, 0, unit.energyCap)
    if (this.starting) {
      const change = unit.attributes.initialEnergy - previousOpeningEnergy
      unit.energy = clamp(unit.energy + change, 0, unit.energyCap)
    }
    if (previous !== unit.attributes.maxHp && unit.alive) {
      const hp = unit.hp
      unit.hp = Math.min(hp, unit.attributes.maxHp)
      this.emit({ type: 'hpChanged', sourceId: unit.id, targetId: unit.id, effectSource, amount: unit.hp - hp })
    }
  }

  private applyStatus(source: BattleUnit, target: BattleUnit, effect: StatusEffect, context: EffectContext) {
    const definition = this.statuses[effect.status]
    if (!definition) {
      this.logDebug(`Unknown status: ${effect.status}`)
      return
    }
    // Keep periodic effect repetitions finite even when custom combat data bypasses content validation.
    const max = clamp(Math.floor(definition.maxStacks ?? 1) || 1, 1, COMBAT_RULES.maxChainEvents)
    const layers = Math.max(0, Math.min(max, Math.floor(effect.layers ?? 1)))
    if (!layers) return
    const hostile = target.team !== source.team
    const base = effect.chance ?? 1
    const ignoresResistance = effect.guaranteed || effect.ignoreResistance
    const immune = target.statusImmunities?.includes(definition.id)
      || this.hasStatusRule(target, config => config.statusImmunities?.includes(definition.id))
    const chance = hostile ? statusChance(source.attributes, target.attributes, effect)
      : effect.guaranteed ? 1 : clamp(base, 0, 1)
    const outcome = immune ? 'immune' : chance <= 0 || (chance < 1 && this.rng.next() >= chance) ? 'missed' : 'applied'
    const statusCalculation = {
      base, chance, outcome,
      hitBonus: hostile && !effect.guaranteed ? source.attributes.effectHit : 0,
      resistance: hostile && !ignoresResistance ? target.attributes.effectResistance : 0,
    } satisfies NonNullable<BattleEvent['statusCalculation']>
    const effectSource = effectOrigin(context)
    const statusEvent = { sourceId: source.id, targetId: target.id, skillId: context.skillId, effectSource, statusId: definition.id, statusCalculation }
    if (outcome !== 'applied') {
      this.emit({ type: 'statusResisted', ...statusEvent })
      return
    }
    if (hostile && definition.tags?.includes('harmful') && this.isCleansable(definition)) {
      const ward = target.statuses.find(status => this.statuses[status.id]?.preventCleansableHarmful)
      if (ward) {
        this.removeStatus(target, ward)
        this.emit({ type: 'statusResisted', ...statusEvent,
          statusCalculation: { ...statusCalculation, outcome: 'immune' }, detail: '护持抵挡' })
        return
      }
    }

    const inheritedSource = context.inheritedSource ?? context.sourceKind
    const matching = target.statuses.filter(status => status.id === definition.id)
    const independent = definition.stacking === 'independent'
    const existing = matching[0]
    const remaining = max - matching.reduce((sum, status) => sum + status.layers, 0)
    const duration = definition.duration ?? Infinity
    if (existing && (!independent || remaining <= 0)) {
      if (!independent) {
        existing.layers = definition.stacking === 'replace' ? layers : Math.min(max, existing.layers + layers)
        existing.sourceId = source.id
        existing.inheritedSource = inheritedSource
      }
      switch (definition.refresh ?? 'reset') {
        case 'reset': existing.expiresAt = this.elapsed + duration; break
        case 'extend': existing.expiresAt += duration; break
        case 'keep': break
      }
    } else {
      target.statuses.push({
        id: definition.id, sourceId: source.id, layers: independent ? Math.min(layers, remaining) : layers, inheritedSource,
        expiresAt: this.elapsed + duration,
        nextTick: definition.period ? this.elapsed + Math.max(COMBAT_RULES.tickSeconds, definition.period.every) : undefined,
      })
    }
    this.refreshAttributes(target, effectSource)
    this.emit({ type: 'statusAdded', ...statusEvent, amount: layers })
  }

  private updateStatuses(unit: BattleUnit) {
    for (const status of [...unit.statuses]) {
      if (!unit.alive || !unit.statuses.includes(status)) continue
      const definition = this.statuses[status.id]
      const source = this.byId.get(status.sourceId)
      this.resetChain()
      const ends = (definition.endsWhen === 'sourceDies' && !source?.alive)
        || (definition.endsWhen === 'fullHp' && unit.hp >= unit.attributes.maxHp)
      if (!ends && source && definition.period && definition.period.every > 0 && status.nextTick !== undefined) {
        while (unit.alive && unit.statuses.includes(status) && status.nextTick <= Math.min(status.expiresAt, this.elapsed) + EPSILON) {
          status.nextTick += Math.max(COMBAT_RULES.tickSeconds, definition.period.every)
          const layers = status.layers
          for (let layer = 0; layer < layers && unit.alive; layer++) {
            this.applyEffects(definition.period.effects, source, unit, {
              skillId: status.id, sourceKind: 'periodic', inheritedSource: status.inheritedSource,
            })
          }
        }
      }
      if (unit.statuses.includes(status) && (ends || status.expiresAt <= this.elapsed + EPSILON)) this.removeStatus(unit, status)
    }
  }

  private removeStatus(target: BattleUnit, status: ActiveStatus, context: EffectContext = {}, sourceId = status.sourceId) {
    target.statuses.splice(target.statuses.indexOf(status), 1)
    const effectSource = effectOrigin(context) ?? equipmentEffectSource(status.inheritedSource)
    this.refreshAttributes(target, effectSource)
    this.emit({ type: 'statusRemoved', sourceId, targetId: target.id, skillId: context.skillId, effectSource, statusId: status.id, amount: status.layers })
  }

  private isCleansable(status: StatusDefinition | undefined) {
    return status?.cleansable ?? status?.tags?.includes('debuff') ?? false
  }

  private cleanse(source: BattleUnit, target: BattleUnit, effect: Extract<Effect, { type: 'cleanse' }>, context: EffectContext) {
    const matches = target.statuses.filter(status => {
      const config = this.statuses[status.id]
      return this.isCleansable(config) && (!effect.tags || effect.tags.some(tag => config.tags?.includes(tag)))
    })
    for (const status of matches.slice(0, effect.count ?? matches.length)) {
      if (!target.statuses.includes(status)) continue
      if (context.sourceKind === 'skill' && source.team === target.team &&
        this.statuses[status.id]?.tags?.includes('harmful') && this.byId.get(status.sourceId)?.team !== target.team) {
        context.action?.cleansedAllies.add(target)
      }
      this.removeStatus(target, status, context, source.id)
    }
  }

  private applyCleanseWard(source: BattleUnit, context: EffectContext) {
    const { action } = context
    if (!action?.cleansedAllies.size || !source.alive) return
    const ward = this.passiveRuleCooldowns.available(source, 'cleanseWard', this.elapsed, action)
    if (!ward) return
    const target = [...action.cleansedAllies].filter(ally => ally.alive)
      .sort((a, b) => a.hp / a.attributes.maxHp - b.hp / b.attributes.maxHp)[0]
    if (!target) return
    this.passiveRuleCooldowns.use(source, 'cleanseWard', this.elapsed, ward.rule.cooldown, action)
    this.applyStatus(source, target, { type: 'status', status: ward.rule.status, guaranteed: true },
      { skillId: ward.passive.id, sourceKind: ward.passive.source ?? 'passive' })
  }

  private consumeStatus(target: BattleUnit, id: string, layers: number, context: EffectContext) {
    let remaining = Math.max(0, layers)
    for (const status of target.statuses.filter(active => active.id === id)) {
      if (!remaining) return
      if (!target.statuses.includes(status)) continue
      if (status.layers <= remaining) {
        remaining -= status.layers
        this.removeStatus(target, status, context)
      } else {
        status.layers -= remaining
        const effectSource = effectOrigin(context)
        this.refreshAttributes(target, effectSource)
        this.emit({ type: 'statusRemoved', sourceId: status.sourceId, targetId: target.id, skillId: context.skillId, effectSource, statusId: id, amount: remaining })
        return
      }
    }
  }

  private resetChain() {
    this.chainEvents = 0
    this.chainEffects = 0
    this.chainWarned = false
  }

  private logDebug(detail: string) {
    this.events.push({ seq: this.events.length, time: this.elapsed, type: 'debug', detail })
  }

  private warnChain() {
    if (this.chainWarned) return
    this.chainWarned = true
    this.logDebug('Reaction chain limit reached')
  }

  private emit(input: EventInput) {
    const event = { ...input, seq: this.events.length, time: this.elapsed }
    this.events.push(event)
    if (event.type === 'finish' || event.type === 'debug') return
    if (this.eventDepth >= COMBAT_RULES.maxReactionDepth || this.chainEvents >= COMBAT_RULES.maxChainEvents) {
      this.warnChain()
      return
    }
    this.chainEvents++
    this.eventDepth++
    try {
      this.react(event)
    } finally {
      this.eventDepth--
    }
  }

  private react(event: BattleEvent) {
    for (const unit of this.units) {
      if (!unit.alive && !(event.type === 'death' && event.targetId === unit.id)) continue
      for (const passive of unit.passives ?? []) {
        this.reactWith(unit, unit, passive.id, passive.reactions ?? [], event, passive.source)
      }
      for (const status of [...unit.statuses]) {
        if (unit.statuses.includes(status)) this.reactWith(unit, status, status.id, this.statuses[status.id].reactions ?? [], event,
          equipmentEffectSource(status.inheritedSource))
      }
    }
  }

  private matchesReaction(owner: BattleUnit, match: CombatReaction['match'], event: BattleEvent) {
    if (!match) return true
    const status = event.statusId ? this.statuses[event.statusId] : undefined
    const hasTeam = (id: string | undefined, team: Team) => {
      const actual = id && this.byId.get(id)?.team
      return !!actual && (team === 'ally' ? actual === owner.team : actual !== owner.team)
    }
    return (match.source === undefined || match.source === event.effectSource)
      && (match.damageType === undefined || match.damageType === event.calculation?.damageType)
      && (match.blocked === undefined || match.blocked === event.calculation?.blocked)
      && (!match.positiveAmount || (event.amount ?? 0) > 0)
      && (match.statusTag === undefined || status?.tags?.includes(match.statusTag))
      && (match.cleansable === undefined || (!!status && match.cleansable === this.isCleansable(status)))
      && (match.sourceTeam === undefined || hasTeam(event.sourceId, match.sourceTeam))
      && (match.targetTeam === undefined || hasTeam(event.targetId, match.targetTeam))
  }

  private reactWith(owner: BattleUnit, instance: BattleUnit | ActiveStatus, id: string, reactions: CombatReaction[], event: BattleEvent,
    equipmentSource: PassiveDefinition['source']) {
    const equipmentOrigin = equipmentEffectSource(event.effectSource)
    if (equipmentSource && equipmentOrigin) return
    for (const reaction of reactions) {
      if (reaction.event !== event.type) continue
      const scope = reaction.when ?? (event.type === 'start' ? 'any' : 'either')
      if (scope === 'source' && event.sourceId !== owner.id) continue
      if (scope === 'target' && event.targetId !== owner.id) continue
      if (scope === 'either' && event.sourceId !== owner.id && event.targetId !== owner.id) continue
      if (!this.matchesReaction(owner, reaction.match, event)) continue
      const cooldowns = this.reactionCooldown.get(instance)
      if ((cooldowns?.get(reaction) ?? 0) > this.elapsed + EPSILON) continue
      const used = this.reactionUses.get(owner)
      const uses = used?.get(reaction) ?? 0
      if (reaction.limit !== undefined && uses >= reaction.limit) continue
      const target = reaction.target === 'eventSource' ? this.byId.get(event.sourceId ?? '')
        : reaction.target === 'eventTarget' ? this.byId.get(event.targetId ?? '') : owner
      if (!target) continue
      // Check eligibility before spending this owner's once-per-battle reaction.
      if (reaction.effects[0]?.type === 'revive') {
        if (event.type !== 'death' || target.id !== event.targetId || !this.canRevive(owner, target)) continue
      } else if (!target.alive) continue
      if (!meetsConditions(reaction.conditions, owner, this.living(owner.team), target)) continue
      if (reaction.cooldown) {
        const activeCooldowns = cooldowns ?? new Map<CombatReaction, number>()
        activeCooldowns.set(reaction, this.elapsed + reaction.cooldown)
        this.reactionCooldown.set(instance, activeCooldowns)
      }
      if (reaction.limit !== undefined) {
        const counters = used ?? new Map<CombatReaction, number>()
        counters.set(reaction, uses + 1)
        this.reactionUses.set(owner, counters)
      }
      this.applyEffects(reaction.effects, owner, target, { skillId: id,
        sourceKind: equipmentOrigin ?? equipmentSource ?? 'passive' })
    }
  }

  private finishIfNeeded() {
    const alliesAlive = this.units.some(unit => unit.alive && unit.team === 'ally')
    const enemiesAlive = this.units.some(unit => unit.alive && unit.team === 'enemy')
    const outcome = !alliesAlive ? 'defeat' : !enemiesAlive ? 'victory' : this.elapsed + EPSILON >= this.timeLimit ? 'timeout' : undefined
    if (!outcome || this.result) return
    this.result = {
      outcome, elapsed: Math.min(this.elapsed, this.timeLimit), seed: this.seed,
      units: this.units.map(unit => ({ id: unit.id, name: unit.name, team: unit.team, metrics: { ...unit.metrics } })),
    }
    for (const mark of this.focusMarks.values()) this.removeFocusMark(mark, 'finish')
    for (const [unit, charges] of this.arcaneCharges) this.clearArcaneCharges(unit, charges)
    for (const unit of this.units) {
      const momentum = unit.passives?.find(passive => passive.rules?.hitMomentum)?.rules?.hitMomentum
      if (momentum) this.consumeStatus(unit, momentum.status, Infinity, { sourceKind: 'passive' })
      const guard = unit.passives?.find(passive => passive.rules?.bridgeGuard)?.rules?.bridgeGuard
      if (guard) {
        this.consumeStatus(unit, guard.stance, Infinity, { sourceKind: 'passive' })
        this.consumeStatus(unit, guard.posture, Infinity, { sourceKind: 'passive' })
      }
    }
    this.emit({ type: 'finish', detail: outcome })
  }
}
