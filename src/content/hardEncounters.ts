import type { StageDefinition, StageEnemy } from './stages'

type HardEncounter = Pick<StageDefinition, 'enemies' | 'description' | 'recommendation'> &
  Partial<Pick<StageDefinition, 'timeLimit' | 'energyRules' | 'victoryStory'>>

// The old patrols retain their skills, speed and footprint. A veteran's armor
// and damage scale separately so a tougher healer needn't also heal for more.
function at(enemyId: string, lane: StageEnemy['lane'], depth: StageEnemy['depth'],
  maxHp: number, attack: number, defense: number, resistance: number, initialEnergy = 0): StageEnemy {
  return { enemyId, lane, depth, stats: { maxHp, attack, defense, resistance, initialEnergy } }
}

const forest: readonly HardEncounter[] = [
  {
    description: '水车又停了。一只苔团塞住轮轴，盾卫身后露出一角印着车站戳记的木箱。',
    recommendation: '中路盾卫物防高，用魔法穿过正面。下路的苔团挡不住连续普攻。',
    enemies: [
      at('raider', 0, 0, 2050, 98, 58, 56),
      at('moss-guard', 1, 0, 2730, 92, 102, 48),
      at('slime', 2, 1, 1750, 83, 43, 53),
    ],
  },
  {
    description: '木箱沿岔路拖出两道深痕。投手守在下坡，林间袭击者却从上坡包抄过来。',
    recommendation: '下路投手专挑远处的队员。把耐打的队员放在上路后排，或直接从下路击破投手。',
    enemies: [
      at('raider', 0, 0, 2080, 105, 55, 52),
      at('raider', 0, 1, 1920, 91, 50, 55),
      at('moss-guard', 1, 0, 2580, 95, 106, 48),
      at('thorn-archer', 2, 2, 1850, 106, 45, 53, 12),
    ],
  },
  {
    description: '哨口的孢子像雪一样落下。两名医师站在同一排，轮流为受伤的拦路者疗伤。',
    recommendation: '医师和术士都在中排，莱昂的「横扫千军」可以同时打中三人。集中攻击一侧，尽快减少治疗。',
    enemies: [
      at('moss-guard', 0, 0, 3120, 107, 112, 56),
      at('spore-tender', 0, 1, 1850, 70, 49, 81),
      at('mist-caster', 1, 1, 2160, 119, 56, 96, 16),
      at('raider', 2, 0, 2600, 106, 77, 62),
      at('spore-tender', 2, 1, 1840, 74, 49, 81, 14),
    ],
  },
  {
    description: '苔甲巨兽把木箱压在身下。术士沿低处放出雾气，逼着众人往踏击范围里躲。',
    recommendation: '巨兽压住中下两路，十字踏击以最近的队员为中心。前排与后排隔开一格，避免治疗被波及。',
    enemies: [
      at('moss-guard', 0, 0, 2440, 100, 112, 51),
      at('brute', 1, 0, 5390, 146, 85, 72, 28),
      at('mist-caster', 2, 2, 2180, 115, 52, 90),
    ],
  },
  {
    description: '箱盖一开，埋在箱里的树根便缠住桥索。雾根巨兽循着震动爬上桥头。',
    recommendation: '中路前排接住巨兽。上路先打医师，巨兽生命降到 45% 时再用魔法穿过强化的外壳。',
    enemies: [
      at('spore-tender', 0, 1, 1980, 84, 47, 74),
      at('grove-warden', 1, 0, 19300, 181, 88, 83),
    ],
    victoryStory: '老树根里卷着一沓退件凭条。每张都写着同一行字，「雾林水车村，查无此地」。',
  },
  {
    description: '营地的桌上摊着一张旧地图。两侧盾卫退守帐门，投手正从中路搬走最后一箱地图。',
    recommendation: '中路没有盾卫。让近战从正中突破，连同后排的投手一起解决。',
    enemies: [
      at('moss-guard', 0, 0, 2730, 107, 109, 54),
      at('raider', 1, 1, 2260, 115, 64, 61),
      at('thorn-archer', 1, 2, 1900, 93, 55, 62, 8),
      at('moss-guard', 2, 0, 2730, 107, 109, 54),
    ],
  },
  {
    description: '断崖边的石碑被人刮去了村名。两名术士在中路一前一后吟唱，浓雾顺着桥板涌来。',
    recommendation: '中路只留一名魔抗高的前排。用贯穿技能同时命中两名术士，或用范围魔法覆盖它们。',
    enemies: [
      at('raider', 0, 0, 2550, 110, 62, 66),
      at('mist-caster', 1, 1, 2390, 107, 55, 99, 17),
      at('mist-caster', 1, 2, 2340, 112, 55, 99),
      at('moss-guard', 2, 0, 2820, 111, 117, 57),
    ],
  },
  {
    description: '警戒线外架起了第二道围栏。两名投手并排藏在巨兽背后，轮番投出带刺的种荚。',
    recommendation: '两名投手都在后排，优先用后排技能压低它们的生命。下路后排交给耐打的队员。',
    enemies: [
      at('brute', 0, 0, 5400, 141, 92, 81, 20),
      at('thorn-archer', 0, 2, 1830, 76, 55, 58),
      at('thorn-archer', 1, 2, 1870, 76, 55, 58, 15),
      at('spore-tender', 2, 0, 2020, 74, 58, 93),
    ],
  },
  {
    description: '门上的石刻与旧地图严丝合缝，唯独缺了水车村。盾卫合拢阵形，护住阵心的医师。',
    recommendation: '优先打击中路中排的医师。下路术士善于贯穿，那里只留前排，后排避开投手的远端目标。',
    enemies: [
      at('moss-guard', 0, 0, 3170, 101, 115, 58),
      at('thorn-archer', 0, 2, 2130, 104, 65, 66, 18),
      at('spore-tender', 1, 1, 2130, 78, 63, 80, 15),
      at('moss-guard', 2, 0, 3240, 102, 115, 58),
      at('mist-caster', 2, 1, 2180, 101, 55, 87),
    ],
  },
  {
    description: '石室里的守卫抱着一块新碑。它每走一步，碑上的村名就淡去一笔。',
    recommendation: '上路前排放格兰特。第 5 秒起每隔 10 秒会有十字魔法冲击。分散队员，在守卫苏醒开盾后集中施法。',
    enemies: [at('guardian', 0, 0, 31600, 190, 99, 98)],
    victoryStory: '石碑翻转过来，背面还留着水车村的旧址。冒险团把碑立回岔路口，当晚，第一辆送信的马车驶进了村子。',
  },
]

const archive: readonly HardEncounter[] = [
  {
    description: '转运站寄来一封退件，信里只有一张没有姓名的借阅证。封阶下的守卫认出了这张证。',
    recommendation: '中路刻录者身前没有守卫。用近战先打断中路的魔法攻势，两翼重甲交给法术输出。',
    enemies: [
      at('rivet-guard', 0, 0, 3510, 124, 124, 54),
      at('echo-scribe', 1, 1, 2750, 136, 63, 99),
      at('rivet-guard', 2, 0, 3510, 124, 124, 54),
      at('repair-attendant', 2, 2, 2250, 85, 61, 83),
    ],
  },
  {
    description: '巡线长廊尽头的借书柜开了一条缝。两侧弩机同时转向，柜中伸出一只修补书页的铜手。',
    recommendation: '最远的队员会成为弩机的目标。上下路各有一台，避免只留一个脆弱的后排。',
    enemies: [
      at('rail-crossbow', 0, 1, 2400, 102, 56, 67, 16),
      at('rivet-guard', 1, 0, 3080, 118, 121, 55),
      at('repair-attendant', 1, 2, 2440, 89, 62, 95),
      at('rail-crossbow', 2, 1, 2400, 107, 56, 67),
    ],
  },
  {
    description: '借阅证靠近墙壁，两行发光的姓名从石缝里浮现。刻录者立即开始擦除它们。',
    recommendation: '中路两名刻录者会轮流削弱魔抗。用净化移除刻印，或把治疗移到下路后排避开贯穿。',
    enemies: [
      at('rivet-guard', 0, 0, 3480, 126, 126, 65),
      at('rivet-guard', 1, 0, 3450, 120, 129, 64),
      at('echo-scribe', 1, 1, 2630, 125, 65, 104, 19),
      at('echo-scribe', 1, 2, 2660, 117, 65, 104),
      at('rail-crossbow', 2, 0, 2460, 112, 70, 64),
    ],
  },
  {
    description: '石门后传来整齐的翻页声。两名侍从合力修复门轴，试图把借阅证也压进门缝。',
    recommendation: '两名侍从都在中排。莱昂换上「横扫千军」可以同时打中它们和弩机，趁护盾消失时集中攻击一侧。',
    enemies: [
      at('rivet-guard', 0, 0, 3200, 110, 121, 54),
      at('repair-attendant', 0, 1, 1930, 64, 56, 78),
      at('rail-crossbow', 1, 1, 2330, 100, 51, 68, 19),
      at('rivet-guard', 2, 0, 3250, 110, 121, 54),
      at('repair-attendant', 2, 1, 1940, 64, 56, 78, 18),
    ],
  },
  {
    description: '巡检官把借阅证夹进齿轮。每转一圈，大厅里就会响起一名失踪借书人的名字。',
    recommendation: '中路前排承受巡检官的普攻。第 6 秒起每隔 12 秒，攻击最高的队员会被点名，可用净化解除降攻。',
    enemies: [
      at('echo-scribe', 0, 0, 2710, 116, 65, 96),
      at('axle-inspector', 1, 0, 27000, 222, 105, 101),
      at('repair-attendant', 2, 2, 2510, 85, 61, 92),
    ],
    victoryStory: '借阅证背面多了一行小字，「最后借出，归乡者名册」。边角留下一枚模糊的灯塔印章。',
  },
  {
    description: '名册的书脊夹在两排书架之间，书页却被抽走了。守卫沿窄道后撤，露出三名刻录者。',
    recommendation: '三名刻录者都在后排，集中用远端技能。每路分配一名能承伤的队员，避免同路站满三人。',
    enemies: [
      at('echo-scribe', 0, 2, 2710, 110, 67, 108),
      at('rivet-guard', 1, 0, 3780, 127, 130, 62),
      at('echo-scribe', 1, 2, 2650, 112, 67, 108, 22),
      at('rivet-guard', 2, 1, 3380, 122, 130, 62),
      at('echo-scribe', 2, 2, 2750, 126, 67, 108),
    ],
  },
  {
    description: '被洗去字迹的书页堵住水槽。刻录者把水面当作纸张，重新抄下每一个名字。',
    recommendation: '两边弩机瞄准远处，刻录者则从中路贯穿。把中路后排移到侧翼，用贯穿技能压制中路侍从。',
    enemies: [
      at('rivet-guard', 0, 0, 3450, 123, 125, 65),
      at('rail-crossbow', 0, 2, 2530, 100, 69, 72),
      at('echo-scribe', 1, 0, 2910, 133, 71, 109, 22),
      at('repair-attendant', 1, 2, 2380, 84, 70, 93),
      at('rivet-guard', 2, 0, 3450, 123, 125, 65),
      at('rail-crossbow', 2, 2, 2520, 100, 69, 72, 17),
    ],
  },
  {
    description: '检定台上出现了第二名巡检官。它把水槽中抄出的名单与借阅记录逐行比对。',
    recommendation: '上路前排放承伤位，攻击力最高的队员避开下路刻录者的贯穿。先处理下路，防止刻印与点名同时生效。',
    enemies: [
      at('axle-inspector', 0, 0, 22200, 201, 108, 101),
      at('rivet-guard', 2, 0, 3860, 126, 135, 62),
      at('echo-scribe', 2, 2, 2880, 132, 70, 114),
    ],
  },
  {
    description: '末道封印只剩一行空白。弩机同时瞄向长廊尽头，侍从把最后一页塞进了护甲内侧。',
    recommendation: '下路两台弩机都会瞄准上路后排。把格兰特调到那里，蕾娜转中路前排，菲娅转下路后排。',
    enemies: [
      at('echo-scribe', 0, 1, 3070, 141, 75, 122),
      at('rivet-guard', 1, 0, 3910, 133, 149, 70),
      at('repair-attendant', 1, 2, 2820, 100, 74, 109, 21),
      at('rivet-guard', 2, 0, 3850, 129, 149, 70),
      at('rail-crossbow', 2, 1, 2760, 114, 74, 72, 21),
      at('rail-crossbow', 2, 2, 2760, 114, 74, 72),
    ],
  },
  {
    description: '档案枢机正把归乡者名册送进碎纸轮。它的铜印停在最后一页，迟迟没有落下。',
    recommendation: '中路接住枢机的物理冲击，治疗放到下路。枢机生命降到 40% 时魔抗降低 8 秒，留好魔法技能集中施放。',
    enemies: [
      at('echo-scribe', 0, 1, 2860, 123, 71, 108),
      at('archive-regent', 1, 0, 37800, 238, 110, 116),
      at('repair-attendant', 2, 2, 2590, 94, 75, 106),
    ],
    victoryStory: '借阅证恰好补上了书页的缺口。柜台亮起绿灯，打印出一张新的归还凭条。最后一栏写着「已到家」。',
  },
]

export const hardEncounters: readonly (readonly HardEncounter[])[] = [forest, archive]
