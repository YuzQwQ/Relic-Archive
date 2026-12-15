import type { Modifier, PassiveRules, Stats } from '../core/types'

export const equipmentSlots = [
  { id: 'head', name: '头部', icon: 'head' },
  { id: 'chest', name: '胸甲', icon: 'chest' },
  { id: 'wrists', name: '护腕', icon: 'wrists' },
  { id: 'feet', name: '鞋子', icon: 'feet' },
  { id: 'accessory', name: '饰品', icon: 'accessory' },
] as const

export type EquipmentSlot = typeof equipmentSlots[number]['id']
export const equipmentArmorSlots = equipmentSlots.filter(slot => slot.id !== 'accessory')
type EquipmentArmorSlot = typeof equipmentArmorSlots[number]['id']

export const equipmentRarities = {
  common: {
    name: '普通', stars: 1, maxLevel: 4, baseBudget: 0.63, mainBudget: 0.67,
    affixCount: 0, affixMultiplier: 0.55, feedXp: 5, refundRate: 1,
    upgradeCosts: [6, 8, 11, 15],
  },
  fine: {
    name: '精良', stars: 2, maxLevel: 8, baseBudget: 1.04, mainBudget: 1.19,
    affixCount: 1, affixMultiplier: 0.75, feedXp: 10, refundRate: 1,
    upgradeCosts: [10, 12, 13, 15, 16, 17, 18, 19],
  },
  rare: {
    name: '稀有', stars: 3, maxLevel: 12, baseBudget: 2.23, mainBudget: 2.61,
    affixCount: 2, affixMultiplier: 1, feedXp: 20, refundRate: 0.9,
    upgradeCosts: [16, 18, 20, 22, 24, 26, 30, 34, 38, 40, 44, 48],
  },
  epic: {
    name: '史诗', stars: 4, maxLevel: 16, baseBudget: 2.64, mainBudget: 3.24,
    affixCount: 3, affixMultiplier: 1.12, feedXp: 35, refundRate: 0.8,
    upgradeCosts: [22, 25, 28, 31, 34, 37, 40, 43, 47, 50, 53, 56, 59, 62, 65, 68],
  },
  legendary: {
    name: '传说', stars: 5, maxLevel: 20, baseBudget: 3.07, mainBudget: 3.89,
    affixCount: 4, affixMultiplier: 1.25, feedXp: 50, refundRate: 0.8,
    upgradeCosts: [32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80, 84, 88, 92, 96, 100, 104, 108],
  },
} as const

export type EquipmentRarity = keyof typeof equipmentRarities

export interface ModifierRoll extends Omit<Modifier, 'value' | 'source'> {
  min: number
  max: number
  step?: number
}

export interface EquipmentTemplate {
  id: string
  name: string
  description?: string
  slot: EquipmentSlot
  set?: string
  tier: number
  icon: string
  rarities: readonly EquipmentRarity[]
  defaultRarity: EquipmentRarity
  defaultMainStat: keyof Stats
}

export const equipmentSlotBaseStats: Readonly<Record<EquipmentSlot, Partial<Stats>>> = {
  head: { maxHp: 20, attack: 6, resistance: 3 },
  chest: { maxHp: 45, defense: 8, resistance: 4 },
  wrists: { attack: 6, defense: 4 },
  feet: { maxHp: 30, defense: 3, resistance: 6 },
  accessory: {},
}

export const equipmentMainStatValues: Readonly<Partial<Stats>> = {
  attack: 14, maxHp: 75, defense: 12, resistance: 12,
  critRate: 0.08, critDamage: 0.20, attackSpeed: 0.08, energyRecharge: 0.08,
  physicalPenetration: 0.10, magicPenetration: 0.10,
  normalDamageBonus: 0.12, skillDamageBonus: 0.12, physicalDamageBonus: 0.12, magicDamageBonus: 0.12,
  healingBonus: 0.15, shieldBonus: 0.15, blockRate: 0.08, blockStrength: 0.15,
  healingReceivedBonus: 0.12, effectHit: 0.15, effectResistance: 0.15, lifeSteal: 0.06,
  damageReduction: 0.05, initialEnergy: 10,
}

export const equipmentMainStatPools: Readonly<Record<EquipmentSlot, readonly (keyof Stats)[]>> = {
  head: ['attack'],
  chest: ['maxHp'],
  wrists: ['attack', 'defense', 'resistance', 'critRate', 'critDamage'],
  feet: ['maxHp', 'defense', 'resistance', 'attackSpeed', 'energyRecharge'],
  accessory: [
    'physicalPenetration', 'magicPenetration', 'normalDamageBonus', 'skillDamageBonus',
    'physicalDamageBonus', 'magicDamageBonus', 'healingBonus', 'shieldBonus',
    'blockRate', 'blockStrength', 'healingReceivedBonus', 'effectHit', 'effectResistance',
    'lifeSteal', 'damageReduction', 'initialEnergy',
  ],
}

export function isEquipmentMainStatAllowed(template: EquipmentTemplate, stat: keyof Stats): boolean {
  return equipmentMainStatPools[template.slot].includes(stat)
}

export function equipmentModifierMode(stat: keyof Stats): Modifier['mode'] {
  return stat === 'attackSpeed' ? 'percent' : 'flat'
}

export const equipmentAffixValues: readonly ModifierRoll[] = [
  { stat: 'maxHp', mode: 'flat', min: 16, max: 28 },
  { stat: 'attack', mode: 'flat', min: 4, max: 8 },
  { stat: 'defense', mode: 'flat', min: 3, max: 6 },
  { stat: 'resistance', mode: 'flat', min: 3, max: 6 },
  { stat: 'attackSpeed', mode: 'percent', min: 0.02, max: 0.05, step: 0.01 },
  { stat: 'critRate', mode: 'flat', min: 0.02, max: 0.04, step: 0.01 },
  { stat: 'critDamage', mode: 'flat', min: 0.04, max: 0.08, step: 0.01 },
  { stat: 'physicalPenetration', mode: 'flat', min: 0.03, max: 0.06, step: 0.01 },
  { stat: 'magicPenetration', mode: 'flat', min: 0.03, max: 0.06, step: 0.01 },
  { stat: 'normalDamageBonus', mode: 'flat', min: 0.03, max: 0.05, step: 0.01 },
  { stat: 'skillDamageBonus', mode: 'flat', min: 0.03, max: 0.05, step: 0.01 },
  { stat: 'physicalDamageBonus', mode: 'flat', min: 0.03, max: 0.05, step: 0.01 },
  { stat: 'magicDamageBonus', mode: 'flat', min: 0.03, max: 0.05, step: 0.01 },
  { stat: 'damageBonus', mode: 'flat', min: 0.02, max: 0.03, step: 0.01 },
  { stat: 'lifeSteal', mode: 'flat', min: 0.01, max: 0.03, step: 0.01 },
  { stat: 'damageReduction', mode: 'flat', min: 0.01, max: 0.02, step: 0.01 },
  { stat: 'dodgeRate', mode: 'flat', min: 0.01, max: 0.03, step: 0.01 },
  { stat: 'blockRate', mode: 'flat', min: 0.02, max: 0.04, step: 0.01 },
  { stat: 'blockStrength', mode: 'flat', min: 0.03, max: 0.06, step: 0.01 },
  { stat: 'critResistance', mode: 'flat', min: 0.02, max: 0.04, step: 0.01 },
  { stat: 'hpRegen', mode: 'flat', min: 1, max: 2, step: 0.25 },
  { stat: 'healingReceivedBonus', mode: 'flat', min: 0.03, max: 0.06, step: 0.01 },
  { stat: 'energyRecharge', mode: 'flat', min: 0.02, max: 0.05, step: 0.01 },
  { stat: 'initialEnergy', mode: 'flat', min: 2, max: 4 },
  { stat: 'healingBonus', mode: 'flat', min: 0.03, max: 0.06, step: 0.01 },
  { stat: 'shieldBonus', mode: 'flat', min: 0.03, max: 0.06, step: 0.01 },
  { stat: 'effectHit', mode: 'flat', min: 0.03, max: 0.06, step: 0.01 },
  { stat: 'effectResistance', mode: 'flat', min: 0.03, max: 0.06, step: 0.01 },
]

export function getEquipmentAffixRolls(rarity: EquipmentRarity, mainStat: keyof Stats): ModifierRoll[] {
  const { affixMultiplier } = equipmentRarities[rarity]
  return equipmentAffixValues.filter(roll => roll.stat !== mainStat).map(roll => {
    const step = roll.step ?? 1
    const scaled = (value: number) => Number((Math.round(value * affixMultiplier / step + 1e-9) * step).toFixed(8))
    return { ...roll, min: scaled(roll.min), max: scaled(roll.max) }
  })
}

export type EquipmentSetKind = 'stats' | 'trigger' | 'build'

export interface EquipmentSet {
  id: string
  name: string
  kind: EquipmentSetKind
  minRarity: EquipmentRarity
  maxRarity: EquipmentRarity
  flavorText?: string
  bonuses: { pieces: number; name?: string; description: string; modifiers: Modifier[]; rules?: PassiveRules }[]
}

export const sets: Record<string, EquipmentSet> = {
  vanguard: {
    id: 'vanguard', name: '守望试作',
    kind: 'stats', minRarity: 'common', maxRarity: 'fine',
    bonuses: [
      { pieces: 2, description: '物防 +15%', modifiers: [{ stat: 'defense', mode: 'percent', value: 0.15 }] },
      { pieces: 4, description: '最大生命 +18%', modifiers: [{ stat: 'maxHp', mode: 'percent', value: 0.18 }] },
    ],
  },
  ember: {
    id: 'ember', name: '余烬试作',
    kind: 'stats', minRarity: 'fine', maxRarity: 'rare',
    bonuses: [
      { pieces: 2, description: '攻击力 +12%', modifiers: [{ stat: 'attack', mode: 'percent', value: 0.12 }] },
      { pieces: 4, description: '暴击率 +10%', modifiers: [{ stat: 'critRate', mode: 'flat', value: 0.10 }] },
    ],
  },
  fogroot: {
    id: 'fogroot', name: '雾根', flavorText: '它从未真正死去，只是在等待下一场雨。',
    kind: 'stats', minRarity: 'fine', maxRarity: 'rare',
    bonuses: [
      { pieces: 2, name: '魔力屏障', description: '魔法抗性 +15%', modifiers: [{ stat: 'resistance', mode: 'percent', value: 0.15 }] },
      { pieces: 4, name: '生生不息', description: '受治疗增幅 +20%', modifiers: [{ stat: 'healingReceivedBonus', mode: 'flat', value: 0.20 }] },
    ],
  },
  mosswalker: {
    id: 'mosswalker', name: '苔行客', flavorText: '沿着苔痕走，雾再深也找得到路。',
    kind: 'stats', minRarity: 'fine', maxRarity: 'fine',
    bonuses: [
      { pieces: 2, name: '踏苔', description: '攻击速度 +7%', modifiers: [{ stat: 'attackSpeed', mode: 'percent', value: 0.07 }] },
      { pieces: 4, name: '快手', description: '普攻增伤 +12%', modifiers: [{ stat: 'normalDamageBonus', mode: 'flat', value: 0.12 }] },
    ],
  },
  morningdew: {
    id: 'morningdew', name: '晨露', flavorText: '采药人总在天亮前出门。',
    kind: 'stats', minRarity: 'fine', maxRarity: 'fine',
    bonuses: [
      { pieces: 2, name: '草药敷料', description: '治疗增幅 +10%', modifiers: [{ stat: 'healingBonus', mode: 'flat', value: 0.10 }] },
      { pieces: 4, name: '拂晓准备', description: '初始能量 +6', modifiers: [{ stat: 'initialEnergy', mode: 'flat', value: 6 }] },
    ],
  },
  railsteel: {
    id: 'railsteel', name: '轨钢', flavorText: '护甲上的每道铆缝都能单独拆换。',
    kind: 'stats', minRarity: 'rare', maxRarity: 'rare',
    bonuses: [
      { pieces: 2, name: '交错甲片', description: '格挡率 +8%', modifiers: [{ stat: 'blockRate', mode: 'flat', value: 0.08 }] },
      { pieces: 4, name: '卸力铆钉', description: '格挡强度 +15%', modifiers: [{ stat: 'blockStrength', mode: 'flat', value: 0.15 }] },
    ],
  },
  starweave: {
    id: 'starweave', name: '星纹', flavorText: '即使在看不见天空的回廊里，仍有人织下所记得的星图。',
    kind: 'stats', minRarity: 'rare', maxRarity: 'rare',
    bonuses: [
      { pieces: 2, name: '星芒', description: '魔法穿透 +8%', modifiers: [{ stat: 'magicPenetration', mode: 'flat', value: 0.08 }] },
      { pieces: 4, name: '星轨', description: '技能增伤 +14%', modifiers: [{ stat: 'skillDamageBonus', mode: 'flat', value: 0.14 }] },
    ],
  },
  echo: {
    id: 'echo', name: '回响', flavorText: '静下来，听第一声与最后一声之间的间隔。',
    kind: 'stats', minRarity: 'rare', maxRarity: 'rare',
    bonuses: [
      { pieces: 2, name: '调律', description: '效果命中 +10%', modifiers: [{ stat: 'effectHit', mode: 'flat', value: 0.10 }] },
      { pieces: 4, name: '余振', description: '能量恢复效率 +12%', modifiers: [{ stat: 'energyRecharge', mode: 'flat', value: 0.12 }] },
    ],
  },
  bulwark: {
    id: 'bulwark', name: '列垒', flavorText: '盾墙合拢时，身后依然留得出一步。',
    kind: 'trigger', minRarity: 'epic', maxRarity: 'epic',
    bonuses: [
      { pieces: 2, name: '持盾', description: '格挡率 +6 个百分点', modifiers: [{ stat: 'blockRate', mode: 'flat', value: 0.06 }] },
      {
        pieces: 4, name: '护后',
        description: '格挡敌方直接攻击后，为正后方及两格斜后方中生命比例最低的一名友军提供护盾。基础盾量为穿戴者生命上限的 8%，持续 4 秒，同名护盾取较高值。冷却 8 秒。',
        modifiers: [], rules: { blockEscort: { fraction: 0.08, duration: 4, cooldown: 8 } },
      },
    ],
  },
  furnacebreak: {
    id: 'furnacebreak', name: '裂炉', flavorText: '最硬的一层，往往先从热胀的接缝裂开。',
    kind: 'trigger', minRarity: 'epic', maxRarity: 'epic',
    bonuses: [
      { pieces: 2, name: '找缝', description: '物理穿透 +6 个百分点', modifiers: [{ stat: 'physicalPenetration', mode: 'flat', value: 0.06 }] },
      {
        pieces: 4, name: '循裂',
        description: '主动技能首次对已有破甲的敌人造成直接物理伤害时，锁定该敌人。本次施法对它的直接物理伤害提高 18%，包括后续连击。每次施法锁定一名敌人，冷却 8 秒。',
        modifiers: [], rules: { fractureFocus: { status: 'exposed', bonus: 0.18, cooldown: 8 } },
      },
    ],
  },
  prismfire: {
    id: 'prismfire', name: '棱火', flavorText: '余光铺满地面，最细的一束仍能穿过护甲。',
    kind: 'trigger', minRarity: 'epic', maxRarity: 'epic',
    bonuses: [
      { pieces: 2, name: '映辉', description: '魔法增伤 +8 个百分点', modifiers: [{ stat: 'magicDamageBonus', mode: 'flat', value: 0.08 }] },
      {
        pieces: 4, name: '余焰',
        description: '主动技能对至少 3 名不同敌人造成直接魔法伤害后，对此次命中的存活敌人中生命比例最低的一名追加 70% 攻击力的魔法伤害。每次施法最多追加一次，冷却 8 秒。',
        modifiers: [], rules: { magicFollowUp: { minTargets: 3, scale: 0.70, cooldown: 8 } },
      },
    ],
  },
  dawnprayer: {
    id: 'dawnprayer', name: '曙祷', flavorText: '急救的祷文很短，够一口气念完。',
    kind: 'trigger', minRarity: 'epic', maxRarity: 'epic',
    bonuses: [
      { pieces: 2, name: '回息', description: '治疗增幅 +10 个百分点', modifiers: [{ stat: 'healingBonus', mode: 'flat', value: 0.10 }] },
      {
        pieces: 4, name: '护命',
        description: '主动技能直接治疗生命低于 45% 的友军后，保护其中治疗前生命比例最低的一人。该友军接下来 4 秒内受到的第一段敌方直接伤害降低 18%。冷却 8 秒。',
        modifiers: [], rules: { triageWard: { hpBelow: 0.45, status: 'dawnprayer-ward', cooldown: 8 } },
      },
    ],
  },
  deepanchor: {
    id: 'deepanchor', name: '沉锚', flavorText: '守堤人的第一课，是学会在浪头下站稳。',
    kind: 'trigger', minRarity: 'epic', maxRarity: 'legendary',
    bonuses: [
      { pieces: 2, name: '压舱', description: '生命上限 +12%', modifiers: [{ stat: 'maxHp', mode: 'percent', value: 0.12 }] },
      {
        pieces: 4, name: '定海',
        description: '遭敌方直接攻击损失生命后，若自身生命不高于 50%，获得持续 5 秒的护盾。基础盾量为自身生命上限的 12%，冷却 12 秒。',
        modifiers: [], rules: { lowHpBarrier: { hpAtMost: 0.5, fraction: 0.12, duration: 5, cooldown: 12 } },
      },
    ],
  },
  windrunner: {
    id: 'windrunner', name: '逐帆', flavorText: '船长数到第四拍，桅顶的三角帆一齐张开。',
    kind: 'trigger', minRarity: 'epic', maxRarity: 'legendary',
    bonuses: [
      { pieces: 2, name: '顺风', description: '攻击速度 +8%', modifiers: [{ stat: 'attackSpeed', mode: 'percent', value: 0.08 }] },
      {
        pieces: 4, name: '破浪',
        description: '普攻打伤敌人时计数，每次普攻只计一次。每满 4 次，对本次首个受伤目标追加 80% 攻击力的物理伤害。追击无法暴击，目标阵亡则取消。',
        modifiers: [], rules: { normalVolley: { attacks: 4, scale: 0.8 } },
      },
    ],
  },
  tidechant: {
    id: 'tidechant', name: '潮咏', flavorText: '潮水退去，歌声沿贝壳的螺纹回到耳边。',
    kind: 'trigger', minRarity: 'epic', maxRarity: 'legendary',
    bonuses: [
      { pieces: 2, name: '涌流', description: '技能增伤 +10 个百分点', modifiers: [{ stat: 'skillDamageBonus', mode: 'flat', value: 0.10 }] },
      {
        pieces: 4, name: '回澜',
        description: '主动技能对敌人造成直接魔法伤害后，自身回复 6 点能量，不受能量恢复效率影响。每次施法至多触发一次，冷却 8 秒。',
        modifiers: [], rules: { magicRefund: { amount: 6, cooldown: 8 } },
      },
    ],
  },
  beacon: {
    id: 'beacon', name: '引航', flavorText: '每次出港，总有一盏灯为领航船多亮一会儿。',
    kind: 'trigger', minRarity: 'epic', maxRarity: 'legendary',
    bonuses: [
      { pieces: 2, name: '候潮', description: '能量恢复效率 +10 个百分点', modifiers: [{ stat: 'energyRecharge', mode: 'flat', value: 0.10 }] },
      {
        pieces: 4, name: '指路明灯',
        description: '释放主动技能后，使自身以外攻击力最高的存活友军全伤害增幅提高 14 个百分点，持续 5 秒。同名效果只刷新时间，冷却 10 秒。',
        modifiers: [], rules: { rallyAlly: { status: 'beacon-guidance', cooldown: 10 } },
      },
    ],
  },
}

const armorFamilies: readonly {
  set: string
  tier: number
  names: Record<EquipmentArmorSlot, string>
  fallbackMains: Record<EquipmentArmorSlot, keyof Stats>
  descriptions?: Record<EquipmentArmorSlot, string>
}[] = [
  {
    set: 'vanguard', tier: 1,
    names: { head: '守望头盔', chest: '守望胸甲', wrists: '守望护腕', feet: '守望战靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'resistance', feet: 'maxHp' },
  },
  {
    set: 'ember', tier: 2,
    names: { head: '余烬兜帽', chest: '余烬外衣', wrists: '余烬护腕', feet: '余烬短靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'attack', feet: 'attackSpeed' },
  },
  {
    set: 'fogroot', tier: 2,
    names: { head: '雾根之冠', chest: '古木之躯', wrists: '缠根护腕', feet: '扎根之靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'resistance', feet: 'maxHp' },
    descriptions: {
      head: '巨兽的硬化树皮上长着犄角般的枯枝。',
      chest: '厚重的树皮层层嵌合，魔力在缝隙里缓缓流动。',
      wrists: '细小的活根缠绕手腕，吸收外界的魔力冲击。',
      feet: '粗壮根茎编成的靴子，仍保有巨兽顽强的生命力。',
    },
  },
  {
    set: 'mosswalker', tier: 2,
    names: { head: '苔影兜帽', chest: '苔纹行衣', wrists: '缠枝护腕', feet: '轻苔行靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'critRate', feet: 'attackSpeed' },
    descriptions: {
      head: '兜帽缝上了苔色软革，在树影里几乎看不见。',
      chest: '多片薄树皮只罩住要害，肩肘仍能轻快转动。',
      wrists: '顺着手腕缠绕的细枝保护了鹿皮缝线。',
      feet: '靴底的交错细纹能咬住湿滑的树根。',
    },
  },
  {
    set: 'morningdew', tier: 2,
    names: { head: '柳纱头巾', chest: '晨露草袍', wrists: '浸露护腕', feet: '溪畔软靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'resistance', feet: 'energyRecharge' },
    descriptions: {
      head: '浅色亚麻折了两层，柳条撑起遮挡水珠的帽檐。',
      chest: '宽松的袖口可以挽到肘弯，衣摆内缝着装药草的袋子。',
      wrists: '备用的草药绷带缠在手腕上，遇到伤口就能直接拆用。',
      feet: '柔软的靴面用柳纤维缝合，涉过浅水后很快就干。',
    },
  },
  {
    set: 'railsteel', tier: 3,
    names: { head: '铆脊头盔', chest: '叠轨胸甲', wrists: '压铆护腕', feet: '轨钢重靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'defense', feet: 'defense' },
    descriptions: {
      head: '旧轨钢打薄后覆在盔顶，三排铆钉接合了加强边。',
      chest: '钢片像回廊中交错的轨枕，靠铜钉固定在软衬上。',
      wrists: '倾斜的铆缝让撞在护腕上的利刃滑向外侧。',
      feet: '厚钢靴尖仍有切割轨条时留下的斜纹。',
    },
  },
  {
    set: 'starweave', tier: 3,
    names: { head: '星线兜帽', chest: '绘星法袍', wrists: '星屑护腕', feet: '引星短靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'attack', feet: 'energyRecharge' },
    descriptions: {
      head: '靛蓝的帽沿细绣着一圈银线，正中缀着一枚碎晶。',
      chest: '法袍的内衬绣着一幅完整星图，衣褶间可见零落的针脚。',
      wrists: '细小的晶屑封在双层布料里，抬手时稍有微光。',
      feet: '靴侧的短银线在昏暗行廊里勾出星宿的方向。',
    },
  },
  {
    set: 'echo', tier: 3,
    names: { head: '铜鸣面罩', chest: '震纹外套', wrists: '谐簧护腕', feet: '回音短靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'resistance', feet: 'energyRecharge' },
    descriptions: {
      head: '深红衬布下嵌有一片弯铜，鼻梁前留着细狭的共鸣孔。',
      chest: '衣襟上的铜线刻有深浅不一的凹槽，拨过会发出不同的音。',
      wrists: '腕甲内藏着两枚薄铜簧，靠近时会互相激起细颤。',
      feet: '鞋跟的铜片可调整松紧，让敲在石砖上的声音清脆或低沉。',
    },
  },
  {
    set: 'bulwark', tier: 4,
    names: { head: '凿脊重盔', chest: '叠垒胸甲', wrists: '铰盾护腕', feet: '界石重靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'defense', feet: 'maxHp' },
    descriptions: {
      head: '深蓝盔脊保留着凿刻留下的平钝边缘。',
      chest: '蓝钢甲片前后交叠，四角嵌着象牙色铆钉。',
      wrists: '铰链放开就能翻腕，合起时便与盾缘贴紧。',
      feet: '靴底用运轨的旧界尺校过，侧面还留有一道白线。',
    },
  },
  {
    set: 'furnacebreak', tier: 4,
    names: { head: '黑渣面盔', chest: '炉鳞战衣', wrists: '熔缝护腕', feet: '踏渣战靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'attack', feet: 'attackSpeed' },
    descriptions: {
      head: '铜圈扣在黑炉渣外，护住面罩最容易开裂的位置。',
      chest: '跌落炉底的鳞片仍有余温，接缝透出暗红色光。',
      wrists: '纵向的熔接缝像一条用炭笔划出的旧伤。',
      feet: '深色靴底布满凹点，踩过热渣时还能牢牢抓地。',
    },
  },
  {
    set: 'prismfire', tier: 4,
    names: { head: '折焰兜帽', chest: '映火法袍', wrists: '束光护腕', feet: '晶屑短靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'attack', feet: 'energyRecharge' },
    descriptions: {
      head: '兜帽角上的棱片把火光折成一小圈橙色薄边。',
      chest: '紫蓝袍料经几层透明晶片一衬，走动时会映出细小火星。',
      wrists: '半透明护腕把散落的亮光束在同一条纹路上。',
      feet: '短靴缝里留着打磨棱片时落下的橙色晶屑。',
    },
  },
  {
    set: 'dawnprayer', tier: 4,
    names: { head: '晨钟头冠', chest: '白瓷祭衣', wrists: '祷线护腕', feet: '拾光软靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'resistance', feet: 'energyRecharge' },
    descriptions: {
      head: '白瓷边沿刻了五道浅痕，依次对应晨钟的五记清响。',
      chest: '象牙白瓷片用淡金线固定，胸前留着一枚小小的灯芯。',
      wrists: '交错的祷线绕住腕骨，手再冷仍能稳稳结印。',
      feet: '用旧灯罩里取下的耐热布缝成，脚步很轻。',
    },
  },
  {
    set: 'deepanchor', tier: 5,
    names: { head: '锚冠重盔', chest: '深港铜甲', wrists: '系泊护腕', feet: '沉礁重靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'defense', feet: 'maxHp' },
    descriptions: {
      head: '青铜锚爪拱起一道盔脊，顶端留着潮线的白痕。',
      chest: '胸前的蓝钢片层层相扣，正好能把浪头分向两边。',
      wrists: '袖口的铜环深陷下去，那年整艘船都系在了这双手上。',
      feet: '鞋底嵌入粗糙的礁石，常年浸水也不打滑。',
    },
  },
  {
    set: 'windrunner', tier: 5,
    names: { head: '听风兜帽', chest: '白帆轻衣', wrists: '束帆护腕', feet: '掠浪短靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'attack', feet: 'attackSpeed' },
    descriptions: {
      head: '细细的绿缎从帽沿垂下，风向一变就会擦过脸颊。',
      chest: '旧帆裁成短披肩，原来的船号还绣在内侧。',
      wrists: '两条束带都能用单手系紧，方便攀上桅杆。',
      feet: '鞋跟的帆布缝了又缝，踩过甲板时几乎听不到声响。',
    },
  },
  {
    set: 'tidechant', tier: 5,
    names: { head: '珠螺发冠', chest: '潮音长袍', wrists: '回声贝镯', feet: '听涛软靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'attack', feet: 'energyRecharge' },
    descriptions: {
      head: '冠心的珍珠被海水磨圆，贴近时能听见远处的鲸歌。',
      chest: '蓝紫裙摆叠成扇贝的形状，金线起伏如细浪。',
      wrists: '空心的贝镯轻轻一碰，便能为歌者定下第一个音。',
      feet: '靴面浮起一圈圈涟漪，连浅滩的水母也会跟着起舞。',
    },
  },
  {
    set: 'beacon', tier: 5,
    names: { head: '领航船帽', chest: '绯灯风衣', wrists: '星盘护腕', feet: '归港长靴' },
    fallbackMains: { head: 'attack', chest: 'maxHp', wrists: 'resistance', feet: 'energyRecharge' },
    descriptions: {
      head: '帽檐缀着一盏微型航灯，雾再浓也能认出领航员。',
      chest: '绯红风衣的内衬藏着一张手绘海图，暗礁旁密密写着日期。',
      wrists: '袖扣上的小星盘朝向北方，夜航时抬腕便能校准航线。',
      feet: '鞋侧刻着灯港的经纬，走到哪里都记得回家的方向。',
    },
  },
]

const rarityIds = Object.keys(equipmentRarities) as EquipmentRarity[]
const templates: EquipmentTemplate[] = equipmentArmorSlots.flatMap(({ id: slot }) => armorFamilies.map(family => {
  const id = `${family.set}-${slot}`
  const set = sets[family.set]
  const defaultRarity = set?.minRarity ?? 'common'
  const minStars = equipmentRarities[defaultRarity]?.stars
  const maxStars = set ? equipmentRarities[set.maxRarity]?.stars : undefined
  const rarities = minStars === undefined || maxStars === undefined ? [] : rarityIds.filter(rarity => {
    const stars = equipmentRarities[rarity].stars
    return stars >= minStars && stars <= maxStars
  })
  return {
    id, name: family.names[slot], slot, icon: id, set: family.set, tier: family.tier,
    description: family.descriptions?.[slot],
    rarities, defaultRarity, defaultMainStat: family.fallbackMains[slot],
  }
}))

templates.push({
  id: 'vanguard-accessory', name: '守望印记', slot: 'accessory', icon: 'vanguard-accessory', tier: 1,
  description: '铜印正面刻着城门，背面的守望誓词被反复摩挲得发亮。',
  rarities: ['common', 'fine'], defaultRarity: 'common', defaultMainStat: 'damageReduction',
}, {
  id: 'ember-accessory', name: '余烬挂坠', slot: 'accessory', icon: 'ember-accessory', tier: 2,
  description: '烟色玻璃封住一撮尚有余温的炉灰。',
  rarities: ['fine', 'rare'], defaultRarity: 'fine', defaultMainStat: 'skillDamageBonus',
}, {
  id: 'fogroot-accessory', name: '雾根之种', slot: 'accessory', icon: 'fogroot-accessory', tier: 2,
  description: '从巨兽体内取出的种子仍在缓慢搏动。',
  rarities: ['fine', 'rare'], defaultRarity: 'fine', defaultMainStat: 'healingReceivedBonus',
}, {
  id: 'mosswalker-accessory', name: '苔径哨坠', slot: 'accessory', icon: 'mosswalker-accessory', tier: 2,
  description: '沿途的斥候会用同样的短哨互报方位。',
  rarities: ['fine'], defaultRarity: 'fine', defaultMainStat: 'normalDamageBonus',
}, {
  id: 'morningdew-accessory', name: '凝露药囊', slot: 'accessory', icon: 'morningdew-accessory', tier: 2,
  description: '掌心大小的布囊内装着青绿色的凝露和捣碎的嫩叶。',
  rarities: ['fine'], defaultRarity: 'fine', defaultMainStat: 'healingBonus',
}, {
  id: 'railsteel-accessory', name: '锁轨徽章', slot: 'accessory', icon: 'railsteel-accessory', tier: 3,
  description: '回廊工匠把废弃的锁轨扣磨成了带编号的徽章。',
  rarities: ['rare'], defaultRarity: 'rare', defaultMainStat: 'blockRate',
}, {
  id: 'starweave-accessory', name: '星图坠饰', slot: 'accessory', icon: 'starweave-accessory', tier: 3,
  description: '坠饰上几颗极细的亮点与旧星图的位置一一对应。',
  rarities: ['rare'], defaultRarity: 'rare', defaultMainStat: 'magicPenetration',
}, {
  id: 'echo-accessory', name: '回响音叉', slot: 'accessory', icon: 'echo-accessory', tier: 3,
  description: '叉柄刻着调律手记，叉尖因长期敲击而磨得发亮。',
  rarities: ['rare'], defaultRarity: 'rare', defaultMainStat: 'effectHit',
}, {
  id: 'archive-seal', name: '档案铜印', slot: 'accessory', icon: 'archive-seal', tier: 1,
  description: '冒险团登记时领到的铜印，印面留着旧墨的痕迹。',
  rarities: ['common'], defaultRarity: 'common', defaultMainStat: 'normalDamageBonus',
}, {
  id: 'calibration-charm', name: '校准护符', slot: 'accessory', icon: 'calibration-charm', tier: 3,
  description: '巡检官的铜制校准环，内刻的法纹能抵御回廊中的干扰。',
  rarities: ['rare'], defaultRarity: 'rare', defaultMainStat: 'effectResistance',
}, {
  id: 'railway-shock-charm', name: '裂晶隔震坠', slot: 'accessory', icon: 'railway-shock-charm', tier: 4,
  description: '两圈铜簧夹住一块裂晶，近处有重物落地时，晶片只轻轻颤一下。',
  rarities: ['epic'], defaultRarity: 'epic', defaultMainStat: 'damageReduction',
}, {
  id: 'railway-wedge', name: '破壳楔章', slot: 'accessory', icon: 'railway-wedge', tier: 4,
  description: '用拆轨钢楔磨成的徽章。最硬的一面留着压碎晶壳时的缺口。',
  rarities: ['epic'], defaultRarity: 'epic', defaultMainStat: 'skillDamageBonus',
}, {
  id: 'railway-flow-charm', name: '回流坠', slot: 'accessory', icon: 'railway-flow-charm', tier: 4,
  description: '双环中的导流片在魔力外泄时反转，把残余能量引回佩戴者。',
  rarities: ['epic'], defaultRarity: 'epic', defaultMainStat: 'initialEnergy',
}, {
  id: 'railway-silver-bell', name: '澄音银铃', slot: 'accessory', icon: 'railway-silver-bell', tier: 4,
  description: '铃舌在响过之后还会微微摆动，刻录下方才净化时的音律。',
  rarities: ['epic'], defaultRarity: 'epic', defaultMainStat: 'effectResistance',
}, {
  id: 'hard-dew', name: '凝露心坠', slot: 'accessory', icon: 'hard-dew', tier: 4,
  description: '金叶托着一滴终年不落的露水，贴近胸口时会随心跳轻颤。',
  rarities: ['epic'], defaultRarity: 'epic', defaultMainStat: 'healingBonus',
}, {
  id: 'hard-root', name: '古木年轮', slot: 'accessory', icon: 'hard-root', tier: 4,
  description: '沉眠守卫胸前的木片又长出一圈新纹，裂隙里探出了嫩芽。',
  rarities: ['epic'], defaultRarity: 'epic', defaultMainStat: 'damageReduction',
}, {
  id: 'hard-quill', name: '蚀墨羽笔', slot: 'accessory', icon: 'hard-quill', tier: 5,
  description: '旧档案中涂黑的字迹遇到这支笔，会一层层褪成淡紫色。',
  rarities: ['epic'], defaultRarity: 'epic', defaultMainStat: 'magicPenetration',
}, {
  id: 'hard-orrery', name: '昼夜星仪', slot: 'accessory', icon: 'hard-orrery', tier: 5,
  description: '书库穹顶星仪的缩影。每当两颗星辰交会，黄铜环便轻响一声。',
  rarities: ['epic'], defaultRarity: 'epic', defaultMainStat: 'normalDamageBonus',
})

export const equipmentTemplates: Record<string, EquipmentTemplate> = Object.fromEntries(templates.map(item => [item.id, item]))

export const legacyAccessorySets: Readonly<Record<string, string>> = {
  'vanguard-accessory': 'vanguard', 'ember-accessory': 'ember', 'fogroot-accessory': 'fogroot',
  'mosswalker-accessory': 'mosswalker', 'morningdew-accessory': 'morningdew',
  'railsteel-accessory': 'railsteel', 'starweave-accessory': 'starweave', 'echo-accessory': 'echo',
}

export function getEquipmentLegacyDefaults(templateId: string): { rarity: EquipmentRarity; mainStat: keyof Stats } | undefined {
  if (!Object.hasOwn(equipmentTemplates, templateId)) return
  const template = equipmentTemplates[templateId]
  const formerSet = template.set ?? legacyAccessorySets[templateId]
  const rarity = formerSet === 'vanguard' ? 'fine'
    : formerSet === 'ember' || formerSet === 'fogroot' ? 'rare'
      : template.defaultRarity
  return { rarity, mainStat: template.defaultMainStat }
}
