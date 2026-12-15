import type { Stats } from '../core/types'

export const upgradeGrowth = {
  armorBase: 0.10,
  equipmentMain: 0.20,
  weaponAttack: 0.25,
  weaponSecondary: 0.15,
} as const

export const upgradeStatGrowth: Readonly<Partial<Stats>> = {
  attackSpeed: 0.5, energyRecharge: 0.375, blockRate: 0.5, dodgeRate: 0.375,
  damageReduction: 0.25, initialEnergy: 0.4,
}

/** The budget is the full-strength cap before special-stat growth is damped. */
export function getReinforcedValue(
  fullBudget: number, growth: number, level: number, maxLevel: number, stat: keyof Stats,
): number {
  const rank = Number.isSafeInteger(level) ? Math.min(maxLevel, Math.max(0, level)) : 0
  const initial = fullBudget / (1 + growth * maxLevel)
  const coefficient = upgradeStatGrowth[stat] ?? 1
  return initial * (1 + growth * rank * coefficient)
}
