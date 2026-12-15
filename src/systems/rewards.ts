import { FORGE_MATERIAL_ID, getGearDropCandidates, huntSetRewards, lootTables } from '../content/loot'
import type { GearLoot, HuntSetId, LootItem } from '../content/loot'
import { isRecruitmentResource } from '../content/recruitRewards'
import { getTowerStage, isHuntReward, isHuntStage, stages } from '../content/stages'
import { SeededRng } from '../core/random'
import { isStageUnlocked } from './battle'
import { addEquipment } from './equipment'
import type { EquipmentInstance, SaveData, WeaponInstance } from './model'
import { getAdventureProgress } from './progression'
import { addWeapon } from './weapons'

export interface VictoryRewards {
  save: SaveData
  equipment: EquipmentInstance[]
  weapons: WeaponInstance[]
  resources: Record<string, number>
  firstClear: boolean
  adventureXpGained: number
  previousAdventureLevel: number
}

function weightedEntry<T extends { weight: number }>(entries: readonly T[], random: () => number): T {
  if (entries.length === 1) return entries[0]
  let ticket = random() * entries.reduce((sum, entry) => sum + entry.weight, 0)
  for (const entry of entries) {
    ticket -= entry.weight
    if (ticket < 0) return entry
  }
  throw new Error('掉落权重配置无效')
}

export function claimHuntReward(save: SaveData, setId: HuntSetId): VictoryRewards | undefined {
  if (!save.pendingHuntReward) return
  const { pendingHuntReward, ...profile } = save
  return rewardVictory(profile, pendingHuntReward.stageId, pendingHuntReward.seed, setId)
}

export function rewardVictory(save: SaveData, stageId: string, seed = Date.now(), huntSet?: HuntSetId): VictoryRewards {
  const stage = stages[stageId]
  if (!Object.hasOwn(stages, stageId)) throw new Error(`未知关卡 ${stageId}`)
  if (!isStageUnlocked(save, stageId)) throw new Error(`关卡尚未解锁 ${stage.name}`)
  if (isHuntStage(stageId)) {
    if (!isHuntReward(stageId, huntSet)) throw new Error('请选择有效的狩猎目标套装')
  } else if (huntSet) {
    throw new Error('定向奖励仅适用于深层狩猎')
  }
  const table = lootTables[stage.lootTable]
  if (!table) throw new Error(`未知掉落池 ${stage.lootTable}`)
  const clears = save.clears[stageId] ?? 0
  const { next } = new SeededRng(seed + Math.imul(clears, 0x9E3779B9))
  const firstClear = clears === 0
  const drops = firstClear && stage.repeatLootOnly ? undefined : table
  const firstClearItems = firstClear && !(save.slot === 'sandbox' && getTowerStage(stageId)) ? stage.firstClear : []
  const items: LootItem[] = [...firstClearItems, ...(drops?.fixed ?? [])]
  const huntDrop: GearLoot | undefined = huntSet
    ? { type: 'set', set: huntSet, rarity: huntSetRewards[huntSet], preferMissing: true } : undefined
  if (huntDrop) items.push(huntDrop)
  for (const { chance, item } of drops?.chances ?? []) {
    if (next() < chance) items.push(item)
  }
  const bonus = drops?.bonusWeighted
  const pools = [drops?.weighted, firstClear && bonus?.repeatOnly ? undefined : bonus]
  for (const pool of pools) {
    if (!pool?.entries.length) continue
    for (let draw = 0; draw < pool.draws; draw++) items.push(weightedEntry(pool.entries, next).item)
  }

  const previousProgress = getAdventureProgress(save)
  const updatedClears = { ...save.clears, [stageId]: clears + 1 }
  const progress = getAdventureProgress({ clears: updatedClears })
  let updated = { ...save, clears: updatedClears, level: progress.level }
  const equipment: EquipmentInstance[] = []
  const weapons: WeaponInstance[] = []
  const resources: Record<string, number> = stage.forgeDust > 0 ? { [FORGE_MATERIAL_ID]: stage.forgeDust } : {}
  for (const loot of items) {
    if (loot.type === 'resource') {
      if ((!firstClear || save.slot === 'sandbox') && isRecruitmentResource(loot.resource)) continue
      resources[loot.resource] = (resources[loot.resource] ?? 0) + loot.count
      continue
    }
    const candidates = getGearDropCandidates(loot, table.rarityWeights)
    const key = loot.type === 'equipment' ? loot.template : loot.set
    if (!candidates.length) throw new Error(`${key} 没有合法掉落选项`)
    for (let index = 0; index < (loot.count ?? 1); index++) {
      const missing = loot.type === 'set' && loot.preferMissing ? candidates.flatMap(({ template, rarities }) => {
        const unowned = rarities.filter(({ rarity }) => !updated.equipment.some(item =>
          item.templateId === template.id && item.rarity === rarity,
        ))
        return unowned.length ? [{ template, rarities: unowned }] : []
      }) : []
      const pool = missing.length ? missing : candidates
      const { template, rarities } = pool.length === 1 ? pool[0] : pool[Math.floor(next() * pool.length)]
      const { rarity } = weightedEntry(rarities, next)
      const result = addEquipment(updated, template.id, next, { rarity, mainStat: loot.mainStat })
      if (!result.item) throw new Error(`${template.name} 的装备生成失败`)
      updated = result.save
      equipment.push(result.item)
    }
  }
  for (const templateId of stage.weaponDrops ?? []) {
    const result = addWeapon(updated, templateId)
    if (!result.item) throw new Error(`无法发放武器 ${templateId}`)
    updated = result.save
    weapons.push(result.item)
  }
  const balances = { ...updated.resources }
  for (const [id, amount] of Object.entries(resources)) {
    balances[id] = (balances[id] ?? 0) + amount
    if (!Number.isSafeInteger(balances[id])) throw new Error(`奖励 ${id} 超过存档容量。`)
  }
  return {
    save: { ...updated, resources: balances }, equipment, weapons, resources, firstClear,
    adventureXpGained: progress.xp - previousProgress.xp,
    previousAdventureLevel: previousProgress.level,
  }
}
