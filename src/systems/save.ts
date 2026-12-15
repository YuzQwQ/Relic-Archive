import { characters } from '../content/characters'
import { equipmentAffixValues, equipmentArmorSlots, equipmentTemplates, getEquipmentLegacyDefaults, isEquipmentMainStatAllowed, legacyAccessorySets, sets } from '../content/equipment'
import type { EquipmentRarity } from '../content/equipment'
import { FORGE_MATERIAL_ID } from '../content/loot'
import { campaignStages, isHuntReward } from '../content/stages'
import { isRecruitmentResource, recruitmentRewards } from '../content/recruitRewards'
import { isWeaponRefinable, weaponMaxRefinement, weaponTemplates } from '../content/weapons'
import { isStatKey } from '../core/attributes'
import { isCell } from '../core/grid'
import { SeededRng } from '../core/random'
import type { Modifier, Stats } from '../core/types'
import { isStageUnlocked } from './battle'
import { addEquipment, equipItem, getEquipped } from './equipment'
import { allocateEquipmentUpgradeXp, getEquipmentUpgradeProgress, getWeaponUpgradeProgress } from './forge'
import { MAX_DEPLOYED, SAVE_VERSION } from './model'
import type { EquipmentInstance, FormationEntry, PendingHuntReward, SaveData, WeaponInstance } from './model'
import { getAdventureProgress } from './progression'
import { initialProgress, MAX_STARS, skillUnlocked } from './recruitment'

const DATABASE = 'relic-archive'
const STORE = 'profiles'
const V2_UPGRADE_COSTS = [20, 40, 70, 100] as const
const UNIFIED_EQUIPMENT_SAVE_VERSION = 3
const INDEPENDENT_ACCESSORY_SAVE_VERSION = 4
const AFFIX_COMPENSATION = 5
const affixModes = new Map(equipmentAffixValues.map(roll => [roll.stat, roll.mode]))

export type SaveSlot = 'campaign' | 'sandbox'

export function createSave(slot: SaveSlot = 'campaign'): SaveData {
  const roster = Object.values(characters).filter(character => slot === 'sandbox' || character.acquisition === 'starter')
  const save: SaveData = {
    version: SAVE_VERSION, slot, revision: '',
    characters: roster.map(character => character.id),
    characterProgress: Object.fromEntries(roster.map(character => [character.id, initialProgress(character.id)])),
    recruitment: { draws: 0, ssrClaimed: false },
    formation: [
      { characterId: 'tank', lane: 1, depth: 0 },
      { characterId: 'melee', lane: 0, depth: 0 },
      { characterId: 'pierce', lane: 2, depth: 1 },
      { characterId: 'mage', lane: 0, depth: 2 },
      { characterId: 'healer', lane: 1, depth: 2 },
    ],
    skills: Object.fromEntries(roster.map(character => [character.id, character.skills[0]])),
    equipment: [], nextEquipmentId: 1, weapons: [], nextWeaponId: 1, clears: {}, resources: {}, level: 1,
    settings: { autoSkills: true, speed: 1 },
  }
  const { next } = new SeededRng(1237)
  const starterArmor = addEquipment(save, 'vanguard-chest', next, { rarity: 'common', mainStat: 'maxHp' }).save
  return addEquipment(starterArmor, 'archive-seal', next, { rarity: 'common', mainStat: 'normalDamageBonus' }).save
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function positiveInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : fallback
}

function counters(value: unknown): Record<string, number> {
  return Object.fromEntries(Object.entries(record(value)).flatMap(([id, amount]) => {
    const count = positiveInt(amount, 0)
    return count ? [[id, count]] : []
  }))
}

const legacyStats: Readonly<Record<string, keyof Stats>> = {
  receivedHealing: 'healingReceivedBonus',
  shieldPower: 'shieldBonus',
  energyRegen: 'energyRecharge',
  effectResist: 'effectResistance',
}

function normalizeModifiers(input: unknown, legacy: boolean): Modifier[] {
  const { stat, mode, value } = record(input)
  if (typeof stat !== 'string' || (mode !== 'flat' && mode !== 'percent' && mode !== 'multiply') ||
    typeof value !== 'number' || !Number.isFinite(value)) return []
  if (legacy && stat === 'defensePenetration') {
    return [{ stat: 'physicalPenetration', mode, value }, { stat: 'magicPenetration', mode, value }]
  }
  const key = legacy && Object.hasOwn(legacyStats, stat) ? legacyStats[stat] : stat
  return isStatKey(key) ? [{ stat: key, mode, value }] : []
}

function previousEquipmentXp(item: Record<string, unknown>, templateId: string): number {
  const maxLevel = templateId === 'calibration-charm' ? 15
    : templateId.startsWith('ember-') || templateId.startsWith('fogroot-') ? 10 : 5
  const level = Math.min(positiveInt(item.upgradeLevel, 0), maxLevel)
  let spent = 0
  for (let completed = 0; completed < level; completed++) spent += V2_UPGRADE_COSTS[Math.floor(completed / 5)]
  const remainder = level === maxLevel ? 0 : Math.min(positiveInt(item.upgradeXp, 0), V2_UPGRADE_COSTS[Math.floor(level / 5)] - 1)
  return spent + remainder
}

function normalizeAffixes(input: unknown, baseExtras: Modifier[], mainStat: keyof Stats, legacyAliases: boolean) {
  const entries = Array.isArray(input) ? [...baseExtras, ...input] : baseExtras
  const used = new Set([mainStat])
  const affixes: Modifier[] = []
  let discarded = 0
  for (const raw of entries) {
    const converted = normalizeModifiers(raw, legacyAliases)
    if (!converted.length) discarded++
    for (const affix of converted) {
      if (affixModes.get(affix.stat) !== affix.mode || used.has(affix.stat)) {
        discarded++
        continue
      }
      used.add(affix.stat)
      affixes.push(affix)
    }
  }
  return { affixes, discarded }
}

type EquipmentMigration = NonNullable<SaveData['equipmentMigration']>

function normalizeMigration(value: unknown): EquipmentMigration | undefined {
  const { equipmentCount, refundedXp, compensatedAffixes, compensationDust, changedMains } = record(value)
  const count = positiveInt(equipmentCount, 0)
  if (!count) return undefined
  return {
    equipmentCount: count, refundedXp: positiveInt(refundedXp, 0), compensatedAffixes: positiveInt(compensatedAffixes, 0),
    compensationDust: positiveInt(compensationDust, 0), changedMains: positiveInt(changedMains, 0),
  }
}

function normalizeEquipment(input: unknown[], owned: string[], version: number) {
  const ids = new Set<string>()
  const usedSlots = new Set<string>()
  const historical = version < UNIFIED_EQUIPMENT_SAVE_VERSION
  const legacyAliases = version < 2
  const report: EquipmentMigration = {
    equipmentCount: 0, refundedXp: 0, compensatedAffixes: 0, compensationDust: 0, changedMains: 0,
  }
  const equipment = input.flatMap((rawItem): EquipmentInstance[] => {
    const item = record(rawItem)
    const { id, templateId } = item
    if (typeof id !== 'string' || ids.has(id) || typeof templateId !== 'string' || !Object.hasOwn(equipmentTemplates, templateId)) return []
    ids.add(id)
    const template = equipmentTemplates[templateId]
    let equippedTo: string | undefined
    if (typeof item.equippedTo === 'string' && owned.includes(item.equippedTo)) {
      const key = `${item.equippedTo}/${template.slot}`
      if (!usedSlots.has(key)) {
        equippedTo = item.equippedTo
        usedSlots.add(key)
      }
    }
    const defaults = historical ? getEquipmentLegacyDefaults(templateId) : undefined
    const rarity = !historical && typeof item.rarity === 'string' && template.rarities.includes(item.rarity as EquipmentRarity)
      ? item.rarity as EquipmentRarity : defaults?.rarity ?? template.defaultRarity
    const [oldMain, ...baseExtras] = historical ? normalizeModifiers(item.base, legacyAliases) : []
    const savedMain = historical ? oldMain?.stat : item.mainStat
    const mainStat = isStatKey(savedMain) && isEquipmentMainStatAllowed(template, savedMain)
      ? savedMain : defaults?.mainStat ?? template.defaultMainStat
    const { affixes, discarded } = normalizeAffixes(item.affixes, baseExtras, mainStat, legacyAliases)
    let progress: { level: number; xp: number }
    if (historical) {
      const converted = allocateEquipmentUpgradeXp(rarity, previousEquipmentXp(item, templateId))
      report.equipmentCount++
      if (oldMain && oldMain.stat !== mainStat) report.changedMains++
      report.compensatedAffixes += discarded
      report.refundedXp += converted.overflow
      progress = converted
    } else {
      progress = getEquipmentUpgradeProgress({
        templateId, rarity, upgradeLevel: positiveInt(item.upgradeLevel, 0), upgradeXp: positiveInt(item.upgradeXp, 0),
      })
    }
    return [{
      id, templateId, rarity, mainStat, affixes, equippedTo, locked: item.locked === true,
      upgradeLevel: progress.level, upgradeXp: progress.xp,
    }]
  })
  report.compensationDust = report.compensatedAffixes * AFFIX_COMPENSATION
  return { equipment, report }
}

function normalizeFormation(input: unknown[], owned: string[]): FormationEntry[] {
  const formation: FormationEntry[] = []
  for (const rawEntry of input) {
    if (formation.length >= MAX_DEPLOYED) break
    const { characterId, lane, depth } = record(rawEntry)
    if (typeof characterId !== 'string' || !owned.includes(characterId) || typeof lane !== 'number' || typeof depth !== 'number' || !isCell(lane, depth)) continue
    if (formation.some(entry => entry.characterId === characterId || (entry.lane === lane && entry.depth === depth))) continue
    formation.push({ characterId, lane: lane as FormationEntry['lane'], depth: depth as FormationEntry['depth'] })
  }
  return formation
}

function normalizePendingHuntReward(input: unknown): PendingHuntReward | undefined {
  const { stageId, seed, setId } = record(input)
  if (typeof stageId !== 'string' || !isHuntReward(stageId, setId) ||
    typeof seed !== 'number' || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return
  return { stageId, seed, setId }
}

function restoreAccessorySetBonuses(save: SaveData): SaveData {
  let updated = save
  let restored = 0
  const { next } = new SeededRng(41003)
  for (const piece of save.equipment) {
    const setId = Object.hasOwn(legacyAccessorySets, piece.templateId) ? legacyAccessorySets[piece.templateId] : undefined
    if (!piece.equippedTo || !setId) continue

    const equipped = getEquipped(save, piece.equippedTo)
    const setCount = (id: string) => equipped.filter(item => equipmentTemplates[item.templateId].set === id).length
    const oldCount = setCount(setId) + 1
    if (!sets[setId].bonuses.some(bonus => bonus.pieces === oldCount)) continue

    const candidates = equipmentArmorSlots.flatMap(slot => {
      const template = equipmentTemplates[`${setId}-${slot.id}`]
      const worn = equipped.find(item => equipmentTemplates[item.templateId].slot === slot.id)
      const wornSet = worn && equipmentTemplates[worn.templateId].set
      if (!template?.rarities.includes(piece.rarity) || wornSet === setId) return []
      const breaksSet = wornSet ? sets[wornSet].bonuses.some(bonus => bonus.pieces === setCount(wornSet)) : false
      return [{ template, worn, breaksSet }]
    })
    candidates.sort((a, b) => Number(a.breaksSet) - Number(b.breaksSet)
      || Number(Boolean(a.worn)) - Number(Boolean(b.worn))
      || (a.worn?.upgradeLevel ?? 0) - (b.worn?.upgradeLevel ?? 0))
    const target = candidates[0]?.template
    if (!target) continue

    const added = addEquipment(updated, target.id, next, { rarity: piece.rarity, mainStat: target.defaultMainStat })
    if (!added.item) continue
    updated = equipItem(added.save, piece.equippedTo, added.item.id)
    restored++
  }
  return restored ? { ...updated, accessoryArmorRestored: restored } : updated
}

function normalizeWeapons(input: unknown, owned: readonly string[]): WeaponInstance[] {
  if (!Array.isArray(input)) return []
  const usedIds = new Set<string>()
  const equipped = new Set<string>()
  return input.flatMap(raw => {
    const data = record(raw)
    const { id, templateId, equippedTo } = data
    if (typeof id !== 'string' || !id || usedIds.has(id) ||
      typeof templateId !== 'string' || !Object.hasOwn(weaponTemplates, templateId)) return []

    usedIds.add(id)
    const template = weaponTemplates[templateId]
    const progress = getWeaponUpgradeProgress({
      templateId, upgradeLevel: positiveInt(data.upgradeLevel, 0), upgradeXp: positiveInt(data.upgradeXp, 0),
    })
    const refinementLevel = isWeaponRefinable(template)
      ? Math.min(weaponMaxRefinement, positiveInt(data.refinementLevel, 1)) : 1
    const validWearer = typeof equippedTo === 'string' && owned.includes(equippedTo) &&
      characters[equippedTo].weaponType === template.weaponType && !equipped.has(equippedTo)
    if (validWearer) equipped.add(equippedTo)
    return [{
      id, templateId, upgradeLevel: progress.level, upgradeXp: progress.xp, refinementLevel,
      locked: data.locked === true, ...(validWearer && { equippedTo }),
    }]
  })
}

function restoreCharacterProgress(input: unknown, owned: string[], legacy: boolean) {
  const progress = record(input)
  return Object.fromEntries(owned.map(id => {
    const raw = record(progress[id])
    const base = initialProgress(id)
    const stars = Math.max(base.stars, Math.min(MAX_STARS, positiveInt(raw.stars, base.stars)))
    const legacySkill = characters[id].rarity === 'R' && (legacy || raw.legacySkill === true)
    return [id, {
      stars, fragments: positiveInt(raw.fragments, 0), purchased: positiveInt(raw.purchased, 0),
      ...(legacySkill && { legacySkill: true }),
    }]
  }))
}

/** v7 adds only the new milestone grants. Historic records are already in the wallet. */
function grantMissedRecruitmentRewards(resources: Record<string, number>, clears: Record<string, number>) {
  for (const stage of campaignStages) {
    if (!clears[stage.id]) continue
    for (const [key, amount] of Object.entries(recruitmentRewards(stage.number))) {
      resources[key] = (resources[key] ?? 0) + amount
      if (!Number.isSafeInteger(resources[key])) throw new Error('补发奖励超过存档容量。')
    }
  }
}

export function migrateSave(value: unknown, slot: SaveSlot = 'campaign'): SaveData {
  const defaults = createSave(slot)
  if (!value) return defaults
  const data = record(value)
  const version = data.version === undefined ? 0 : data.version
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0 || version > SAVE_VERSION) {
    throw new Error(`无法读取存档版本 ${String(data.version)}。`)
  }
  const fromSandbox = slot === 'campaign' && data.slot === 'sandbox'
  const available = new Set(Object.values(characters)
    .filter(role => slot === 'sandbox' || role.acquisition === 'starter' || (!fromSandbox && role.acquisition === 'recruit'))
    .map(role => role.id))
  const owned = Array.isArray(data.characters)
    ? [...new Set(data.characters.filter((id): id is string => typeof id === 'string' && available.has(id)))]
    : defaults.characters
  if (slot === 'sandbox') {
    for (const id of defaults.characters) {
      if (!owned.includes(id)) owned.push(id)
    }
  }
  const selected = record(data.skills)
  const storedSettings = record(data.settings)
  const speed = storedSettings.speed === 2 || storedSettings.speed === 4 ? storedSettings.speed : 1
  const { equipment, report } = Array.isArray(data.equipment)
    ? normalizeEquipment(data.equipment, owned, version)
    : normalizeEquipment(defaults.equipment, owned, SAVE_VERSION)
  const resources = counters(data.resources)
  for (const [key, count] of Object.entries(record(data.resources))) {
    if (!isRecruitmentResource(key)) continue
    if (fromSandbox) delete resources[key]
    else if (count === 0) resources[key] = 0
  }
  const compensation = report.refundedXp + report.compensationDust
  if (compensation > 0) {
    const balance = (resources[FORGE_MATERIAL_ID] ?? 0) + compensation
    if (!Number.isSafeInteger(balance)) throw new Error('迁移后的锻造砂超过存档容量。')
    resources[FORGE_MATERIAL_ID] = balance
  }
  const equipmentMigration = version < UNIFIED_EQUIPMENT_SAVE_VERSION && report.equipmentCount
    ? report : normalizeMigration(data.equipmentMigration)
  const pendingHuntReward = normalizePendingHuntReward(data.pendingHuntReward)
  const accessoryArmorRestored = positiveInt(data.accessoryArmorRestored, 0)
  const clears = counters(data.clears)
  const legacy = version < 7
  if (legacy && slot === 'campaign' && !fromSandbox) grantMissedRecruitmentRewards(resources, clears)
  const recruitment = record(!legacy && !fromSandbox && slot === 'campaign' ? data.recruitment : undefined)

  const save: SaveData = {
    version: SAVE_VERSION, slot, revision: typeof data.revision === 'string' ? data.revision : '', characters: owned,
    characterProgress: restoreCharacterProgress(legacy || fromSandbox ? undefined : data.characterProgress, owned,
      legacy && slot === 'campaign' && !fromSandbox),
    recruitment: { draws: positiveInt(recruitment.draws, 0), ssrClaimed: recruitment.ssrClaimed === true },
    formation: normalizeFormation(Array.isArray(data.formation) ? data.formation : defaults.formation, owned),
    skills: Object.fromEntries(owned.map(id => {
      const value = selected[id]
      const available = characters[id].skills
      return [id, typeof value === 'string' && available.includes(value) ? value : available[0]]
    })),
    equipment, ...(equipmentMigration && { equipmentMigration }),
    ...(accessoryArmorRestored > 0 && { accessoryArmorRestored }),
    nextEquipmentId: positiveInt(data.nextEquipmentId, defaults.nextEquipmentId),
    weapons: normalizeWeapons(data.weapons, owned),
    nextWeaponId: positiveInt(data.nextWeaponId, defaults.nextWeaponId),
    clears, resources, level: getAdventureProgress({ clears }).level,
    settings: { speed, autoSkills: typeof storedSettings.autoSkills === 'boolean' ? storedSettings.autoSkills : defaults.settings.autoSkills },
  }
  if (pendingHuntReward && isStageUnlocked(save, pendingHuntReward.stageId)) save.pendingHuntReward = pendingHuntReward
  for (const id of owned) {
    if (!skillUnlocked(save, id, save.skills[id])) save.skills[id] = characters[id].skills[0]
  }
  return version < INDEPENDENT_ACCESSORY_SAVE_VERSION ? restoreAccessorySetBonuses(save) : save
}

let connection: Promise<IDBDatabase> | undefined
let pendingWrite: Promise<void> = Promise.resolve()

function openDatabase(): Promise<IDBDatabase> {
  if (connection) return connection
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前环境无法使用 IndexedDB。'))
      return
    }
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE)
    }
    request.onerror = () => reject(request.error ?? new Error('无法打开本地存档。'))
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        connection = undefined
      }
      resolve(db)
    }
  })
  connection = opening.catch(error => {
    connection = undefined
    throw error
  })
  return connection
}

export async function loadSave(slot: SaveSlot = 'campaign'): Promise<SaveData> {
  await pendingWrite
  const db = await openDatabase()
  return new Promise<SaveData>((resolve, reject) => {
    // Read and upgrade in the same transaction so a newer write cannot be replaced by the migration.
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const request = store.get(slot)
    let save: SaveData
    request.onsuccess = () => {
      try {
        const stored: unknown = request.result
        save = migrateSave(stored, slot)
        if (stored !== undefined && record(stored).version !== SAVE_VERSION) store.put(save, slot)
      } catch (error) {
        reject(error)
        tx.abort()
      }
    }
    tx.oncomplete = () => resolve(save)
    request.onerror = () => reject(request.error ?? new Error('无法读取存档。'))
    tx.onerror = () => reject(tx.error ?? new Error('无法迁移存档。'))
    tx.onabort = () => reject(tx.error ?? new Error('读取存档已中止。'))
  })
}

export function writeSave(save: SaveData, slot: SaveSlot = save.slot, expectedRevision?: string): Promise<void> {
  if (slot !== save.slot) return Promise.reject(new Error('存档与当前模式不符。'))
  const snapshot = structuredClone(save)
  const write = pendingWrite.then(async () => {
    const db = await openDatabase()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error ?? new Error('写入存档已中止。'))
      tx.onerror = () => reject(tx.error ?? new Error('无法保存进度。'))
      const store = tx.objectStore(STORE)
      const prior = store.get(slot)
      // Check and write in one transaction. A stale tab cannot roll back another tab's draw or claim.
      prior.onsuccess = () => {
        if (expectedRevision !== undefined && (prior.result?.revision ?? '') !== expectedRevision) {
          reject(new Error('存档已在其他窗口更新，请刷新后再操作。'))
          tx.abort()
          return
        }
        store.put(snapshot, slot)
      }
    })
  })
  pendingWrite = write.catch(() => undefined)
  return write
}

export async function resetSave(slot: SaveSlot = 'campaign'): Promise<SaveData> {
  const save = createSave(slot)
  await writeSave(save, slot)
  return save
}
