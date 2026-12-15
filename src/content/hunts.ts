import { earlyHuntEnemies, earlyHuntingStages } from './earlyHunts'
import { harborArmorSets } from './loot'
import type { HuntSetId } from './loot'
import { railwayHuntEnemies, railwayHuntingStage } from './railwayHunt'
import { skills } from './skills'
import type { EnemyDefinition, StageDefinition } from './stages'

export interface HuntingStage extends StageDefinition {
  chapterId: string
  tactic: string
  rewardSets: readonly HuntSetId[]
}

export const huntEnemies: Record<string, EnemyDefinition> = {
  ...earlyHuntEnemies,
  ...railwayHuntEnemies,
  'hunt-cooling-core': {
    id: 'hunt-cooling-core', name: '冷却炉心',
    description: '护盾节点维持炉心的伤害减免，过载节点负责范围喷流。',
    sprite: 'bosses/furnace-warden', footprint: { lanes: 2, depths: 2 },
    stats: { maxHp: 14500, attack: 149, defense: 76, resistance: 88, attackSpeed: 0.78, effectResistance: 0.18 },
    attack: 'strike', statusImmunities: ['staggered'],
  },
  'hunt-shield-node': {
    id: 'hunt-shield-node', name: '护盾节点',
    description: '开战后为炉心提供 55% 伤害减免。击破节点即可解除护场。',
    sprite: 'crystal-mender',
    stats: { maxHp: 1620, attack: 24, defense: 46, resistance: 65, attackSpeed: 0.56 },
    attack: 'magic-strike',
    triggers: [{ skill: 'hunt-shield-link', when: { at: 0 } }],
  },
  'hunt-attack-node': {
    id: 'hunt-attack-node', name: '过载节点',
    description: '第 6 秒起每隔 8 秒轰击敌方聚集的 2×2 区域。击破节点可停止喷流。',
    sprite: 'crystal-conductor',
    stats: { maxHp: 1520, attack: 96, defense: 55, resistance: 42, attackSpeed: 0.74 },
    attack: 'magic-strike',
    triggers: [{ skill: 'hunt-circuit-pulse', when: { at: 6, every: 8 } }],
  },
  'hunt-backflow-overseer': {
    id: 'hunt-backflow-overseer', name: '逆流监工',
    description: '第 6 秒起每隔 12 秒点名能量最高的敌人，被点名者在 3 秒内主动施法可解除标记。监工还会周期性横扫前排。',
    sprite: 'bosses/sump-overseer', footprint: { lanes: 2, depths: 2 },
    stats: { maxHp: 15200, attack: 164, defense: 83, resistance: 83, attackSpeed: 0.78, effectResistance: 0.18 },
    attack: 'strike',
    triggers: [
      { skill: 'hunt-backflow-mark', when: { at: 6, every: 12 } },
      { skill: 'sump-sweep', when: { at: 11, every: 12 } },
    ],
  },
}

// Keep both crystal encounters and all eight of their original reward choices available after 2-10.
const crystalHunt = {
  chapterId: 'crystal', requires: ['archive-2-10'],
  rewardSets: ['railsteel', 'starweave', 'echo', 'ember', 'fogroot', 'mosswalker', 'morningdew', 'vanguard'],
} satisfies Pick<HuntingStage, 'chapterId' | 'requires' | 'rewardSets'>

export const huntingStages: readonly HuntingStage[] = [
  ...earlyHuntingStages,
  {
    ...crystalHunt, tactic: '选择先拆哪个节点',
    id: 'hunt-cooling', number: 'H-3', name: '冷却回路', kind: 'boss', background: 'crystal-furnace',
    description: '两座残存节点支撑着冷却炉心。上路的节点保护炉心，下路的节点周期性轰击队伍。',
    recommendation: `让承伤位守住上路前排。先拆下路后排的过载节点可停止喷流，也可以用上路的「${skills.skewer.name}」或手动选敌先解除炉心的护场。`,
    enemies: [
      { enemyId: 'hunt-shield-node', lane: 0, depth: 2 },
      { enemyId: 'hunt-cooling-core', lane: 0, depth: 0 },
      { enemyId: 'hunt-attack-node', lane: 2, depth: 2 },
    ],
    timeLimit: 72, lootTable: 'hunt-cache', forgeDust: 130, firstClear: [],
  },
  {
    ...crystalHunt, tactic: '抢在抽能前释放技能',
    id: 'hunt-backflow', number: 'H-4', name: '逆流', kind: 'boss', background: 'crystal-shaft',
    description: '回流管线反向运作，监工先点名能量最高的队员，再从标记者身上抽走能量。',
    recommendation: '看到逆流点名后，用被标记角色在 3 秒内释放主动技能。监工仍会横扫前排，注意保护承担伤害的队员。',
    enemies: [
      { enemyId: 'hunt-backflow-overseer', lane: 0, depth: 0 },
      { enemyId: 'crystal-sharpshooter', lane: 2, depth: 1, statScale: 0.92 },
      { enemyId: 'crystal-mender', lane: 2, depth: 2, statScale: 0.95 },
    ],
    timeLimit: 70, lootTable: 'hunt-cache', forgeDust: 140, firstClear: [],
  },
  railwayHuntingStage,
  {
    id: 'hunt-harbor', number: 'H-6', name: '回光潮', chapterId: 'harbor', kind: 'boss', background: 'harbor-core',
    tactic: '涨潮收手，退潮集火',
    description: '每隔 15 秒涨潮一次。涨潮的 5 秒内，守灯人减伤 40%，每次被主动技能打伤还会恢复 850 生命，每秒至多一次。',
    recommendation: '第 5 秒涨潮，手动保留伤害技能或转攻上路的引灯童子。第 10 秒退潮，守灯人所受伤害提高 30%，趁这 5 秒集火。普攻和持续伤害不会触发回光。',
    enemies: [
      { enemyId: 'hunt-harbor-keeper', lane: 1, depth: 0 },
      { enemyId: 'harbor-lantern', lane: 0, depth: 2, statScale: 1.22 },
      { enemyId: 'harbor-jelly', lane: 0, depth: 1, statScale: 1.1 },
    ],
    requires: ['harbor-5-10'], timeLimit: 90, lootTable: 'hunt-cache', forgeDust: 400, firstClear: [],
    rewardSets: [...railwayHuntingStage.rewardSets, ...harborArmorSets],
  },
]

export function getHuntStage(stageId: string) {
  return huntingStages.find(stage => stage.id === stageId)
}

export function isHuntReward(stageId: string, setId: unknown): setId is HuntSetId {
  return getHuntStage(stageId)?.rewardSets.some(id => id === setId) ?? false
}
