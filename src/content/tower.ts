import type { GridIndex } from '../core/types'
import { FORGE_MATERIAL_ID } from './loot'
import type { EnemyDefinition, StageDefinition, StageEnemy } from './stages'

export interface TowerStage extends StageDefinition {
  floor: number
  warning?: 'seal' | 'bridge' | 'mark' | 'railway'
}

export const towerEnemies: Record<string, EnemyDefinition> = {
  'tower-bridge-core': {
    id: 'tower-bridge-core', name: '悬桥晶核', sprite: 'bosses/furnace-warden',
    description: '开战时锚定桥面，一半伤害由最近的存活护卫分担。第 6 秒起每 8 秒向队员密集处喷流。',
    stats: { maxHp: 29000, attack: 221, defense: 97, resistance: 105, attackSpeed: 0.76, effectResistance: 0.20 },
    footprint: { lanes: 1, depths: 2 }, attack: 'magic-strike',
    triggers: [
      { skill: 'tower-anchor', when: { at: 0 } },
      { skill: 'hunt-circuit-pulse', when: { at: 6, every: 8 } },
    ],
  },
  'tower-bell-keeper': {
    id: 'tower-bell-keeper', name: '守钟人', sprite: 'bosses/sump-overseer',
    description: '每隔 12 秒点名后排最近的队员，3 秒内施法可避开抽能。钟声过后横扫前排。',
    stats: { maxHp: 36800, attack: 252, defense: 108, resistance: 106, attackSpeed: 0.78, effectResistance: 0.20 },
    footprint: { lanes: 2, depths: 2 }, attack: 'strike',
    triggers: [
      { skill: 'tower-chime', when: { at: 6, every: 12 } },
      { skill: 'sump-sweep', when: { at: 11, every: 12 } },
    ],
  },
  'tower-archivist': {
    id: 'tower-archivist', name: '封卷塔主', sprite: 'bosses/archive-regent',
    description: '每隔 18 秒展开持续 6 秒的制动护盾。盾破后双防降低 25%，持续 4 秒。护盾和卸压期间暂停冲压。',
    stats: { maxHp: 51500, attack: 307, defense: 123, resistance: 121, attackSpeed: 0.79, effectResistance: 0.22 },
    footprint: { lanes: 2, depths: 2 }, attack: 'strike', statusImmunities: ['staggered'],
    triggers: [
      { skill: 'railway-emergency-brake', when: { at: 9, every: 18 } },
      { skill: 'railway-dispatch-impact', when: { at: 4, every: 10 }, pauseWhileStatus: ['railway-braking', 'railway-unloading'] },
      { skill: 'regent-pulse', when: { at: 16, every: 18 } },
    ],
  },
}

// Overrides let early enemies keep their distinct physical and magic defenses at tower difficulty.
function at(enemyId: string, lane: GridIndex, depth: GridIndex, ...stats: [] | [maxHp: number, attack: number]): StageEnemy {
  const position = { enemyId, lane, depth }
  return stats.length ? { ...position, stats: { maxHp: stats[0], attack: stats[1] } } : position
}

type Encounter = Pick<TowerStage, 'floor' | 'name' | 'description' | 'recommendation' | 'enemies' | 'background' | 'warning' | 'victoryStory'>

function floorStage(encounter: Encounter): TowerStage {
  const { floor } = encounter
  const milestone = floor % 5 === 0
  const boss = floor % 10 === 0
  return {
    ...encounter, id: `tower-${floor}`, number: `T-${floor}`,
    kind: boss ? 'boss' : milestone ? 'elite' : 'normal',
    requires: [floor === 1 ? 'crystal-3-10' : `tower-${floor - 1}`],
    timeLimit: boss ? 85 : milestone || floor > 20 ? 75 : 65, lootTable: 'tower-empty', forgeDust: 0,
    firstClear: milestone ? [{ type: 'resource', resource: 'tickets', count: boss ? 5 : 3 }] : [
      { type: 'resource', resource: 'records', count: 2 },
      { type: 'resource', resource: FORGE_MATERIAL_ID, count: 60 + 10 * Math.ceil(floor / 5) },
    ],
  }
}

const encounters: Encounter[] = [
  {
    floor: 1, name: '苔阶入口', background: 'forest',
    description: '林径的雾气漫进塔门。两面苔盾之间，术士守着通往上层的石阶。',
    recommendation: '苔岩盾卫魔抗较低。让法术输出守边路，近战从中路直取术士。',
    enemies: [at('moss-guard', 0, 0, 2400, 93), at('mist-caster', 1, 1, 2180, 101), at('moss-guard', 2, 0, 2400, 93)],
  },
  {
    floor: 2, name: '枝间暗哨', background: 'forest',
    description: '上路枝头藏着两名投手。下路袭击者趁乱冲锋。',
    recommendation: '投手会追打远处的队员。保护下路后排，用贯穿攻击清理上路。',
    enemies: [at('thorn-archer', 0, 1, 1740, 97), at('thorn-archer', 0, 2, 1610, 97),
      at('moss-guard', 1, 0, 2650, 92), at('raider', 2, 0, 2230, 97)],
  },
  {
    floor: 3, name: '菌丝回环', background: 'forest',
    description: '医师跟在上路巨兽身后，借着湿润的菌丝为同伴疗伤。',
    recommendation: '把远程输出放在上路，优先处理医师。下路术士会贯穿同路队员。',
    enemies: [at('grove-warden', 0, 0, 6850, 155), at('spore-tender', 0, 2, 1980, 89), at('mist-caster', 2, 1, 1920, 112)],
  },
  {
    floor: 4, name: '雾线交错', background: 'forest',
    description: '三路石柱都在回荡咒声。上下两路成对出现的盾卫掩护着施法者。',
    recommendation: '让队员分散到三路。先压制没有盾卫掩护的中路，减轻贯穿伤害。',
    enemies: [at('moss-guard', 0, 0, 2380, 90), at('mist-caster', 0, 2, 1720, 102),
      at('mist-caster', 1, 1, 1730, 119), at('moss-guard', 2, 0, 2380, 90), at('mist-caster', 2, 2, 1720, 102)],
  },
  {
    floor: 5, name: '雾林哨塔', background: 'ruins',
    description: '哨塔扎根在巨兽背上。两名医师躲在苔甲之后，轮流照料守卫。',
    recommendation: '把贯穿和切后排的队员放在中、下路。先让医师停手，再应对巨兽的低血量护盾。',
    enemies: [at('grove-warden', 1, 0, 15300, 184), at('spore-tender', 1, 2, 2350, 110),
      at('spore-tender', 2, 2, 2250, 102), at('thorn-archer', 0, 1, 1860, 106)],
  },
  {
    floor: 6, name: '铆钉门廊', background: 'archive',
    description: '铆钉守卫把中路封得严实，两边的弩机越过铁甲寻找远处的目标。',
    recommendation: '两翼安排近战先拆弩机，法术队员留在中路处理重甲。',
    enemies: [at('rail-crossbow', 0, 1, 2160, 108), at('rivet-guard', 1, 0, 3680, 102),
      at('rivet-guard', 1, 1, 3470, 101), at('rail-crossbow', 2, 1, 2160, 108)],
  },
  {
    floor: 7, name: '重写旧印', background: 'archive',
    description: '上下两路的刻录者同时落笔。回响刻印会削弱命中目标的魔抗。',
    recommendation: '尽量让治疗避开上下两路。用净化消除刻印，优先解决下路的第二名刻录者。',
    enemies: [at('rivet-guard', 0, 0, 3320, 105), at('echo-scribe', 0, 2, 2190, 113),
      at('repair-attendant', 1, 1, 2050, 81), at('echo-scribe', 2, 0, 2160, 113), at('echo-scribe', 2, 1, 2180, 112)],
  },
  {
    floor: 8, name: '异质书封', background: 'archive',
    description: '旧档的铁封与沉井的晶壳叠成两道门。侍从在夹缝中修复裂纹。',
    recommendation: '上路铁甲怕魔法，下路晶壳怕物理。中路先拆修复侍从，减少反复破盾。',
    enemies: [at('rivet-guard', 0, 0, 3840, 109), at('echo-scribe', 0, 2, 2370, 119),
      at('repair-attendant', 1, 1, 2440, 92), at('crystal-guard', 2, 0, 3790, 108), at('rail-crossbow', 2, 2, 2170, 111)],
  },
  {
    floor: 9, name: '巡检名册', background: 'archive-core',
    description: '巡检官抽出一册名簿，先划掉攻击力最高的名字。弩机和刻录者分别守住两端。',
    recommendation: '第 6 秒开始主力会被压低攻击力。准备净化，或将爆发留到点名结束。',
    enemies: [at('axle-inspector', 0, 0, 14300, 191), at('rail-crossbow', 0, 2, 2260, 107),
      at('echo-scribe', 2, 1, 2410, 115), at('repair-attendant', 2, 2, 2240, 83)],
  },
  {
    floor: 10, name: '双印回廊', background: 'archive-core', warning: 'seal',
    description: '铁卷和咒卷轮流合拢。巡检官每 6 秒切换一次封印，先免疫物理伤害。',
    recommendation: '开场先用法术。封印交接有 1 秒空档，留一轮物理技能等铁卷松开。上路派人截住侍从。',
    enemies: [at('hunt-seal-inspector', 1, 0, 20900, 203), at('repair-attendant', 0, 1, 2550, 108),
      at('echo-scribe', 0, 2, 2440, 115), at('rail-crossbow', 1, 2, 1860, 98)],
    victoryStory: '两道封印从书页上脱落。夹在纸缝间的碎晶，映出一座悬空的长桥。',
  },
  {
    floor: 11, name: '晶簇浅滩', background: 'crystal-shaft',
    description: '上路两名射手盯着同一个缺口，专门追击生命比例最低的队员。',
    recommendation: '用单体护盾保护被追击者。上路用物理贯穿穿过晶壳守卫。',
    enemies: [at('crystal-guard', 0, 0, 3460, 108), at('crystal-sharpshooter', 0, 1, 2090, 109),
      at('crystal-sharpshooter', 0, 2, 2090, 112), at('crystal-guard', 2, 0, 3650, 113), at('crystal-mender', 2, 2, 2450, 84)],
  },
  {
    floor: 12, name: '折光斜井', background: 'crystal-shaft',
    description: '十字晶裂降低治疗量，后排射手等着收割受伤的队员。',
    recommendation: '让主力避开中心格，分散十字范围的伤害。下路导晶师面前没有护卫。',
    enemies: [at('crystal-guard', 0, 0, 3750, 112), at('crystal-conductor', 0, 2, 2270, 113),
      at('rivet-guard', 1, 0, 3470, 105), at('crystal-sharpshooter', 1, 2, 2350, 120), at('crystal-conductor', 2, 1, 2210, 111)],
  },
  {
    floor: 13, name: '双脉接续', background: 'crystal-shaft',
    description: '两具修补体会同时净化伤口、恢复生命并补上护盾。中路射手正追击伤员。',
    recommendation: '用单体爆发集中处理一路修补体。若无法越过晶壳，先从中路减少来伤。',
    enemies: [at('crystal-guard', 0, 0, 3860, 120), at('crystal-mender', 0, 1, 2690, 82),
      at('crystal-sharpshooter', 1, 2, 2830, 137), at('crystal-guard', 2, 0, 3760, 122), at('crystal-mender', 2, 2, 2610, 82)],
  },
  {
    floor: 14, name: '炉壁裂口', background: 'crystal-furnace',
    description: '桥头的炉壁已经开裂。炉心轮流喷向密集区域与后排，两名导晶师在侧面折射热流。',
    recommendation: '保留一轮物理技能，等炉心半血时物防降低再释放。中排可以躲过后排飞渣。',
    enemies: [at('furnace-warden', 0, 0, 23000, 197), at('crystal-conductor', 2, 1, 2290, 109), at('crystal-conductor', 2, 2, 2220, 95)],
  },
  {
    floor: 15, name: '裂晶悬桥', background: 'crystal-furnace', warning: 'bridge',
    description: '悬桥晶核将一半伤害转移给最近的存活护卫。桥面两端的守卫分别披着铁甲和晶壳。',
    recommendation: '上路用法术对付铆钉守卫，下路派物理队员拆晶壳。也可以集中攻击晶核，借连索同时消耗护卫。',
    enemies: [at('rivet-guard', 0, 0, 4160, 129), at('tower-bridge-core', 1, 0), at('crystal-guard', 2, 0, 4490, 132)],
  },
  {
    floor: 16, name: '空轨暗号', background: 'railway', warning: 'railway',
    description: '上下轨道交错闪灯。弩手只能沿本路发射，炮台则瞄准队员最多的一路。',
    recommendation: '可以空出下路避开两次定轨射击，派承伤位顶在人数最多的一路。',
    enemies: [at('railway-boltman', 0, 1, 2880, 131), at('rivet-guard', 1, 0, 4950, 132), at('railway-cannon', 1, 2, 3960, 153),
      at('railway-boltman', 2, 0, 2850, 130), at('railway-staggered-boltman', 2, 2, 2770, 129)],
  },
  {
    floor: 17, name: '封压检票口', background: 'railway', warning: 'railway',
    description: '两名压封技师在中路为前排续盾，弩手负责拖住闯入者。',
    recommendation: '技师只给前排加盾。用中路贯穿和远程攻击先清掉技师。',
    enemies: [at('rivet-guard', 0, 0, 3920, 130), at('railway-boltman', 0, 2, 2460, 133),
      at('railway-technician', 1, 1, 3180, 91), at('railway-technician', 1, 2, 3030, 89),
      at('crystal-guard', 2, 0, 3890, 132), at('railway-staggered-boltman', 2, 2, 2510, 134)],
  },
  {
    floor: 18, name: '折返信号', background: 'railway', warning: 'railway',
    description: '折返晶脉会在同一片区域补发一次。炮台的重击紧随晶裂而来。',
    recommendation: '尽量分散队伍。留净化应对第二轮晶裂，用护盾保护第一轮被命中的队员。',
    enemies: [at('crystal-guard', 0, 0, 4260, 136), at('railway-conductor', 0, 2, 3460, 130),
      at('railway-cannon', 1, 0, 3960, 168), at('railway-drainer', 2, 1, 3540, 125), at('railway-staggered-cannon', 2, 2, 3770, 150)],
  },
  {
    floor: 19, name: '钟摆底座', background: 'railway-core', warning: 'railway',
    description: '机偶第 10 秒展开护盾。回流员与轨道炮台一左一右，掐准破盾时机干扰队伍。',
    recommendation: '先让下路队员解决炮台。第 10 秒手动破盾可以让机偶停机 3 秒。',
    enemies: [at('railway-lockwork', 0, 0, 23400, 219), at('railway-drainer', 0, 2, 2570, 121),
      at('railway-cannon', 2, 1, 3200, 140), at('railway-technician', 2, 2, 2980, 85)],
  },
  {
    floor: 20, name: '断轨钟楼', background: 'railway-core', warning: 'mark',
    description: '钟声每隔 12 秒点名后排最近的队员。守钟人横扫前排时，两名射手会紧盯伤员。',
    recommendation: '后排预留能量，在点名后 3 秒内施法。也可以空出后排，把主力移到中排。',
    enemies: [at('tower-bell-keeper', 1, 0), at('crystal-sharpshooter', 0, 1, 2920, 126), at('crystal-sharpshooter', 0, 2, 2960, 124)],
    victoryStory: '钟摆停在半空。齿轮间掉出一张写满倒字的借阅单，落款正是冒险团的名字。',
  },
  {
    floor: 21, name: '倒读名录', background: 'archive', warning: 'railway',
    description: '两名回流员盯着能量最高的队员。名录翻动时，刻录者把回响刻印写在队伍身上。',
    recommendation: '注意 2 秒的抽能预警。中路合力击倒回流员，避免同时损失两份能量。',
    enemies: [at('rivet-guard', 0, 0, 4180, 122), at('echo-scribe', 0, 2, 2710, 134),
      at('railway-drainer', 1, 1, 3510, 134), at('railway-drainer', 1, 2, 3520, 125),
      at('crystal-guard', 2, 0, 4320, 130), at('echo-scribe', 2, 2, 2810, 139)],
  },
  {
    floor: 22, name: '缄默阅览室', background: 'archive', warning: 'railway',
    description: '回响刻印降低魔抗，导晶师压低治疗效果。上路还有一具修补体维系书架之间的防线。',
    recommendation: '带上群体净化。先解决中路的导晶师，或用高爆发切掉上路修补体。',
    enemies: [at('echo-scribe', 0, 0, 3010, 141), at('crystal-mender', 0, 2, 2860, 104),
      at('railway-conductor', 1, 0, 3710, 135), at('railway-staggered-cannon', 1, 1, 3710, 157),
      at('rivet-guard', 2, 0, 4280, 128), at('echo-scribe', 2, 2, 2950, 136)],
  },
  {
    floor: 23, name: '双面索引', background: 'archive-core', warning: 'railway',
    description: '巡检官标记攻击最高的队员，弩手同时瞄准上路。下路的技师不断给前排增援。',
    recommendation: '把主攻手移到中排。若难以破开防线，先用下路远程攻击清除技师。',
    enemies: [at('axle-inspector', 1, 0, 23800, 225), at('railway-boltman', 0, 0, 3160, 142),
      at('railway-staggered-boltman', 0, 2, 3040, 137), at('railway-technician', 2, 2, 3560, 106)],
  },
  {
    floor: 24, name: '回卷长梯', background: 'archive-core', warning: 'railway',
    description: '枢机在长梯中段交替发动物理冲击和魔法脉冲，炮台从下路瞄准人群。',
    recommendation: '上下分路，避免三人同时被炮击。枢机生命低于四成后魔抗降低，抓紧用法术收尾。',
    enemies: [at('archive-regent', 0, 0, 26500, 223), at('railway-drainer', 0, 2, 3270, 128),
      at('railway-cannon', 2, 1, 3620, 146), at('repair-attendant', 2, 2, 2960, 96)],
  },
  {
    floor: 25, name: '逆流书库', background: 'archive-core', warning: 'mark',
    description: '监工专挑能量最高的队员点名。两名刻录者藏在书架深处，沿中、下两路刻下削弱魔抗的印记。',
    recommendation: '点名后用主动技能化解抽能。中、下路不要站满三人，防止刻印贯穿全路。',
    enemies: [at('hunt-backflow-overseer', 0, 0, 33800, 245), at('echo-scribe', 1, 2, 3190, 136),
      at('rivet-guard', 2, 0, 4330, 134), at('echo-scribe', 2, 2, 3020, 127)],
  },
  {
    floor: 26, name: '塔冠外环', background: 'railway', warning: 'railway',
    description: '两座炮台错开预警，夹击抱团登顶的队员。两端弩手只会射击自己所在的路线。',
    recommendation: '选择一条边路留空。让承伤位守住队员密集的一路，分批拆掉中路炮台。',
    enemies: [at('railway-boltman', 0, 0, 4010, 158), at('railway-technician', 0, 2, 3920, 114),
      at('railway-cannon', 1, 0, 5340, 193), at('railway-staggered-cannon', 1, 1, 5370, 191),
      at('railway-staggered-boltman', 2, 0, 3950, 163), at('crystal-mender', 2, 2, 3240, 118)],
  },
  {
    floor: 27, name: '折光穹顶', background: 'crystal-furnace', warning: 'railway',
    description: '塔冠的水晶反射炉火。折返晶脉会连续施加晶裂，裂晶射手则追击伤员。',
    recommendation: '先清理下路射手，治疗避开后排。炉壁开裂后用物理爆发缩短危险期。',
    enemies: [at('furnace-warden', 0, 0, 29000, 227), at('railway-conductor', 0, 2, 2920, 115),
      at('crystal-sharpshooter', 2, 0, 3210, 137), at('crystal-mender', 2, 2, 3030, 90)],
  },
  {
    floor: 28, name: '最后一道闸', background: 'railway-core', warning: 'railway',
    description: '锁闸机在狭窄的塔门前加速，身后的回流员会在冲闸前抢走能量。',
    recommendation: '上路先清回流员。预警后 3 秒内击破 1,500 点护盾，让机偶停机 4 秒。',
    enemies: [at('hunt-railway-lockwork', 1, 0, 35400, 254), at('hunt-railway-drainer', 0, 1, 3740, 135),
      at('crystal-guard', 0, 0, 5130, 132), at('railway-technician', 1, 2, 3510, 95)],
  },
  {
    floor: 29, name: '空白扉页', background: 'ruins', warning: 'railway',
    description: '总闸的影子印在最后一页上。半血制动时，两边的炮台和弩手仍在运作。',
    recommendation: '中路前排接住整路冲压。先拆下路炮台，再集中攻击调度机的制动护盾。',
    enemies: [at('railway-dispatcher', 0, 0, 35000, 248), at('railway-boltman', 0, 2, 3110, 132),
      at('railway-cannon', 2, 1, 3860, 150), at('crystal-mender', 2, 2, 2810, 96)],
  },
  {
    floor: 30, name: '封卷之巅', background: 'archive-core', warning: 'railway',
    description: '塔主每隔 18 秒重新封卷。击破制动护盾后，塔主的物防与魔抗降低 25%，持续 4 秒。',
    recommendation: '上路先清回流员。第 9 秒留好破盾技能，等卸压后再施加增伤，全队集中输出。',
    enemies: [at('tower-archivist', 1, 0), at('railway-drainer', 0, 1, 3920, 141), at('echo-scribe', 0, 2, 3780, 167)],
    victoryStory: '你在借阅单上签下最后一笔。塔内的钟依次敲响，三十层窗灯映着冒险团一路走过的风景。',
  },
]

export const towerStages: readonly TowerStage[] = encounters.map(floorStage)
