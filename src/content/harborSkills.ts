import type { SkillDefinition, StatusDefinition } from '../core/types'

const flood: StatusDefinition = {
  id: 'harbor-flood', name: '涨潮', icon: 'shield', duration: 5,
  modifiers: [{ stat: 'damageReduction', mode: 'flat', value: 0.4 }],
}

export const harborStatuses: Record<string, StatusDefinition> = {
  'harbor-shell': {
    id: 'harbor-shell', name: '合甲', icon: 'shield', duration: 4,
    modifiers: [{ stat: 'defense', mode: 'percent', value: 0.7 }],
  },
  'harbor-song': {
    id: 'harbor-song', name: '潮音', icon: 'debuff', duration: 4, tags: ['harmful'], cleansable: true,
    modifiers: [{ stat: 'energyRecharge', mode: 'flat', value: -0.3 }],
  },
  'harbor-guide': {
    id: 'harbor-guide', name: '引航', icon: 'buff', duration: 5, stacking: 'replace', refresh: 'reset',
    modifiers: [{ stat: 'damageBonus', mode: 'flat', value: 0.3 }],
  },
  [flood.id]: flood,
  'harbor-ebb': {
    id: 'harbor-ebb', name: '退潮', icon: 'debuff', duration: 5,
    modifiers: [{ stat: 'damageReduction', mode: 'flat', value: -0.3 }],
  },
  'hunt-harbor-reflection': {
    ...flood, id: 'hunt-harbor-reflection', name: '涨潮 · 回光',
    reactions: [{
      event: 'damaged', when: 'target', target: 'self', cooldown: 1,
      match: { source: 'skill', sourceTeam: 'enemy', positiveAmount: true },
      effects: [{ type: 'heal', flat: 850, canCrit: false, applyHealingBonus: false, applyReceivedHealingBonus: false }],
    }],
  },
}

export const harborSkills: Record<string, SkillDefinition> = {
  'harbor-shell': {
    id: 'harbor-shell', name: '合甲', description: '合拢甲片，物防提高 70%，持续 4 秒。',
    icon: 'shield', type: 'active', target: 'self', rule: 'self',
    effects: [{ type: 'status', status: 'harbor-shell', guaranteed: true }], visual: 'shield',
  },
  'harbor-glide': {
    id: 'harbor-glide', name: '掠水', description: '攻击同路最后方的一名敌人。同路无人时无法攻击。',
    icon: 'attack', type: 'attack', target: 'enemy', rule: 'sameLaneBack', fallback: 'none',
    effects: [{ type: 'damage', damageType: 'physical', scale: 0.85 }], visual: 'attack',
  },
  'harbor-dive': {
    id: 'harbor-dive', name: '跃浪', description: '锁定同路最后方的一格，2 秒后扑击，造成攻击力 140% 的物理伤害。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'sameLaneBack', fallback: 'none', telegraph: 2,
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.4 }], visual: 'attack',
  },
  'harbor-song': {
    id: 'harbor-song', name: '鸣潮', description: '预警 2 秒后对十字区域造成攻击力 90% 的魔法伤害，施加可净化的潮音。',
    icon: 'magic', type: 'active', target: 'enemy', rule: 'mostTargets', area: { shape: 'cross' }, telegraph: 2,
    effects: [{ type: 'damage', damageType: 'magic', scale: 0.9 }, { type: 'status', status: 'harbor-song' }], visual: 'magic',
  },
  'harbor-guide': {
    id: 'harbor-guide', name: '引航', description: '使攻击力最高的友方获得 30% 全伤害增幅，持续 5 秒。',
    icon: 'buff', type: 'active', target: 'ally', rule: 'highestAttack',
    effects: [{ type: 'status', status: 'harbor-guide', guaranteed: true }], visual: 'buff',
  },
  'harbor-breaker': {
    id: 'harbor-breaker', name: '叠浪', description: '向人数最多的一路掀起浪头，2 秒后对首位造成攻击力 165% 的物理伤害，后续每人减半。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'mostPopulatedLane', area: { shape: 'lane' },
    telegraph: 2, interceptable: true,
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.65, falloff: { mode: 'multiply', factor: 0.5 } }], visual: 'attack',
  },
  'harbor-beam': {
    id: 'harbor-beam', name: '旋灯', description: '预警 2 秒后灯光沿着攻击力最高的敌人所在的一排扫过，造成攻击力 130% 的魔法伤害。',
    icon: 'magic', type: 'active', target: 'enemy', rule: 'highestAttack', area: { shape: 'depth' }, telegraph: 2,
    effects: [{ type: 'damage', damageType: 'magic', scale: 1.3 }], visual: 'magic',
  },
  'harbor-flood': {
    id: 'harbor-flood', name: '涨潮', description: '潮水封住镜面，5 秒内所受伤害降低 40%。',
    icon: 'shield', type: 'active', target: 'self', rule: 'self',
    effects: [{ type: 'status', status: 'harbor-flood', guaranteed: true }], visual: 'shield',
  },
  'harbor-ebb': {
    id: 'harbor-ebb', name: '退潮', description: '镜面展开，5 秒内所受伤害提高 30%。',
    icon: 'debuff', type: 'active', target: 'self', rule: 'self',
    effects: [{ type: 'status', status: 'harbor-ebb', guaranteed: true }], visual: 'debuff',
  },
  'hunt-harbor-reflection': {
    id: 'hunt-harbor-reflection', name: '回光潮', description: '涨潮时减伤 40%，持续 5 秒。被主动技能打伤时恢复 850 点生命，每秒最多触发一次。',
    icon: 'shield', type: 'active', target: 'self', rule: 'self',
    effects: [{ type: 'status', status: 'hunt-harbor-reflection', guaranteed: true }], visual: 'shield',
  },
}
