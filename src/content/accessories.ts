import type { CombatReaction, Modifier, PassiveRules, StatusDefinition } from '../core/types'
import type { EquipmentRarity } from './equipment'

export type AccessoryEffectKind = 'fixed' | 'once' | 'conditional' | 'tactical' | 'unique'

export interface AccessoryEffect {
  name: string
  description: string
  kind: AccessoryEffectKind
  modifiers?: Modifier[]
  reactions?: CombatReaction[]
  rules?: PassiveRules
}

const openingHaste = 'accessory-mosswalker-haste'
const starGlow = 'accessory-starweave-glow'
const bellWard = 'accessory-silver-bell-ward'
const barkGuard = 'accessory-bark-guard'
const fadingInk = 'accessory-fading-ink'
const starAlignment = 'accessory-star-alignment'

export const accessoryStatuses: Record<string, StatusDefinition> = {
  [bellWard]: {
    id: bellWard, name: '澄音护持', icon: 'shield', duration: 4, maxStacks: 1,
    preventCleansableHarmful: true,
  },
  [openingHaste]: {
    id: openingHaste, name: '先行', icon: 'buff', duration: 5, maxStacks: 1, stacking: 'replace',
    modifiers: [{ stat: 'attackSpeed', mode: 'percent', value: 0.08 }],
  },
  [starGlow]: {
    id: starGlow, name: '引星', icon: 'magic', duration: 4, maxStacks: 1, stacking: 'replace',
    modifiers: [{ stat: 'magicDamageBonus', mode: 'flat', value: 0.08 }],
  },
  [barkGuard]: {
    id: barkGuard, name: '木甲', icon: 'shield', duration: 4, stacking: 'replace',
    modifiers: [{ stat: 'damageReduction', mode: 'flat', value: 0.12 }],
  },
  [fadingInk]: {
    id: fadingInk, name: '蚀墨', icon: 'debuff', duration: 6, stacking: 'replace',
    tags: ['harmful'], cleansable: true,
    modifiers: [{ stat: 'resistance', mode: 'percent', value: -0.15 }],
  },
  [starAlignment]: {
    id: starAlignment, name: '合相', icon: 'buff', duration: 4, stacking: 'replace',
    modifiers: [{ stat: 'normalDamageBonus', mode: 'flat', value: 0.20 }],
  },
}

export const accessoryEffects: Readonly<Record<string, Partial<Record<EquipmentRarity, AccessoryEffect>>>> = {
  'vanguard-accessory': {
    fine: {
      name: '护心', kind: 'once', description: '每场战斗首次受伤后生命低于 40% 时，获得持续 4 秒的护盾。基础盾量为自身生命上限的 8%。',
      reactions: [{
        event: 'damaged', when: 'target', limit: 1, match: { positiveAmount: true }, target: 'self',
        conditions: [{ type: 'casterHpBelow', ratio: 0.40 }],
        effects: [{ type: 'shield', terms: [{ stat: 'maxHp', scale: 0.08 }], duration: 4, group: 'accessory-vanguard', stacking: 'strongest' }],
      }],
    },
  },
  'ember-accessory': {
    fine: {
      name: '初燃', kind: 'once', description: '每场战斗首次释放主动技能后，固定恢复 4 点能量。',
      reactions: [{
        event: 'skillAfter', when: 'source', limit: 1, match: { source: 'skill' }, target: 'self',
        effects: [{ type: 'energy', amount: 4, useRecharge: false }],
      }],
    },
    rare: {
      name: '收烬', kind: 'conditional', description: '每场战斗首次击败敌人后，固定恢复 5 点能量。',
      reactions: [{
        event: 'kill', when: 'source', limit: 1, match: { targetTeam: 'enemy' }, target: 'self',
        effects: [{ type: 'energy', amount: 5, useRecharge: false }],
      }],
    },
  },
  'fogroot-accessory': {
    fine: {
      name: '滋养', kind: 'fixed', description: '生命恢复 +1.5/秒。',
      modifiers: [{ stat: 'hpRegen', mode: 'flat', value: 1.5 }],
    },
    rare: {
      name: '扎根', kind: 'conditional', description: '每场战斗首次受伤后生命低于 40% 时，固定恢复自身生命上限的 7%。',
      reactions: [{
        event: 'damaged', when: 'target', limit: 1, match: { positiveAmount: true }, target: 'self',
        conditions: [{ type: 'casterHpBelow', ratio: 0.40 }],
        effects: [{ type: 'heal', terms: [{ stat: 'maxHp', scale: 0.07 }], canCrit: false, applyHealingBonus: false, applyReceivedHealingBonus: false }],
      }],
    },
  },
  'mosswalker-accessory': {
    fine: {
      name: '先行', kind: 'once', description: '战斗开始时，自身攻击速度提高 8%，持续 5 秒。',
      reactions: [{
        event: 'start', when: 'any', limit: 1, target: 'self',
        effects: [{ type: 'status', status: openingHaste, guaranteed: true }],
      }],
    },
  },
  'morningdew-accessory': {
    fine: {
      name: '敷露', kind: 'once', description: '每场战斗首次以主动技能直接为一名我方角色有效治疗时，为其附加持续 4 秒的护盾。基础盾量为 35 点。',
      reactions: [{
        event: 'heal', when: 'source', limit: 1, match: { source: 'skill', targetTeam: 'ally' }, target: 'eventTarget',
        effects: [{ type: 'shield', flat: 35, duration: 4, group: 'accessory-morningdew', stacking: 'strongest' }],
      }],
    },
  },
  'railsteel-accessory': {
    rare: {
      name: '卸力', kind: 'conditional', description: '每场战斗首次成功格挡后，获得持续 4 秒的护盾。基础盾量为自身生命上限的 6%。',
      reactions: [{
        event: 'damaged', when: 'target', limit: 1, match: { blocked: true }, target: 'self',
        effects: [{ type: 'shield', terms: [{ stat: 'maxHp', scale: 0.06 }], duration: 4, group: 'accessory-railsteel', stacking: 'strongest' }],
      }],
    },
  },
  'starweave-accessory': {
    rare: {
      name: '引星', kind: 'conditional', description: '每场战斗首次以主动技能对敌人造成直接魔法伤害后，自身魔法增伤提高 8 个百分点，持续 4 秒。',
      reactions: [{
        event: 'damage', when: 'source', limit: 1,
        match: { source: 'skill', damageType: 'magic', targetTeam: 'enemy', positiveAmount: true }, target: 'self',
        effects: [{ type: 'status', status: starGlow, guaranteed: true }],
      }],
    },
  },
  'echo-accessory': {
    rare: {
      name: '调律', kind: 'conditional', description: '每场战斗首次成功对敌人施加负面状态后，固定恢复 5 点能量。',
      reactions: [{
        event: 'statusAdded', when: 'source', limit: 1, match: { targetTeam: 'enemy', statusTag: 'harmful' }, target: 'self',
        effects: [{ type: 'energy', amount: 5, useRecharge: false }],
      }],
    },
  },
  'calibration-charm': {
    rare: {
      name: '自校准', kind: 'conditional', description: '每场战斗首次受到敌方可净化的负面状态时，净化自身 1 个负面状态。',
      reactions: [{
        event: 'statusAdded', when: 'target', limit: 1,
        match: { sourceTeam: 'enemy', statusTag: 'harmful', cleansable: true }, target: 'self',
        effects: [{ type: 'cleanse', tags: ['harmful'], count: 1 }],
      }],
    },
  },
  'railway-shock-charm': {
    epic: {
      name: '缓震', kind: 'tactical',
      description: '敌方范围主动技能对自身造成的第一段直接伤害降低 25%。冷却 12 秒。',
      rules: { areaDamageReduction: { fraction: 0.25, cooldown: 12 } },
    },
  },
  'railway-wedge': {
    epic: {
      name: '破壳', kind: 'tactical',
      description: '主动技能首次被敌人护盾吸收时，额外消耗实际吸收量的 35%，至多 80 点。额外消耗只扣护盾。每次施法最多一次，冷却 8 秒。',
      rules: { extraShieldDamage: { fraction: 0.35, cap: 80, cooldown: 8 } },
    },
  },
  'railway-flow-charm': {
    epic: {
      name: '回流', kind: 'tactical',
      description: '受到敌方削能后，1 秒后返还实际损失的一半，至多 6 点。冷却 12 秒。',
      rules: { energyLossRefund: { fraction: 0.5, cap: 6, delay: 1, cooldown: 12 } },
    },
  },
  'railway-silver-bell': {
    epic: {
      name: '澄音', kind: 'tactical',
      description: '主动技能成功净化后，保护被净化且生命比例最低的一名友军。4 秒内抵挡一次可净化的敌方减益。冷却 10 秒。',
      rules: { cleanseWard: { status: bellWard, cooldown: 10 } },
    },
  },
  'hard-dew': {
    epic: {
      name: '滴露', kind: 'tactical',
      description: '主动技能直接治疗时，给首个实际恢复生命的目标固定回复 4 点能量。冷却 10 秒。',
      reactions: [{
        event: 'heal', when: 'source', match: { source: 'skill', targetTeam: 'ally', positiveAmount: true },
        target: 'eventTarget', cooldown: 10,
        effects: [{ type: 'energy', amount: 4, useRecharge: false }],
      }],
    },
  },
  'hard-root': {
    epic: {
      name: '木甲', kind: 'tactical',
      description: '在前排被敌方普攻打伤后，自身伤害减免提高 12 个百分点，持续 4 秒。冷却 12 秒。',
      reactions: [{
        event: 'damaged', when: 'target', match: { source: 'normal', sourceTeam: 'enemy', positiveAmount: true },
        target: 'self', conditions: [{ type: 'targetDepth', depth: 0 }], cooldown: 12,
        effects: [{ type: 'status', status: barkGuard, guaranteed: true }],
      }],
    },
  },
  'hard-quill': {
    epic: {
      name: '蚀墨', kind: 'tactical',
      description: '主动技能直接造成魔法伤害后，使首个受伤且存活的敌人魔抗降低 15%，持续 6 秒。同名效果只刷新时间，冷却 10 秒。',
      reactions: [{
        event: 'damage', when: 'source', match: { source: 'skill', damageType: 'magic', targetTeam: 'enemy', positiveAmount: true },
        target: 'eventTarget', cooldown: 10,
        effects: [{ type: 'status', status: fadingInk, guaranteed: true }],
      }],
    },
  },
  'hard-orrery': {
    epic: {
      name: '合相', kind: 'tactical',
      description: '普攻打伤敌人后，自身普攻增伤提高 20 个百分点，持续 4 秒。冷却 8 秒。',
      reactions: [{
        event: 'damage', when: 'source', match: { source: 'normal', targetTeam: 'enemy', positiveAmount: true },
        target: 'self', cooldown: 8,
        effects: [{ type: 'status', status: starAlignment, guaranteed: true }],
      }],
    },
  },
}

export function getAccessoryEffect(templateId: string, rarity: EquipmentRarity): AccessoryEffect | undefined {
  return Object.hasOwn(accessoryEffects, templateId) ? accessoryEffects[templateId][rarity] : undefined
}
