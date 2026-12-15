import { FORGE_MATERIAL_ID } from './loot'
import type { EnemyDefinition, StageDefinition } from './stages'

const boltman: EnemyDefinition = {
  id: 'railway-boltman', name: '轨钉弩手', sprite: 'railway-boltman',
  description: '瞄准自身所在路线，预警 2 秒后射击该路最靠前的队员。同路无人时可避开射击。',
  stats: { maxHp: 1990, attack: 101, defense: 45, resistance: 56, attackSpeed: 0.84 },
  attack: 'railway-quiet-bolt', triggers: [{ skill: 'railway-bolt', when: { at: 5, every: 12 } }],
}

const cannon: EnemyDefinition = {
  id: 'railway-cannon', name: '轨道炮台', sprite: 'railway-cannon',
  description: '预警人数最多的一路，2 秒后重击首位队员，其余同路队员受到余波。',
  stats: { maxHp: 2320, attack: 123, defense: 60, resistance: 59, attackSpeed: 0.64 },
  attack: 'railway-quiet-bolt', triggers: [{ skill: 'railway-cannon-fire', when: { at: 6, every: 12 } }],
}

export const railwayEnemies: Record<string, EnemyDefinition> = {
  [boltman.id]: boltman,
  'railway-staggered-boltman': {
    ...boltman, id: 'railway-staggered-boltman', triggers: [{ skill: 'railway-bolt', when: { at: 9, every: 12 } }],
  },
  [cannon.id]: cannon,
  'railway-staggered-cannon': {
    ...cannon, id: 'railway-staggered-cannon', triggers: [{ skill: 'railway-cannon-fire', when: { at: 10, every: 12 } }],
  },
  'railway-technician': {
    id: 'railway-technician', name: '压封技师', sprite: 'railway-technician',
    description: '周期性为生命比例最低的己方前排提供 400 点护盾，持续 5 秒。',
    stats: { maxHp: 2200, attack: 64, defense: 48, resistance: 68, attackSpeed: 0.70 },
    attack: 'strike', triggers: [{ skill: 'railway-reinforce', when: { at: 6, every: 12 } }],
  },
  'railway-drainer': {
    id: 'railway-drainer', name: '回流员', sprite: 'railway-drainer',
    description: '每隔 12 秒锁定能量最高的敌人，预警 2 秒后扣除该目标最多 12 点能量。',
    stats: { maxHp: 2175, attack: 98, defense: 61, resistance: 70, attackSpeed: 0.76 },
    attack: 'magic-strike', triggers: [{ skill: 'railway-drain', when: { at: 6, every: 12 } }],
  },
  'railway-conductor': {
    id: 'railway-conductor', name: '改装导晶师', sprite: 'railway-conductor',
    description: '锁定覆盖最多队员的十字区域施加晶裂，3 秒后在同一片区域再次施加晶裂。',
    stats: { maxHp: 2290, attack: 91, defense: 48, resistance: 79, attackSpeed: 0.78 },
    attack: 'magic-strike', triggers: [{ skill: 'railway-refraction', when: { at: 10, every: 14 } }],
  },
  'railway-lockwork': {
    id: 'railway-lockwork', name: '锁闸机偶', sprite: 'bosses/railway-lockwork',
    description: '第 10 秒展开 1,100 点护盾，持续 5 秒。破盾使其停机 3 秒。之后周期性横扫前排。',
    stats: { maxHp: 19200, attack: 185, defense: 88, resistance: 86, attackSpeed: 0.71, effectResistance: 0.18 },
    footprint: { lanes: 2, depths: 2 }, attack: 'strike',
    triggers: [
      { skill: 'railway-lock-shield', when: { at: 10 } },
      { skill: 'railway-lock-sweep', when: { at: 15, every: 12 } },
    ],
  },
  'railway-dispatcher': {
    id: 'railway-dispatcher', name: '三岔调度机', sprite: 'bosses/railway-dispatcher',
    description: '每隔 12 秒预警人数最多的一路。半血开启限时制动护盾，击破后进入双防降低的卸压窗口。',
    stats: { maxHp: 30000, attack: 218, defense: 101, resistance: 104, attackSpeed: 0.76, effectResistance: 0.22 },
    footprint: { lanes: 2, depths: 2 }, attack: 'strike', statusImmunities: ['staggered'],
    triggers: [
      { skill: 'railway-emergency-brake', when: { hpBelow: 0.5 } },
      { skill: 'railway-dispatch-impact', when: { at: 6, every: 12 }, pauseWhileStatus: ['railway-braking', 'railway-unloading'] },
    ],
  },
}

export const railwayStages: readonly StageDefinition[] = [
  {
    id: 'railway-4-1', number: '4-1', name: '登轨检修口', kind: 'normal', background: 'railway',
    description: '炉心残片上的运输编号指向一座仍在运转的转运站，检修口的旧式弩机识别不到通行证。',
    recommendation: '弩手只瞄准自己所在的一路。把能承伤的队员放在该路首位，或让全队避开这一线。',
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, statScale: 1.28 },
      { enemyId: 'crystal-guard', lane: 1, depth: 0, statScale: 1.25 },
      { enemyId: 'railway-boltman', lane: 0, depth: 2 },
    ],
    timeLimit: 60, lootTable: 'railway-cache', forgeDust: 230, requires: ['crystal-3-10'],
    firstClear: [{ type: 'equipment', template: 'railsteel-wrists', rarity: 'rare', mainStat: 'defense' }],
  },
  {
    id: 'railway-4-2', number: '4-2', name: '并行栈道', kind: 'normal', background: 'railway',
    description: '两侧的旧弩沿高架各自校准，先后向同一方向发射轨钉。',
    recommendation: '上下两路的弩手错开 4 秒射击。中路留给脆弱队员，或让两侧各有一名能承伤的前位。',
    enemies: [
      { enemyId: 'rivet-guard', lane: 0, depth: 0, stats: { maxHp: 2250, attack: 101 } },
      { enemyId: 'rivet-guard', lane: 2, depth: 0, stats: { maxHp: 2290, attack: 97 } },
      { enemyId: 'railway-boltman', lane: 0, depth: 2 },
      { enemyId: 'railway-staggered-boltman', lane: 2, depth: 2 },
    ],
    timeLimit: 60, lootTable: 'railway-shock-cache', forgeDust: 238, requires: ['railway-4-1'], repeatLootOnly: true,
    firstClear: [
      { type: 'equipment', template: 'railway-shock-charm', rarity: 'epic', mainStat: 'damageReduction' },
      { type: 'equipment', template: 'fogroot-head', rarity: 'rare', mainStat: 'attack' },
      { type: 'resource', resource: 'records', count: 12 },
    ],
  },
  {
    id: 'railway-4-3', number: '4-3', name: '双轨炮台', kind: 'elite', background: 'railway',
    description: '两座炮台沿平行轨道移动，分别校准队伍最密集的一路。',
    recommendation: '炮台相隔 4 秒预警。把五人分成 2–2–1，最前面留给承伤位。隔震坠能缓解范围冲击。',
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, statScale: 1.42 },
      { enemyId: 'crystal-guard', lane: 1, depth: 0, statScale: 1.42 },
      { enemyId: 'rivet-guard', lane: 2, depth: 0, stats: { maxHp: 2600, attack: 99 } },
      { enemyId: 'railway-cannon', lane: 0, depth: 2 },
      { enemyId: 'railway-staggered-cannon', lane: 2, depth: 2 },
    ],
    timeLimit: 66, lootTable: 'railway-wedge-cache', forgeDust: 248, requires: ['railway-4-2'], repeatLootOnly: true,
    firstClear: [
      { type: 'equipment', template: 'railway-wedge', rarity: 'epic', mainStat: 'skillDamageBonus' },
      { type: 'equipment', template: 'ember-head', rarity: 'rare', mainStat: 'attack' },
      { type: 'resource', resource: 'records', count: 14 },
    ],
  },
  {
    id: 'railway-4-4', number: '4-4', name: '压封料仓', kind: 'normal', background: 'railway',
    description: '堆料间的加压设备还在为守卫补充护盾，操作员躲在装料线末端。',
    recommendation: '希尔薇可以先抓后排技师，也可以让带破壳楔章的输出留技能，集中打穿前排护盾。',
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, statScale: 1.45 },
      { enemyId: 'rivet-guard', lane: 1, depth: 0, stats: { maxHp: 2830, attack: 116 } },
      { enemyId: 'railway-technician', lane: 1, depth: 2 },
      { enemyId: 'railway-boltman', lane: 0, depth: 1, statScale: 1.12 },
    ],
    timeLimit: 64, lootTable: 'railway-cache', forgeDust: 256, requires: ['railway-4-3'],
    firstClear: [{ type: 'equipment', template: 'ember-accessory', rarity: 'rare', mainStat: 'physicalPenetration' }],
  },
  {
    id: 'railway-4-5', number: '4-5', name: '中继锁闸', kind: 'boss', background: 'railway',
    description: '旧锁闸机偶降下制动板，试图封闭通往下一道分拨线的通路。',
    recommendation: '第 10 秒会出现 1,100 点护盾，持续 5 秒。及时击破让机偶停机 3 秒。治疗位留在后排应对横扫。',
    victoryStory: '锁闸机偶抬起横臂，转运站的中继线路露出了一截，三岔总闸就在运轨尽头。',
    enemies: [
      { enemyId: 'railway-lockwork', lane: 1, depth: 0 },
      { enemyId: 'railway-boltman', lane: 0, depth: 2, statScale: 1.1 },
    ],
    timeLimit: 70, lootTable: 'railway-flow-cache', forgeDust: 270, requires: ['railway-4-4'], repeatLootOnly: true,
    firstClear: [
      { type: 'equipment', template: 'railway-flow-charm', rarity: 'epic', mainStat: 'initialEnergy' },
      { type: 'equipment', template: 'railsteel-chest', rarity: 'rare', mainStat: 'maxHp' },
      { type: 'resource', resource: 'records', count: 14 },
    ],
  },
  {
    id: 'railway-4-6', number: '4-6', name: '回流斜坡', kind: 'normal', background: 'railway',
    description: '封闭已久的回流栈道再次通电，斜坡尽头的装置试图把多余能量抽进枢纽。',
    recommendation: '让承伤位守下路前位挡弩。回流员点名能量最高的队员，被点名者可提前释放技能，或携带回流坠减轻损失。',
    enemies: [
      { enemyId: 'rivet-guard', lane: 0, depth: 0, stats: { maxHp: 2600, attack: 103 } },
      { enemyId: 'crystal-guard', lane: 2, depth: 0, statScale: 1.45 },
      { enemyId: 'railway-drainer', lane: 0, depth: 2 },
      { enemyId: 'railway-boltman', lane: 2, depth: 1, statScale: 1.13 },
    ],
    timeLimit: 65, lootTable: 'railway-bulwark-cache', forgeDust: 280, requires: ['railway-4-5'],
    firstClear: [
      { type: 'equipment', template: 'echo-feet', rarity: 'rare', mainStat: 'energyRecharge' },
      { type: 'equipment', template: 'bulwark-head', rarity: 'epic' },
      { type: 'equipment', template: 'bulwark-chest', rarity: 'epic' },
    ],
  },
  {
    id: 'railway-4-7', number: '4-7', name: '折返调频站', kind: 'normal', background: 'railway',
    description: '回拨的刻度盘使导晶信号折返，同一片区域会反复接到结晶指令。',
    recommendation: '改装导晶师会在 3 秒后向同一个十字区域补发晶裂。让治疗避开密集区域，或等补发后再净化。',
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, statScale: 1.51 },
      { enemyId: 'crystal-guard', lane: 2, depth: 0, statScale: 1.45 },
      { enemyId: 'railway-conductor', lane: 1, depth: 2 },
      { enemyId: 'railway-boltman', lane: 0, depth: 1, statScale: 1.15 },
    ],
    timeLimit: 66, lootTable: 'railway-silver-cache', forgeDust: 290, requires: ['railway-4-6'], repeatLootOnly: true,
    firstClear: [
      { type: 'equipment', template: 'railway-silver-bell', rarity: 'epic', mainStat: 'effectResistance' },
      { type: 'equipment', template: 'echo-wrists', rarity: 'rare', mainStat: 'resistance' },
      { type: 'resource', resource: 'records', count: 12 },
      { type: 'equipment', template: 'dawnprayer-head', rarity: 'epic' },
      { type: 'equipment', template: 'dawnprayer-chest', rarity: 'epic' },
    ],
  },
  {
    id: 'railway-4-8', number: '4-8', name: '双闸检修线', kind: 'elite', background: 'railway-core',
    description: '双闸之间的狭窄检修线仍有独立供电，轨炮和导晶师的信号从两端交替传来。',
    recommendation: '炮台和导晶师的预警错开。可以先拆炮台减伤，也可以先击破导晶师保住治疗效率。澄音银铃能挡下一次减益。',
    enemies: [
      { enemyId: 'rivet-guard', lane: 0, depth: 0, stats: { maxHp: 2840, attack: 114 } },
      { enemyId: 'crystal-guard', lane: 2, depth: 0, statScale: 1.55 },
      { enemyId: 'railway-cannon', lane: 0, depth: 2, statScale: 1.06 },
      { enemyId: 'railway-conductor', lane: 2, depth: 2, statScale: 1.12 },
    ],
    timeLimit: 70, lootTable: 'railway-prismfire-cache', forgeDust: 306, requires: ['railway-4-7'],
    firstClear: [
      { type: 'equipment', template: 'railsteel-accessory', rarity: 'rare', mainStat: 'shieldBonus' },
      { type: 'resource', resource: FORGE_MATERIAL_ID, count: 55 },
      { type: 'equipment', template: 'prismfire-head', rarity: 'epic' },
      { type: 'equipment', template: 'prismfire-chest', rarity: 'epic' },
    ],
  },
  {
    id: 'railway-4-9', number: '4-9', name: '末端分拨台', kind: 'challenge', background: 'railway-core',
    description: '分拨台还在把新到的燃晶推向总闸，守卫、轨炮和供能装置依次保护中转带。',
    recommendation: '先选一个支援位集火。若回流员压住关键技能就先拆它，若护盾拖慢全队就先处理压封技师。',
    enemies: [
      { enemyId: 'crystal-guard', lane: 0, depth: 0, statScale: 1.64 },
      { enemyId: 'rivet-guard', lane: 2, depth: 0, stats: { maxHp: 3220, attack: 122 } },
      { enemyId: 'railway-cannon', lane: 1, depth: 1, statScale: 1.20 },
      { enemyId: 'railway-technician', lane: 0, depth: 2, statScale: 1.10 },
      { enemyId: 'railway-drainer', lane: 2, depth: 2, statScale: 1.14 },
    ],
    timeLimit: 72, lootTable: 'railway-furnacebreak-cache', forgeDust: 318, requires: ['railway-4-8'],
    firstClear: [
      { type: 'equipment', template: 'ember-wrists', rarity: 'rare', mainStat: 'attack' },
      { type: 'resource', resource: FORGE_MATERIAL_ID, count: 70 },
      { type: 'equipment', template: 'furnacebreak-head', rarity: 'epic' },
      { type: 'equipment', template: 'furnacebreak-chest', rarity: 'epic' },
    ],
  },
  {
    id: 'railway-4-10', number: '4-10', name: '三岔总闸', kind: 'boss', background: 'railway-core',
    description: '三岔调度机把装卸臂转向入侵者，仍在执行旧档上的最后一条转运指令。',
    recommendation: '调度机预警人数最多的一路。让格兰特站中路前排，用 2–2–1 分路控制余波。半血留一轮技能拆盾，再趁卸压集火。',
    victoryStory: '闸门停止合拢，冒险团从调度机上取下铭牌。铭牌背后压着一张运送清单，最后一批载货的收货人仍未登记。',
    enemies: [
      { enemyId: 'railway-dispatcher', lane: 1, depth: 0 },
      { enemyId: 'railway-boltman', lane: 0, depth: 2, statScale: 1.26 },
    ],
    timeLimit: 78, lootTable: 'railway-final-cache', forgeDust: 330, requires: ['railway-4-9'],
    firstClear: [
      { type: 'resource', resource: 'dispatch-plate', count: 1 },
      { type: 'resource', resource: FORGE_MATERIAL_ID, count: 360 },
    ],
  },
]
