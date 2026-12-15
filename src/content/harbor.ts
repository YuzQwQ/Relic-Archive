import { FORGE_MATERIAL_ID } from './loot'
import type { EnemyDefinition, StageDefinition, StageEnemy } from './stages'

const keeper: EnemyDefinition = {
  id: 'harbor-keeper', name: '守灯人', sprite: 'bosses/harbor-keeper', footprint: { lanes: 2, depths: 2 },
  description: '涨潮时镜面合拢，所受伤害降低 40%。退潮时镜面打开，所受伤害提高 30%。',
  stats: { maxHp: 36800, attack: 248, defense: 105, resistance: 110, attackSpeed: 0.8, effectResistance: 0.22 },
  attack: 'magic-strike', statusImmunities: ['staggered'],
}

function tideCycle(flood: string): EnemyDefinition['triggers'] {
  return [
    { skill: flood, when: { at: 5, every: 15 } },
    { skill: 'harbor-ebb', when: { at: 10, every: 15 } },
    { skill: 'harbor-beam', when: { at: 6, every: 15 } },
    { skill: 'harbor-breaker', when: { at: 1, every: 15 } },
  ]
}

export const harborEnemies: Record<string, EnemyDefinition> = {
  'harbor-crab': {
    id: 'harbor-crab', name: '铆壳蟹', sprite: 'harbor-crab',
    description: '背甲厚重，魔抗较弱。每隔 10 秒合拢甲片，物防提高 70%，持续 4 秒。',
    stats: { maxHp: 3430, attack: 124, defense: 115, resistance: 51, attackSpeed: 0.72 },
    attack: 'strike', triggers: [{ skill: 'harbor-shell', when: { at: 3, every: 10 } }],
  },
  'harbor-skater': {
    id: 'harbor-skater', name: '逐浪鳐', sprite: 'harbor-skater',
    description: '只袭击同路最后方的队员。无人站在这一路时无法攻击。',
    stats: { maxHp: 2560, attack: 116, defense: 66, resistance: 78, attackSpeed: 0.96 },
    attack: 'harbor-glide', triggers: [{ skill: 'harbor-dive', when: { at: 4, every: 10 } }],
  },
  'harbor-jelly': {
    id: 'harbor-jelly', name: '鸣潮水母', sprite: 'harbor-jelly',
    description: '瞄准队员密集的十字区域。潮音命中后会让队员的能量恢复效率降低 30%，持续 4 秒。',
    stats: { maxHp: 2770, attack: 127, defense: 54, resistance: 96, attackSpeed: 0.78 },
    attack: 'magic-strike', triggers: [{ skill: 'harbor-song', when: { at: 5, every: 12 } }],
  },
  'harbor-lantern': {
    id: 'harbor-lantern', name: '引灯童子', sprite: 'harbor-lantern',
    description: '每隔 12 秒给攻击力最高的同伴引路，使其伤害提高 30%，持续 5 秒。',
    stats: { maxHp: 2280, attack: 80, defense: 64, resistance: 90, attackSpeed: 0.72 },
    attack: 'magic-strike', triggers: [{ skill: 'harbor-guide', when: { at: 2, every: 12 } }],
  },
  'harbor-bastion': {
    id: 'harbor-bastion', name: '守堤巨螯', sprite: 'bosses/harbor-bastion', footprint: { lanes: 2, depths: 2 },
    description: '向人数最多的一路掀起浪头，首位队员受到重击。生命低于一半时合甲。',
    stats: { maxHp: 25900, attack: 216, defense: 120, resistance: 80, attackSpeed: 0.76, effectResistance: 0.2 },
    attack: 'strike', statusImmunities: ['staggered'],
    triggers: [
      { skill: 'harbor-breaker', when: { at: 3, every: 10 } },
      { skill: 'harbor-shell', when: { hpBelow: 0.5 } },
    ],
  },
  [keeper.id]: { ...keeper, triggers: tideCycle('harbor-flood') },
  'hunt-harbor-keeper': {
    ...keeper, id: 'hunt-harbor-keeper', name: '回光守灯人',
    description: '涨潮减伤 40%，受到主动技能伤害时恢复 850 生命，每秒至多一次。退潮时所受伤害提高 30%。',
    stats: { ...keeper.stats, maxHp: 38800, attack: 249 },
    triggers: tideCycle('hunt-harbor-reflection'),
  },
}

function at(type: 'crab' | 'skater' | 'jelly' | 'lantern' | 'bastion' | 'keeper',
  lane: StageEnemy['lane'], depth: StageEnemy['depth'], statScale = 1): StageEnemy {
  return { enemyId: `harbor-${type}`, lane, depth, statScale }
}

export const harborStages: readonly StageDefinition[] = [
  {
    id: 'harbor-5-1', number: '5-1', name: '落日货栈', kind: 'normal', background: 'harbor',
    description: '调度机的清单夹着一片盐花。冒险团沿旧轨追到海边，货栈里只剩铆壳蟹在搬空箱子。',
    recommendation: '铆壳蟹合甲后仍然怕魔法。把法术输出放在中路，从缝隙打穿背甲。',
    enemies: [at('crab', 1, 0), at('crab', 0, 0), at('crab', 2, 0), at('lantern', 1, 2)],
    requires: ['railway-4-10'], timeLimit: 66, lootTable: 'harbor-cache', forgeDust: 335,
    firstClear: [{ type: 'equipment', template: 'bulwark-wrists', rarity: 'epic' }],
  },
  {
    id: 'harbor-5-2', number: '5-2', name: '系帆长埠', kind: 'normal', background: 'harbor',
    description: '栈桥两侧停着没有船员的帆船。海风吹胀白帆，逐浪鳐沿缆绳跃上船尾。',
    recommendation: '逐浪鳐只抓本路最后一人。上、下路各留一名能扛伤的队员，治疗走中路。',
    enemies: [at('skater', 0, 1), at('crab', 1, 0), at('lantern', 1, 2), at('skater', 2, 1)],
    requires: ['harbor-5-1'], timeLimit: 66, lootTable: 'harbor-cache', forgeDust: 345,
    firstClear: [
      { type: 'equipment', template: 'bulwark-feet', rarity: 'epic' },
      { type: 'resource', resource: 'records', count: 12 },
    ],
  },
  {
    id: 'harbor-5-3', number: '5-3', name: '鸣潮沟', kind: 'elite', background: 'harbor',
    description: '第一声退潮钟响起，海水退到石缝里，水母的歌声沿着一条新露出的潮沟传了过来。',
    recommendation: '两只水母同时攻击十字区域。分散站位，或备好净化技能解除潮音的回能减速。',
    enemies: [at('crab', 0, 0), at('jelly', 0, 1), at('skater', 1, 2), at('crab', 2, 0), at('jelly', 2, 1)],
    requires: ['harbor-5-2'], timeLimit: 70, lootTable: 'harbor-elite-cache', forgeDust: 355,
    firstClear: [{ type: 'equipment', template: 'dawnprayer-wrists', rarity: 'epic' }],
  },
  {
    id: 'harbor-5-4', number: '5-4', name: '琥珀礁林', kind: 'normal', background: 'harbor',
    description: '礁林里亮起一盏引航灯。它绕着众人转了一圈，径直照亮了最深处的伏兵。',
    recommendation: '下路的引灯童子强化鸣潮水母。先处理灯火，上路留一名队员牵制逐浪鳐。',
    enemies: [at('skater', 0, 1), at('crab', 1, 0), at('jelly', 1, 2, 1.12), at('crab', 2, 0), at('lantern', 2, 2)],
    requires: ['harbor-5-3'], timeLimit: 70, lootTable: 'harbor-cache', forgeDust: 365,
    firstClear: [
      { type: 'equipment', template: 'dawnprayer-feet', rarity: 'epic' },
      { type: 'resource', resource: 'records', count: 12 },
    ],
  },
  {
    id: 'harbor-5-5', number: '5-5', name: '潮线石堤', kind: 'boss', background: 'harbor',
    description: '通往离岸灯塔的石堤终于露出水面。堤上的巨螯举起两块青铜闸板，将海浪推回岸边。',
    recommendation: '中路前排留给格兰特，分散队伍避开浪头。巨螯半血合甲时用魔法输出。',
    enemies: [at('bastion', 1, 0), at('lantern', 0, 2), at('skater', 0, 1)],
    requires: ['harbor-5-4'], timeLimit: 80, lootTable: 'harbor-elite-cache', forgeDust: 375,
    firstClear: [{ type: 'resource', resource: FORGE_MATERIAL_ID, count: 320 }],
    victoryStory: '闸板背面刻着一份签收单。收件人一栏空着，交货地点却写得清楚，「潮汐灯塔，最后一班渡船靠岸前」。',
  },
  {
    id: 'harbor-5-6', number: '5-6', name: '搁浅的渡船', kind: 'normal', background: 'harbor',
    description: '船舱里整齐码着打碎的透镜。两道白痕穿过破开的船底，直奔队伍背后。',
    recommendation: '避开上路就不会受到两只逐浪鳐的袭击。中下路错开前后排，减少十字覆盖。',
    enemies: [at('skater', 0, 1, 1.12), at('skater', 0, 2), at('crab', 1, 0, 1.16), at('jelly', 1, 2), at('crab', 2, 1, 1.12)],
    requires: ['harbor-5-5'], timeLimit: 72, lootTable: 'harbor-deepanchor-cache', forgeDust: 385,
    firstClear: [
      { type: 'equipment', template: 'prismfire-wrists', rarity: 'epic' },
      { type: 'resource', resource: 'records', count: 12 },
    ],
  },
  {
    id: 'harbor-5-7', number: '5-7', name: '三孔水闸', kind: 'elite', background: 'harbor',
    description: '水闸逐孔打开。两盏引航灯从闸口两侧升起，光柱汇在正中的水母身上。',
    recommendation: '两盏灯的增伤不会叠加。抢先解决中路水母，再用贯穿技能清理两侧灯火。',
    enemies: [at('crab', 0, 0, 1.13), at('lantern', 0, 2), at('jelly', 1, 1, 1.3), at('skater', 1, 2),
      at('crab', 2, 0, 1.13), at('lantern', 2, 2)],
    requires: ['harbor-5-6'], timeLimit: 75, lootTable: 'harbor-windrunner-cache', forgeDust: 395,
    firstClear: [{ type: 'equipment', template: 'prismfire-feet', rarity: 'epic' }],
  },
  {
    id: 'harbor-5-8', number: '5-8', name: '悬潮海桥', kind: 'challenge', background: 'harbor',
    description: '海桥的石阶开始倒灌。巨螯背着沉船的桅杆爬上桥面，水母藏在它身后。',
    recommendation: '下路鳐会扑向最后一人。避开下路，让贯穿输出从中路触及水母，前排留好护盾挡浪。',
    enemies: [at('bastion', 0, 0, 1.07), at('jelly', 1, 2, 1.08), at('skater', 2, 1, 1.08)],
    requires: ['harbor-5-7'], timeLimit: 80, lootTable: 'harbor-tidechant-cache', forgeDust: 405,
    firstClear: [
      { type: 'equipment', template: 'furnacebreak-wrists', rarity: 'epic' },
      { type: 'resource', resource: 'records', count: 12 },
    ],
  },
  {
    id: 'harbor-5-9', number: '5-9', name: '螺旋灯阶', kind: 'elite', background: 'harbor-core',
    description: '塔顶的灯光一明一暗，阶梯上的水母随之呼应。送货清单的纸背慢慢浮出一排小字。',
    recommendation: '中路只留格兰特对付逐浪鳐，艾尔莎移到下路后排。潮音到来前先用掉蓄满的能量。',
    enemies: [at('crab', 0, 0, 1.24), at('jelly', 0, 2, 1.15), at('skater', 1, 1, 1.14),
      at('lantern', 1, 2, 1.1), at('crab', 2, 0, 1.24), at('jelly', 2, 2, 1.13)],
    requires: ['harbor-5-8'], timeLimit: 75, lootTable: 'harbor-beacon-cache', forgeDust: 415,
    firstClear: [{ type: 'equipment', template: 'furnacebreak-feet', rarity: 'epic' }],
  },
  {
    id: 'harbor-5-10', number: '5-10', name: '长明灯室', kind: 'boss', background: 'harbor-core',
    description: '守灯人抱着最后一枚完整的透镜。海水每涨落一次，镜中便闪过一艘早已沉没的船。',
    recommendation: '涨潮持续 5 秒，守灯人减伤 40%。退潮时所受伤害提高 30%，把增伤和爆发留给这 5 秒。',
    enemies: [at('keeper', 1, 0), at('lantern', 0, 2, 1.15), at('skater', 0, 1, 1.1)],
    requires: ['harbor-5-9'], timeLimit: 85, lootTable: 'harbor-final-cache', forgeDust: 425,
    firstClear: [
      { type: 'resource', resource: 'harbor-lens', count: 1 },
      { type: 'resource', resource: 'records', count: 12 },
      { type: 'resource', resource: FORGE_MATERIAL_ID, count: 420 },
    ],
    victoryStory: '清单上的字迹终于显形，「收件人，所有未归港的人」。冒险团把透镜装回灯座。雾里响起一声汽笛，空泊位旁的缆绳忽然绷紧了。',
  },
]
