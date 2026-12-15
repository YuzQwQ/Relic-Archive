import type { SkillDefinition, StatusDefinition } from '../core/types'

export const crystalStatuses: Record<string, StatusDefinition> = {
  'crystal-fissure': {
    id: 'crystal-fissure', name: '晶裂', icon: 'debuff', duration: 5,
    maxStacks: 1, stacking: 'replace', refresh: 'reset', cleansable: true, tags: ['harmful'],
    modifiers: [{ stat: 'healingReceivedBonus', mode: 'flat', value: -0.25 }],
  },
  'furnace-fracture': {
    id: 'furnace-fracture', name: '炉壁开裂', icon: 'buff', duration: 10,
    maxStacks: 1, stacking: 'replace', refresh: 'reset',
    modifiers: [
      { stat: 'attack', mode: 'percent', value: 0.20 },
      { stat: 'defense', mode: 'percent', value: -0.30 },
    ],
  },
}

export const crystalSkills: Record<string, SkillDefinition> = {
  'crystal-shell': {
    id: 'crystal-shell', name: '凝晶覆壳', description: '按自身魔抗获得护盾，持续 4 秒。',
    icon: 'shield', type: 'active', energy: 40, target: 'self', rule: 'self',
    effects: [{ type: 'shield', terms: [{ stat: 'resistance', scale: 1.25 }], flat: 20, duration: 4, stacking: 'strongest' }],
    visual: 'shield',
  },
  'crystal-needle': {
    id: 'crystal-needle', name: '碎晶针', description: '攻击生命比例最低的敌人，造成物理伤害。',
    icon: 'attack', type: 'attack', target: 'enemy', rule: 'lowestHpRatio',
    effects: [{ type: 'damage', damageType: 'physical', scale: 1 }],
    visual: 'attack',
  },
  'crystal-hunt': {
    id: 'crystal-hunt', name: '追裂矢', description: '对生命比例最低的敌人造成 140% 攻击力的物理伤害。',
    icon: 'attack', type: 'active', energy: 43, target: 'enemy', rule: 'lowestHpRatio',
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.40 }],
    visual: 'attack',
  },
  'crystal-refraction': {
    id: 'crystal-refraction', name: '折晶脉冲', description: '选取命中人数最多的十字区域，造成 80% 攻击力的魔法伤害并施加 5 秒晶裂。晶裂使受治疗增幅降低 25 个百分点，可净化。',
    icon: 'magic', type: 'active', energy: 45, target: 'enemy', rule: 'mostTargets', area: { shape: 'cross' },
    effects: [{ type: 'damage', damageType: 'magic', scale: 0.80 }, { type: 'status', status: 'crystal-fissure' }],
    visual: 'magic',
  },
  'crystal-repair': {
    id: 'crystal-repair', name: '补晶封隙', description: '为生命比例最低的友军净化一个负面状态，再治疗并附加短护盾。',
    icon: 'heal', type: 'active', energy: 43, target: 'ally', rule: 'lowestHpRatio',
    conditions: [{ type: 'allyHpBelow', ratio: 0.8 }],
    effects: [
      { type: 'cleanse', count: 1, tags: ['harmful'] },
      { type: 'heal', scale: 1.75, flat: 30 },
      { type: 'shield', flat: 62, duration: 3, stacking: 'strongest' },
    ],
    visual: 'heal',
  },
  'sump-siphon': {
    id: 'sump-siphon', name: '抽流点名', description: '点名当前能量最高的敌人，扣除最多 14 点能量，并造成 85% 攻击力的魔法伤害。',
    icon: 'debuff', type: 'active', target: 'enemy', rule: 'highestEnergy',
    effects: [{ type: 'energy', amount: -14 }, { type: 'damage', damageType: 'magic', scale: 0.85 }],
    visual: 'debuff',
  },
  'sump-sweep': {
    id: 'sump-sweep', name: '排压横扫', description: '对敌方前排造成 105% 攻击力的物理伤害。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'front',
    area: { shape: 'depth', center: 'cell', cell: { lane: 1, depth: 0 } },
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.05 }],
    visual: 'attack',
  },
  'furnace-burst': {
    id: 'furnace-burst', name: '四格喷流', description: '选择覆盖敌人最多的 2×2 区域，造成 120% 攻击力的魔法伤害。',
    icon: 'magic', type: 'active', target: 'enemy', rule: 'mostTargets', area: { shape: 'square2' },
    effects: [{ type: 'damage', damageType: 'magic', scale: 1.20 }],
    visual: 'magic',
  },
  'furnace-slag': {
    id: 'furnace-slag', name: '飞渣越阵', description: '向敌方后排投射晶渣，造成 140% 攻击力的物理伤害。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'back',
    area: { shape: 'depth', center: 'cell', cell: { lane: 1, depth: 2 } },
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.40 }],
    visual: 'attack',
  },
  'furnace-open': {
    id: 'furnace-open', name: '熔压破壁', description: '炉壁开裂 10 秒。期间攻击力提高 20%，物理防御降低 30%。',
    icon: 'buff', type: 'active', target: 'self', rule: 'self',
    effects: [{ type: 'status', status: 'furnace-fracture' }],
    visual: 'buff',
  },
}
