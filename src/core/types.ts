export type Team = 'ally' | 'enemy'
export type GridIndex = 0 | 1 | 2

export interface Cell {
  lane: GridIndex
  depth: GridIndex
}

export interface Footprint {
  lanes: 1 | 2 | 3
  depths: 1 | 2 | 3
}

export interface Stats {
  maxHp: number
  attack: number
  defense: number
  resistance: number
  attackSpeed: number
  critRate: number
  critDamage: number
  physicalPenetration: number
  magicPenetration: number
  normalDamageBonus: number
  skillDamageBonus: number
  physicalDamageBonus: number
  magicDamageBonus: number
  damageBonus: number
  lifeSteal: number
  damageReduction: number
  dodgeRate: number
  blockRate: number
  blockStrength: number
  critResistance: number
  hpRegen: number
  healingReceivedBonus: number
  energyRecharge: number
  initialEnergy: number
  healingBonus: number
  shieldBonus: number
  effectHit: number
  effectResistance: number
}

export type BaseStats = Pick<Stats, 'maxHp' | 'attack' | 'defense'> & Partial<Stats>

export interface ModifierSource {
  type: 'growth' | 'equipment' | 'set' | 'passive' | 'status' | 'weapon'
  id: string
  label: string
}

export interface Modifier {
  stat: keyof Stats
  mode: 'flat' | 'percent' | 'multiply'
  value: number
  source?: ModifierSource
}

export type TargetRule = 'sameLaneFront' | 'sameLaneBack' | 'adjacentLaneFronts' | 'nearest' | 'farthest' | 'front' | 'middle' | 'back'
  | 'lowestHp' | 'lowestHpRatio' | 'highestAttack' | 'highestEnergy' | 'random' | 'self' | 'mostTargets' | 'mostPopulatedLane'

export type AreaShape = 'single' | 'lane' | 'depth' | 'cross' | 'x' | 'square2' | 'adjacent' | 'surrounding' | 'all'
  | 'adjacentLanes' | 'laneBehind'

export interface AreaConfig {
  shape: AreaShape
  center?: 'target' | 'caster' | 'cell'
  cell?: Cell
  /** Set to true to hit a large unit once for each occupied cell in the area. */
  hitPerCell?: boolean
  maxTargets?: number
}

export type Falloff = { mode: 'list'; values: number[] }
  | { mode: 'fixed'; step: number }
  | { mode: 'multiply'; factor: number }

export type CombatVisual = 'attack' | 'heal' | 'shield' | 'buff' | 'debuff' | 'magic'

export type DamageType = 'physical' | 'magic' | 'true'
export type DamageSource = 'normal' | 'skill' | 'passive' | 'accessory' | 'weapon' | 'set' | 'periodic' | 'reflect' | 'special'
export type EnergySource = 'attack' | 'hit' | 'natural' | 'effect'

export interface EnergyRule {
  amount: number
  useRecharge: boolean
}

export interface ScaledAmount {
  /** Without terms, scale is a multiplier of attack. Terms replace that multiplier. */
  scale?: number
  flat?: number
  terms?: { stat: keyof Stats; scale: number; perStack?: number }[]
}

export type Effect =
  | { type: 'revive'; hpRatio: number }
  | (ScaledAmount & {
      type: 'damage'
      damageType?: DamageType
      source?: DamageSource
      canCrit?: boolean
      canDodge?: boolean
      canBlock?: boolean
      canLifeSteal?: boolean
      lifeStealUsesHealingBonus?: boolean
      /** Restore this fraction of the primary target's actual HP loss to the caster. */
      healFromDamage?: number
      ignoreImmunity?: boolean
      inheritSourceBonus?: boolean
      specialMultiplier?: number
      hits?: number
      interval?: number
      falloff?: Falloff
    })
  | (ScaledAmount & {
      type: 'heal'
      canCrit?: boolean
      applyHealingBonus?: boolean
      applyReceivedHealingBonus?: boolean
    })
  | (ScaledAmount & {
      type: 'shield'
      canCrit?: boolean
      duration?: number
      stacking?: 'stack' | 'replace' | 'strongest'
      group?: string
      groupScope?: 'caster'
      falloff?: Falloff
      onBreak?: Effect[]
    })
  | { type: 'status'; status: string; layers?: number; chance?: number; ignoreResistance?: boolean; guaranteed?: boolean }
  | { type: 'cleanse'; tags?: string[]; count?: number }
  | { type: 'energy'; amount: number; useRecharge?: boolean }
  | { type: 'consume'; status: string; layers?: number }
  | { type: 'custom'; id: string; params?: unknown }

export type Condition =
  | { type: 'casterHpBelow' | 'allyHpBelow' | 'targetHpBelow' | 'sameLaneAllyHpBelow'; ratio: number; inclusive?: boolean }
  | { type: 'targetInSameLane'; excludeCaster?: boolean }
  | { type: 'casterStatus' | 'targetStatus'; status: string; layers?: number }
  | { type: 'targetDepth'; depth: GridIndex }

export interface SkillDefinition {
  id: string
  name: string
  description: string
  icon: string
  type: 'attack' | 'active' | 'passive'
  energy?: number
  energyCap?: number
  conditions?: Condition[]
  positions?: GridIndex[]
  target: 'ally' | 'enemy' | 'self'
  rule: TargetRule
  /** False when the skill must always use its automatic target selection. */
  allowManualAim?: boolean
  /** Prefer legal targets carrying this status before applying the target rule. */
  preferTargetStatus?: string
  /** Same-lane front and back fall back to nearest and farthest respectively. */
  fallback?: Exclude<TargetRule, 'sameLaneFront' | 'sameLaneBack' | 'adjacentLaneFronts' | 'self' | 'mostTargets'> | 'none'
  /** Spend all layers after a legal active cast is selected, snapshotting the scaled terms. */
  spendStatus?: string
  hpCost?: { fraction: number; minHp: number }
  /** Explicitly identifies a lane attack whose first damage packet can be intercepted. */
  interceptable?: boolean
  autoNeedsInterception?: boolean
  area?: AreaConfig
  /** A scheduled skill commits its target area this many seconds before resolving. */
  telegraph?: number
  /** A second skill resolves in the same area, without selecting fresh targets. */
  followUp?: { skill: string; after: number }
  effects: Effect[]
  selfEffects?: Effect[]
  visual?: CombatVisual
}

export interface StatusDefinition {
  id: string
  name: string
  icon?: string
  duration: number | null
  maxStacks?: number
  stacking?: 'add' | 'replace' | 'independent'
  refresh?: 'reset' | 'keep' | 'extend'
  modifiers?: Modifier[]
  period?: { every: number; effects: Effect[] }
  reactions?: CombatReaction[]
  tags?: string[]
  cleansable?: boolean
  stun?: boolean
  damageImmunities?: DamageType[]
  statusImmunities?: string[]
  /** Consumed by the next hostile cleansable harmful status that would be applied. */
  preventCleansableHarmful?: boolean
  /** Fraction removed from the next successful hostile direct hit. */
  firstDirectHitReduction?: number
  share?: { fraction: number; recipient: 'source' | 'nearestAlly' }
  endsWhen?: 'sourceDies' | 'fullHp'
}

export type EventType = 'start' | 'attackBefore' | 'attackAfter' | 'skillBefore' | 'skillAfter'
  | 'damage' | 'damaged' | 'crit' | 'heal' | 'overheal' | 'hpRegen' | 'shield' | 'kill' | 'death' | 'revive'
  | 'damageAvoided' | 'shieldExpired' | 'hpCost' | 'intercept'
  | 'focusMarkApplied' | 'focusMarkRefreshed' | 'focusMarkResponded' | 'focusMarkRemoved' | 'focusFollowUp' | 'arcaneChargeOverflow'
  | 'statusAdded' | 'statusRemoved' | 'statusResisted' | 'hpChanged' | 'energy' | 'finish' | 'debug'

export interface CombatReaction {
  event: EventType
  /** Scope of the event relative to the passive or active status owner. */
  when?: 'source' | 'target' | 'either' | 'any'
  cooldown?: number
  /** Maximum triggers for this reaction per owner per battle. */
  limit?: number
  match?: {
    source?: DamageSource
    damageType?: DamageType
    blocked?: boolean
    positiveAmount?: boolean
    statusTag?: string
    cleansable?: boolean
    /** Match teams relative to the reaction owner. */
    sourceTeam?: Team
    targetTeam?: Team
  }
  conditions?: Condition[]
  target?: 'self' | 'eventSource' | 'eventTarget'
  effects: Effect[]
}

export interface PassiveRules {
  areaDamageReduction?: { fraction: number; cooldown: number }
  extraShieldDamage?: { fraction: number; cap: number; cooldown: number }
  energyLossRefund?: { fraction: number; cap: number; delay: number; cooldown: number }
  cleanseWard?: { status: string; cooldown: number }
  blockEscort?: { fraction: number; duration: number; cooldown: number }
  fractureFocus?: { status: string; bonus: number; cooldown: number }
  magicFollowUp?: { minTargets: number; scale: number; cooldown: number }
  triageWard?: { hpBelow: number; status: string; cooldown: number }
  lowHpBarrier?: { hpAtMost: number; fraction: number; duration: number; cooldown: number }
  normalVolley?: { attacks: number; scale: number }
  magicRefund?: { amount: number; cooldown: number }
  rallyAlly?: { status: string; cooldown: number }
  hitMomentum?: { status: string; stacks: number; blockedStacks: number; cooldown: number }
  lowHpDirectDamage?: { hpAtMost: number; bonus: number }
  clearLaneDamage?: { bonus: number }
  arcaneCharges?: { status: string; attacksPerCharge: number }
  bridgeGuard?: { stance: string; posture: string; reduction: number }
  lowHpSupport?: { skills: readonly string[]; hpAtMost: number; bonus: number }
  focusMark?: { skills: readonly string[]; duration: number; requiredAllies: number; followUp: string }
}

export interface PassiveDefinition {
  id: string
  name: string
  description: string
  source?: Extract<DamageSource, 'accessory' | 'weapon' | 'set'>
  modifiers?: Modifier[]
  reactions?: CombatReaction[]
  rules?: PassiveRules
}

export interface BattleTrigger {
  skill: string
  /** Timestamp in seconds or health fraction. A threshold fires once. */
  when: { at: number; every?: number } | { hpBelow: number }
  pauseWhileStatus?: readonly string[]
}

export interface BattleTelegraph {
  sourceId: string
  skillId: string
  dueAt: number
  paused: boolean
  area: { team: Team; cells: Cell[] }
  targetId?: string
}

export interface FocusMarkView {
  sourceId: string
  targetId: string
  expiresAt: number
  responders: readonly string[]
  requiredAllies: number
}

export interface BattleUnitConfig {
  id: string
  name: string
  team: Team
  cell: Cell
  footprint?: Footprint
  sprite: string
  stats: BaseStats
  modifiers?: Modifier[]
  attack: string
  skill?: string
  skills?: string[]
  passives?: PassiveDefinition[]
  triggers?: BattleTrigger[]
  damageImmunities?: DamageType[]
  statusImmunities?: string[]
  ignoreStatCaps?: (keyof Stats)[]
  /** Set false for allied entities that are not deployed party members. */
  countsAsPartyMember?: boolean
}

export interface ActiveStatus {
  id: string
  sourceId: string
  layers: number
  expiresAt: number
  nextTick?: number
  inheritedSource?: DamageSource
}

export interface BattleMetrics {
  damage: number
  taken: number
  healing: number
  overhealing: number
}

export interface BattleUnit extends BattleUnitConfig {
  attributes: Stats
  hp: number
  energy: number
  energyCap: number
  shield: number
  statuses: ActiveStatus[]
  alive: boolean
  metrics: BattleMetrics
}

export interface DamageCalculation {
  attack: number
  base: number
  defense: number
  criticalMultiplier: number
  damageMultiplier: number
  conditionalDamageBonus?: number
  falloff: number
  absorbed: number
  extraShieldDamage?: number
  shared?: number
  overkill?: number
  damageType: DamageType
  damageSource: DamageSource
  outcome: 'hit' | 'dodged' | 'immune'
  critChance: number
  dodgeChance: number
  blockChance: number
  blockMultiplier: number
  defenseMultiplier: number
  reductionMultiplier: number
  specialMultiplier: number
  blocked: boolean
}

export interface HealingCalculation {
  base: number
  conditionalMultiplier?: number
  healingMultiplier: number
  receivedMultiplier: number
  critChance: number
  criticalMultiplier: number
  total: number
  overhealing: number
}

export interface ShieldCalculation {
  base: number
  conditionalMultiplier?: number
  shieldMultiplier: number
  critChance: number
  criticalMultiplier: number
  total: number
}

export interface EnergyCalculation {
  source: EnergySource
  base: number
  rechargeMultiplier: number
  capacity: number
}

export interface StatusCalculation {
  base: number
  hitBonus: number
  resistance: number
  chance: number
  outcome: 'applied' | 'immune' | 'missed'
}

export interface BattleEvent {
  seq: number
  time: number
  type: EventType
  sourceId?: string
  targetId?: string
  skillId?: string
  effectSource?: DamageSource
  area?: { team: Team; cells: Cell[] }
  visual?: CombatVisual
  amount?: number
  critical?: boolean
  statusId?: string
  spentStatusLayers?: number
  detail?: string
  calculation?: DamageCalculation
  healingCalculation?: HealingCalculation
  shieldCalculation?: ShieldCalculation
  energyCalculation?: EnergyCalculation
  statusCalculation?: StatusCalculation
  hpCostCalculation?: { before: number; after: number; maxHp: number }
  recoveryKind?: 'damageConversion'
  interception?: { originalTargetId: string; attackerId: string; spentPosture: number }
  focusMark?: FocusMarkView
  responderId?: string
}

export interface BattleResult {
  outcome: 'victory' | 'defeat' | 'timeout'
  elapsed: number
  seed: number
  units: { id: string; name: string; team: Team; metrics: BattleMetrics }[]
}

export interface CustomEffectContext {
  source: Readonly<BattleUnit>
  target: Readonly<BattleUnit>
  elapsed: number
  random: () => number
  apply: (effect: Effect) => void
}

export type CustomEffect = (context: CustomEffectContext, params: unknown) => void

export interface BattleConfig {
  units: BattleUnitConfig[]
  skills: Record<string, SkillDefinition>
  statuses?: Record<string, StatusDefinition>
  timeLimit: number
  seed?: number
  autoSkills?: boolean
  customEffects?: Record<string, CustomEffect>
  energyRules?: Partial<Record<EnergySource, Partial<EnergyRule>>>
}
