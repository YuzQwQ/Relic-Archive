import type { SkillDefinition, StatusDefinition } from '../core/types'

export const towerStatuses: Record<string, StatusDefinition> = {
  'tower-bridge-link': {
    id: 'tower-bridge-link', name: '悬桥连索', icon: 'shield', duration: null,
    share: { fraction: 0.5, recipient: 'nearestAlly' },
  },
}

export const towerSkills: Record<string, SkillDefinition> = {
  'tower-anchor': {
    id: 'tower-anchor', name: '锚定桥面', type: 'active', icon: 'shield',
    description: '悬桥晶核将一半伤害转移给最近的存活护卫。两名护卫都倒下后不再分担。',
    rule: 'self', target: 'self', visual: 'shield',
    effects: [{ type: 'status', status: 'tower-bridge-link', guaranteed: true }],
  },
  'tower-chime': {
    id: 'tower-chime', name: '逆鸣', type: 'active', icon: 'debuff',
    description: '点名后排最近的队员，3 秒后抽走最多 22 点能量。在这期间释放主动技能可解除点名。',
    rule: 'back', target: 'enemy', visual: 'debuff',
    effects: [{ type: 'status', status: 'hunt-energy-mark', guaranteed: true }],
  },
}
