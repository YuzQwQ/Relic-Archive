import type { SkillDefinition, StatusDefinition } from '../core/types'
import type { HuntingStage } from './hunts'
import { railwayEnemies } from './railway'
import type { EnemyDefinition } from './stages'

const chargeCycle = { at: 6, every: 15 }
const chargeWindow = 3
const stalled = 'hunt-railway-stalled'

export const railwayHuntStatuses: Record<string, StatusDefinition> = {
  [stalled]: {
    // 即便护盾刚出现就被打破，停机也要覆盖冲闸结算的那一刻。
    id: stalled, name: '停机 · 冲闸中断', icon: 'debuff', duration: chargeWindow + 1,
    stun: true, tags: ['harmful', 'control'], cleansable: false,
  },
}

export const railwayHuntSkills: Record<string, SkillDefinition> = {
  'hunt-railway-shield': {
    id: 'hunt-railway-shield', name: '冲闸蓄力',
    description: '展开 1,500 点锁闸护盾。3 秒内击破护盾可中断本次冲闸，并使机偶停机 4 秒。',
    icon: 'shield', type: 'active', target: 'self', rule: 'self',
    effects: [{
      type: 'shield', flat: 1500, duration: chargeWindow, group: 'railway-lock-shield', stacking: 'replace',
      onBreak: [{ type: 'status', status: stalled, guaranteed: true }],
    }],
    visual: 'shield',
  },
  'hunt-railway-charge': {
    id: 'hunt-railway-charge', name: '末班冲闸',
    description: '锁定人数最多的一路，3 秒后对首位造成攻击力 200% 的物理伤害，对同路其余目标造成 80%。',
    icon: 'attack', type: 'active', target: 'enemy', rule: 'mostPopulatedLane',
    area: { shape: 'lane' }, telegraph: chargeWindow, interceptable: true,
    effects: [{ type: 'damage', damageType: 'physical', scale: 2, falloff: { mode: 'list', values: [1, 0.4, 0.4] } }],
    visual: 'attack',
  },
}

export const railwayHuntEnemies: Record<string, EnemyDefinition> = {
  'hunt-railway-lockwork': {
    id: 'hunt-railway-lockwork', name: '末班锁闸机', sprite: 'bosses/railway-lockwork',
    description: '第 6 秒起每隔 15 秒展开 1,500 点护盾，锁定人数最多的一路。破盾后停机 4 秒。',
    stats: { maxHp: 30000, attack: 220, defense: 101, resistance: 104, attackSpeed: 0.76, effectResistance: 0.22 },
    footprint: { lanes: 2, depths: 2 }, attack: 'strike', statusImmunities: ['staggered'],
    triggers: [
      { skill: 'hunt-railway-shield', when: chargeCycle },
      { skill: 'hunt-railway-charge', when: chargeCycle },
    ],
  },
  'hunt-railway-drainer': {
    ...railwayEnemies['railway-drainer'],
    id: 'hunt-railway-drainer', name: '值夜回流员',
    description: '在每次冲闸蓄力前点名能量最高的队员，预警 2 秒后抽走最多 12 点能量。',
    triggers: [{ skill: 'railway-drain', when: { at: chargeCycle.at - 3, every: chargeCycle.every } }],
  },
}

export const railwayHuntingStage: HuntingStage = {
  id: 'hunt-railway', number: 'H-5', name: '末班冲闸', kind: 'boss', chapterId: 'railway', background: 'railway-core',
  tactic: '限时破盾打断冲闸',
  description: '末班车早已驶离，锁闸机却还在沿着满载的轨道加速。值夜回流员正为它抽取能量。',
  recommendation: '先清上路的回流员，留一轮技能给锁闸机。预警后 3 秒内击破护盾就能打断冲闸，来不及时可让赫德截击首击。',
  enemies: [
    { enemyId: 'hunt-railway-lockwork', lane: 1, depth: 0 },
    { enemyId: 'hunt-railway-drainer', lane: 0, depth: 2 },
  ],
  requires: ['railway-4-10'], timeLimit: 80, lootTable: 'hunt-cache', forgeDust: 340, firstClear: [],
  rewardSets: ['bulwark', 'dawnprayer', 'prismfire', 'furnacebreak'],
}
