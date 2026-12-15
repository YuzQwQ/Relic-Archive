import type { EquipmentRarity, EquipmentSlot } from '../content/equipment'
import type { HuntSetId } from '../content/loot'
import type { Cell, Modifier, Stats } from '../core/types'

export const SAVE_VERSION = 7
export const MAX_DEPLOYED = 5

export type BattleSpeed = 1 | 2 | 4

export interface FormationEntry extends Cell {
  characterId: string
}

export interface EquipmentInstance {
  id: string
  templateId: string
  rarity: EquipmentRarity
  mainStat: keyof Stats
  affixes: Modifier[]
  upgradeLevel: number
  /** Experience toward the next level. Old saves can omit it. */
  upgradeXp?: number
  equippedTo?: string
  locked: boolean
}

export interface WeaponInstance {
  id: string
  templateId: string
  upgradeLevel: number
  /** Experience toward the next level. */
  upgradeXp: number
  refinementLevel: number
  equippedTo?: string
  locked: boolean
}

export interface PendingHuntReward {
  stageId: string
  seed: number
  setId: HuntSetId
}

export interface CharacterProgress {
  stars: number
  fragments: number
  purchased: number
  /** Before v7 every owned R could use both skills. */
  legacySkill?: boolean
}

export interface SaveData {
  version: typeof SAVE_VERSION
  slot: 'campaign' | 'sandbox'
  revision: string
  characters: string[]
  characterProgress: Record<string, CharacterProgress>
  recruitment: { draws: number; ssrClaimed: boolean }
  formation: FormationEntry[]
  skills: Record<string, string>
  equipment: EquipmentInstance[]
  nextEquipmentId: number
  weapons: WeaponInstance[]
  nextWeaponId: number
  clears: Record<string, number>
  pendingHuntReward?: PendingHuntReward
  resources: Record<string, number>
  equipmentMigration?: {
    equipmentCount: number
    refundedXp: number
    compensatedAffixes: number
    compensationDust: number
    changedMains: number
  }
  accessoryArmorRestored?: number
  /** Shared combat level, recalculated from campaign first clears. */
  level: number
  settings: { autoSkills: boolean; speed: BattleSpeed }
}

export interface InventoryFilter {
  slot?: EquipmentSlot
  set?: string
  rarity?: EquipmentRarity
  sort?: 'newest' | 'tier' | 'rarity' | 'slot' | 'name'
}
