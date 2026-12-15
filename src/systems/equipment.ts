import {
  equipmentMainStatPools, equipmentMainStatValues, equipmentModifierMode, equipmentRarities, equipmentSlotBaseStats,
  equipmentSlots, equipmentTemplates, getEquipmentAffixRolls, isEquipmentMainStatAllowed, sets,
} from '../content/equipment'
import type { EquipmentRarity, EquipmentSet, ModifierRoll } from '../content/equipment'
import { getReinforcedValue, upgradeGrowth } from '../content/upgradeGrowth'
import { SeededRng } from '../core/random'
import type { Modifier, Stats } from '../core/types'
import type { EquipmentInstance, InventoryFilter, SaveData } from './model'

export type ActiveSet = EquipmentSet['bonuses'][number] & { setId: string }
export interface EquipmentRollOptions {
  rarity?: EquipmentRarity
  mainStat?: keyof Stats
}

export function getEquipmentAttributes(
  item: Pick<EquipmentInstance, 'templateId' | 'rarity' | 'mainStat' | 'upgradeLevel'>, level = item.upgradeLevel,
): { base: Modifier[]; main: Modifier } {
  const template = equipmentTemplates[item.templateId]
  const { baseBudget, mainBudget, maxLevel } = equipmentRarities[item.rarity]
  const mainValue = getReinforcedValue(
    equipmentMainStatValues[item.mainStat]! * mainBudget, upgradeGrowth.equipmentMain, level, maxLevel, item.mainStat,
  )
  const base = (Object.entries(equipmentSlotBaseStats[template.slot]) as [keyof Stats, number][])
    .map(([stat, value]): Modifier => ({
      stat, mode: equipmentModifierMode(stat),
      value: getReinforcedValue(value * baseBudget, upgradeGrowth.armorBase, level, maxLevel, stat),
    }))
  return { base, main: { stat: item.mainStat, mode: equipmentModifierMode(item.mainStat), value: mainValue } }
}

export function getEquipped(save: SaveData, characterId: string): EquipmentInstance[] {
  return save.equipment.filter(item => item.equippedTo === characterId)
}

export function getActiveSets(save: SaveData, characterId: string): ActiveSet[] {
  const counts = new Map<string, number>()
  for (const item of getEquipped(save, characterId)) {
    const setId = equipmentTemplates[item.templateId]?.set
    if (setId) counts.set(setId, (counts.get(setId) ?? 0) + 1)
  }
  return [...counts].flatMap(([setId, count]) => (sets[setId]?.bonuses ?? [])
    .filter(bonus => count >= bonus.pieces)
    .map(bonus => ({ ...bonus, setId })))
}

export function equipItem(save: SaveData, characterId: string, itemId: string): SaveData {
  const item = save.equipment.find(entry => entry.id === itemId)
  const template = item && equipmentTemplates[item.templateId]
  if (!item || !template || !save.characters.includes(characterId) || item.equippedTo === characterId) return save
  const equipment = save.equipment.map(entry => {
    if (entry.id === itemId) return { ...entry, equippedTo: characterId }
    if (entry.equippedTo === characterId && equipmentTemplates[entry.templateId]?.slot === template.slot) {
      return { ...entry, equippedTo: undefined }
    }
    return entry
  })
  return { ...save, equipment }
}

export function unequipItem(save: SaveData, characterId: string, itemId: string): SaveData {
  if (!save.equipment.some(item => item.id === itemId && item.equippedTo === characterId)) return save
  const equipment = save.equipment.map(item => item.id === itemId ? { ...item, equippedTo: undefined } : item)
  return { ...save, equipment }
}

export function toggleLocked(save: SaveData, itemId: string): SaveData {
  if (!save.equipment.some(item => item.id === itemId)) return save
  return { ...save, equipment: save.equipment.map(item => item.id === itemId ? { ...item, locked: !item.locked } : item) }
}

export function listEquipment(save: SaveData, filter: InventoryFilter = {}): EquipmentInstance[] {
  const items = save.equipment.filter(item => {
    const template = equipmentTemplates[item.templateId]
    return template && (!filter.slot || filter.slot === template.slot) &&
      (!filter.rarity || filter.rarity === item.rarity) &&
      (!filter.set || (filter.set === 'none' ? !template.set : filter.set === template.set))
  }).reverse()
  if (!filter.sort || filter.sort === 'newest') return items
  const slotIndex = (id: string) => equipmentSlots.findIndex(slot => slot.id === id)
  return items.sort((left, right) => {
    const a = equipmentTemplates[left.templateId]
    const b = equipmentTemplates[right.templateId]
    if (filter.sort === 'tier') return b.tier - a.tier
    if (filter.sort === 'rarity') return equipmentRarities[right.rarity].stars - equipmentRarities[left.rarity].stars
    if (filter.sort === 'slot') return slotIndex(a.slot) - slotIndex(b.slot)
    return a.name.localeCompare(b.name, 'zh-CN')
  })
}

function rollModifier(roll: ModifierRoll, random: () => number): Modifier {
  const { stat, mode, min, max, step = 1 } = roll
  const options = Math.floor((max - min) / step + 1e-9) + 1
  const value = Number((min + Math.floor(random() * options) * step).toFixed(8))
  return { stat, mode, value }
}

export function addEquipment(
  save: SaveData, templateId: string, random: () => number, options: EquipmentRollOptions = {},
): { save: SaveData; item?: EquipmentInstance } {
  if (!Object.hasOwn(equipmentTemplates, templateId)) return { save }
  const template = equipmentTemplates[templateId]
  const rarity = options.rarity ?? template.defaultRarity
  if (!template.rarities.includes(rarity)) return { save }
  const mains = equipmentMainStatPools[template.slot]
  const mainStat = options.mainStat ?? mains[mains.length === 1 ? 0 : Math.floor(random() * mains.length)]
  if (!isEquipmentMainStatAllowed(template, mainStat)) return { save }
  let next = save.nextEquipmentId
  while (save.equipment.some(item => item.id === `gear-${next}`)) next++
  const pool = getEquipmentAffixRolls(rarity, mainStat)
  const affixes = Array.from({ length: equipmentRarities[rarity].affixCount }, () => {
    const [roll] = pool.splice(Math.floor(random() * pool.length), 1)
    return rollModifier(roll, random)
  })
  const item: EquipmentInstance = { id: `gear-${next}`, templateId, rarity, mainStat, affixes, upgradeLevel: 0, upgradeXp: 0, locked: false }
  return { save: { ...save, nextEquipmentId: next + 1, equipment: [...save.equipment, item] }, item }
}

export function generateDebugEquipment(save: SaveData, templateId?: string, seed = Date.now(), options?: EquipmentRollOptions): SaveData {
  const { next } = new SeededRng(seed)
  const available = Object.keys(equipmentTemplates)
  return addEquipment(save, templateId ?? available[Math.floor(next() * available.length)], next, options).save
}
