import { getAccessoryEffect } from '../content/accessories'
import { characters } from '../content/characters'
import { equipmentTemplates, sets } from '../content/equipment'
import { skills } from '../content/skills'
import { getWeaponAttributes, getWeaponEffect, weaponTemplates } from '../content/weapons'
import { resolveStatBreakdown, resolveStats, skillEnergyCapacity } from '../core/attributes'
import { isCell } from '../core/grid'
import type { Modifier, PassiveDefinition, Stats } from '../core/types'
import { getActiveSets, getEquipmentAttributes, getEquipped } from './equipment'
import { MAX_DEPLOYED } from './model'
import type { FormationEntry, SaveData } from './model'
import { recruitRates, skillUnlocked, STAR_GROWTH } from './recruitment'
import { getEquippedWeapon } from './weapons'

/** Growth per level after level one. Sources join the equipment modifier pipeline. */
export const LEVEL_GROWTH = [
  { stat: 'maxHp', mode: 'percent', value: 0.01 },
  { stat: 'attack', mode: 'percent', value: 0.005 },
  { stat: 'defense', mode: 'percent', value: 0.005 },
  { stat: 'resistance', mode: 'percent', value: 0.005 },
] satisfies Modifier[]

export function placeCharacter(save: SaveData, characterId: string, lane: number, depth: number): SaveData {
  if (!save.characters.includes(characterId) || !isCell(lane, depth)) return save
  const from = save.formation.find(entry => entry.characterId === characterId)
  const occupant = save.formation.find(entry => entry.lane === lane && entry.depth === depth)
  if (occupant?.characterId === characterId || (!from && !occupant && save.formation.length >= MAX_DEPLOYED)) return save

  const destination: FormationEntry = { characterId, lane: lane as FormationEntry['lane'], depth: depth as FormationEntry['depth'] }
  if (!from) {
    const formation = occupant ? save.formation.map(entry => entry === occupant ? destination : entry) : [...save.formation, destination]
    return { ...save, formation }
  }
  const formation = save.formation.map(entry => {
    if (entry === from) return destination
    if (entry === occupant) return { ...entry, lane: from.lane, depth: from.depth }
    return entry
  })
  return { ...save, formation }
}

export function removeCharacter(save: SaveData, characterId: string): SaveData {
  if (!save.formation.some(entry => entry.characterId === characterId)) return save
  return { ...save, formation: save.formation.filter(entry => entry.characterId !== characterId) }
}

export function selectSkill(save: SaveData, characterId: string, skillId: string): SaveData {
  if (!skillUnlocked(save, characterId, skillId) || save.skills[characterId] === skillId) return save
  return { ...save, skills: { ...save.skills, [characterId]: skillId } }
}

export function carriedSkill(save: SaveData, characterId: string) {
  const selected = save.skills[characterId]
  return skillUnlocked(save, characterId, selected) ? selected : characters[characterId].skills[0]
}

export const starStats = ['maxHp', 'attack', 'defense', 'resistance'] as const

export function starGain(characterId: string, stat: typeof starStats[number]) {
  return (characters[characterId].stats[stat] ?? 0) * STAR_GROWTH
}

export function getLoadoutModifiers(save: SaveData, characterId: string): Modifier[] {
  const role = characters[characterId]
  const initialStars = recruitRates[role.rarity].stars
  const stars = save.characterProgress[characterId]?.stars ?? initialStars
  // Flat additions based on the hero template keep equipment out of the star multiplier.
  const promotions = stars > initialStars ? starStats.map((stat): Modifier => ({
    stat, mode: 'flat', value: starGain(characterId, stat) * (stars - initialStars),
    source: { type: 'growth', id: 'character-stars', label: `角色升星 ★${stars}` },
  })) : []
  const growth = save.level > 1 ? LEVEL_GROWTH.map((entry): Modifier => ({
    ...entry, value: entry.value * (save.level - 1),
    source: { type: 'growth', id: 'shared-level', label: `共享等级 Lv.${save.level}` },
  })) : []
  const gear = getEquipped(save, characterId).flatMap(item => {
    const { base, main } = getEquipmentAttributes(item)
    const name = equipmentTemplates[item.templateId].name
    const withSource = (modifier: Modifier, label: string): Modifier => ({
      ...modifier, source: { type: 'equipment', id: item.id, label: `${name} · ${label}` },
    })
    const effect = getAccessoryEffect(item.templateId, item.rarity)
    const accessory = effect?.modifiers ? effect.modifiers.map(entry => withSource(entry, effect.name)) : []
    return [withSource(main, '主属性'), ...base.map(entry => withSource(entry, '固定基础属性')),
      ...item.affixes.map(entry => withSource(entry, '副词条')), ...accessory]
  })
  const bonuses = getActiveSets(save, characterId).flatMap(bonus => bonus.modifiers.map((entry): Modifier => ({
    ...entry, source: { type: 'set', id: bonus.setId, label: `${sets[bonus.setId].name} · ${bonus.pieces} 件` },
  })))
  return [...growth, ...promotions, ...gear, ...bonuses, ...getWeaponModifiers(save, characterId)]
}

function getWeaponModifiers(save: SaveData, characterId: string): Modifier[] {
  const item = getEquippedWeapon(save, characterId)
  if (!item) return []
  const template = weaponTemplates[item.templateId]
  const { base, secondary } = getWeaponAttributes(template, item.upgradeLevel)
  const effect = getWeaponEffect(template, item.refinementLevel)
  const withSource = (modifier: Modifier, label: string): Modifier => ({
    ...modifier, source: { type: 'weapon', id: item.id, label: `${template.name} · ${label}` },
  })
  return [
    withSource(base, '基础攻击力'),
    ...(secondary ? [withSource(secondary, '固定副属性')] : []),
    ...(effect?.modifiers?.map(modifier => withSource(modifier, effect.name)) ?? []),
  ]
}

export function getWeaponPassive(save: SaveData, characterId: string): PassiveDefinition | undefined {
  const item = getEquippedWeapon(save, characterId)
  if (!item) return
  const effect = getWeaponEffect(weaponTemplates[item.templateId], item.refinementLevel)
  // Constant modifiers are already included in the loadout and character panel.
  if (effect?.reactions?.length) return { ...effect, modifiers: undefined }
}

export function getAccessoryPassive(save: SaveData, characterId: string): PassiveDefinition | undefined {
  const item = getEquipped(save, characterId).find(entry => equipmentTemplates[entry.templateId]?.slot === 'accessory')
  if (!item) return
  const effect = getAccessoryEffect(item.templateId, item.rarity)
  if (!effect || (!effect.reactions?.length && !effect.rules)) return
  return {
    id: `accessory-${item.templateId}`, name: effect.name, description: effect.description,
    source: 'accessory', reactions: effect.reactions, rules: effect.rules,
  }
}

export function getSetPassives(save: SaveData, characterId: string): PassiveDefinition[] {
  return getActiveSets(save, characterId).flatMap((bonus): PassiveDefinition[] => bonus.rules ? [{
    id: `set-${bonus.setId}-${bonus.pieces}`,
    name: bonus.name ?? sets[bonus.setId].name,
    description: bonus.description, source: 'set', rules: bonus.rules,
  }] : [])
}

function getCharacterStatsInput(save: SaveData, characterId: string) {
  const character = characters[characterId]
  if (!character) throw new Error(`未知角色 ${characterId}`)
  const passives = character.passives.flatMap(passive => (passive.modifiers ?? []).map((entry): Modifier => ({
    ...entry, source: { type: 'passive', id: passive.id, label: passive.name },
  })))
  return {
    stats: character.stats, modifiers: [...getLoadoutModifiers(save, characterId), ...passives],
    ignoreCaps: character.ignoreStatCaps, initialEnergyCap: skillEnergyCapacity(skills[carriedSkill(save, characterId)]),
  }
}

export function getCharacterStats(save: SaveData, characterId: string): Stats {
  const { stats, modifiers, ignoreCaps, initialEnergyCap } = getCharacterStatsInput(save, characterId)
  const totals = resolveStats(stats, modifiers, ignoreCaps)
  totals.initialEnergy = Math.min(totals.initialEnergy, initialEnergyCap)
  return totals
}

export function getCharacterStatBreakdown(save: SaveData, characterId: string) {
  const { stats, modifiers, ignoreCaps, initialEnergyCap } = getCharacterStatsInput(save, characterId)
  const breakdown = resolveStatBreakdown(stats, modifiers, ignoreCaps)
  breakdown.initialEnergy.value = Math.min(breakdown.initialEnergy.value, initialEnergyCap)
  return breakdown
}
