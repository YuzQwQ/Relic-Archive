import { campaignStages } from '../content/stages'
import type { SaveData } from './model'

export const ADVENTURE_FIRST_CLEAR_XP = 100
const levelThresholds: readonly number[] = [0, 200, 600, 1200, 2000, 3000, 4000, 5000]

/** First-clear records are the source of truth for both old and new saves. */
export function getAdventureProgress({ clears }: Pick<SaveData, 'clears'>) {
  const maxLevel = levelThresholds.length
  const earnedXp = campaignStages.reduce((xp, stage) =>
    (clears[stage.id] ?? 0) > 0 ? xp + ADVENTURE_FIRST_CLEAR_XP : xp, 0)
  const xp = Math.min(earnedXp, levelThresholds[maxLevel - 1])
  const level = levelThresholds.filter(threshold => xp >= threshold).length
  const currentThreshold = levelThresholds[level - 1]
  return {
    level, xp, maxLevel,
    xpIntoLevel: xp - currentThreshold,
    xpForNextLevel: level === maxLevel ? null : levelThresholds[level] - currentThreshold,
  }
}
