import type { SkillDefinition, StatusDefinition } from '../core/types'
import { accessoryStatuses } from './accessories'
import { archiveSkills, archiveStatuses } from './archiveSkills'
import { crystalSkills, crystalStatuses } from './crystalSkills'
import { harborSkills, harborStatuses } from './harborSkills'
import { huntSkills, huntStatuses } from './huntSkills'
import { livSkills, livStatuses } from './liv'
import { orenSkills, orenStatuses } from './oren'
import { railwaySkills, railwayStatuses } from './railwaySkills'
import { towerSkills, towerStatuses } from './towerSkills'
import { weaponStatuses } from './weapons'

export const statuses: Record<string, StatusDefinition> = {
  ...livStatuses,
  ...orenStatuses,
  braced: {
    id: 'braced', name: '坚守', icon: 'buff', duration: 6, maxStacks: 1, stacking: 'replace', refresh: 'reset',
    modifiers: [{ stat: 'defense', mode: 'percent', value: 0.30 }],
  },
  guarded: {
    id: 'guarded', name: '分担', icon: 'shield', duration: 5,
    share: { fraction: 0.28, recipient: 'source' }, endsWhen: 'sourceDies',
  },
  haste: {
    id: 'haste', name: '振奋', icon: 'buff', duration: 6, maxStacks: 1, stacking: 'replace', refresh: 'reset',
    modifiers: [{ stat: 'attackSpeed', mode: 'percent', value: 0.25 }],
  },
  exposed: {
    id: 'exposed', name: '破甲', icon: 'debuff', duration: 6,
    stacking: 'add', maxStacks: 3, refresh: 'reset', cleansable: true, tags: ['harmful'],
    modifiers: [{ stat: 'defense', mode: 'percent', value: -0.14 }],
  },
  burn: {
    id: 'burn', name: '灼痕', icon: 'debuff', duration: 6,
    stacking: 'add', maxStacks: 2, refresh: 'reset', cleansable: true, tags: ['harmful'],
    period: { every: 1, effects: [{ type: 'damage', damageType: 'magic', scale: 0.20 }] },
  },
  renewal: {
    id: 'renewal', name: '复苏', icon: 'heal', duration: 5, maxStacks: 1, stacking: 'replace', refresh: 'reset',
    endsWhen: 'fullHp', period: { every: 1, effects: [{ type: 'heal', scale: 0.33 }] },
  },
  staggered: {
    id: 'staggered', name: '眩晕', icon: 'debuff', duration: 1.5,
    cleansable: true, tags: ['harmful', 'control'], stun: true,
  },
  'dawnprayer-ward': {
    id: 'dawnprayer-ward', name: '曙光庇护', icon: 'shield', duration: 4,
    stacking: 'replace', firstDirectHitReduction: 0.18,
  },
  'beacon-guidance': {
    id: 'beacon-guidance', name: '引航灯火', icon: 'buff', duration: 5, stacking: 'replace', refresh: 'reset',
    modifiers: [{ stat: 'damageBonus', mode: 'flat', value: 0.14 }],
  },
  'bran-momentum': {
    id: 'bran-momentum', name: '山势', icon: 'buff', duration: null, maxStacks: 4, stacking: 'add',
  },
  'sera-bottle-thunder': {
    id: 'sera-bottle-thunder', name: '瓶雷', icon: 'magic', duration: null, maxStacks: 3, stacking: 'add', cleansable: false,
  },
  'herd-posture': {
    id: 'herd-posture', name: '架势', icon: 'buff', duration: null, maxStacks: 2, stacking: 'add', cleansable: false,
  },
  'herd-braced-spear': {
    id: 'herd-braced-spear', name: '架枪', icon: 'shield', duration: 4, maxStacks: 1, stacking: 'replace', cleansable: false,
  },
  ...archiveStatuses,
  ...crystalStatuses,
  ...harborStatuses,
  ...huntStatuses,
  ...towerStatuses,
  ...railwayStatuses,
  ...accessoryStatuses,
  ...weaponStatuses,
}

const commonAttacks = {
  strike: {
    id: 'strike', name: '普通攻击', description: '攻击同路最前方的敌人，同路无目标时攻击最近单位。',
    icon: 'attack', type: 'attack', target: 'enemy', rule: 'sameLaneFront', effects: [{ type: 'damage', damageType: 'physical', scale: 1 }], visual: 'attack',
  },
  'magic-strike': {
    id: 'magic-strike', name: '魔法普攻', description: '对同路最前方的敌人造成魔法伤害。同路无目标时攻击最近的敌人。',
    icon: 'attack', type: 'attack', target: 'enemy', rule: 'sameLaneFront', effects: [{ type: 'damage', damageType: 'magic', scale: 1 }], visual: 'magic',
  },
  'ranged-strike': {
    id: 'ranged-strike', name: '远射', description: '优先攻击全场最远的敌人。',
    icon: 'attack', type: 'attack', target: 'enemy', rule: 'farthest', effects: [{ type: 'damage', damageType: 'physical', scale: 1 }], visual: 'attack',
  },
} satisfies Record<string, SkillDefinition>

export const skills: Record<string, SkillDefinition> = {
  ...commonAttacks,
  ...livSkills,
  ...orenSkills,
  'herd-probe': { ...commonAttacks.strike, id: 'herd-probe', name: '探桥' },
  'herd-step-across': {
    id: 'herd-step-across', name: '借一步',
    description: '在前排架枪，替相邻路线队友接下一次可截击的贯穿首击。该段按赫德的防御与护盾结算，随命中附加的状态一同转移，后续贯穿照常结算。',
    icon: 'shield', type: 'active', energy: 42, positions: [0], target: 'self', rule: 'self', autoNeedsInterception: true,
    effects: [{ type: 'status', status: 'herd-braced-spear', guaranteed: true }], visual: 'buff',
  },
  'herd-seal-bridge': {
    id: 'herd-seal-bridge', name: '封桥', description: '攻击同路最前方的敌人并为自身加盾。每消耗一层架势，提高本次伤害和护盾值。',
    icon: 'attack', type: 'active', energy: 40, positions: [0], target: 'enemy', rule: 'sameLaneFront',
    fallback: 'none', allowManualAim: false, spendStatus: 'herd-posture',
    effects: [{ type: 'damage', damageType: 'physical', terms: [{ stat: 'attack', scale: 1.5, perStack: 0.3 }] }],
    selfEffects: [{ type: 'shield', terms: [{ stat: 'defense', scale: 1.2 }, { stat: 'maxHp', scale: 0.04, perStack: 0.02 }], duration: 4 }],
    visual: 'attack',
  },
  'sera-tap-bottle': { ...commonAttacks['magic-strike'], id: 'sera-tap-bottle', name: '敲瓶' },
  'sera-inch-thunder': {
    id: 'sera-inch-thunder', name: '一寸惊雷', description: '将瓶雷集中打向同路最靠前的存活敌人。同路无人时，射击全场最近的存活敌人。',
    icon: 'magic', type: 'active', energy: 48, target: 'enemy', rule: 'sameLaneFront', allowManualAim: false,
    spendStatus: 'sera-bottle-thunder',
    effects: [{ type: 'damage', damageType: 'magic', terms: [{ stat: 'attack', scale: 1.9, perStack: 0.45 }] }], visual: 'magic',
  },
  'sera-wall-echo': {
    id: 'sera-wall-echo', name: '隔墙听响', description: '以同路最靠前的存活敌人为中心。同路无人时，以全场最近的敌人为中心。上、中、下三条路线中与中心处在同一深度的敌人各受一段魔法伤害。',
    icon: 'magic', type: 'active', energy: 50, target: 'enemy', rule: 'sameLaneFront', allowManualAim: false,
    area: { shape: 'depth', center: 'target' }, spendStatus: 'sera-bottle-thunder',
    effects: [{ type: 'damage', damageType: 'magic', terms: [{ stat: 'attack', scale: 1.1, perStack: 0.25 }] }], visual: 'magic',
  },
  'grant-strike': { ...commonAttacks.strike, id: 'grant-strike', name: '盾剑斩' },
  'reina-strike': { ...commonAttacks.strike, id: 'reina-strike', name: '双刃斩' },
  'leon-strike': { ...commonAttacks.strike, id: 'leon-strike', name: '枪刺' },
  'sylvie-strike': { ...commonAttacks['ranged-strike'], id: 'sylvie-strike', name: '远射' },
  'fia-strike': { ...commonAttacks['magic-strike'], id: 'fia-strike', name: '火花' },
  'elsa-strike': { ...commonAttacks.strike, id: 'elsa-strike', name: '灯杖轻击' },
  'lucien-strike': { ...commonAttacks.strike, id: 'lucien-strike', name: '音律冲击' },
  'vesper-strike': { ...commonAttacks['magic-strike'], id: 'vesper-strike', name: '符文投射' },
  'mira-test-wind': { ...commonAttacks.strike, id: 'mira-test-wind', name: '试风' },
  'mira-gorge-arrow': {
    id: 'mira-gorge-arrow', name: '一箭过峡', description: '射击同路最靠前的存活敌人。同路无人时，射击全场最近的敌人。',
    icon: 'attack', type: 'active', energy: 44, target: 'enemy', rule: 'sameLaneFront', allowManualAim: false,
    effects: [{ type: 'damage', damageType: 'physical', scale: 2.2 }], visual: 'attack',
  },
  'mira-bank-echo': {
    id: 'mira-bank-echo', name: '两岸间鸣', description: '每条相邻路线各选最靠前的一名敌人。相邻路线全无目标时，回退到同路最前敌人。每个实体只命中一次。',
    icon: 'attack', type: 'active', energy: 48, target: 'enemy', rule: 'adjacentLaneFronts', allowManualAim: false,
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.45 }], visual: 'attack',
  },
  'bran-strike': { ...commonAttacks.strike, id: 'bran-strike', name: '落铁' },
  'marta-strike': { ...commonAttacks.strike, id: 'marta-strike', name: '试刃' },
  'nora-strike': { ...commonAttacks.strike, id: 'nora-strike', name: '试弦' },
  'hettie-probe': { ...commonAttacks.strike, id: 'hettie-probe', name: '探路' },
  'hettie-line-aid': {
    id: 'hettie-line-aid', name: '沿线回援', description: '同路至少有一名存活友方生命低于 90% 时，治疗该路所有存活友方，包含赫蒂。空格不会阻断治疗。',
    icon: 'heal', type: 'active', energy: 39, target: 'ally', rule: 'self', area: { shape: 'lane', center: 'caster' },
    conditions: [{ type: 'sameLaneAllyHpBelow', ratio: 0.9 }],
    effects: [{ type: 'heal', scale: 1.65 }], visual: 'heal',
  },
  'hettie-white-line': {
    id: 'hettie-white-line', name: '白线之内', description: '保护同路生命不高于 50% 且生命比例最低的一名其他存活友方。同一施法者再次施加时，新盾不少于旧盾剩余量才替换并刷新持续时间。',
    icon: 'shield', type: 'active', energy: 43, target: 'ally', rule: 'lowestHpRatio', allowManualAim: false,
    conditions: [{ type: 'targetInSameLane', excludeCaster: true }, { type: 'targetHpBelow', ratio: 0.5, inclusive: true }],
    effects: [{ type: 'shield', scale: 2.1, duration: 5, stacking: 'strongest', group: 'hettie-white-line', groupScope: 'caster' }],
    visual: 'shield',
  },
  'nora-far-call': {
    id: 'nora-far-call', name: '雾外点名', description: '射击同路最后方的敌人。同路无人时射击全场最远的敌人，命中且目标存活时施加哨标。',
    icon: 'attack', type: 'active', energy: 45, target: 'enemy', rule: 'sameLaneBack',
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.8, canDodge: true }], visual: 'attack',
  },
  'nora-bridge-shot': {
    id: 'nora-bridge-shot', name: '桥头鸣矢', description: '射击同路最靠前的敌人。同路无人时射击最近的敌人，命中且目标存活时施加哨标。',
    icon: 'attack', type: 'active', energy: 42, target: 'enemy', rule: 'sameLaneFront',
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.45, canDodge: true }], visual: 'attack',
  },
  'nora-fourth-call': {
    id: 'nora-fourth-call', name: '第四声', description: '集齐队友回应后消耗哨标，立刻向原目标补射。',
    icon: 'attack', type: 'passive', target: 'enemy', rule: 'nearest',
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.1, canCrit: false }], visual: 'attack',
  },
  'marta-open-furnace': {
    id: 'marta-open-furnace', name: '开炉', description: '先支付生命，再按支付后的血线判定炉温。生命为 60% 时施放，血线降到 49.2%，本刀触发炉温。',
    icon: 'attack', type: 'active', energy: 44, target: 'enemy', rule: 'sameLaneFront',
    hpCost: { fraction: 0.18, minHp: 1 },
    effects: [{ type: 'damage', damageType: 'physical', scale: 2.05, canDodge: true }], visual: 'attack',
  },
  'marta-temper': {
    id: 'marta-temper', name: '回火', description: '按出刀时的血线判定炉温，随后用这一刀实际扣除的敌方生命恢复自身。若敌人仅剩 20 点生命，本刀击杀时至多提供 12 点基础恢复。',
    icon: 'heal', type: 'active', energy: 40, target: 'enemy', rule: 'nearest',
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.65, canDodge: true, healFromDamage: 0.6 }], visual: 'attack',
  },
  'bran-split-ridge': {
    id: 'bran-split-ridge', name: '裂岭', description: '重剑攻击同路最靠前的敌人。冲击波以落点为中心，扫过同深度的相邻路线。每名敌人独立结算，最多命中一次。',
    icon: 'attack', type: 'active', energy: 44, target: 'enemy', rule: 'sameLaneFront', spendStatus: 'bran-momentum',
    area: { shape: 'adjacentLanes', center: 'target' },
    effects: [{
      type: 'damage', damageType: 'physical', canDodge: true,
      terms: [{ stat: 'attack', scale: 1.5 }, { stat: 'defense', scale: 0.6, perStack: 0.35 }],
      falloff: { mode: 'list', values: [1, 0.6, 0.6] },
    }], visual: 'attack',
  },
  'bran-seal-mountain': {
    id: 'bran-seal-mountain', name: '封山', description: '保护自身与身后同路的存活友军。友军获得自身基础盾量的 60%。重复施放时，新盾达到旧盾剩余量才替换并刷新 5 秒。',
    icon: 'shield', type: 'active', energy: 42, target: 'ally', rule: 'self', spendStatus: 'bran-momentum',
    area: { shape: 'laneBehind', center: 'caster' },
    effects: [{
      type: 'shield', terms: [{ stat: 'defense', scale: 2, perStack: 0.55 }], duration: 5,
      falloff: { mode: 'list', values: [1, 0.6, 0.6] }, stacking: 'strongest', group: 'bran-seal-mountain', groupScope: 'caster',
    }], visual: 'shield',
  },
  bulwark: {
    id: 'bulwark', name: '不移壁垒', description: '按物防和最大生命获得 6 秒护盾，并在这段时间内提高自身物防。',
    icon: 'shield', type: 'active', energy: 42, target: 'self', rule: 'self',
    effects: [
      { type: 'shield', terms: [{ stat: 'defense', scale: 2 }, { stat: 'maxHp', scale: 0.04 }], duration: 6, stacking: 'strongest', group: 'bulwark' },
      { type: 'status', status: 'braced' },
    ], visual: 'shield',
  },
  intercept: {
    id: 'intercept', name: '守护誓约', description: '为相邻友军施加 5 秒护盾，并替他们分担部分伤害。',
    icon: 'shield', type: 'active', energy: 40, target: 'ally', rule: 'self',
    area: { shape: 'adjacent', center: 'caster' },
    effects: [{ type: 'shield', scale: 1.1, flat: 18, duration: 5 }, { type: 'status', status: 'guarded' }], visual: 'shield',
  },
  flurry: {
    id: 'flurry', name: '三重奏', description: '对同路最前方敌人连续造成 3 段伤害。',
    icon: 'attack', type: 'active', energy: 44, target: 'enemy', rule: 'sameLaneFront',
    effects: [{ type: 'damage', scale: 0.74, hits: 3, interval: 0.18 }], visual: 'attack',
  },
  'heavy-strike': {
    id: 'heavy-strike', name: '断势', description: '从前排猛击最近敌人，并使目标短暂眩晕。',
    icon: 'attack', type: 'active', energy: 45, positions: [0], target: 'enemy', rule: 'nearest',
    effects: [{ type: 'damage', scale: 1.6 }, { type: 'status', status: 'staggered' }], visual: 'attack',
  },
  skewer: {
    id: 'skewer', name: '贯云', description: '从前至后贯穿一路，依次造成 100%、40%、20% 的伤害。',
    icon: 'attack', type: 'active', energy: 44, target: 'enemy', rule: 'sameLaneFront', area: { shape: 'lane' },
    effects: [{ type: 'damage', scale: 2.15, falloff: { mode: 'list', values: [1, 0.4, 0.2] } }], visual: 'attack',
  },
  'crossfire': {
    id: 'crossfire', name: '横扫千军', description: '攻击敌方中排，之后每命中一名敌人降低 20% 基础伤害。',
    icon: 'attack', type: 'active', energy: 48, target: 'enemy', rule: 'middle',
    area: { shape: 'depth', center: 'cell', cell: { lane: 1, depth: 1 } },
    effects: [{ type: 'damage', scale: 1.7, falloff: { mode: 'fixed', step: 0.20 } }], visual: 'attack',
  },
  'marked-shot': {
    id: 'marked-shot', name: '弱点狙击', description: '对攻击力最高的敌人射击，并降低其防御。',
    icon: 'attack', type: 'active', energy: 43, target: 'enemy', rule: 'highestAttack',
    effects: [{ type: 'damage', scale: 2.05 }, { type: 'status', status: 'exposed' }], visual: 'attack',
  },
  volley: {
    id: 'volley', name: '暮林箭雨', description: '朝后排发动齐射，各后续目标承受上一目标 70% 的伤害倍率。',
    icon: 'attack', type: 'active', energy: 47, target: 'enemy', rule: 'back',
    area: { shape: 'depth', center: 'cell', cell: { lane: 1, depth: 2 } },
    effects: [{ type: 'damage', scale: 1.9, falloff: { mode: 'multiply', factor: 0.70 } }], visual: 'attack',
  },
  wildfire: {
    id: 'wildfire', name: '焰纹', description: '打击覆盖敌人最多的 2×2 区域，造成魔法伤害并留下灼痕。',
    icon: 'debuff', type: 'active', energy: 50, target: 'enemy', rule: 'mostTargets', area: { shape: 'square2' },
    effects: [{ type: 'damage', damageType: 'magic', scale: 1.55 }, { type: 'status', status: 'burn' }], visual: 'magic',
  },
  'cross-sigil': {
    id: 'cross-sigil', name: '交错星火', description: '以最近的敌人为中心，对 X 形区域造成魔法伤害。',
    icon: 'attack', type: 'active', energy: 44, target: 'enemy', rule: 'nearest', area: { shape: 'x' },
    effects: [{ type: 'damage', damageType: 'magic', scale: 1.75 }], visual: 'magic',
  },
  mend: {
    id: 'mend', name: '沐光', description: '为生命比例最低的友方恢复生命，并附加持续治疗。',
    icon: 'heal', type: 'active', energy: 36, target: 'ally', rule: 'lowestHpRatio',
    conditions: [{ type: 'allyHpBelow', ratio: 0.92 }],
    effects: [
      { type: 'heal', terms: [{ stat: 'attack', scale: 2.5 }, { stat: 'maxHp', scale: 0.035 }] },
      { type: 'status', status: 'renewal' },
    ], visual: 'heal',
  },
  'healing-cross': {
    id: 'healing-cross', name: '巡灯祷言', description: '治疗生命比例最低的友方及其正交相邻单位，并为每个目标净化一个负面状态。',
    icon: 'heal', type: 'active', energy: 45, target: 'ally', rule: 'lowestHpRatio', area: { shape: 'cross' },
    conditions: [{ type: 'allyHpBelow', ratio: 0.90 }],
    effects: [{ type: 'heal', scale: 1.65 }, { type: 'cleanse', tags: ['harmful'], count: 1 }], visual: 'heal',
  },
  rally: {
    id: 'rally', name: '激昂战歌', description: '为周围八格内的友军增加攻速并恢复能量。',
    icon: 'buff', type: 'active', energy: 48, target: 'ally', rule: 'self', area: { shape: 'surrounding', center: 'caster' },
    effects: [{ type: 'status', status: 'haste' }, { type: 'energy', amount: 10 }], visual: 'buff',
  },
  clarify: {
    id: 'clarify', name: '清心之曲', description: '为全体友军净化一个负面状态，并固定恢复 7 点能量。',
    icon: 'buff', type: 'active', energy: 46, target: 'ally', rule: 'self', area: { shape: 'all' },
    effects: [{ type: 'cleanse', tags: ['harmful'], count: 1 }, { type: 'energy', amount: 7, useRecharge: false }], visual: 'buff',
  },
  fracture: {
    id: 'fracture', name: '裂纹铭刻', description: '优先攻击已有破甲的随机敌人，无破甲目标时从全场随机选择。造成魔法伤害，叠加两层破甲并削减其技能能量。',
    icon: 'debuff', type: 'active', energy: 34, target: 'enemy', rule: 'random', preferTargetStatus: 'exposed',
    effects: [{ type: 'damage', damageType: 'magic', scale: 1.1 }, { type: 'status', status: 'exposed', layers: 2 }, { type: 'energy', amount: -14 }], visual: 'debuff',
  },
  sever: {
    id: 'sever', name: '崩解', description: '对带有破甲的敌人造成魔法伤害，并消耗一层破甲。',
    icon: 'debuff', type: 'active', energy: 39, target: 'enemy', rule: 'nearest',
    conditions: [{ type: 'targetStatus', status: 'exposed' }],
    effects: [{ type: 'damage', damageType: 'magic', scale: 1.8 }, { type: 'consume', status: 'exposed', layers: 1 }], visual: 'debuff',
  },
  pounce: {
    id: 'pounce', name: '扑击', description: '攻击最靠前的敌方单位。',
    icon: 'attack', type: 'active', energy: 48, target: 'enemy', rule: 'front', effects: [{ type: 'damage', scale: 1.45 }], visual: 'attack',
  },
  'brute-slam': {
    id: 'brute-slam', name: '踏击', description: '以最近敌人为中心攻击十字区域。',
    icon: 'attack', type: 'active', energy: 62, target: 'enemy', rule: 'nearest', area: { shape: 'cross' },
    effects: [{ type: 'damage', scale: 1.25 }], visual: 'attack',
  },
  'moss-ward': {
    id: 'moss-ward', name: '苔岩壁垒', description: '获得持续 4 秒的护盾，护盾量为自身物防的 165% 加 15 点。',
    icon: 'shield', type: 'active', energy: 34, target: 'self', rule: 'self',
    effects: [{ type: 'shield', terms: [{ stat: 'defense', scale: 1.65 }], flat: 15, duration: 4, stacking: 'strongest' }],
    visual: 'shield',
  },
  'thorn-piercer': {
    id: 'thorn-piercer', name: '荆刺长掷', description: '投向最远的敌人，造成 155% 攻击力的物理伤害。',
    icon: 'attack', type: 'active', energy: 32, target: 'enemy', rule: 'farthest',
    effects: [{ type: 'damage', damageType: 'physical', scale: 1.55 }], visual: 'attack',
  },
  'spore-mend': {
    id: 'spore-mend', name: '孢尘疗愈', description: '友方有人低于 80% 生命时，治疗生命比例最低的友方。',
    icon: 'heal', type: 'active', energy: 28, target: 'ally', rule: 'lowestHpRatio',
    conditions: [{ type: 'allyHpBelow', ratio: 0.8 }],
    effects: [{ type: 'heal', scale: 2.2, flat: 24 }], visual: 'heal',
  },
  'mist-rake': {
    id: 'mist-rake', name: '贯雾', description: '优先贯穿同路的敌人，依次以 100%、65%、40% 的倍率造成魔法伤害。',
    icon: 'magic', type: 'active', energy: 32, target: 'enemy', rule: 'sameLaneFront', area: { shape: 'lane' },
    interceptable: true,
    effects: [{ type: 'damage', damageType: 'magic', scale: 1.45, falloff: { mode: 'list', values: [1, 0.65, 0.4] } }],
    visual: 'magic',
  },
  'guardian-wave': {
    id: 'guardian-wave', name: '碑阵冲击', description: '震击覆盖敌人最多的十字区域，造成不可闪避的魔法伤害。',
    icon: 'attack', type: 'active', energy: 60, target: 'enemy', rule: 'mostTargets', area: { shape: 'cross' },
    effects: [{ type: 'damage', damageType: 'magic', scale: 1.08, canDodge: false }], visual: 'magic',
  },
  'guardian-awaken': {
    id: 'guardian-awaken', name: '遗迹苏醒', description: '生命跌到阈值后获得 8 秒护盾，并暂时强化物防。',
    icon: 'shield', type: 'active', target: 'self', rule: 'self',
    effects: [{ type: 'shield', flat: 160, duration: 8 }, { type: 'status', status: 'braced' }], visual: 'shield',
  },
  ...archiveSkills,
  ...crystalSkills,
  ...harborSkills,
  ...huntSkills,
  ...towerSkills,
  ...railwaySkills,
}
