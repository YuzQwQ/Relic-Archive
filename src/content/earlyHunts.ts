import type { SkillDefinition, StatusDefinition } from '../core/types'
import type { HuntingStage } from './hunts'
import type { EnemyDefinition } from './stages'

const bloom = 'hunt-grove-bloom'
const physicalSeal = 'hunt-physical-seal'
const magicSeal = 'hunt-magic-seal'

export const earlyHuntStatuses: Record<string, StatusDefinition> = {
  [bloom]: {
    id: bloom, name: '回春蓄力', icon: 'heal', duration: 4,
    period: { every: 4, effects: [{ type: 'heal', flat: 900, canCrit: false }] },
    reactions: [{
      event: 'damaged', when: 'target', match: { source: 'skill', positiveAmount: true },
      target: 'self', effects: [{ type: 'consume', status: bloom }],
    }],
  },
  [physicalSeal]: {
    id: physicalSeal, name: '物理免疫', icon: 'shield', duration: 5, damageImmunities: ['physical'],
  },
  [magicSeal]: {
    id: magicSeal, name: '魔法免疫', icon: 'magic', duration: 5, damageImmunities: ['magic'],
  },
}

export const earlyHuntSkills: Record<string, SkillDefinition> = {
  'hunt-gather-dew': {
    id: 'hunt-gather-dew', name: '凝露回春',
    description: '蓄力 4 秒后恢复 900 点生命。蓄力期间受到主动技能伤害会中断回春。',
    icon: 'heal', type: 'active', target: 'self', rule: 'self',
    effects: [{ type: 'status', status: bloom, guaranteed: true }], visual: 'heal',
  },
  'hunt-seal-steel': {
    id: 'hunt-seal-steel', name: '封存铁卷', description: '使自身免疫物理伤害，持续 5 秒。',
    icon: 'shield', type: 'active', target: 'self', rule: 'self',
    effects: [{ type: 'status', status: physicalSeal, guaranteed: true }], visual: 'shield',
  },
  'hunt-seal-runes': {
    id: 'hunt-seal-runes', name: '封存咒卷', description: '使自身免疫魔法伤害，持续 5 秒。',
    icon: 'magic', type: 'active', target: 'self', rule: 'self',
    effects: [{ type: 'status', status: magicSeal, guaranteed: true }], visual: 'magic',
  },
}

export const earlyHuntEnemies: Record<string, EnemyDefinition> = {
  'hunt-grove-guardian': {
    id: 'hunt-grove-guardian', name: '回春守卫',
    description: '第 6 秒起每隔 12 秒蓄力回春。守卫还会周期性震击十字区域。',
    sprite: 'bosses/guardian', footprint: { lanes: 3, depths: 3 },
    stats: { maxHp: 12500, attack: 168, defense: 94, resistance: 104, attackSpeed: 0.83, effectResistance: 0.12 },
    attack: 'strike', statusImmunities: ['staggered'],
    triggers: [
      { skill: 'hunt-gather-dew', when: { at: 6, every: 12 } },
      { skill: 'guardian-wave', when: { at: 5, every: 10 } },
    ],
  },
  'hunt-seal-inspector': {
    id: 'hunt-seal-inspector', name: '封印巡检官',
    description: '开场先免疫物理伤害，之后每 6 秒切换一次免疫类型。每道封印持续 5 秒。',
    sprite: 'bosses/axle-inspector', footprint: { lanes: 2, depths: 2 },
    stats: { maxHp: 8500, attack: 150, defense: 75, resistance: 75, attackSpeed: 0.74, effectResistance: 0.15 },
    attack: 'strike', statusImmunities: ['staggered'],
    triggers: [
      { skill: 'hunt-seal-steel', when: { at: 0, every: 12 } },
      { skill: 'hunt-seal-runes', when: { at: 6, every: 12 } },
    ],
  },
}

export const earlyHuntingStages: readonly HuntingStage[] = [
  {
    id: 'hunt-grove', number: 'H-1', name: '雾林回春', chapterId: 'forest', kind: 'boss', background: 'forest',
    tactic: '留技能打断守卫回春',
    description: '雾林的晨露沿石纹汇入守卫胸口。凝露 4 秒后，守卫将恢复 900 点生命。',
    recommendation: '让承伤位守住上路前排。等守卫开始蓄力，再用主动技能对它造成伤害。普攻和持续伤害无法打断回春。',
    enemies: [{ enemyId: 'hunt-grove-guardian', lane: 0, depth: 0 }],
    requires: ['ruins'], timeLimit: 65, lootTable: 'hunt-cache', forgeDust: 75, firstClear: [],
    rewardSets: ['mosswalker', 'morningdew', 'vanguard'],
  },
  {
    id: 'hunt-archive', number: 'H-2', name: '双重封印', chapterId: 'archive', kind: 'boss', background: 'archive',
    tactic: '交替使用物理和魔法',
    description: '巡检官轮流封存铁卷与咒卷。两道封印交替时，有 1 秒空档可以全力进攻。',
    recommendation: '派一人去下路牵制刻录者。巡检官免疫物理时用魔法，免疫魔法时用物理攻击。',
    enemies: [
      { enemyId: 'hunt-seal-inspector', lane: 0, depth: 0 },
      { enemyId: 'echo-scribe', lane: 2, depth: 2 },
    ],
    requires: ['archive-2-5'], timeLimit: 60, lootTable: 'hunt-cache', forgeDust: 105, firstClear: [],
    rewardSets: ['railsteel', 'starweave', 'ember', 'fogroot'],
  },
]
