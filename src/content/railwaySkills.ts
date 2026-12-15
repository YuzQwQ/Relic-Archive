import type { SkillDefinition, StatusDefinition } from '../core/types'

export const railwayStatuses: Record<string, StatusDefinition> = {
  'railway-lock-stalled': {
    id: 'railway-lock-stalled', name: '停机', icon: 'debuff', duration: 3,
    stun: true, tags: ['harmful', 'control'], cleansable: false,
  },
  'railway-braking': {
    id: 'railway-braking', name: '紧急制动', icon: 'shield', duration: 6,
    cleansable: false,
  },
  'railway-unloading': {
    id: 'railway-unloading', name: '卸压', icon: 'debuff', duration: 4,
    tags: ['harmful'], cleansable: false,
    modifiers: [
      { stat: 'defense', mode: 'percent', value: -0.25 },
      { stat: 'resistance', mode: 'percent', value: -0.25 },
    ],
  },
}

export const railwaySkills: Record<string, SkillDefinition> = {
  'railway-quiet-bolt': {
    id: 'railway-quiet-bolt', name: '轨钉射击', description: '对本路最靠前的敌人发射轨钉。',
    icon: 'attack', type: 'attack', target: 'enemy', rule: 'sameLaneFront', fallback: 'none',
    effects: [{ type: 'damage', damageType: 'physical', scale: 0.9 }], visual: 'attack',
  },
  'railway-bolt': {
    id: 'railway-bolt', name: '定轨贯射', description: '标记本路，2 秒后对该路最靠前的敌人造成 125% 攻击力的物理伤害。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'sameLaneFront', fallback: 'none',
    area: { shape: 'lane', maxTargets: 1 }, telegraph: 2,
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.25 }], visual: 'attack',
  },
  'railway-cannon-fire': {
    id: 'railway-cannon-fire', name: '轨炮轰击', description: '预警 2 秒后轰击人数最多的一路。首位承受 150% 攻击力的物理伤害，同路其余敌人承受 60%。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'mostPopulatedLane',
    area: { shape: 'lane' }, telegraph: 2,
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.5, falloff: { mode: 'list', values: [1, 0.4, 0.4] } }],
    visual: 'attack',
  },
  'railway-reinforce': {
    id: 'railway-reinforce', name: '压封装甲', description: '为生命比例最低的前排友军附加 400 点护盾，持续 5 秒。',
    icon: 'shield', type: 'active', target: 'ally', rule: 'lowestHpRatio',
    conditions: [{ type: 'targetDepth', depth: 0 }],
    effects: [{ type: 'shield', flat: 400, duration: 5, group: 'railway-reinforce', stacking: 'strongest' }],
    visual: 'shield',
  },
  'railway-drain': {
    id: 'railway-drain', name: '逆轨抽能', description: '点名当前能量最高的敌人，2 秒后扣除其最多 12 点能量。',
    icon: 'debuff', type: 'active', target: 'enemy', rule: 'highestEnergy', telegraph: 2,
    effects: [{ type: 'energy', amount: -12 }], visual: 'debuff',
  },
  'railway-refraction': {
    id: 'railway-refraction', name: '折返晶脉', description: '在覆盖人数最多的十字区域施加晶裂，3 秒后在相同区域补发一次。',
    icon: 'magic', type: 'active', target: 'enemy', rule: 'mostTargets', area: { shape: 'cross' },
    followUp: { skill: 'railway-fissure-echo', after: 3 },
    effects: [{ type: 'status', status: 'crystal-fissure' }], visual: 'magic',
  },
  'railway-fissure-echo': {
    id: 'railway-fissure-echo', name: '晶裂补发', description: '在此前标记的十字区域再次施加晶裂。',
    icon: 'debuff', type: 'active', target: 'enemy', rule: 'mostTargets', area: { shape: 'cross' },
    effects: [{ type: 'status', status: 'crystal-fissure' }], visual: 'debuff',
  },
  'railway-lock-shield': {
    id: 'railway-lock-shield', name: '闭锁护盾', description: '展开 1,100 点护盾，持续 5 秒。护盾被击破时停机 3 秒。',
    icon: 'shield', type: 'active', target: 'self', rule: 'self',
    effects: [{
      type: 'shield', flat: 1100, duration: 5, group: 'railway-lock-shield', stacking: 'replace',
      onBreak: [{ type: 'status', status: 'railway-lock-stalled', guaranteed: true }],
    }],
    visual: 'shield',
  },
  'railway-lock-sweep': {
    id: 'railway-lock-sweep', name: '锁闸横扫', description: '对敌方前排造成 125% 攻击力的物理伤害。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'front',
    area: { shape: 'depth', center: 'cell', cell: { lane: 1, depth: 0 } },
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.25 }], visual: 'attack',
  },
  'railway-dispatch-impact': {
    id: 'railway-dispatch-impact', name: '整路冲压', description: '预警 2 秒后冲压人数最多的一路，同人数依次优先中路、上路、下路。首位承受 175% 攻击力的物理伤害，同路其余敌人承受 65%。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'mostPopulatedLane',
    area: { shape: 'lane' }, telegraph: 2, interceptable: true,
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.75, falloff: { mode: 'list', values: [1, 0.65 / 1.75, 0.65 / 1.75] } }],
    visual: 'attack',
  },
  'railway-emergency-brake': {
    id: 'railway-emergency-brake', name: '紧急制动', description: '展开 1,800 点护盾，最多持续 6 秒，暂停冲压。击破护盾后进入 4 秒卸压，物防和魔抗各降低 25%。',
    icon: 'shield', type: 'active', target: 'self', rule: 'self',
    effects: [
      { type: 'status', status: 'railway-braking', guaranteed: true },
      {
        type: 'shield', flat: 1800, duration: 6, group: 'railway-emergency-brake', stacking: 'replace',
        onBreak: [
          { type: 'consume', status: 'railway-braking' },
          { type: 'status', status: 'railway-unloading', guaranteed: true },
        ],
      },
    ],
    visual: 'shield',
  },
}
