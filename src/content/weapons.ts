import type { CombatReaction, Modifier, PassiveDefinition, Stats, StatusDefinition } from '../core/types'
import { equipmentRarities, type EquipmentRarity } from './equipment'
import { getReinforcedValue, upgradeGrowth } from './upgradeGrowth'

export const weaponTypes = {
  sword: { name: '单手剑' },
  greatsword: { name: '双手剑' },
  polearm: { name: '长柄武器' },
  ranged: { name: '射具' },
  catalyst: { name: '法器' },
} as const

export type WeaponType = keyof typeof weaponTypes

export const weaponRarities = {
  common: { attackBudget: 3.6, secondaryBudget: 0 },
  fine: { attackBudget: 7.5, secondaryBudget: 1.02 },
  rare: { attackBudget: 13.6, secondaryBudget: 1.73 },
  epic: { attackBudget: 17.2, secondaryBudget: 2.22 },
  legendary: { attackBudget: 21.6, secondaryBudget: 2.96 },
} as const satisfies Record<EquipmentRarity, { attackBudget: number; secondaryBudget: number }>

export const weaponSecondaryValues = {
  attack: 4, maxHp: 35, defense: 6, resistance: 6,
  critRate: 0.04, critDamage: 0.09, attackSpeed: 0.04, energyRecharge: 0.05,
  physicalPenetration: 0.05, magicPenetration: 0.05,
  normalDamageBonus: 0.05, skillDamageBonus: 0.05, physicalDamageBonus: 0.05, magicDamageBonus: 0.05,
  healingBonus: 0.07, shieldBonus: 0.07, blockRate: 0.04, blockStrength: 0.07,
  healingReceivedBonus: 0.06, effectHit: 0.07, effectResistance: 0.07, lifeSteal: 0.03,
  damageReduction: 0.025, dodgeRate: 0.025, initialEnergy: 4,
} as const satisfies Partial<Stats>

export const weaponMaxRefinement = 5
type RefinementValues = readonly [number, number, number, number, number]

export interface WeaponEffectTemplate {
  name: string
  refinementValues: RefinementValues
  describe: (value: number) => string
  modifiers?: (value: number) => Modifier[]
  reactions?: (value: number, rank: number) => CombatReaction[]
}

export interface WeaponTemplate {
  id: string
  name: string
  weaponType: WeaponType
  rarity: EquipmentRarity
  icon: string
  description: string
  secondaryStat?: keyof typeof weaponSecondaryValues
  effect?: WeaponEffectTemplate
}

const critHaste = {
  values: [0.08, 0.09, 0.10, 0.11, 0.12], duration: 3, cooldown: 6,
  statusId: (rank: number) => `weapon-crit-haste-r${rank}`,
} as const

export const weaponStatuses: Record<string, StatusDefinition> = Object.fromEntries(critHaste.values.map((value, index) => {
  const id = critHaste.statusId(index + 1)
  return [id, {
    id, name: '绯色节拍', icon: 'buff', duration: critHaste.duration, maxStacks: 1, stacking: 'replace',
    modifiers: [{ stat: 'attackSpeed', mode: 'percent', value }],
  } satisfies StatusDefinition]
}))

function percentage(value: number): string {
  return `${Number((value * 100).toFixed(2))}%`
}

const standardRefinement = [0.02, 0.025, 0.03, 0.035, 0.04] as const

function standardEffect(name: string, label: string, stat: keyof Stats): WeaponEffectTemplate {
  return {
    name, refinementValues: standardRefinement,
    describe: value => `${label}提高 ${Number((value * 100).toFixed(2))} 个百分点。`,
    modifiers: value => [{ stat, mode: 'flat', value }],
  }
}

const templates: (Omit<WeaponTemplate, 'icon'> & { icon?: string })[] = [
  { id: 'weapon-training-sword', icon: 'weapon-training-sword', name: '制式短剑', weaponType: 'sword', rarity: 'common', description: '边境训练队发放的制式短剑。' },
  { id: 'weapon-training-polearm', icon: 'weapon-training-polearm', name: '制式长枪', weaponType: 'polearm', rarity: 'common', description: '以轻木为杆，练习时也能平稳收势。' },
  { id: 'weapon-training-ranged', icon: 'weapon-training-ranged', name: '制式短弓', weaponType: 'ranged', rarity: 'common', description: '弓臂留有修整后新刻的刻线。' },
  { id: 'weapon-training-catalyst', icon: 'weapon-training-catalyst', name: '制式木杖', weaponType: 'catalyst', rarity: 'common', description: '用来练习引导魔力的普通木杖。' },
  { id: 'weapon-field-sword', icon: 'weapon-field-sword', name: '巡守佩剑', weaponType: 'sword', rarity: 'fine', secondaryStat: 'defense', description: '宽厚的护手适合在狭窄的通道中招架。' },
  { id: 'weapon-field-polearm', icon: 'weapon-field-polearm', name: '巡林长枪', weaponType: 'polearm', rarity: 'fine', secondaryStat: 'physicalPenetration', description: '细长枪尖适合拨开枝叶，从林间的空隙刺出。' },
  { id: 'weapon-field-ranged', icon: 'weapon-field-ranged', name: '苔径猎弓', weaponType: 'ranged', rarity: 'fine', secondaryStat: 'critRate', description: '短弓两端缠着防潮麻绳，可在低矮的林径中开弓。' },
  { id: 'weapon-field-catalyst', icon: 'weapon-field-catalyst', name: '巡诊提灯', weaponType: 'catalyst', rarity: 'fine', secondaryStat: 'healingBonus', description: '灯罩上的刻纹能压稳摇晃的光。' },
  {
    id: 'weapon-standard-sword', icon: 'weapon-standard-sword', name: '边境制式剑', weaponType: 'sword', rarity: 'rare', secondaryStat: 'attack',
    description: '边境铸造所按同一份图纸打磨的长刃。', effect: standardEffect('磨砺', '全伤害增幅', 'damageBonus'),
  },
  {
    id: 'weapon-standard-polearm', icon: 'weapon-standard-polearm', name: '岔道戟', weaponType: 'polearm', rarity: 'rare', secondaryStat: 'physicalPenetration',
    description: '细窄的戟刃能从并排的护甲间穿过。', effect: standardEffect('挺进', '技能增伤', 'skillDamageBonus'),
  },
  {
    id: 'weapon-standard-ranged', icon: 'weapon-standard-ranged', name: '巡林者之弓', weaponType: 'ranged', rarity: 'rare', secondaryStat: 'critRate',
    description: '林间巡逻者习惯在下弓梢绑一截绿线。', effect: standardEffect('准星', '普攻增伤', 'normalDamageBonus'),
  },
  {
    id: 'weapon-standard-catalyst', icon: 'weapon-standard-catalyst', name: '白铜法杖', weaponType: 'catalyst', rarity: 'rare', secondaryStat: 'effectHit',
    description: '平滑的白铜杖环能把魔力集中在一点。', effect: standardEffect('导光', '魔法增伤', 'magicDamageBonus'),
  },
  {
    id: 'weapon-test-crit-sword', icon: 'weapon-test-crit-sword', name: '绯色舞步', weaponType: 'sword', rarity: 'epic', secondaryStat: 'attackSpeed',
    description: '剑锋转过手腕时，绯色划痕像一拍落定的鼓点。',
    effect: {
      name: '绯色节拍', refinementValues: critHaste.values,
      describe: value => `普攻对敌人造成暴击并扣除生命后，攻击速度提高 ${percentage(value)}，持续 ${critHaste.duration} 秒。冷却 ${critHaste.cooldown} 秒。`,
      reactions: (_, rank) => [{
        event: 'crit', when: 'source', cooldown: critHaste.cooldown, target: 'self',
        match: { source: 'normal', positiveAmount: true, targetTeam: 'enemy' },
        effects: [{ type: 'status', status: critHaste.statusId(rank), guaranteed: true }],
      }],
    },
  },
  {
    id: 'weapon-test-impact-polearm', icon: 'weapon-test-impact-polearm', name: '击线枪', weaponType: 'polearm', rarity: 'epic', secondaryStat: 'skillDamageBonus',
    description: '枪穗由旧调度站的弹簧丝扎成，回弹时声如击钟。',
    effect: {
      name: '回枪', refinementValues: [0.26, 0.31, 0.36, 0.41, 0.46],
      describe: value => `主动技能结算后，对本次技能的首个目标追加 ${percentage(value)} 攻击力的物理伤害。目标须为存活敌人。冷却 8 秒。`,
      reactions: value => [{
        event: 'skillAfter', when: 'source', cooldown: 8, target: 'eventTarget',
        match: { source: 'skill', targetTeam: 'enemy' }, effects: [{ type: 'damage', damageType: 'physical', scale: value }],
      }],
    },
  },
  {
    id: 'weapon-test-finish-ranged', icon: 'weapon-test-finish-ranged', name: '余响弩', weaponType: 'ranged', rarity: 'epic', secondaryStat: 'critRate',
    description: '短短的扳机行程便于趁目标露出破绽时补箭。',
    effect: {
      name: '追矢', refinementValues: [0.32, 0.37, 0.42, 0.47, 0.52],
      describe: value => `普攻对敌人扣除生命后，若该目标仍存活且生命低于 40%，追加 ${percentage(value)} 攻击力的物理伤害。冷却 6 秒。`,
      reactions: value => [{
        event: 'damage', when: 'source', cooldown: 6, target: 'eventTarget',
        match: { source: 'normal', targetTeam: 'enemy', positiveAmount: true },
        conditions: [{ type: 'targetHpBelow', ratio: 0.40 }], effects: [{ type: 'damage', damageType: 'physical', scale: value }],
      }],
    },
  },
  {
    id: 'weapon-test-recharge-catalyst', icon: 'weapon-test-recharge-catalyst', name: '星语法杖', weaponType: 'catalyst', rarity: 'epic', secondaryStat: 'energyRecharge',
    description: '杖尖的星砂会在一次施法结束后重新沉底。',
    effect: {
      name: '星语回响', refinementValues: [2, 2.5, 3, 3.5, 4],
      describe: value => `释放主动技能后固定恢复 ${value} 点自身能量。冷却 8 秒。`,
      reactions: value => [{
        event: 'skillAfter', when: 'source', cooldown: 8, target: 'self', match: { source: 'skill' },
        effects: [{ type: 'energy', amount: value, useRecharge: false }],
      }],
    },
  },
  {
    id: 'weapon-test-guard-sword', icon: 'weapon-test-guard-sword', name: '城垣誓剑', weaponType: 'sword', rarity: 'legendary', secondaryStat: 'blockRate',
    description: '剑脊刻有一道折返的纹路，形如角楼之间的城墙。',
    effect: {
      name: '回垣', refinementValues: [0.04, 0.045, 0.05, 0.055, 0.06],
      describe: value => `格挡敌方普攻且扣除生命后，基础治疗量为自身生命上限的 ${percentage(value)}。冷却 8 秒。`,
      reactions: value => [{
        event: 'damaged', when: 'target', cooldown: 8, target: 'self',
        match: { source: 'normal', sourceTeam: 'enemy', blocked: true, positiveAmount: true },
        effects: [{ type: 'heal', terms: [{ stat: 'maxHp', scale: value }] }],
      }],
    },
  },
  {
    id: 'weapon-test-aid-catalyst', icon: 'weapon-test-aid-catalyst', name: '明庭圣灯', weaponType: 'catalyst', rarity: 'legendary', secondaryStat: 'healingBonus',
    description: '灯中的光会追着持灯者刚刚包扎过的伤口。',
    effect: {
      name: '余烛', refinementValues: [22, 26, 30, 34, 38],
      describe: value => `主动技能直接为首名有效治疗的我方角色附加基础 ${value} 点护盾，持续 3 秒。冷却 8 秒。`,
      reactions: value => [{
        event: 'heal', when: 'source', cooldown: 8, target: 'eventTarget',
        match: { source: 'skill', targetTeam: 'ally', positiveAmount: true },
        effects: [{ type: 'shield', flat: value, duration: 3, group: 'weapon-aid', stacking: 'strongest' }],
      }],
    },
  },
]

export const weaponTemplates: Readonly<Record<string, WeaponTemplate>> = Object.fromEntries(
  templates.map(template => [template.id, { ...template, icon: template.icon ?? template.weaponType }]),
)

export function getWeaponAttributes(template: WeaponTemplate, level: number): { base: Modifier; secondary?: Modifier } {
  const { attackBudget, secondaryBudget } = weaponRarities[template.rarity]
  const maxLevel = equipmentRarities[template.rarity].maxLevel
  const source = { type: 'weapon', id: template.id, label: template.name } as const
  const base: Modifier = {
    stat: 'attack', mode: 'flat', value: getReinforcedValue(attackBudget, upgradeGrowth.weaponAttack, level, maxLevel, 'attack'), source,
  }
  const stat = template.secondaryStat
  if (!stat || !secondaryBudget) return { base }
  const mode = stat === 'attackSpeed' ? 'percent' : 'flat'
  const value = getReinforcedValue(weaponSecondaryValues[stat] * secondaryBudget, upgradeGrowth.weaponSecondary, level, maxLevel, stat)
  return { base, secondary: { stat, mode, value, source } }
}

export function isWeaponRefinable(template: WeaponTemplate): boolean {
  return Boolean(template.effect && equipmentRarities[template.rarity].stars >= 3)
}

export function getWeaponEffect(template: WeaponTemplate, refinementLevel: number): PassiveDefinition | undefined {
  const effect = template.effect
  if (!effect) return
  const maxRank = isWeaponRefinable(template) ? weaponMaxRefinement : 1
  const rank = Number.isFinite(refinementLevel) ? Math.max(1, Math.min(maxRank, Math.floor(refinementLevel))) : 1
  const value = effect.refinementValues[rank - 1]
  const source = { type: 'weapon', id: template.id, label: effect.name } as const
  return {
    id: `effect-${template.id}`, name: effect.name, description: effect.describe(value), source: 'weapon',
    modifiers: effect.modifiers?.(value).map(modifier => ({ ...modifier, source })), reactions: effect.reactions?.(value, rank),
  }
}
