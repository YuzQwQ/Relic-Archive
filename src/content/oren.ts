import type { SkillDefinition, StatusDefinition } from '../core/types'
import type { CharacterDefinition } from './characters'

export const oren: CharacterDefinition = {
  id: 'oren', name: '奥伦', englishName: 'Oren', title: '领旗手', gender: '男性', rarity: 'SSR', weaponType: 'polearm',
  role: '增伤辅助', acquisition: 'recruit', sprite: 'oren',
  description: '扬旗让全队同时发力，或把日纹旗指向一位主攻手。第一个向敌人施放主动技能的队友还能获得额外技能增伤。',
  biography: '奥伦从前在断轨转运站领车。两座站台隔着一整片蒸汽，早班的工人只认他那面红旗。旗上的太阳原是个烫破的洞，等车的孩子们一人缝了一道金线，把它补成了日出。',
  visualTheme: '栗红色蓬松短发，藏蓝短外套镶着金边，肩头扛一面绣有金色日纹的红旗。',
  lines: {
    recruit: '站在最后的那位，看得见这面旗吗？',
    skills: { 'oren-raise': '看旗，一起上！', 'oren-point': '这一阵，你来领！' },
  },
  stats: { maxHp: 590, attack: 50, defense: 25, resistance: 26, attackSpeed: 0.9, initialEnergy: 20 },
  attack: 'oren-tap', skills: ['oren-raise', 'oren-point'],
  passives: [{
    id: 'oren-first-light', name: '第一缕光',
    description: '每场战斗限一次。奥伦在场时，首位对敌人施放主动技能的队友获得 20% 技能增伤，持续 5 秒，从本次技能起生效。',
    reactions: [{
      event: 'skillBefore', when: 'any', limit: 1, target: 'eventSource',
      match: { source: 'skill', sourceTeam: 'ally', targetTeam: 'enemy' },
      effects: [{ type: 'status', status: 'oren-sunrise', guaranteed: true }],
    }],
  }],
}

export const orenStatuses: Record<string, StatusDefinition> = {
  'oren-banner': {
    id: 'oren-banner', name: '扬旗', icon: 'buff', duration: 6, stacking: 'replace', refresh: 'reset',
    modifiers: [{ stat: 'damageBonus', mode: 'flat', value: 0.22 }],
  },
  'oren-standard': {
    id: 'oren-standard', name: '旗尖所向', icon: 'buff', duration: 7, stacking: 'replace', refresh: 'reset',
    modifiers: [{ stat: 'damageBonus', mode: 'flat', value: 0.45 }],
  },
  'oren-sunrise': {
    id: 'oren-sunrise', name: '第一缕光', icon: 'buff', duration: 5,
    modifiers: [{ stat: 'skillDamageBonus', mode: 'flat', value: 0.2 }],
  },
}

export const orenSkills: Record<string, SkillDefinition> = {
  'oren-tap': {
    id: 'oren-tap', name: '点阵', description: '攻击同路最前方的敌人。同路无人时攻击最近的敌人。',
    icon: 'attack', type: 'attack', target: 'enemy', rule: 'sameLaneFront',
    effects: [{ type: 'damage', damageType: 'physical', scale: 1 }], visual: 'attack',
  },
  'oren-raise': {
    id: 'oren-raise', name: '扬旗', description: '所有存活友方的全伤害增幅提高 22%，持续 6 秒。再次扬旗刷新持续时间。',
    icon: 'buff', type: 'active', energy: 46, target: 'ally', rule: 'self', area: { shape: 'all' },
    effects: [{ type: 'status', status: 'oren-banner', guaranteed: true }], visual: 'buff',
  },
  'oren-point': {
    id: 'oren-point', name: '旗尖所向', description: '使攻击力最高的一名友方获得 45% 全伤害增幅，持续 7 秒。狩猎和回响之塔中可手动指定友方。重复指向同一目标会刷新持续时间。',
    icon: 'buff', type: 'active', energy: 42, target: 'ally', rule: 'highestAttack', allowManualAim: true,
    effects: [{ type: 'status', status: 'oren-standard', guaranteed: true }], visual: 'buff',
  },
}
