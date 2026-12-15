import { characters } from '../content/characters'
import { FORGE_MATERIAL_ID } from '../content/loot'
import { getWeaponAttributes, isWeaponRefinable, weaponMaxRefinement, weaponTemplates } from '../content/weapons'
import { applyUpgradeMaterials, getUpgradeExperienceRefund, getWeaponUpgradeProgress, previewUpgradeExperience } from './forge'
import type { EquipmentUpgradeRequest } from './forge'
import type { SaveData, WeaponInstance } from './model'

export function addWeapon(save: SaveData, templateId: string): { save: SaveData; item?: WeaponInstance } {
  if (!Object.hasOwn(weaponTemplates, templateId)) return { save }
  let next = save.nextWeaponId
  while (save.weapons.some(item => item.id === `weapon-${next}`)) next++
  if (!Number.isSafeInteger(next + 1)) return { save }
  const item: WeaponInstance = {
    id: `weapon-${next}`, templateId, upgradeLevel: 0, upgradeXp: 0, refinementLevel: 1, locked: false,
  }
  return { item, save: { ...save, weapons: [...save.weapons, item], nextWeaponId: next + 1 } }
}

export function getEquippedWeapon(save: SaveData, characterId: string): WeaponInstance | undefined {
  return save.weapons.find(item => item.equippedTo === characterId)
}

export function canEquipWeapon(save: SaveData, characterId: string, itemId: string): boolean {
  const item = save.weapons.find(entry => entry.id === itemId)
  return Boolean(item && Object.hasOwn(weaponTemplates, item.templateId) && Object.hasOwn(characters, characterId) &&
    save.characters.includes(characterId) && characters[characterId].weaponType === weaponTemplates[item.templateId].weaponType)
}

export function equipWeapon(save: SaveData, characterId: string, itemId: string): SaveData {
  if (!canEquipWeapon(save, characterId, itemId) || getEquippedWeapon(save, characterId)?.id === itemId) return save
  return {
    ...save,
    weapons: save.weapons.map(item => {
      if (item.id === itemId) return { ...item, equippedTo: characterId }
      if (item.equippedTo === characterId) return { ...item, equippedTo: undefined }
      return item
    }),
  }
}

export function unequipWeapon(save: SaveData, characterId: string, itemId: string): SaveData {
  if (getEquippedWeapon(save, characterId)?.id !== itemId) return save
  return { ...save, weapons: save.weapons.map(item => item.id === itemId ? { ...item, equippedTo: undefined } : item) }
}

export function toggleWeaponLocked(save: SaveData, itemId: string): SaveData {
  if (!save.weapons.some(item => item.id === itemId)) return save
  return { ...save, weapons: save.weapons.map(item => item.id === itemId ? { ...item, locked: !item.locked } : item) }
}

function upgradeRequest(request: EquipmentUpgradeRequest | number): EquipmentUpgradeRequest {
  return typeof request === 'number' ? { materialCount: request, fodderIds: [] } : request
}

export function previewWeaponUpgrade(save: SaveData, targetId: string, request: EquipmentUpgradeRequest | number) {
  const target = save.weapons.find(item => item.id === targetId)
  if (!target || !Object.hasOwn(weaponTemplates, target.templateId)) return
  const template = weaponTemplates[target.templateId]
  const upgrade = previewUpgradeExperience(save, targetId, template.rarity, getWeaponUpgradeProgress(target), upgradeRequest(request))
  if (!upgrade) return

  const current = getWeaponAttributes(template, upgrade.before.level)
  const upgraded = getWeaponAttributes(template, upgrade.after.level)
  return {
    ...upgrade,
    baseBefore: current.base, baseAfter: upgraded.base, secondaryBefore: current.secondary, secondaryAfter: upgraded.secondary,
  }
}

export function upgradeWeapon(save: SaveData, targetId: string, request: EquipmentUpgradeRequest | number): SaveData {
  const recipe = upgradeRequest(request)
  const preview = previewWeaponUpgrade(save, targetId, recipe)
  if (!preview) return save
  const updated = applyUpgradeMaterials(save, recipe.fodderIds, preview)
  const weapons = updated.weapons.map(item => item.id === targetId
    ? { ...item, upgradeLevel: preview.after.level, upgradeXp: preview.after.xp } : item)
  return { ...updated, weapons }
}

export function canRefineWeapon(target: WeaponInstance, material: WeaponInstance): boolean {
  const template = weaponTemplates[target.templateId]
  return Boolean(template && isWeaponRefinable(template) &&
    target.id !== material.id && target.templateId === material.templateId &&
    !material.locked && !material.equippedTo &&
    Number.isSafeInteger(target.refinementLevel) && target.refinementLevel >= 1 &&
    Number.isSafeInteger(material.refinementLevel) && material.refinementLevel >= 1 &&
    target.refinementLevel + material.refinementLevel <= weaponMaxRefinement)
}

export function previewWeaponRefinement(save: SaveData, targetId: string, materialId: string) {
  const target = save.weapons.find(item => item.id === targetId)
  const material = save.weapons.find(item => item.id === materialId)
  if (!target || !material || !canRefineWeapon(target, material)) return
  const { rarity } = weaponTemplates[material.templateId]
  const refundedMaterials = getUpgradeExperienceRefund(rarity, getWeaponUpgradeProgress(material))
  if (!Number.isSafeInteger((save.resources[FORGE_MATERIAL_ID] ?? 0) + refundedMaterials)) return
  return { before: target.refinementLevel, after: target.refinementLevel + material.refinementLevel, refundedMaterials }
}

export function refineWeapon(save: SaveData, targetId: string, materialId: string): SaveData {
  const preview = previewWeaponRefinement(save, targetId, materialId)
  if (!preview) return save
  const weapons = save.weapons.filter(item => item.id !== materialId)
    .map(item => item.id === targetId ? { ...item, refinementLevel: preview.after } : item)
  const resources = preview.refundedMaterials ? {
    ...save.resources, [FORGE_MATERIAL_ID]: (save.resources[FORGE_MATERIAL_ID] ?? 0) + preview.refundedMaterials,
  } : save.resources
  return { ...save, weapons, resources }
}
