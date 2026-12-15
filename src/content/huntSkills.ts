import type { SkillDefinition, StatusDefinition } from '../core/types'
import { earlyHuntSkills, earlyHuntStatuses } from './earlyHunts'
import { railwayHuntSkills, railwayHuntStatuses } from './railwayHunt'

const coolingBarrier = 'hunt-cooling-barrier'
const energyMark = 'hunt-energy-mark'

export const huntStatuses: Record<string, StatusDefinition> = {
  ...earlyHuntStatuses,
  ...railwayHuntStatuses,
  [coolingBarrier]: {
    id: coolingBarrier, name: '节点护场', icon: 'shield', duration: 75,
    endsWhen: 'sourceDies',
    modifiers: [{ stat: 'damageReduction', mode: 'flat', value: 0.55 }],
  },
  [energyMark]: {
    id: energyMark, name: '逆流点名', icon: 'debuff', duration: 3,
    endsWhen: 'sourceDies', cleansable: false, tags: ['harmful'],
    period: { every: 3, effects: [{ type: 'energy', amount: -22 }] },
    reactions: [{
      event: 'skillAfter', when: 'source', target: 'self',
      effects: [{ type: 'consume', status: energyMark }],
    }],
  },
}

export const huntSkills: Record<string, SkillDefinition> = {
  ...earlyHuntSkills,
  ...railwayHuntSkills,
  'hunt-shield-link': {
    id: 'hunt-shield-link', name: '冷却护场',
    description: '给攻击力最高的友方提供 55% 伤害减免，护盾节点被击破时解除。',
    icon: 'shield', type: 'active', target: 'ally', rule: 'highestAttack',
    effects: [{ type: 'status', status: coolingBarrier, guaranteed: true }],
    visual: 'shield',
  },
  'hunt-circuit-pulse': {
    id: 'hunt-circuit-pulse', name: '过载喷流',
    description: '瞄准覆盖人数最多的 2×2 区域，造成攻击力 160% 的魔法伤害。',
    icon: 'magic', type: 'active', target: 'enemy', rule: 'mostTargets', area: { shape: 'square2' },
    effects: [{ type: 'damage', damageType: 'magic', scale: 1.6 }],
    visual: 'magic',
  },
  'hunt-backflow-mark': {
    id: 'hunt-backflow-mark', name: '逆流点名',
    description: '锁定当前能量最高的敌人。3 秒后抽走最多 22 点能量，被点名者先释放主动技能可解除标记。',
    icon: 'debuff', type: 'active', target: 'enemy', rule: 'highestEnergy',
    effects: [{ type: 'status', status: energyMark, guaranteed: true }],
    visual: 'debuff',
  },
}
