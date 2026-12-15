import { equipmentRarities, equipmentTemplates } from '../content/equipment'
import type { EquipmentRarity } from '../content/equipment'
import { FORGE_MATERIAL_ID } from '../content/loot'
import { isWeaponRefinable, weaponMaxRefinement, weaponTemplates } from '../content/weapons'
import type { WeaponType } from '../content/weapons'
import type { Modifier } from '../core/types'
import { getEquipmentAttributes } from './equipment'
import type { EquipmentInstance, SaveData, WeaponInstance } from './model'

export interface EquipmentUpgradeProgress {
  level: number
  maxLevel: number
  xp: number
  nextLevelXp: number | null
}

export interface EquipmentUpgradeRequest {
  materialCount: number
  fodderIds: readonly string[]
}

interface UpgradeExperience {
  before: EquipmentUpgradeProgress
  after: EquipmentUpgradeProgress
  spentMaterials: number
  fodderXp: number
  refundedMaterials: number
  gainedXp: number
}

export interface EquipmentUpgradePreview extends UpgradeExperience {
  baseBefore: Modifier[]
  baseAfter: Modifier[]
  mainBefore: Modifier
  mainAfter: Modifier
}

export interface UpgradeFodder {
  id: string
  name: string
  rarity: EquipmentRarity
  upgradeLevel: number
  xp: number
  icon: string
  equipment?: EquipmentInstance
  weapon?: { type: WeaponType; icon: string; refinementLevel: number; refinable: boolean }
}

function getRarity(item: Pick<EquipmentInstance, 'templateId' | 'rarity'>) {
  const template = Object.hasOwn(equipmentTemplates, item.templateId) ? equipmentTemplates[item.templateId] : undefined
  return template?.rarities.includes(item.rarity) ? equipmentRarities[item.rarity] : undefined
}

function totalLevelXp(costs: readonly number[], level: number): number {
  return costs.slice(0, level).reduce((total, cost) => total + cost, 0)
}

export function getInvestedUpgradeXp(rarity: EquipmentRarity, progress: Pick<EquipmentUpgradeProgress, 'level' | 'xp'>): number {
  return totalLevelXp(equipmentRarities[rarity].upgradeCosts, progress.level) + progress.xp
}

/** Converts an already paid amount into the highest level and its remaining experience. */
export function allocateEquipmentUpgradeXp(rarity: EquipmentRarity, investedXp: number) {
  const { maxLevel, upgradeCosts } = equipmentRarities[rarity]
  let level = 0
  let xp = investedXp
  while (level < maxLevel && xp >= upgradeCosts[level]) {
    xp -= upgradeCosts[level]
    level++
  }
  return level === maxLevel ? { level, xp: 0, overflow: xp } : { level, xp, overflow: 0 }
}

function validExperience(value: number): number {
  return Number.isSafeInteger(value) && value > 0 ? value : 0
}

export function getEquipmentUpgradeProgress(
  item: Pick<EquipmentInstance, 'templateId' | 'rarity' | 'upgradeLevel' | 'upgradeXp'>,
): EquipmentUpgradeProgress {
  return getUpgradeProgress(getRarity(item), item.upgradeLevel, item.upgradeXp)
}

function getUpgradeProgress(
  rules: Pick<(typeof equipmentRarities)[EquipmentRarity], 'maxLevel' | 'upgradeCosts'> | undefined,
  upgradeLevel: number, upgradeXp = 0,
): EquipmentUpgradeProgress {
  const maxLevel = rules?.maxLevel ?? 0
  const level = Math.min(validExperience(upgradeLevel), maxLevel)
  const nextLevelXp = rules && level < maxLevel ? rules.upgradeCosts[level] : null
  const xp = nextLevelXp === null ? 0 : Math.min(validExperience(upgradeXp), nextLevelXp - 1)
  return { level, maxLevel, xp, nextLevelXp }
}

function getWeaponTemplate(id: string) {
  return Object.hasOwn(weaponTemplates, id) ? weaponTemplates[id] : undefined
}

export function getWeaponUpgradeProgress(
  item: Pick<WeaponInstance, 'templateId' | 'upgradeLevel' | 'upgradeXp'>,
): EquipmentUpgradeProgress {
  const template = getWeaponTemplate(item.templateId)
  return getUpgradeProgress(template && equipmentRarities[template.rarity], item.upgradeLevel, item.upgradeXp)
}

export function canFeedEquipment(item: EquipmentInstance, targetId: string): boolean {
  return item.id !== targetId && !item.locked && !item.equippedTo && getRarity(item) !== undefined
}

export function getEquipmentFeedXp(item: EquipmentInstance): number {
  const rarity = getRarity(item)
  if (!rarity) return 0
  return rarity.feedXp + getUpgradeExperienceRefund(item.rarity, getEquipmentUpgradeProgress(item))
}

export function getUpgradeExperienceRefund(rarity: EquipmentRarity, progress: EquipmentUpgradeProgress): number {
  return Math.floor(getInvestedUpgradeXp(rarity, progress) * equipmentRarities[rarity].refundRate)
}

export function canFeedWeapon(item: WeaponInstance, targetId: string): boolean {
  const template = getWeaponTemplate(item.templateId)
  return Boolean(template && item.id !== targetId && !item.locked && !item.equippedTo &&
    Number.isSafeInteger(item.refinementLevel) && item.refinementLevel >= 1 &&
    item.refinementLevel <= (isWeaponRefinable(template) ? weaponMaxRefinement : 1))
}

export function getWeaponFeedXp(item: WeaponInstance): number {
  const template = getWeaponTemplate(item.templateId)
  if (!template) return 0
  // Each refinement rank represents one acquired copy. Only this instance has upgrade XP left to refund.
  return equipmentRarities[template.rarity].feedXp * item.refinementLevel +
    getUpgradeExperienceRefund(template.rarity, getWeaponUpgradeProgress(item))
}

export function getUpgradeFodder(save: SaveData, targetId: string): UpgradeFodder[] {
  const equipment = save.equipment.filter(item => canFeedEquipment(item, targetId)).reverse().map((item): UpgradeFodder => {
    const { name, icon } = equipmentTemplates[item.templateId]
    return { id: item.id, name, icon, rarity: item.rarity, upgradeLevel: item.upgradeLevel, xp: getEquipmentFeedXp(item), equipment: item }
  })
  const weapons = save.weapons.filter(item => canFeedWeapon(item, targetId)).reverse().map((item): UpgradeFodder => {
    const template = weaponTemplates[item.templateId]
    const { name, icon, rarity, weaponType } = template
    return {
      id: item.id, name, icon, rarity, upgradeLevel: item.upgradeLevel, xp: getWeaponFeedXp(item),
      weapon: { type: weaponType, icon, refinementLevel: item.refinementLevel, refinable: isWeaponRefinable(template) },
    }
  })
  return [...equipment, ...weapons]
}

export function previewUpgradeExperience(
  save: SaveData, targetId: string, rarity: EquipmentRarity, before: EquipmentUpgradeProgress,
  { materialCount, fodderIds }: EquipmentUpgradeRequest,
): UpgradeExperience | undefined {
  const availableMaterials = save.resources[FORGE_MATERIAL_ID] ?? 0
  if (before.nextLevelXp === null || !Number.isSafeInteger(materialCount) || materialCount < 0 ||
    materialCount > availableMaterials || !Number.isSafeInteger(availableMaterials) || !Array.isArray(fodderIds)) return

  const selected = new Set(fodderIds)
  const fodder = getUpgradeFodder(save, targetId).filter(item => selected.has(item.id))
  const inventoryMatches = [...save.equipment, ...save.weapons].filter(item => selected.has(item.id)).length
  if (selected.size !== fodderIds.length || fodder.length !== selected.size ||
    inventoryMatches !== fodder.length || new Set(fodder.map(item => item.id)).size !== fodder.length) return

  const fodderXp = fodder.reduce((total, item) => total + item.xp, 0)
  const offeredXp = materialCount + fodderXp
  if (!Number.isSafeInteger(offeredXp) || offeredXp === 0) return

  const rules = equipmentRarities[rarity]
  const investedXp = getInvestedUpgradeXp(rarity, before)
  const remainingXp = totalLevelXp(rules.upgradeCosts, before.maxLevel) - investedXp
  const gainedXp = Math.min(remainingXp, offeredXp)
  const refundedMaterials = offeredXp - gainedXp
  if (!Number.isSafeInteger(availableMaterials - materialCount + refundedMaterials)) return

  const { level, xp } = allocateEquipmentUpgradeXp(rarity, investedXp + gainedXp)
  return {
    before,
    after: getUpgradeProgress(rules, level, xp),
    spentMaterials: materialCount,
    fodderXp,
    refundedMaterials,
    gainedXp,
  }
}

export function previewEquipmentUpgrade(
  save: SaveData, targetId: string, request: EquipmentUpgradeRequest,
): EquipmentUpgradePreview | undefined {
  const target = save.equipment.find(item => item.id === targetId)
  if (!target || !getRarity(target)) return
  const upgrade = previewUpgradeExperience(save, targetId, target.rarity, getEquipmentUpgradeProgress(target), request)
  if (!upgrade) return

  const currentStats = getEquipmentAttributes(target, upgrade.before.level)
  const upgradedStats = getEquipmentAttributes(target, upgrade.after.level)
  return {
    ...upgrade,
    baseBefore: currentStats.base,
    baseAfter: upgradedStats.base,
    mainBefore: currentStats.main,
    mainAfter: upgradedStats.main,
  }
}

export function upgradeEquipment(save: SaveData, targetId: string, request: EquipmentUpgradeRequest): SaveData {
  const upgrade = previewEquipmentUpgrade(save, targetId, request)
  if (!upgrade) return save

  const updated = applyUpgradeMaterials(save, request.fodderIds, upgrade)
  const equipment = updated.equipment.map(item => item.id === targetId
    ? { ...item, upgradeLevel: upgrade.after.level, upgradeXp: upgrade.after.xp }
    : item)
  return { ...updated, equipment }
}

export function applyUpgradeMaterials(save: SaveData, fodderIds: readonly string[], upgrade: UpgradeExperience): SaveData {
  const consumed = new Set(fodderIds)
  const remainingMaterials = (save.resources[FORGE_MATERIAL_ID] ?? 0) - upgrade.spentMaterials + upgrade.refundedMaterials
  const resources = { ...save.resources }
  if (remainingMaterials > 0) resources[FORGE_MATERIAL_ID] = remainingMaterials
  else delete resources[FORGE_MATERIAL_ID]
  return {
    ...save, resources,
    equipment: consumed.size ? save.equipment.filter(item => !consumed.has(item.id)) : save.equipment,
    weapons: consumed.size ? save.weapons.filter(item => !consumed.has(item.id)) : save.weapons,
  }
}
