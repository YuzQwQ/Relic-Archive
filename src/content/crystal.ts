import { characters } from './characters'
import { skills } from './skills'
import type { EnemyDefinition, StageDefinition } from './stages'

export const crystalEnemies: Record<string, EnemyDefinition> = {
  'crystal-guard': {
    id: 'crystal-guard', name: '晶壳守卫', description: '魔抗高于物防，会按魔抗为自己生成短护盾。',
    sprite: 'crystal-guard', stats: { maxHp: 1850, attack: 76, defense: 54, resistance: 89, attackSpeed: 0.76 },
    attack: 'strike', skills: ['crystal-shell'],
  },
  'crystal-sharpshooter': {
    id: 'crystal-sharpshooter', name: '裂晶射手', description: '普攻和追裂矢都瞄准生命比例最低的敌人，容易连续击伤同一人。',
    sprite: 'crystal-sharpshooter', stats: { maxHp: 1150, attack: 83, defense: 39, resistance: 42, attackSpeed: 0.90 },
    attack: 'crystal-needle', skills: ['crystal-hunt'],
  },
  'crystal-conductor': {
    id: 'crystal-conductor', name: '沉井导晶师', description: '对覆盖人数最多的十字区域施法，使目标受到的治疗降低。',
    sprite: 'crystal-conductor', stats: { maxHp: 1280, attack: 81, defense: 38, resistance: 66, attackSpeed: 0.82 },
    attack: 'magic-strike', skills: ['crystal-refraction'],
  },
  'crystal-mender': {
    id: 'crystal-mender', name: '晶脉修补体', description: '友方生命偏低时，为生命比例最低的目标净化、治疗并附加护盾。',
    sprite: 'crystal-mender', stats: { maxHp: 1100, attack: 54, defense: 42, resistance: 61, attackSpeed: 0.69 },
    attack: 'strike', skills: ['crystal-repair'],
  },
  'sump-overseer': {
    id: 'sump-overseer', name: '回流监工', description: '从第 6 秒起每隔 12 秒抽取当前能量最高的敌人最多 14 点能量。从第 11 秒起每隔 12 秒横扫敌方前排。',
    sprite: 'bosses/sump-overseer', stats: { maxHp: 15000, attack: 176, defense: 79, resistance: 90, attackSpeed: 0.75, effectResistance: 0.16 },
    footprint: { lanes: 2, depths: 2 }, attack: 'strike',
    triggers: [
      { skill: 'sump-siphon', when: { at: 6, every: 12 } },
      { skill: 'sump-sweep', when: { at: 11, every: 12 } },
    ],
  },
  'furnace-warden': {
    id: 'furnace-warden', name: '裂晶炉心', description: '第 6 秒起每隔 6 秒交替轰击聚集的 2×2 区域和后排。生命首次降至 50% 时炉壁开裂 10 秒，攻击力提高 20%，物理防御降低 30%。',
    sprite: 'bosses/furnace-warden', stats: { maxHp: 27600, attack: 220, defense: 98, resistance: 108, attackSpeed: 0.76, effectResistance: 0.22 },
    statusImmunities: ['staggered'], footprint: { lanes: 2, depths: 2 }, attack: 'strike',
    triggers: [
      { skill: 'furnace-burst', when: { at: 6, every: 12 } },
      { skill: 'furnace-slag', when: { at: 12, every: 12 } },
      { skill: 'furnace-open', when: { hpBelow: 0.5 } },
    ],
  },
}

export const crystalStages: readonly StageDefinition[] = [
  {
    id: 'crystal-3-1', number: '3-1', name: '井口断梯', kind: 'normal', background: 'crystal-shaft',
    description: '封存目录上标着通向沉井的运输梯。梯脚覆满晶壳，矿区守卫仍在巡逻。',
    recommendation: '让物理输出对准晶壳守卫。先熟悉敌人的高魔抗，再深入沉井。',
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, statScale: 0.94 },
      { enemyId: 'rivet-guard', lane: 1, depth: 0 },
      { enemyId: 'crystal-sharpshooter', lane: 2, depth: 1, statScale: 0.87 },
    ],
    timeLimit: 60, lootTable: 'crystal-cache', forgeDust: 136, requires: ['archive-2-10'],
    firstClear: [
      { type: 'equipment', template: 'railsteel-wrists', rarity: 'rare', mainStat: 'defense' },
      { type: 'resource', resource: 'records', count: 8 },
    ],
  },
  {
    id: 'crystal-3-2', number: '3-2', name: '埋轨前哨', kind: 'normal', background: 'crystal-shaft',
    description: '碎晶埋住旧运轨，两名射手在不同高台上寻找受伤的入侵者。',
    recommendation: '射手优先攻击生命比例最低的队员。先用护盾保住被集火的队员，再用单体治疗抬高血线。',
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, stats: { maxHp: 2150 } },
      { enemyId: 'crystal-sharpshooter', lane: 0, depth: 2, statScale: 0.92, stats: { attack: 85 } },
      { enemyId: 'crystal-guard', lane: 1, depth: 0, statScale: 0.9, stats: { maxHp: 1900 } },
      { enemyId: 'crystal-sharpshooter', lane: 2, depth: 1, statScale: 0.9 },
    ],
    timeLimit: 60, lootTable: 'crystal-cache', forgeDust: 144, requires: ['crystal-3-1'],
    firstClear: [
      { type: 'equipment', template: 'ember-wrists', rarity: 'rare', mainStat: 'critRate' },
      { type: 'resource', resource: 'records', count: 8 },
    ],
  },
  {
    id: 'crystal-3-3', number: '3-3', name: '折光岔道', kind: 'normal', background: 'crystal-shaft',
    description: '晶脉在岔道交汇，导晶师能借反射光束照出密集站位。',
    recommendation: `分散站位降低十字法术覆盖。${characters.healer.name}携带「${skills['healing-cross'].name}」，或让${characters.support.name}携带「${skills.clarify.name}」来清除晶裂。`,
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, stats: { maxHp: 2100 } },
      { enemyId: 'crystal-conductor', lane: 0, depth: 2, statScale: 0.95, stats: { maxHp: 1450, attack: 88 } },
      { enemyId: 'rivet-guard', lane: 1, depth: 0, statScale: 1.1, stats: { maxHp: 1850 } },
      { enemyId: 'crystal-sharpshooter', lane: 2, depth: 2, statScale: 0.96 },
    ],
    timeLimit: 62, lootTable: 'crystal-cache', forgeDust: 151, requires: ['crystal-3-2'],
    firstClear: [
      { type: 'equipment', template: 'fogroot-wrists', rarity: 'rare', mainStat: 'resistance' },
      { type: 'resource', resource: 'records', count: 8 },
    ],
  },
  {
    id: 'crystal-3-4', number: '3-4', name: '晶脉封桥', kind: 'elite', background: 'crystal-shaft',
    description: '横桥被厚晶壳封住，修补体在桥头不断填上裂缝。',
    recommendation: '后排修补体能净化前排守卫的破甲。先用远射或范围技能击破支援，再拆盾。',
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, statScale: 1.15, stats: { maxHp: 2350 } },
      { enemyId: 'crystal-conductor', lane: 0, depth: 1 },
      { enemyId: 'crystal-guard', lane: 1, depth: 0, statScale: 1.1, stats: { maxHp: 2220 } },
      { enemyId: 'crystal-mender', lane: 1, depth: 2, statScale: 1.05, stats: { maxHp: 1400, attack: 62 } },
      { enemyId: 'crystal-sharpshooter', lane: 2, depth: 1 },
    ],
    timeLimit: 64, lootTable: 'crystal-elite-cache', forgeDust: 165, requires: ['crystal-3-3'],
    weaponDrops: ['weapon-standard-ranged'],
    firstClear: [
      { type: 'equipment', template: 'fogroot-feet', rarity: 'rare', mainStat: 'resistance' },
      { type: 'equipment', template: 'railsteel-chest', rarity: 'rare', mainStat: 'maxHp' },
    ],
  },
  {
    id: 'crystal-3-5', number: '3-5', name: '回流泵站', kind: 'boss', background: 'crystal-shaft',
    description: '失控的回流监工堵在泵站。它抽走积蓄的能量，再用泵臂压制前排。',
    recommendation: '第 6 秒起每隔 12 秒点名当前能量最高的队员，扣除最多 14 点。可提前释放关键技能。第 11 秒起每隔 12 秒横扫前排，后排留给脆弱队员。',
    victoryStory: '监工停转，泵站下方的水位开始回落。露出的运料道通向一座仍在运作的炉室。',
    enemies: [
      { enemyId: 'sump-overseer', lane: 0, depth: 0 },
      { enemyId: 'crystal-guard', lane: 2, depth: 0, statScale: 0.9, stats: { maxHp: 1830 } },
      { enemyId: 'crystal-sharpshooter', lane: 2, depth: 2, statScale: 0.93, stats: { maxHp: 1180 } },
    ],
    timeLimit: 68, lootTable: 'crystal-overseer-cache', forgeDust: 183, requires: ['crystal-3-4'],
    weaponDrops: ['weapon-standard-polearm'],
    firstClear: [
      { type: 'equipment', template: 'railsteel-accessory', rarity: 'rare', mainStat: 'blockRate' },
      { type: 'resource', resource: 'records', count: 10 },
    ],
  },
  {
    id: 'crystal-3-6', number: '3-6', name: '灰渣栈道', kind: 'normal', background: 'crystal-furnace',
    description: '泵站下方残存的炉渣仍在发亮，修补体在栈道两端替守卫封住缺口。',
    recommendation: `两只修补体会互相支援。用${characters.pierce.name}的「${skills.skewer.name}」打同路纵队，或让${characters.ranged.name}从远处削弱其中一只。`,
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, statScale: 1.10, stats: { maxHp: 2250 } },
      { enemyId: 'crystal-mender', lane: 0, depth: 2, statScale: 0.92, stats: { maxHp: 1200, attack: 58 } },
      { enemyId: 'rivet-guard', lane: 2, depth: 0, statScale: 1.15, stats: { maxHp: 1840 } },
      { enemyId: 'crystal-mender', lane: 2, depth: 2, statScale: 0.92, stats: { maxHp: 1200, attack: 58 } },
    ],
    timeLimit: 66, lootTable: 'crystal-cache', forgeDust: 190, requires: ['crystal-3-5'],
    firstClear: [
      { type: 'equipment', template: 'ember-accessory', rarity: 'rare', mainStat: 'physicalPenetration' },
      { type: 'resource', resource: 'records', count: 9 },
    ],
  },
  {
    id: 'crystal-3-7', number: '3-7', name: '交鸣风道', kind: 'normal', background: 'crystal-furnace',
    description: '两座导晶装置隔着风道共鸣，踏进井风的队伍会收到连串脉冲。',
    recommendation: `分散输出与治疗，减少十字脉冲同时命中的人数。${characters.healer.name}可站下路后排，携带「${skills.mend.name}」维持被追击队员的血线。`,
    enemies: [
      { enemyId: 'crystal-conductor', lane: 0, depth: 2, statScale: 1.09, stats: { maxHp: 1570, attack: 93 } },
      { enemyId: 'crystal-guard', lane: 1, depth: 0, statScale: 1.08 },
      { enemyId: 'crystal-sharpshooter', lane: 1, depth: 2, statScale: 1.04 },
      { enemyId: 'crystal-guard', lane: 2, depth: 0, statScale: 0.94 },
      { enemyId: 'crystal-conductor', lane: 2, depth: 1, statScale: 1.05, stats: { maxHp: 1500 } },
    ],
    timeLimit: 65, lootTable: 'crystal-cache', forgeDust: 198, requires: ['crystal-3-6'],
    firstClear: [
      { type: 'equipment', template: 'echo-accessory', rarity: 'rare', mainStat: 'initialEnergy' },
      { type: 'resource', resource: 'records', count: 9 },
    ],
  },
  {
    id: 'crystal-3-8', number: '3-8', name: '分晶熔槽', kind: 'elite', background: 'crystal-furnace',
    description: '两边的重壳守卫封住熔槽，支援者沿中排站成一线。',
    recommendation: `敌方中排有三个目标，${characters.pierce.name}的「${skills.crossfire.name}」可同时打击。保护受到两侧射手追击的低血线队员。`,
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, statScale: 1.27 },
      { enemyId: 'crystal-sharpshooter', lane: 0, depth: 1, statScale: 1.08 },
      { enemyId: 'crystal-mender', lane: 1, depth: 1, statScale: 1.13 },
      { enemyId: 'crystal-conductor', lane: 1, depth: 2, statScale: 1.04 },
      { enemyId: 'crystal-guard', lane: 2, depth: 0, statScale: 1.20 },
      { enemyId: 'crystal-sharpshooter', lane: 2, depth: 1, statScale: 1.05 },
    ],
    timeLimit: 68, lootTable: 'crystal-elite-cache', forgeDust: 212, requires: ['crystal-3-7'],
    weaponDrops: ['weapon-standard-catalyst'],
    firstClear: [
      { type: 'equipment', template: 'starweave-wrists', rarity: 'rare', mainStat: 'critRate' },
      { type: 'equipment', template: 'railsteel-feet', rarity: 'rare', mainStat: 'maxHp' },
    ],
  },
  {
    id: 'crystal-3-9', number: '3-9', name: '末段炉闸', kind: 'challenge', background: 'crystal-furnace',
    description: '炉闸两端仍有人把守，火流把守卫、折光装置和弩位隔成几列。',
    recommendation: `让${characters.tank.name}守中路前排，${characters.healer.name}站下路后排并携带「${skills.mend.name}」。用物理输出拆晶壳，留净化处理导晶师施加的晶裂。`,
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, statScale: 1.32 },
      { enemyId: 'crystal-sharpshooter', lane: 0, depth: 2, statScale: 1.13 },
      { enemyId: 'rivet-guard', lane: 1, depth: 0, statScale: 1.25 },
      { enemyId: 'crystal-conductor', lane: 1, depth: 2, statScale: 1.23 },
      { enemyId: 'crystal-guard', lane: 2, depth: 0, statScale: 1.18 },
      { enemyId: 'crystal-mender', lane: 2, depth: 1, statScale: 1.15 },
    ],
    timeLimit: 66, lootTable: 'crystal-elite-cache', forgeDust: 222, requires: ['crystal-3-8'],
    firstClear: [
      { type: 'equipment', template: 'echo-feet', rarity: 'rare', mainStat: 'energyRecharge' },
      { type: 'equipment', template: 'fogroot-chest', rarity: 'rare', mainStat: 'maxHp' },
    ],
  },
  {
    id: 'crystal-3-10', number: '3-10', name: '裂晶炉室', kind: 'boss', background: 'crystal-furnace',
    description: '沉井的炉心从炉架上脱落，仍吞吐着结晶热流。上路的裂晶射手会继续追打被飞渣击伤的队员。',
    recommendation: '第 6 秒起每隔 6 秒交替轰击 2×2 区域和后排。承伤位守中路前排，尽早击破射手和修补体。炉壁开裂的 10 秒内用物理技能集火。',
    victoryStory: '炉火熄灭后，炉壁剥下一块炉心残片。残片刻着与封存目录相同的编号，指向深井之外的另一条运输线。',
    enemies: [
      { enemyId: 'crystal-sharpshooter', lane: 0, depth: 1, statScale: 1.04, stats: { maxHp: 1390, attack: 91 } },
      { enemyId: 'crystal-mender', lane: 0, depth: 2, statScale: 1.12, stats: { maxHp: 1430, attack: 63.5 } },
      { enemyId: 'furnace-warden', lane: 1, depth: 0 },
      { enemyId: 'crystal-conductor', lane: 2, depth: 2, statScale: 1.08, stats: { maxHp: 1605, attack: 92 } },
    ],
    timeLimit: 74, lootTable: 'crystal-furnace-cache', forgeDust: 235, requires: ['crystal-3-9'],
    weaponDrops: ['weapon-standard-sword'],
    firstClear: [
      { type: 'resource', resource: 'crystal-fragment', count: 1 },
      { type: 'equipment', template: 'starweave-accessory', rarity: 'rare', mainStat: 'magicPenetration' },
      { type: 'equipment', template: 'echo-wrists', rarity: 'rare', mainStat: 'resistance' },
    ],
  },
]
