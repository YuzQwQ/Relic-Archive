import type { SkillDefinition, StatusDefinition } from '../core/types'

export const archiveStatuses: Record<string, StatusDefinition> = {
  'echo-mark': {
    id: 'echo-mark', name: '回响刻印', icon: 'debuff', duration: 5,
    maxStacks: 1, stacking: 'replace', refresh: 'reset', cleansable: true, tags: ['harmful'],
    modifiers: [{ stat: 'resistance', mode: 'percent', value: -0.16 }],
  },
  'inspection-mark': {
    id: 'inspection-mark', name: '巡检标记', icon: 'debuff', duration: 5,
    maxStacks: 1, stacking: 'replace', refresh: 'reset', cleansable: true, tags: ['harmful'],
    modifiers: [{ stat: 'attack', mode: 'percent', value: -0.20 }],
  },
  'regent-overload': {
    id: 'regent-overload', name: '失稳', icon: 'buff', duration: 8,
    maxStacks: 1, stacking: 'replace', refresh: 'reset',
    modifiers: [
      { stat: 'attackSpeed', mode: 'percent', value: 0.20 },
      { stat: 'resistance', mode: 'percent', value: -0.20 },
    ],
  },
}

export const archiveSkills: Record<string, SkillDefinition> = {
  'rivet-brace': {
    id: 'rivet-brace', name: '合铆架势', description: '获得持续 4 秒的物防护盾。',
    icon: 'shield', type: 'active', energy: 36, target: 'self', rule: 'self',
    effects: [{ type: 'shield', terms: [{ stat: 'defense', scale: 1.85 }], flat: 20, duration: 4, stacking: 'strongest' }],
    visual: 'shield',
  },
  'rail-bolt': {
    id: 'rail-bolt', name: '远轨矢', description: '射向最远的敌人，造成 145% 攻击力的物理伤害。',
    icon: 'attack', type: 'active', energy: 39, target: 'enemy', rule: 'farthest',
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.45 }], visual: 'attack',
  },
  'echo-stroke': {
    id: 'echo-stroke', name: '贯声刻录', description: '优先沿同路贯穿，造成逐位衰减的魔法伤害，并使命中目标的魔抗降低 16%，持续 5 秒，可净化。',
    icon: 'magic', type: 'active', energy: 42, target: 'enemy', rule: 'sameLaneFront', area: { shape: 'lane' },
    interceptable: true,
    effects: [
      { type: 'damage', damageType: 'magic', scale: 1.24, falloff: { mode: 'list', values: [1, 0.65, 0.45] } },
      { type: 'status', status: 'echo-mark' },
    ], visual: 'magic',
  },
  'archive-repair': {
    id: 'archive-repair', name: '校准修复', description: '为生命比例最低的友军恢复生命，并给予持续 3 秒的小护盾。',
    icon: 'heal', type: 'active', energy: 38, target: 'ally', rule: 'lowestHpRatio',
    conditions: [{ type: 'allyHpBelow', ratio: 0.82 }],
    effects: [{ type: 'heal', scale: 2.05, flat: 30 }, { type: 'shield', flat: 52, duration: 3, stacking: 'strongest' }],
    visual: 'heal',
  },
  'inspect-strongest': {
    id: 'inspect-strongest', name: '异常点名', description: '对攻击力最高的敌人造成物理伤害，施加可净化的巡检标记，使其攻击力降低 20%，持续 5 秒。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'highestAttack',
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.38 }, { type: 'status', status: 'inspection-mark' }], visual: 'attack',
  },
  'regent-impact': {
    id: 'regent-impact', name: '封轨冲击', description: '优先对同路敌人造成物理冲击，伤害从前排向后衰减。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'sameLaneFront', area: { shape: 'lane' },
    interceptable: true,
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.22, falloff: { mode: 'list', values: [1, 0.65, 0.45] } }], visual: 'attack',
  },
  'regent-pulse': {
    id: 'regent-pulse', name: '封库脉冲', description: '以覆盖敌人最多的十字区域为目标，造成魔法伤害。',
    icon: 'magic', type: 'active', target: 'enemy', rule: 'mostTargets', area: { shape: 'cross' },
    effects: [{ type: 'damage', damageType: 'magic', scale: 1.02 }], visual: 'magic',
  },
  'regent-destabilize': {
    id: 'regent-destabilize', name: '共鸣失稳', description: '进入 8 秒失稳期，攻速提高 20%，魔抗降低 20%。',
    icon: 'buff', type: 'active', target: 'self', rule: 'self',
    effects: [{ type: 'status', status: 'regent-overload' }], visual: 'buff',
  },
}
