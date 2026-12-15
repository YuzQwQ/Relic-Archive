import type { BaseStats, BattleConfig, BattleTrigger, BattleUnitConfig, Cell, Footprint } from '../core/types'
import { archiveEnemies, archiveStages as archiveRoute } from './archive'
import { crystalEnemies, crystalStages as crystalRoute } from './crystal'
import { harborEnemies, harborStages as harborRoute } from './harbor'
import { hardEncounters } from './hardEncounters'
import { getHuntStage, huntEnemies, huntingStages } from './hunts'
import { FORGE_MATERIAL_ID, hardRewards } from './loot'
import type { LootItem } from './loot'
import { railwayEnemies, railwayStages as railwayRoute } from './railway'
import { recruitmentRewards } from './recruitRewards'
import { towerEnemies, towerStages } from './tower'

export { getHuntStage, huntingStages, isHuntReward } from './hunts'
export type { HuntingStage } from './hunts'
export { towerStages } from './tower'
export type { TowerStage } from './tower'

export interface EnemyDefinition extends Pick<BattleUnitConfig, 'ignoreStatCaps' | 'damageImmunities' | 'statusImmunities'> {
  id: string
  name: string
  description?: string
  sprite: string
  stats: BaseStats
  attack: string
  footprint?: Footprint
  skills?: string[]
  triggers?: BattleTrigger[]
}

export interface StageEnemy extends Cell {
  enemyId: string
  statScale?: number
  stats?: Partial<BaseStats>
}

export interface StageDefinition {
  id: string
  number: string
  name: string
  description: string
  kind: 'normal' | 'elite' | 'boss' | 'challenge'
  background: string
  recommendation?: string
  victoryStory?: string
  enemies: StageEnemy[]
  timeLimit: number
  energyRules?: BattleConfig['energyRules']
  lootTable: string
  forgeDust: number
  /** Named weapons granted on every victory, independently of the equipment drop table. */
  weaponDrops?: readonly string[]
  repeatLootOnly?: boolean
  firstClear: LootItem[]
  requires?: string[]
}

export interface ChapterDefinition {
  id: string
  number: number
  title: string
  name: string
  intro?: string
  stages: readonly StageDefinition[]
}

export const enemies: Record<string, EnemyDefinition> = {
  slime: {
    id: 'slime', name: '苔团', sprite: 'slime', stats: { maxHp: 365, attack: 29, defense: 11, resistance: 15, attackSpeed: 0.82 },
    attack: 'strike', skills: ['pounce'],
  },
  raider: {
    id: 'raider', name: '林间袭击者', sprite: 'raider', stats: { maxHp: 470, attack: 38, defense: 14, resistance: 12, attackSpeed: 1.06 },
    attack: 'strike', skills: ['pounce'],
  },
  brute: {
    id: 'brute', name: '苔甲巨兽', sprite: 'brute', stats: { maxHp: 925, attack: 52, defense: 25, resistance: 29, attackSpeed: 0.67 },
    footprint: { lanes: 2, depths: 2 }, attack: 'strike', skills: ['brute-slam'],
  },
  'moss-guard': {
    id: 'moss-guard', name: '苔岩盾卫', description: '在前排承受物理攻击。魔抗较低，会为自己施加护盾。',
    sprite: 'moss-guard', stats: { maxHp: 630, attack: 31, defense: 54, resistance: 16, attackSpeed: 0.84 },
    attack: 'strike', skills: ['moss-ward'],
  },
  'thorn-archer': {
    id: 'thorn-archer', name: '荆棘投手', description: '普攻和技能都瞄准最远的敌人，能越过前排打击后排。',
    sprite: 'thorn-archer', stats: { maxHp: 380, attack: 43, defense: 16, resistance: 18, attackSpeed: 1 },
    attack: 'ranged-strike', skills: ['thorn-piercer'],
  },
  'spore-tender': {
    id: 'spore-tender', name: '孢菇医师', description: '攻击较弱，优先治疗生命比例最低的友方。',
    sprite: 'spore-tender', stats: { maxHp: 430, attack: 26, defense: 17, resistance: 29, attackSpeed: 0.8 },
    attack: 'strike', skills: ['spore-mend'],
  },
  'mist-caster': {
    id: 'mist-caster', name: '雾芯术士', description: '施放沿路线贯穿的魔法，给同路站位的队伍施加压力。',
    sprite: 'mist-caster', stats: { maxHp: 450, attack: 38, defense: 19, resistance: 34, attackSpeed: 0.9 },
    attack: 'magic-strike', skills: ['mist-rake'],
  },
  'grove-warden': {
    id: 'grove-warden', name: '雾根巨兽', description: '大型首领，反复震击十字区域，低生命时获得护盾。',
    sprite: 'brute', stats: { maxHp: 3600, attack: 139, defense: 49, resistance: 41, attackSpeed: 0.75 },
    footprint: { lanes: 2, depths: 2 }, attack: 'strike',
    triggers: [
      { skill: 'brute-slam', when: { at: 4, every: 8 } },
      { skill: 'guardian-awaken', when: { hpBelow: 0.45 } },
    ],
  },
  guardian: {
    id: 'guardian', name: '沉眠守卫', sprite: 'bosses/guardian',
    stats: { maxHp: 5000, attack: 70, defense: 39, resistance: 45, attackSpeed: 0.83, effectResistance: 0.12 },
    statusImmunities: ['staggered'],
    footprint: { lanes: 3, depths: 3 }, attack: 'strike',
    triggers: [
      { skill: 'guardian-wave', when: { at: 5, every: 10 } },
      { skill: 'guardian-awaken', when: { hpBelow: 0.47 } },
    ],
  },
  ...archiveEnemies,
  ...crystalEnemies,
  ...railwayEnemies,
  ...harborEnemies,
  ...huntEnemies,
  ...towerEnemies,
}

const forestRoute: readonly StageDefinition[] = [
  {
    id: 'forest', number: '1-1', name: '林径入口', description: '穿过雾林，清除盘踞入口的怪物。', kind: 'normal', background: 'forest',
    enemies: [
      { enemyId: 'brute', lane: 0, depth: 0, statScale: 1.10 },
      { enemyId: 'slime', lane: 1, depth: 2, statScale: 1.12 },
      { enemyId: 'slime', lane: 2, depth: 0, statScale: 1.12 },
      { enemyId: 'raider', lane: 2, depth: 2, statScale: 1.10 },
    ],
    timeLimit: 60, lootTable: 'forest-cache', forgeDust: 12,
    weaponDrops: ['weapon-training-sword', 'weapon-training-catalyst'],
    firstClear: [
      { type: 'equipment', template: 'vanguard-head', rarity: 'common', mainStat: 'attack' },
      { type: 'equipment', template: 'vanguard-chest', rarity: 'common', mainStat: 'maxHp' },
      { type: 'resource', resource: 'records', count: 3 },
      { type: 'resource', resource: FORGE_MATERIAL_ID, count: 12 },
    ],
  },
  {
    id: 'forest-1-2', number: '1-2', name: '荆梢岔路', description: '盾卫拦住岔路，荆棘投手从后排越过前线。', kind: 'normal', background: 'forest',
    recommendation: '留意投手的最远索敌，避免把同一个脆皮放在所有投手的最远处。',
    enemies: [
      { enemyId: 'raider', lane: 0, depth: 0, statScale: 1.25 },
      { enemyId: 'moss-guard', lane: 1, depth: 0, statScale: 1.30 },
      { enemyId: 'thorn-archer', lane: 1, depth: 2, statScale: 1.35, stats: { attack: 53 } },
      { enemyId: 'slime', lane: 2, depth: 0, statScale: 1.25 },
      { enemyId: 'raider', lane: 2, depth: 1, statScale: 1.15 },
    ],
    timeLimit: 60, lootTable: 'forest-cache', forgeDust: 16, requires: ['forest'],
    weaponDrops: ['weapon-training-polearm'],
    firstClear: [
      { type: 'equipment', template: 'vanguard-feet', rarity: 'common', mainStat: 'maxHp' },
      { type: 'equipment', template: 'archive-seal', rarity: 'common', mainStat: 'normalDamageBonus' },
    ],
  },
  {
    id: 'forest-1-3', number: '1-3', name: '孢雾哨口', description: '医师持续治疗前线，投手的交叉火力会压低后排血线。', kind: 'normal', background: 'forest',
    recommendation: '给前排穿戴守望装备，先解决敌方治疗或后排输出。',
    enemies: [
      { enemyId: 'moss-guard', lane: 0, depth: 0, statScale: 1.32 },
      { enemyId: 'thorn-archer', lane: 0, depth: 2, statScale: 1.28 },
      { enemyId: 'raider', lane: 1, depth: 0, statScale: 1.28 },
      { enemyId: 'spore-tender', lane: 1, depth: 2, statScale: 1.23 },
      { enemyId: 'slime', lane: 2, depth: 0, statScale: 1.23 },
      { enemyId: 'thorn-archer', lane: 2, depth: 2, statScale: 1.28 },
    ],
    timeLimit: 60, lootTable: 'forest-cache', forgeDust: 20, requires: ['forest-1-2'],
    weaponDrops: ['weapon-training-ranged'],
    firstClear: [
      { type: 'equipment', template: 'ember-head', rarity: 'fine', mainStat: 'attack' },
      { type: 'equipment', template: 'ember-wrists', rarity: 'fine', mainStat: 'attack' },
    ],
  },
  {
    id: 'forest-1-4', number: '1-4', name: '苔甲围猎', description: '精英巨兽占据上、中两路，队伍会同时面对冲击与魔法贯穿。', kind: 'elite', background: 'forest',
    recommendation: '给主力集齐余烬两件套，后排尽量避开术士所在路线。',
    enemies: [
      { enemyId: 'brute', lane: 0, depth: 0, statScale: 1.67, stats: { attack: 80 } },
      { enemyId: 'mist-caster', lane: 0, depth: 2, statScale: 1.40, stats: { attack: 49 } },
      { enemyId: 'spore-tender', lane: 1, depth: 2, statScale: 1.40, stats: { attack: 34 } },
      { enemyId: 'moss-guard', lane: 2, depth: 0, statScale: 1.49, stats: { attack: 42 } },
      { enemyId: 'thorn-archer', lane: 2, depth: 2, statScale: 1.58, stats: { attack: 62 } },
    ],
    timeLimit: 45, lootTable: 'chapter-elite-cache', forgeDust: 26, requires: ['forest-1-3'],
    firstClear: [
      { type: 'equipment', template: 'vanguard-wrists', rarity: 'fine', mainStat: 'resistance' },
      { type: 'equipment', template: 'vanguard-accessory', rarity: 'fine', mainStat: 'damageReduction' },
    ],
  },
  {
    id: 'forest-1-5', number: '1-5', name: '雾根巨兽', description: '巨兽按时间施放十字踏击，低生命时会强化物防并获得护盾。', kind: 'boss', background: 'forest',
    recommendation: '让穿戴装备的承伤位站上路前排接住巨兽，分散队伍以减少踏击的波及范围。',
    enemies: [
      { enemyId: 'grove-warden', lane: 0, depth: 0 },
      { enemyId: 'mist-caster', lane: 2, depth: 0, statScale: 1.50, stats: { maxHp: 745, attack: 69 } },
      { enemyId: 'thorn-archer', lane: 2, depth: 2, statScale: 1.60, stats: { maxHp: 670, attack: 83 } },
    ],
    timeLimit: 45, lootTable: 'fogroot-cache', forgeDust: 36, repeatLootOnly: true, requires: ['forest-1-4'],
    weaponDrops: ['weapon-field-sword'],
    firstClear: [
      { type: 'equipment', template: 'fogroot-head', rarity: 'fine', mainStat: 'attack' },
      { type: 'equipment', template: 'fogroot-chest', rarity: 'fine', mainStat: 'maxHp' },
      { type: 'resource', resource: 'records', count: 3 },
    ],
  },
  {
    id: 'forest-1-6', number: '1-6', name: '深林营地', description: '三路盾卫掩护后方支援，逐个击破才能拆开阵线。', kind: 'normal', background: 'forest',
    recommendation: '保留法术输出以突破盾卫的高物防，给治疗与另一名输出分配过渡装备。',
    enemies: [
      { enemyId: 'moss-guard', lane: 0, depth: 0, statScale: 1.95, stats: { maxHp: 1110 } },
      { enemyId: 'thorn-archer', lane: 0, depth: 2, statScale: 1.75, stats: { maxHp: 600 } },
      { enemyId: 'moss-guard', lane: 1, depth: 0, statScale: 1.85, stats: { maxHp: 1050 } },
      { enemyId: 'spore-tender', lane: 1, depth: 2, statScale: 1.85, stats: { maxHp: 720 } },
      { enemyId: 'moss-guard', lane: 2, depth: 0, statScale: 1.85, stats: { maxHp: 1050 } },
      { enemyId: 'mist-caster', lane: 2, depth: 2, statScale: 1.85, stats: { maxHp: 750 } },
    ],
    timeLimit: 65, lootTable: 'mosswalker-cache', forgeDust: 40, requires: ['forest-1-5'],
    weaponDrops: ['weapon-field-polearm'],
    firstClear: [
      { type: 'equipment', template: 'ember-head' },
      { type: 'equipment', template: 'ember-wrists' },
      { type: 'equipment', template: 'mosswalker-feet', rarity: 'fine', mainStat: 'attackSpeed' },
    ],
  },
  {
    id: 'forest-1-7', number: '1-7', name: '交雾断崖', description: '术士沿上路与下路打出贯穿，中路医师为两翼补血。', kind: 'normal', background: 'forest',
    recommendation: '分散同路角色，调整技能攻击中排或快速截断治疗。',
    enemies: [
      { enemyId: 'moss-guard', lane: 0, depth: 0, statScale: 1.83, stats: { attack: 48 } },
      { enemyId: 'mist-caster', lane: 0, depth: 1, statScale: 2.02, stats: { attack: 65 } },
      { enemyId: 'raider', lane: 1, depth: 0, statScale: 1.83, stats: { attack: 59 } },
      { enemyId: 'spore-tender', lane: 1, depth: 1, statScale: 1.83, stats: { attack: 41 } },
      { enemyId: 'moss-guard', lane: 2, depth: 0, statScale: 1.83, stats: { attack: 48 } },
      { enemyId: 'mist-caster', lane: 2, depth: 1, statScale: 2.02, stats: { attack: 65 } },
    ],
    timeLimit: 65, lootTable: 'morningdew-cache', forgeDust: 40, requires: ['forest-1-6'],
    weaponDrops: ['weapon-field-ranged'],
    firstClear: [
      { type: 'equipment', template: 'ember-accessory', rarity: 'fine', mainStat: 'skillDamageBonus' },
      { type: 'equipment', template: 'vanguard-head', rarity: 'fine', mainStat: 'attack' },
      { type: 'equipment', template: 'morningdew-accessory', rarity: 'fine', mainStat: 'healingBonus' },
    ],
  },
  {
    id: 'forest-1-8', number: '1-8', name: '巨兽警戒线', description: '精英巨兽占据中、下两路，后方治疗和远程协同作战。', kind: 'elite', background: 'forest',
    recommendation: '用成套装备稳住承伤位，保留能打到多个目标的主动技能。',
    enemies: [
      { enemyId: 'raider', lane: 0, depth: 0, statScale: 2.05, stats: { attack: 53 } },
      { enemyId: 'mist-caster', lane: 0, depth: 1, statScale: 2.10, stats: { attack: 54 } },
      { enemyId: 'spore-tender', lane: 0, depth: 2, statScale: 1.95, stats: { attack: 34 } },
      { enemyId: 'brute', lane: 1, depth: 0, statScale: 2.45, stats: { attack: 86 } },
      { enemyId: 'thorn-archer', lane: 1, depth: 2, statScale: 2.15, stats: { attack: 62 } },
      { enemyId: 'thorn-archer', lane: 2, depth: 2, statScale: 2.05, stats: { attack: 59 } },
    ],
    timeLimit: 68, lootTable: 'chapter-elite-cache', forgeDust: 45, requires: ['forest-1-7'],
    weaponDrops: ['weapon-field-catalyst'],
    firstClear: [
      { type: 'equipment', template: 'ember-chest', rarity: 'fine', mainStat: 'maxHp' },
      { type: 'equipment', template: 'ember-feet', rarity: 'fine', mainStat: 'attackSpeed' },
    ],
  },
  {
    id: 'forest-1-9', number: '1-9', name: '遗迹门阵', description: '前排封住所有路线，术士、远程和治疗同时覆盖三路。', kind: 'challenge', background: 'ruins',
    recommendation: '整队穿戴合适装备，并针对敌方中后排调整站位与技能。',
    enemies: [
      { enemyId: 'moss-guard', lane: 0, depth: 0, statScale: 1.85, stats: { attack: 42 } },
      { enemyId: 'mist-caster', lane: 0, depth: 1, statScale: 1.76, stats: { attack: 49 } },
      { enemyId: 'thorn-archer', lane: 0, depth: 2, statScale: 1.76, stats: { attack: 55 } },
      { enemyId: 'moss-guard', lane: 1, depth: 0, statScale: 1.89, stats: { attack: 43 } },
      { enemyId: 'spore-tender', lane: 1, depth: 2, statScale: 1.89, stats: { attack: 36 } },
      { enemyId: 'moss-guard', lane: 2, depth: 0, statScale: 1.81, stats: { attack: 41 } },
      { enemyId: 'mist-caster', lane: 2, depth: 1, statScale: 1.76, stats: { attack: 49 } },
      { enemyId: 'raider', lane: 2, depth: 2, statScale: 1.76, stats: { attack: 65 } },
    ],
    timeLimit: 55, lootTable: 'chapter-elite-cache', forgeDust: 50, requires: ['forest-1-8'],
    firstClear: [{ type: 'equipment', template: 'ember-accessory' }, { type: 'equipment', template: 'archive-seal', rarity: 'common' }],
  },
  {
    id: 'ruins', number: '1-10', name: '沉眠遗迹', description: '深入石室，迎战占据整个战场的沉眠守卫。', kind: 'boss', background: 'ruins',
    recommendation: '给承伤位穿成套装备并放在上路前排，分散主力应对定时魔法冲击。',
    enemies: [{ enemyId: 'guardian', lane: 0, depth: 0, statScale: 2.35 }],
    timeLimit: 60, lootTable: 'guardian-cache', forgeDust: 70, requires: ['forest-1-9'],
    firstClear: [
      { type: 'equipment', template: 'ember-wrists', rarity: 'rare', mainStat: 'attack' },
      { type: 'resource', resource: 'records', count: 8 },
    ],
  },
]

function withRecruitmentRewards(route: readonly StageDefinition[]): readonly StageDefinition[] {
  return route.map(stage => {
    const grants = Object.entries(recruitmentRewards(stage.number)).map(([resource, count]): LootItem =>
      ({ type: 'resource', resource, count }),
    )
    return { ...stage, firstClear: [...stage.firstClear, ...grants] }
  })
}

export const chapterStages = withRecruitmentRewards(forestRoute)
export const archiveStages = withRecruitmentRewards(archiveRoute)
export const crystalStages = withRecruitmentRewards(crystalRoute)
export const railwayStages = withRecruitmentRewards(railwayRoute)
export const harborStages = withRecruitmentRewards(harborRoute)

export const campaignChapters: readonly ChapterDefinition[] = [
  { id: 'forest', number: 1, title: '第一章 · 迷雾林径', name: '迷雾林径', stages: chapterStages },
  {
    id: 'archive', number: 2, title: '第二章 · 旧档回廊', name: '旧档回廊', stages: archiveStages,
    intro: '沉眠守卫身后的石阶通往封存旧档案的地下回廊。石门深处仍传出封库指令。',
  },
  {
    id: 'crystal', number: 3, title: '第三章 · 裂晶沉井', name: '裂晶沉井', stages: crystalStages,
    intro: '封存目录标出了一口被遗忘的矿井。封库指令已经停止，井底的晶炉却仍在运转。',
  },
  {
    id: 'railway', number: 4, title: '第四章 · 断轨转运站', name: '断轨转运站', stages: railwayStages,
    intro: '炉心残片的运输编号指向深井之外。轨道仍在运转，站内照旧执行着上一班列车的调度指令。',
  },
  {
    id: 'harbor', number: 5, title: '第五章 · 潮汐灯港', name: '潮汐灯港', stages: harborStages,
    intro: '清单上最后一枚戳记来自潮汐灯港。港湾里响起退潮的钟声，雾中的灯塔却把光束转向了陆地。',
  },
]

export const campaignStages = campaignChapters.flatMap(chapter => chapter.stages)

// A return trip uses the original chapter's map but unlocks alongside a later
// normal chapter. Only the stages *within* a return trip depend on one another.
export const HARD_CHAPTER_OFFSET = 3
export interface HardChapter extends ChapterDefinition {
  counterpart: ChapterDefinition
  gate: StageDefinition
}

export const hardChapters: readonly HardChapter[] = hardEncounters.map((encounters, index) => {
  const original = campaignChapters[index]
  const counterpart = campaignChapters[index + HARD_CHAPTER_OFFSET]
  const gate = campaignChapters[index + HARD_CHAPTER_OFFSET - 1].stages.at(-1)!
  return {
    id: original.id, number: original.number, title: original.title, name: original.name, counterpart, gate,
    stages: encounters.map((encounter, step): StageDefinition => {
      const { name, kind, background, number } = original.stages[step]
      const progress = counterpart.stages[step]
      return {
        id: `hard-${number}`, number: `困难 ${number}`, name, kind, background,
        timeLimit: progress.timeLimit, energyRules: progress.energyRules,
        ...encounter, ...hardRewards(original.number, step + 1),
        requires: [step === 0 ? gate.id : `hard-${original.stages[step - 1].number}`],
      }
    }),
  }
})

export const hardStages = hardChapters.flatMap(chapter => chapter.stages)

export function getHardChapter(stageId: string) {
  return hardChapters.find(chapter => chapter.stages.some(stage => stage.id === stageId))
}

export const stages: Record<string, StageDefinition> = Object.fromEntries(
  [...campaignStages, ...hardStages, ...huntingStages, ...towerStages].map(stage => [stage.id, stage]),
)

export function getTowerStage(stageId: string) {
  return towerStages.find(stage => stage.id === stageId)
}

export function isHuntStage(stageId: string): boolean {
  return !!getHuntStage(stageId)
}
