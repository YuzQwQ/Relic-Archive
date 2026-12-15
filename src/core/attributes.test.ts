import { describe, expect, it } from 'vitest'
import {
  allowsLifeSteal, damageRoll, gainEnergy, healRoll, resolveStatBreakdown, resolveStats, shieldRoll,
  skillEnergyCapacity, STAT_KEYS, statusChance,
} from './attributes'
import type { BaseStats, Effect, Modifier } from './types'

const defaultBase: BaseStats = { maxHp: 100, attack: 100, defense: 0 }
const damage = { type: 'damage' } as const
const stat = (overrides: Partial<BaseStats> = {}) => resolveStats({ ...defaultBase, ...overrides })
const fixedRoll = () => 0.99

describe('attribute calculations', () => {
  it('applies separate fixed, additive percentage and independent modifiers without losing sources or fractions', () => {
    const source = { type: 'equipment', id: 'test-ring', label: '测试饰品' } as const
    const modifiers: Modifier[] = [
      { stat: 'attack', mode: 'flat', value: 2.5, source },
      { stat: 'attack', mode: 'percent', value: 0.10 },
      { stat: 'attack', mode: 'percent', value: 0.20 },
      { stat: 'attack', mode: 'multiply', value: 1.35 },
    ]
    const stats = resolveStatBreakdown(defaultBase, modifiers)
    expect(STAT_KEYS).toHaveLength(28)
    expect(stats.attack).toMatchObject({ base: 100, flat: 2.5, multiplier: 1.35, modifiers })
    expect(stats.attack.value).toBeCloseTo(179.8875)
    expect(stats.attack.percent).toBeCloseTo(0.30)
    expect(stats.attack.modifiers[0].source).toBe(source)
    expect(stats.energyRecharge.value).toBe(1)
    expect(stats.attackSpeed.value).toBe(1)
    expect(stats.blockStrength.value).toBe(0.30)
    expect(stats.critRate.value).toBe(0.05)
    expect(stats.critDamage.value).toBe(1.50)
  })

  it('applies ordinary bounds and keeps explicit cap exceptions inside engine limits', () => {
    const base = {
      ...defaultBase, maxHp: -1, defense: -5, resistance: -2, attackSpeed: 500,
      damageReduction: 2, blockStrength: 2, dodgeRate: 2, magicPenetration: -2, effectResistance: 2,
      healingBonus: Number.NaN, lifeSteal: -3, hpRegen: -1, energyRecharge: -2,
    }
    expect(resolveStats(base)).toMatchObject({
      maxHp: 1, defense: 0, resistance: 0, attackSpeed: 10,
      damageReduction: 0.90, blockStrength: 0.90, dodgeRate: 1, magicPenetration: 0, effectResistance: 1,
      healingBonus: 0, lifeSteal: 0, hpRegen: 0, energyRecharge: 0,
    })
    expect(resolveStats(base, [], ['damageReduction', 'blockStrength', 'attackSpeed', 'dodgeRate'])).toMatchObject({
      damageReduction: 1, blockStrength: 1, attackSpeed: 10, dodgeRate: 1,
    })
    expect(damageRoll(stat(), stat({ damageReduction: 0.95 }), damage, 1, () => 0.99).amount).toBeCloseTo(10)
  })

  it('uses the corresponding defense and penetration and adds source and type bonuses in one multiplier', () => {
    const source = stat({
      critRate: 0, physicalPenetration: 0.50, magicPenetration: 0.25, physicalDamageBonus: 0.30,
      magicDamageBonus: 0.10, normalDamageBonus: 0.20, skillDamageBonus: 0.40, damageBonus: 0.10,
    })
    const target = stat({ defense: 100, resistance: 200, damageReduction: 0.20 })
    const physical = damageRoll(source, target, damage, 0.75, fixedRoll)
    expect(physical.calculation.defense).toBe(50)
    expect(physical.calculation.damageMultiplier).toBeCloseTo(1.60)
    expect(physical.amount).toBeCloseTo(64)
    const magic = damageRoll(source, target, { ...damage, damageType: 'magic' }, 1, fixedRoll, { source: 'skill' })
    expect(magic.calculation.defense).toBe(150)
    expect(magic.amount).toBeCloseTo(51.2)
    const trueDamage = damageRoll(source, target, { ...damage, damageType: 'true' }, 1, fixedRoll, { source: 'skill' })
    expect(trueDamage.calculation.defenseMultiplier).toBe(1)
    expect(trueDamage.amount).toBeCloseTo(120)
  })

  it('resolves immunity and dodge before other random rolls and applies crit resistance and block multiplicatively', () => {
    const source = stat({ critRate: 0.50 })
    const target = stat({ critResistance: 0.20, dodgeRate: 0.40, blockRate: 0.50, blockStrength: 0.40 })
    const observedRolls: number[] = []
    const values = [0.45, 0.29, 0.49]
    const random = () => {
      const value = values[observedRolls.length]
      observedRolls.push(value)
      return value
    }
    const immune = damageRoll(source, target, damage, 1, random, { immune: true })
    expect(immune.amount).toBe(0)
    expect(immune.calculation.outcome).toBe('immune')
    expect(observedRolls).toHaveLength(0)
    expect(damageRoll(source, target, damage, 1, () => 0.20).calculation.outcome).toBe('dodged')
    const hit = damageRoll(source, target, damage, 1, random)
    expect(observedRolls).toEqual(values)
    expect(hit.calculation.critChance).toBeCloseTo(0.30)
    expect(hit.calculation.blocked).toBe(true)
    expect(hit.critical).toBe(true)
    expect(hit.amount).toBeCloseTo(90)
    const skill = damageRoll(source, target, damage, 1, () => 0.20, { source: 'skill' })
    expect(skill.calculation.outcome).toBe('hit')
  })

  it('opts periodic damage in to inherited skill bonuses, critical hits or life steal independently', () => {
    const source = stat({ skillDamageBonus: 0.50, critRate: 1 })
    const target = stat({ dodgeRate: 1, blockRate: 1, blockStrength: 0.9 })
    const damageOptions = { source: 'periodic', inheritedSource: 'skill' } as const
    expect(damageRoll(source, target, damage, 1, fixedRoll, damageOptions).amount).toBe(100)
    expect(allowsLifeSteal(damage, 'periodic')).toBe(false)
    expect(allowsLifeSteal({ ...damage, damageType: 'true' }, 'skill')).toBe(false)
    const optedIn = { ...damage, inheritSourceBonus: true, canCrit: true, canLifeSteal: true }
    expect(damageRoll(source, target, optedIn, 1, fixedRoll, damageOptions).amount).toBe(225)
    expect(allowsLifeSteal(optedIn, 'periodic')).toBe(true)
  })

  it('retains precision for multi-attribute healing and shields and separates outgoing healing multipliers', () => {
    const source = stat({ attack: 10, defense: 13, maxHp: 65, healingBonus: 0.20, shieldBonus: 0.50, critRate: 1 })
    const target = stat({ healingReceivedBonus: 0.10 })
    const terms = [{ stat: 'attack', scale: 0.1 }, { stat: 'maxHp', scale: 0.05 }, { stat: 'defense', scale: 0.25 }] as const
    const healing: Extract<Effect, { type: 'heal' }> = { type: 'heal', terms: [...terms], flat: 0.25 }
    expect(healRoll(source, target, healing, fixedRoll).amount).toBeCloseTo(10.23)
    expect(healRoll(source, target, { ...healing, canCrit: true }, fixedRoll).amount).toBeCloseTo(15.345)
    expect(healRoll(source, target, { ...healing, applyHealingBonus: false }, fixedRoll).amount).toBeCloseTo(8.525)
    expect(shieldRoll(source, { ...healing, type: 'shield' }, fixedRoll).amount).toBeCloseTo(11.625)
  })

  it('applies multiplicative status chance and only scales eligible positive energy', () => {
    const source = stat({ effectHit: 0.20, energyRecharge: 1.25 })
    const target = stat({ effectResistance: 0.10 })
    const status = { type: 'status', status: 'burn', chance: 0.20 } as const
    expect(statusChance(source, target, status)).toBeCloseTo(0.216)
    expect(statusChance(source, target, { ...status, ignoreResistance: true })).toBeCloseTo(0.24)
    expect(statusChance(source, target, { ...status, guaranteed: true })).toBe(1)
    expect(statusChance(source, target, { ...status, chance: 0 })).toBe(0)
    expect(gainEnergy(8, source, true)).toBe(10)
    expect(gainEnergy(8, source, false)).toBe(8)
    expect(gainEnergy(-8, source, true)).toBe(-8)
  })

  it('leaves initial energy to the equipped skill cap, including explicitly higher caps', () => {
    expect(skillEnergyCapacity({ energy: 42 })).toBe(42)
    expect(skillEnergyCapacity({ energy: 90, energyCap: 125 })).toBe(125)
    expect(skillEnergyCapacity({ energy: 90, energyCap: 70 })).toBe(90)
    expect(skillEnergyCapacity()).toBe(100)
    expect(stat({ initialEnergy: 140 }).initialEnergy).toBe(140)
  })
})
