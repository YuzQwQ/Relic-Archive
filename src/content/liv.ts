import type { SkillDefinition, StatusDefinition } from '../core/types'
import type { CharacterDefinition } from './characters'

export const liv: CharacterDefinition = {
  id: 'liv', name: '莉芙', englishName: 'Liv', title: '引渡铃医', gender: '女性', rarity: 'SSR', weaponType: 'catalyst',
  role: '治疗复活', acquisition: 'recruit', sprite: 'liv',
  description: '听见归铃，倒下的队友便能重返战场。莉芙可以照顾全队，也能专心救治一位伤员。',
  biography: '渡口起雾时，莉芙会在岸边摇铃，替夜里回来的船指路。有一年洪水冲走了木栈桥，她站在水里摇了一夜。天亮后，最后那条船上的人说，他们在很远的地方就听见了铃声。',
  visualTheme: '薄荷绿卷发别着白色铃兰，象牙白裙配深青披肩，金色手铃上系着珊瑚红缎带。',
  lines: {
    recruit: '过河前先数数人。回来时，我再数一遍。',
    skills: { 'liv-tide': '跟着潮声，慢慢呼吸。', 'liv-shelter': '靠岸了，歇一会儿。', 'liv-return': '我听见你了。回来吧。' },
  },
  stats: { maxHp: 525, attack: 62, defense: 19, resistance: 34, attackSpeed: 0.92, initialEnergy: 8 },
  attack: 'liv-chime', skills: ['liv-tide', 'liv-shelter'],
  passives: [{
    id: 'liv-return', name: '归铃',
    description: '莉芙存活时，首位阵亡的其他队友在原位复活，恢复生命上限的 35%，净化可驱散的负面状态，免疫伤害 2 秒。每场战斗仅触发一次，不能复活自己。',
    reactions: [{
      event: 'death', when: 'any', match: { targetTeam: 'ally' }, target: 'eventTarget', limit: 1,
      effects: [
        { type: 'revive', hpRatio: 0.35 },
        { type: 'status', status: 'liv-bell-guard', guaranteed: true },
        { type: 'cleanse', tags: ['harmful'] },
      ],
    }],
  }],
}

export const livStatuses: Record<string, StatusDefinition> = {
  'liv-bell-guard': {
    id: 'liv-bell-guard', name: '归铃余音', icon: 'shield', duration: 2,
    damageImmunities: ['physical', 'magic', 'true'],
  },
}

export const livSkills: Record<string, SkillDefinition> = {
  'liv-chime': {
    id: 'liv-chime', name: '轻叩', description: '铃声击中同路最前方的敌人。同路无人时攻击最近的敌人。',
    icon: 'attack', type: 'attack', target: 'enemy', rule: 'sameLaneFront',
    effects: [{ type: 'damage', damageType: 'magic', scale: 1 }], visual: 'magic',
  },
  'liv-tide': {
    id: 'liv-tide', name: '潮声合鸣', description: '有队员生命低于 80% 时，治疗全体存活友方。治疗量取决于莉芙的攻击力和生命上限。',
    icon: 'heal', type: 'active', energy: 46, target: 'ally', rule: 'self', area: { shape: 'all' },
    conditions: [{ type: 'allyHpBelow', ratio: 0.8 }],
    effects: [{ type: 'heal', terms: [{ stat: 'attack', scale: 1.25 }, { stat: 'maxHp', scale: 0.025 }] }], visual: 'heal',
  },
  'liv-shelter': {
    id: 'liv-shelter', name: '泊岸', description: '治疗生命比例最低的友方，并给予 5 秒护盾。狩猎和回响之塔中可手动指定友方。',
    icon: 'heal', type: 'active', energy: 38, target: 'ally', rule: 'lowestHpRatio', allowManualAim: true,
    conditions: [{ type: 'allyHpBelow', ratio: 0.9 }],
    effects: [
      { type: 'heal', scale: 2.35 },
      { type: 'shield', scale: 1.25, duration: 5, group: 'liv-shelter', stacking: 'strongest' },
    ], visual: 'heal',
  },
}
