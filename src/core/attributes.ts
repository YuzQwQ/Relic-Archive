import type {
  BaseStats, DamageCalculation, DamageSource, Effect, EnergyRule, EnergySource, Falloff,
  HealingCalculation, Modifier, ScaledAmount, ShieldCalculation, SkillDefinition, Stats,
} from './types'

export const COMBAT_RULES = {
  tickSeconds: 0.05,
  defenseScale: 100,
  maxEnergy: 100,
  maxReactionDepth: 12,
  maxChainEvents: 150,
  maxEffectHits: 128,
} as const

export const DEFAULT_ENERGY_RULES: Readonly<Record<EnergySource, EnergyRule>> = {
  natural: { amount: 3, useRecharge: true },
  attack: { amount: 5, useRecharge: true },
  hit: { amount: 2, useRecharge: true },
  effect: { amount: 0, useRecharge: true },
}

interface StatDefinition {
  label: string
  unit: 'number' | 'percent' | 'rate'
  default: number
  min?: number
  max?: number
  /** Explicitly configured units can exceed the ordinary max up to this limit. */
  hardMax?: number
}

export const STAT_DEFINITIONS: Readonly<Record<keyof Stats, StatDefinition>> = {
  maxHp: { label: '生命上限', unit: 'number', default: 1, min: 1 },
  attack: { label: '攻击力', unit: 'number', default: 0, min: 0 },
  defense: { label: '物理防御', unit: 'number', default: 0, min: 0 },
  resistance: { label: '魔法抗性', unit: 'number', default: 0, min: 0 },
  attackSpeed: { label: '攻击速度', unit: 'rate', default: 1, min: 0.05, max: 10 },
  critRate: { label: '暴击率', unit: 'percent', default: 0.05, min: 0, max: 1 },
  critDamage: { label: '暴击伤害', unit: 'percent', default: 1.5, min: 1 },
  physicalPenetration: { label: '物理穿透', unit: 'percent', default: 0, min: 0, max: 1 },
  magicPenetration: { label: '魔法穿透', unit: 'percent', default: 0, min: 0, max: 1 },
  normalDamageBonus: { label: '普攻增伤', unit: 'percent', default: 0 },
  skillDamageBonus: { label: '技能增伤', unit: 'percent', default: 0 },
  physicalDamageBonus: { label: '物理增伤', unit: 'percent', default: 0 },
  magicDamageBonus: { label: '魔法增伤', unit: 'percent', default: 0 },
  damageBonus: { label: '全伤害增幅', unit: 'percent', default: 0 },
  lifeSteal: { label: '吸血', unit: 'percent', default: 0, min: 0 },
  damageReduction: { label: '伤害减免', unit: 'percent', default: 0, min: -1, max: 0.90, hardMax: 1 },
  dodgeRate: { label: '闪避率', unit: 'percent', default: 0, min: 0, max: 1 },
  blockRate: { label: '格挡率', unit: 'percent', default: 0, min: 0, max: 1 },
  blockStrength: { label: '格挡强度', unit: 'percent', default: 0.30, min: 0, max: 0.90, hardMax: 1 },
  critResistance: { label: '暴击抵抗', unit: 'percent', default: 0, min: 0, max: 1 },
  hpRegen: { label: '生命恢复', unit: 'rate', default: 0, min: 0 },
  healingReceivedBonus: { label: '受治疗增幅', unit: 'percent', default: 0 },
  energyRecharge: { label: '能量恢复效率', unit: 'percent', default: 1, min: 0 },
  initialEnergy: { label: '初始能量', unit: 'number', default: 0, min: 0 },
  healingBonus: { label: '治疗增幅', unit: 'percent', default: 0 },
  shieldBonus: { label: '护盾强度', unit: 'percent', default: 0 },
  effectHit: { label: '效果命中', unit: 'percent', default: 0 },
  effectResistance: { label: '效果抵抗', unit: 'percent', default: 0, min: 0, max: 1 },
}

export const STAT_KEYS: readonly (keyof Stats)[] = Object.keys(STAT_DEFINITIONS) as (keyof Stats)[]
export const BASE_STAT_KEYS = ['maxHp', 'attack', 'defense', 'resistance', 'attackSpeed'] as const

export function isStatKey(key: unknown): key is keyof Stats {
  return typeof key === 'string' && Object.hasOwn(STAT_DEFINITIONS, key)
}

export interface StatBreakdown {
  base: number
  flat: number
  percent: number
  multiplier: number
  value: number
  modifiers: Modifier[]
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function resolveStatBreakdown(
  baseStats: BaseStats, modifiers: Modifier[] = [], ignoreCaps: readonly (keyof Stats)[] = [],
): Record<keyof Stats, StatBreakdown> {
  return Object.fromEntries(STAT_KEYS.map(stat => {
    const definition = STAT_DEFINITIONS[stat]
    const configured = baseStats[stat]
    const base = configured !== undefined && Number.isFinite(configured) ? configured : definition.default
    const sources = modifiers.filter(modifier => modifier.stat === stat && Number.isFinite(modifier.value))
    let flat = 0
    let percent = 0
    let multiplier = 1
    for (const modifier of sources) {
      switch (modifier.mode) {
        case 'flat': flat += modifier.value; break
        case 'percent': percent += modifier.value; break
        case 'multiply': multiplier *= modifier.value; break
      }
    }
    const max = (ignoreCaps.includes(stat) ? definition.hardMax ?? definition.max : definition.max) ?? Number.MAX_VALUE
    const raw = (base + flat) * (1 + percent) * multiplier
    const value = clamp(Number.isNaN(raw) ? base : raw, definition.min ?? -Number.MAX_VALUE, max)
    return [stat, { base, flat, percent, multiplier, value, modifiers: sources }]
  })) as Record<keyof Stats, StatBreakdown>
}

export function resolveStats(base: BaseStats, modifiers: Modifier[] = [], ignoreCaps: readonly (keyof Stats)[] = []): Stats {
  const breakdown = resolveStatBreakdown(base, modifiers, ignoreCaps)
  const stats = {} as Stats
  for (const stat of STAT_KEYS) stats[stat] = breakdown[stat].value
  return stats
}

export function skillEnergyCapacity(skill?: Pick<SkillDefinition, 'energy' | 'energyCap'>) {
  const cost = skill?.energy ?? COMBAT_RULES.maxEnergy
  return Math.max(cost, skill?.energyCap ?? cost)
}

export function falloffMultiplier(config: Falloff | undefined, index: number): number {
  if (!config) return 1
  switch (config.mode) {
    case 'list': return Math.max(0, config.values[index] ?? config.values.at(-1) ?? 1)
    case 'fixed': return Math.max(0, 1 - index * config.step)
    case 'multiply': return Math.max(0, config.factor ** index)
  }
}

type Damage = Extract<Effect, { type: 'damage' }>
type Heal = Extract<Effect, { type: 'heal' }>
type Shield = Extract<Effect, { type: 'shield' }>
type Status = Extract<Effect, { type: 'status' }>

function nonnegativeAmount(amount: number) {
  return Number.isNaN(amount) ? 0 : clamp(amount, 0, Number.MAX_VALUE)
}

export interface SkillSnapshot { stats: Stats; layers: number }

function baseAmount(stats: Stats, effect: ScaledAmount, defaultScale: number, layers = 0) {
  const scaled = effect.terms
    ? effect.terms.reduce((sum, { stat, scale, perStack }) => sum + stats[stat] * (scale + (perStack ?? 0) * layers), 0)
    : stats.attack * (effect.scale ?? defaultScale)
  return nonnegativeAmount(scaled + (effect.flat ?? 0))
}

function positiveMultiplier(bonus: number) {
  return nonnegativeAmount(1 + bonus)
}

function succeeds(chance: number, random: () => number) {
  return chance >= 1 || (chance > 0 && random() < chance)
}

function isDirect(source: DamageSource) {
  return source === 'normal' || source === 'skill'
}

export function allowsLifeSteal(effect: Damage, source: DamageSource) {
  return effect.canLifeSteal ?? (isDirect(source) && (effect.damageType ?? 'physical') !== 'true')
}

export function damageRoll(
  source: Stats, target: Stats, effect: Damage, falloff: number, random: () => number,
  options: { source?: DamageSource; inheritedSource?: DamageSource; immune?: boolean; snapshot?: SkillSnapshot; conditionalDamageBonus?: number } = {},
) {
  const damageSource = effect.source ?? options.source ?? 'normal'
  const damageType = effect.damageType ?? 'physical'
  const direct = isDirect(damageSource)
  const conventional = damageType !== 'true'
  const baseStats = options.snapshot?.stats ?? source
  const base = baseAmount(baseStats, effect, 1, options.snapshot?.layers)
  const viable = base > 0 && falloff > 0
  const immune = viable && options.immune && !effect.ignoreImmunity
  const dodgeChance = (effect.canDodge ?? (damageSource === 'normal' && conventional)) ? target.dodgeRate : 0
  const dodged = viable && !immune && succeeds(dodgeChance, random)
  const outcome = immune ? 'immune' : dodged ? 'dodged' : 'hit'
  const canHit = viable && outcome === 'hit'
  const critChance = (effect.canCrit ?? (conventional && direct)) ? clamp(source.critRate - target.critResistance, 0, 1) : 0
  const critical = canHit && succeeds(critChance, random)
  const criticalMultiplier = critical ? source.critDamage : 1
  const bonusSource = damageSource === 'periodic' && effect.inheritSourceBonus ? options.inheritedSource : damageSource
  const sourceBonus = bonusSource === 'normal' ? source.normalDamageBonus : bonusSource === 'skill' ? source.skillDamageBonus : 0
  const typeBonus = damageType === 'physical' ? source.physicalDamageBonus : damageType === 'magic' ? source.magicDamageBonus : 0
  const conditionalDamageBonus = options.conditionalDamageBonus ?? 0
  const damageMultiplier = positiveMultiplier(source.damageBonus + sourceBonus + typeBonus + conditionalDamageBonus)
  const defense = damageType === 'physical' ? target.defense * (1 - source.physicalPenetration)
    : damageType === 'magic' ? target.resistance * (1 - source.magicPenetration) : 0
  const defenseMultiplier = COMBAT_RULES.defenseScale / (COMBAT_RULES.defenseScale + defense)
  const blockChance = (effect.canBlock ?? (direct && conventional)) ? target.blockRate : 0
  const blocked = canHit && succeeds(blockChance, random)
  const blockMultiplier = blocked ? 1 - target.blockStrength : 1
  const reductionMultiplier = 1 - target.damageReduction
  const specialMultiplier = nonnegativeAmount(effect.specialMultiplier ?? 1)
  const amount = canHit ? nonnegativeAmount((base * falloff) * damageMultiplier * criticalMultiplier * defenseMultiplier
    * blockMultiplier * reductionMultiplier * specialMultiplier) : 0
  const calculation: DamageCalculation = {
    attack: baseStats.attack, base, defense, criticalMultiplier, damageMultiplier, falloff, absorbed: 0,
    damageType, damageSource, outcome, critChance, dodgeChance, blockChance, blockMultiplier, defenseMultiplier,
    reductionMultiplier, specialMultiplier, blocked,
    ...(conditionalDamageBonus && { conditionalDamageBonus }),
  }
  return { amount, critical, calculation }
}

export function healRoll(source: Stats, target: Stats, effect: Heal, random: () => number, conditionalMultiplier = 1) {
  const base = baseAmount(source, effect, 0) * conditionalMultiplier
  const healingMultiplier = (effect.applyHealingBonus ?? true) ? positiveMultiplier(source.healingBonus) : 1
  const receivedMultiplier = (effect.applyReceivedHealingBonus ?? true) ? positiveMultiplier(target.healingReceivedBonus) : 1
  const critChance = effect.canCrit ? source.critRate : 0
  const critical = base > 0 && succeeds(critChance, random)
  const criticalMultiplier = critical ? source.critDamage : 1
  const amount = nonnegativeAmount(base * healingMultiplier * receivedMultiplier * criticalMultiplier)
  const calculation: HealingCalculation = { base, healingMultiplier, receivedMultiplier, critChance, criticalMultiplier, total: amount, overhealing: 0,
    ...(conditionalMultiplier !== 1 && { conditionalMultiplier }) }
  return { amount, critical, calculation }
}

export function shieldRoll(source: Stats, effect: Shield, random: () => number, falloff = 1, snapshot?: SkillSnapshot, conditionalMultiplier = 1) {
  const base = baseAmount(snapshot?.stats ?? source, effect, 0, snapshot?.layers) * falloff * conditionalMultiplier
  const shieldMultiplier = positiveMultiplier(source.shieldBonus)
  const critChance = effect.canCrit ? source.critRate : 0
  const critical = base > 0 && succeeds(critChance, random)
  const criticalMultiplier = critical ? source.critDamage : 1
  const amount = nonnegativeAmount(base * shieldMultiplier * criticalMultiplier)
  const calculation: ShieldCalculation = { base, shieldMultiplier, critChance, criticalMultiplier, total: amount,
    ...(conditionalMultiplier !== 1 && { conditionalMultiplier }) }
  return { amount, critical, calculation }
}

export function statusChance(source: Stats, target: Stats, effect: Status) {
  if (effect.guaranteed) return 1
  const base = clamp(effect.chance ?? 1, 0, 1)
  const resistanceMultiplier = effect.ignoreResistance ? 1 : 1 - target.effectResistance
  return clamp(base * positiveMultiplier(source.effectHit) * resistanceMultiplier, 0, 1)
}

export function gainEnergy(amount: number, stats: Stats, useRecharge: boolean) {
  return amount > 0 && useRecharge ? nonnegativeAmount(amount * stats.energyRecharge) : amount
}
