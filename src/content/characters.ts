import type { BaseStats, BattleUnitConfig, PassiveDefinition } from '../core/types'
import { liv } from './liv'
import { oren } from './oren'
import { weaponTypes } from './weapons'
import type { WeaponType } from './weapons'

export const characterRarities = {
  R: { name: 'R' },
  SR: { name: 'SR' },
  SSR: { name: 'SSR' },
} as const

export const characterWeaponTypes = weaponTypes

export type CharacterRarity = keyof typeof characterRarities
export type CharacterWeaponType = WeaponType

export interface CharacterDefinition extends Pick<BattleUnitConfig, 'ignoreStatCaps' | 'damageImmunities' | 'statusImmunities'> {
  id: string
  name: string
  englishName: string
  title: string
  gender: '男性' | '女性'
  species?: string
  rarity: CharacterRarity
  weaponType: CharacterWeaponType
  role: string
  description: string
  biography: string
  visualTheme: string
  acquisition: 'starter' | 'recruit' | 'sandbox'
  lines?: { recruit: string; skills: Record<string, string> }
  sprite: string
  stats: BaseStats
  attack: string
  skills: string[]
  skillUnlockStars?: Partial<Record<string, number>>
  passives: PassiveDefinition[]
}

export const characters: Record<string, CharacterDefinition> = {
  tank: {
    id: 'tank', name: '格兰特', englishName: 'Grant', title: '不移之盾', gender: '男性', rarity: 'R', weaponType: 'sword',
    acquisition: 'starter',
    role: '坦克', description: '擅长承伤与保护身边盟友。', sprite: 'grant',
    biography: '曾经的边境守备军士官，退役后成为冒险团的领路人。沉稳、寡言，习惯站在所有人的最前方。',
    visualTheme: '银灰重甲、深蓝披风、厚重方盾。',
    stats: { maxHp: 850, attack: 45, defense: 48, resistance: 37, attackSpeed: 0.83, blockRate: 0.08, hpRegen: 2 },
    attack: 'grant-strike', skills: ['bulwark', 'intercept'],
    passives: [{
      id: 'tank-steadfast', name: '磐石之心', description: '最大生命提高 10%，战斗开始时获得 60 点护盾。',
      modifiers: [{ stat: 'maxHp', mode: 'percent', value: 0.10 }],
      reactions: [{ event: 'start', when: 'any', effects: [{ type: 'shield', flat: 60 }] }],
    }],
  },
  melee: {
    id: 'melee', name: '蕾娜', englishName: 'Reina', title: '疾刃', gender: '女性', rarity: 'R', weaponType: 'sword',
    acquisition: 'starter',
    role: '近战输出', description: '以高频攻击压制同路前方敌人。', sprite: 'reina',
    biography: '出身佣兵团的年轻剑士，喜欢用干净利落的连续斩击结束战斗。性格直率，有些争强好胜。',
    visualTheme: '赤褐马尾、黑色轻甲、红色围巾、双剑。',
    stats: { maxHp: 560, attack: 67, defense: 26, resistance: 23, attackSpeed: 1.24 },
    attack: 'reina-strike', skills: ['flurry', 'heavy-strike'],
    passives: [{
      id: 'melee-edge', name: '锋芒', description: '造成的伤害提高 8%。',
      modifiers: [{ stat: 'damageBonus', mode: 'flat', value: 0.08 }],
    }],
  },
  pierce: {
    id: 'pierce', name: '莱昂', englishName: 'Leon', title: '破阵之枪', gender: '男性', rarity: 'SR', weaponType: 'polearm',
    acquisition: 'starter',
    role: '贯穿输出', description: '沿一路依次打击多个敌人。', sprite: 'leon',
    biography: '曾接受正规骑士训练的枪术师，却对贵族间的争斗毫无兴趣，最终选择离开骑士团踏上旅途。',
    visualTheme: '浅金短发、银白轻甲、青色披肩、长枪。',
    stats: { maxHp: 560, attack: 65, defense: 22, resistance: 22, attackSpeed: 1.03 },
    attack: 'leon-strike', skills: ['skewer', 'crossfire'],
    passives: [{
      id: 'pierce-focus', name: '破阵之势', description: '物理穿透提高 10 个百分点。',
      modifiers: [{ stat: 'physicalPenetration', mode: 'flat', value: 0.10 }],
    }],
  },
  ranged: {
    id: 'ranged', name: '希尔薇', englishName: 'Sylvie', title: '林间之眼', gender: '女性', rarity: 'SR', weaponType: 'ranged',
    acquisition: 'starter',
    role: '远程输出', description: '优先打击更远的敌人，可针对主力目标。', sprite: 'sylvie',
    biography: '长年在森林中独自行动的猎人，擅长寻找猎物的弱点。比起人群，她似乎更愿意与动物相处。',
    visualTheme: '浅金长发、墨绿兜帽、皮革猎装、木质长弓。',
    stats: { maxHp: 480, attack: 67, defense: 18, resistance: 21, attackSpeed: 1.17, dodgeRate: 0.06 },
    attack: 'sylvie-strike', skills: ['marked-shot', 'volley'],
    passives: [{
      id: 'ranged-precision', name: '猎手直觉', description: '暴击率提高 13%。',
      modifiers: [{ stat: 'critRate', mode: 'flat', value: 0.13 }],
    }],
  },
  mage: {
    id: 'mage', name: '菲娅', englishName: 'Fia', title: '余烬魔女', gender: '女性', rarity: 'SR', weaponType: 'catalyst',
    acquisition: 'starter',
    role: '法术输出', description: '擅长以区域法术攻击聚集的目标。', sprite: 'fia',
    biography: '对火焰魔法拥有异常天赋的年轻魔女，热衷于研究各种危险的法术，经常把自己的实验室弄得一团糟。',
    visualTheme: '橘红短发、宽大魔女帽、深红法袍、火焰法杖。',
    stats: { maxHp: 480, attack: 76, defense: 18, resistance: 29, attackSpeed: 0.97 },
    attack: 'fia-strike', skills: ['wildfire', 'cross-sigil'],
    passives: [{
      id: 'mage-insight', name: '燎火印记', description: '效果命中提高 10%。',
      modifiers: [{ stat: 'effectHit', mode: 'flat', value: 0.10 }],
    }],
  },
  healer: {
    id: 'healer', name: '艾尔莎', englishName: 'Elsa', title: '提灯修女', gender: '女性', rarity: 'R', weaponType: 'catalyst',
    acquisition: 'starter',
    role: '治疗', description: '抬升低生命队友的血线，维持整队续航。', sprite: 'elsa',
    biography: '来自乡间教会的巡游修女，随身携带一盏永不熄灭的提灯。她相信治愈伤痛比惩戒罪恶更加重要。',
    visualTheme: '银白长发、米白修女服、淡金纹饰、古铜提灯。',
    stats: { maxHp: 510, attack: 58, defense: 20, resistance: 30, attackSpeed: 0.89 },
    attack: 'elsa-strike', skills: ['mend', 'healing-cross'],
    passives: [{
      id: 'healer-lantern', name: '长明之光', description: '治疗增幅提高 12%。',
      modifiers: [{ stat: 'healingBonus', mode: 'flat', value: 0.12 }],
    }],
  },
  support: {
    id: 'support', name: '卢西恩', englishName: 'Lucien', title: '漫游诗人', gender: '男性', rarity: 'SR', weaponType: 'catalyst',
    acquisition: 'starter',
    role: '增益辅助', description: '为周围队友提供攻击速度与技能能量。', sprite: 'lucien',
    biography: '游历各地、收集英雄传说的吟游诗人。看似轻浮，却能通过旋律准确地掌握战场上的节奏。',
    visualTheme: '棕色卷发、淡紫旅行服、羽饰帽、木质鲁特琴。',
    stats: { maxHp: 560, attack: 52, defense: 27, resistance: 27, attackSpeed: 1.02, initialEnergy: 10 },
    attack: 'lucien-strike', skills: ['rally', 'clarify'],
    passives: [{
      id: 'support-rhythm', name: '先行节拍', description: '能量恢复效率提高 15%。',
      modifiers: [{ stat: 'energyRecharge', mode: 'flat', value: 0.15 }],
    }],
  },
  debuff: {
    id: 'debuff', name: '维斯珀', englishName: 'Vesper', title: '蚀刻学者', gender: '女性', rarity: 'SR', weaponType: 'catalyst',
    acquisition: 'starter',
    role: '减益辅助', description: '削减敌人的防御与技能能量。', sprite: 'vesper',
    biography: '研究失落文明与古代符文的学者，能够通过神秘的蚀刻术瓦解物质结构。对遗物的兴趣远大于对财富的兴趣。',
    visualTheme: '墨黑长发、暗紫长袍、银色符文、古代魔典。',
    stats: { maxHp: 500, attack: 59, defense: 19, resistance: 26, attackSpeed: 1.06 },
    attack: 'vesper-strike', skills: ['fracture', 'sever'],
    passives: [{
      id: 'debuff-glyph', name: '蚀刻印记', description: '暴击时尝试对目标施加一层破甲。',
      reactions: [{ event: 'crit', when: 'source', cooldown: 2, target: 'eventTarget', effects: [{ type: 'status', status: 'exposed', chance: 0.75 }] }],
    }],
  },
  bran: {
    id: 'bran', name: '布兰', englishName: 'Bran', title: '守山人', gender: '男性', rarity: 'SSR', weaponType: 'greatsword',
    role: '前排反击', description: '承受敌方攻击积攒山势，用于扫击相邻路线或保护同路后方队友。',
    acquisition: 'recruit', sprite: 'bran',
    biography: '布兰原是山道修路工。那把重剑是用废弃关闸的配重铁打出来的。出发前他会提醒大家避开松石，战斗结束后也总是先看看路还能不能走。',
    visualTheme: '深棕蓬发、苔绿短斗篷、暖橙领口，宽厚重剑的护手上系着一小截红布。',
    lines: {
      recruit: '回来还走这条路吗？那我带把铲子。',
      skills: { 'bran-split-ridge': '让开，我来清路。', 'bran-seal-mountain': '站我后面。别挤，一个个来。' },
    },
    stats: { maxHp: 780, attack: 54, defense: 46, resistance: 25, attackSpeed: 0.8, blockRate: 0.22 },
    attack: 'bran-strike', skills: ['bran-split-ridge', 'bran-seal-mountain'],
    passives: [{
      id: 'bran-bear-load', name: '受力',
      description: '敌方每个攻击动作只检查首段可格挡且仍有伤害待结算的直接受击。获得 1 层山势，格挡时获得 2 层。护盾吸收计入，伤害分担和持续伤害不计。触发间隔 1 秒，最多 4 层。成功施放主动技能时消耗全部山势，零层也可施放。',
      rules: { hitMomentum: { status: 'bran-momentum', stacks: 1, blockedStacks: 2, cooldown: 1 } },
    }],
  },
  marta: {
    id: 'marta', name: '玛尔塔', englishName: 'Marta', title: '红炉匠', gender: '女性', species: '吸血鬼',
    rarity: 'SR', weaponType: 'greatsword', role: '近战输出', acquisition: 'recruit', sprite: 'marta',
    description: '生命降至一半或更低时出刀更重，适合在队友掩护的中排作战。可用开炉主动压低血线，也可用回火恢复自身生命。',
    biography: '玛尔塔在矿镇开了一家只在日落后营业的铁匠铺。她补车轴、修矿镐，也接实用的剑。她自己的黑铁重剑补过三次，血线一低，刃口的补痕便泛出暗红。有人问起，她总说：「三次都不是剑的问题。」',
    visualTheme: '浅银短卷发、暖棕肤色、小尖牙、铜红围裙和厚工作手套。宽厚的黑铁双手剑有三道修补刻痕。',
    lines: {
      recruit: '白天歇业。急活的话，日落再来。',
      skills: { 'marta-open-furnace': '还没到收工的时候。', 'marta-temper': '够了，再敲就脆了。' },
    },
    stats: { maxHp: 640, attack: 68, defense: 29, resistance: 24, attackSpeed: 1.03 },
    attack: 'marta-strike', skills: ['marta-open-furnace', 'marta-temper'],
    passives: [{
      id: 'marta-furnace-heat', name: '炉温',
      description: '每段直伤结算前，用实际生命除以当前生命上限判定炉温。治疗抬过半血便退出炉温。',
      rules: { lowHpDirectDamage: { hpAtMost: 0.5, bonus: 0.25 } },
    }],
  },
  nora: {
    id: 'nora', name: '诺拉', englishName: 'Nora', title: '雾哨', gender: '女性', rarity: 'SSR', weaponType: 'ranged',
    role: '远程输出辅助', acquisition: 'recruit', sprite: 'nora',
    description: '用短弩标出目标，三名队友各自命中后补射。可从同路前排或后排发起集火。',
    biography: '诺拉曾在沿海栈道值夜。浓雾里看不见下一座塔，她用第一箭报方位，三名巡逻队友依次回应，最后再由她确认。到了冒险团，她还沿用这套夜巡规矩。',
    visualTheme: '墨蓝短发，一侧翘起小辫，雨青短披肩。浅木短弩上系一截亮青布标。',
    lines: {
      recruit: '雾起来就听箭。没听清的话，先别往前走。',
      skills: { 'nora-far-call': '听声。最远的那个。', 'nora-fourth-call': '收到。' },
    },
    stats: { maxHp: 510, attack: 62, defense: 19, resistance: 25, attackSpeed: 1 },
    attack: 'nora-strike', skills: ['nora-far-call', 'nora-bridge-shot'],
    passives: [{
      id: 'nora-three-calls', name: '三声为约',
      description: '诺拉的主动技能命中后会标出目标。队友依照各自的索敌规则攻击，只有亲自直接命中哨标目标才算回应。重复标记同一目标会保留回应进度，换目标时重新计数。',
      rules: { focusMark: {
        skills: ['nora-far-call', 'nora-bridge-shot'], duration: 7, requiredAllies: 3, followUp: 'nora-fourth-call',
      } },
    }],
  },
  hettie: {
    id: 'hettie', name: '赫蒂', englishName: 'Hettie', title: '白线医师', gender: '女性', rarity: 'R', weaponType: 'polearm',
    role: '同路治疗', acquisition: 'recruit', sprite: 'hettie',
    description: '擅长照顾同一路线，能治疗沿线友方，也能为同路低血队友施加短时护盾。',
    biography: '赫蒂从前在矿道里救援伤员。进洞前，她会沿着能走的路划一条白线。那根钩杖原本用来推开碎木、够回滑下坡的药箱。冒险团第一次找她出任务，她问：「回来的路你们留了吗？」',
    visualTheme: '栗棕粗长单辫垂至腰前，辫尾扎白布。芥末黄短外套、单边白袖口、鼓鼓的药包和木柄救援钩杖。',
    lines: {
      recruit: '回来的路你们留了吗？',
      skills: { 'hettie-line-aid': '看脚下，顺着白线走。', 'hettie-white-line': '先站稳。剩下的等我来。' },
    },
    stats: { maxHp: 560, attack: 54, defense: 26, resistance: 28, attackSpeed: 0.9 },
    attack: 'hettie-probe', skills: ['hettie-line-aid', 'hettie-white-line'],
    skillUnlockStars: { 'hettie-white-line': 3 },
    passives: [{
      id: 'hettie-triage', name: '先救最重的',
      description: '按每位目标得到救援前的实际血线判定。对自身的治疗也可触发。',
      rules: { lowHpSupport: { skills: ['hettie-line-aid', 'hettie-white-line'], hpAtMost: 0.4, bonus: 0.2 } },
    }],
  },
  mira: {
    id: 'mira', name: '米菈', englishName: 'Mira', title: '留风人', gender: '女性', rarity: 'SR', weaponType: 'ranged',
    role: '远程物理输出', acquisition: 'recruit', sprite: 'mira',
    description: '同路前方留空时，她的直接伤害更高。可以集中射击同路前方，也可以从中路支援两翼。',
    biography: '米菈从前替山谷两岸的渡站递信。急信赶不上船，她会把纸卷绑在箭上，射进对岸那面旧木牌。别人围上来看她射箭，她总是先说「往旁边让一步，我看得见。」',
    visualTheme: '麦金色头发在后颈低束，再垂向一侧。雾紫短背心与骨白长弓构成主要色块。',
    stats: { maxHp: 485, attack: 64, defense: 18, resistance: 25, attackSpeed: 0.96 },
    attack: 'mira-test-wind', skills: ['mira-gorge-arrow', 'mira-bank-echo'],
    passives: [{
      id: 'mira-clear-lane', name: '留出一线',
      description: '中排检查同路前排，后排检查同路前、中排。每次普攻或主动技能结算开始时判定，同一次动作的所有直接伤害共用此次判定。',
      rules: { clearLaneDamage: { bonus: 0.2 } },
    }],
  },
  sera: {
    id: 'sera', name: '塞拉', englishName: 'Sera', title: '收雷人', gender: '女性', rarity: 'SSR', weaponType: 'catalyst',
    role: '后排魔法爆发', acquisition: 'recruit', sprite: 'sera',
    description: '以普攻积攒瓶雷，队友的魔法技能命中时加快积攒。可将瓶雷用于单体爆发，或攻击处在同一深度的敌人。',
    biography: '塞拉曾替山城照看引雷塔。别人听见打雷就关窗，她总要留条缝，数一数城墙上的铜铃响了几次。她带着一只倒扣的玻璃瓶，瓶底的焦痕怎么也擦不掉。按她的说法，瓶子真正满的时候，一点声音也没有。',
    visualTheme: '雾蓝长发盘成低髻，暖白短披肩、暗金腰扣，随身带着宽底倒扣的玻璃雷瓶。',
    lines: {
      recruit: '等一下，刚才那声不算。是楼下在关门。',
      skills: { 'sera-inch-thunder': '这一声归你。', 'sera-wall-echo': '这面墙后面，还有回音。' },
    },
    stats: { maxHp: 485, attack: 70, defense: 17, resistance: 31, attackSpeed: 0.94 },
    attack: 'sera-tap-bottle', skills: ['sera-inch-thunder', 'sera-wall-echo'],
    passives: [{
      id: 'sera-silent-charge', name: '雷藏无声',
      description: '成功施放主动技能时消耗所有瓶雷，同次施放共用这份层数。未凑齐的普攻命中进度可以跨施放保留。',
      rules: { arcaneCharges: { status: 'sera-bottle-thunder', attacksPerCharge: 3 } },
    }],
  },
  herd: {
    id: 'herd', name: '赫德', englishName: 'Herd', title: '守桥人', gender: '男性', rarity: 'SSR', weaponType: 'polearm',
    role: '前排截击', acquisition: 'recruit', sprite: 'herd',
    description: '替相邻路线的队友接下贯穿首击。也能在同路交战中攒起架势，强化封桥的伤害与护盾。',
    biography: '赫德以前守的是一座收费桥。洪水冲断桥柱的那天，他用旧桥枪顶住松脱的栏绳，让桥上的人挨个过去。冒险团请他同行时，他先问：「回来走哪条路？」',
    visualTheme: '深棕长发束低辫、旧黄铜色短雨披、宽刃桥枪。枪尾有一枚方形铁箍。',
    lines: { recruit: '回来走哪条路？', skills: {} },
    stats: { maxHp: 810, attack: 49, defense: 42, resistance: 35, attackSpeed: 0.88, blockRate: 0.05 },
    attack: 'herd-probe', skills: ['herd-step-across', 'herd-seal-bridge'],
    passives: [{
      id: 'herd-rooted', name: '落脚生根',
      description: '只在前排积攒架势。每次敌方主动技能首次以有效直伤命中赫德时，获得 1 层架势。截下的贯穿首击和被护盾完全吸收的直伤也计入。',
      rules: { bridgeGuard: { stance: 'herd-braced-spear', posture: 'herd-posture', reduction: 0.2 } },
    }],
  },
  liv,
  oren,
}
