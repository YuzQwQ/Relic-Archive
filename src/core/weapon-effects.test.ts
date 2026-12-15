import { describe, expect, it } from 'vitest'
import { getWeaponAttributes, getWeaponEffect, weaponStatuses, weaponTemplates } from '../content/weapons'
import { Battle } from './battle'
import type { BattleConfig, BattleUnitConfig, Cell, PassiveDefinition, SkillDefinition } from './types'

const strike: SkillDefinition = {
  id: 'strike', name: 'Strike', description: '', icon: 'attack', type: 'attack',
  target: 'enemy', rule: 'nearest', effects: [{ type: 'damage', flat: 10 }],
}

const cast: SkillDefinition = {
  ...strike, id: 'cast', name: 'Cast', type: 'active', energy: 30,
  area: { shape: 'all' }, effects: [{ type: 'damage', flat: 10, hits: 3 }],
}

function equip(template: string, rank: number): PassiveDefinition {
  return getWeaponEffect(weaponTemplates[template], rank)!
}

function unit(id: string, team: 'ally' | 'enemy', cell: Cell, passives: PassiveDefinition[] = []): BattleUnitConfig {
  return {
    id, name: id, team, cell, sprite: id, attack: 'strike', skill: 'cast', passives,
    stats: { maxHp: 5000, attack: 50, attackSpeed: 1, defense: 0, critRate: 1, initialEnergy: 30 },
    ignoreStatCaps: ['critRate'],
  }
}

function start(units: BattleUnitConfig[], overrides: Partial<BattleConfig> = {}) {
  return new Battle({ units, skills: { strike, cast }, statuses: weaponStatuses, autoSkills: false, timeLimit: 20, ...overrides })
}

describe('weapon attribute budgets and battle effects', () => {
  it('uses the same primary attack for all templates of a quality and grows only the fixed attributes with level', () => {
    const sword = weaponTemplates['weapon-standard-sword']
    const bow = weaponTemplates['weapon-standard-ranged']
    expect(getWeaponAttributes(sword, 12).base.value).toBeCloseTo(13.6)
    expect(getWeaponAttributes(bow, 12).base.value).toBeCloseTo(13.6)
    expect(getWeaponAttributes(sword, 100).secondary?.value).toBeCloseTo(6.92)
    expect(getWeaponAttributes(weaponTemplates['weapon-training-sword'], 4).secondary).toBeUndefined()
    expect(getWeaponEffect(sword, 1)?.modifiers?.[0].value).toBe(0.02)
    expect(getWeaponEffect(sword, 5)?.modifiers?.[0].value).toBe(0.04)
  })

  it('returns fixed energy once per cast and observes a separate cooldown per owner', () => {
    const a = unit('a', 'ally', { lane: 0, depth: 0 }, [equip('weapon-test-recharge-catalyst', 5)])
    const b = unit('b', 'ally', { lane: 1, depth: 0 }, [equip('weapon-test-recharge-catalyst', 1)])
    a.stats.energyRecharge = 1
    const battle = start([a, b, unit('x', 'enemy', { lane: 0, depth: 0 }), unit('y', 'enemy', { lane: 1, depth: 0 })])
    const use = (id: string) => {
      battle.units.find(unit => unit.id === id)!.energy = 30
      expect(battle.cast(id)).toBe(true)
    }
    use('a')
    use('a')
    use('b')
    battle.advance(8)
    use('a')
    const refunds = battle.events.filter(event => event.type === 'energy' && event.effectSource === 'weapon')
    expect(refunds.map(event => [event.targetId, event.amount])).toEqual([['a', 4], ['b', 2], ['a', 4]])
  })

  it('triggers crit haste for normal hits only and respects its cooldown across multiple hits', () => {
    const swordsman = unit('a', 'ally', { lane: 0, depth: 0 }, [equip('weapon-test-crit-sword', 5)])
    const enemy = unit('x', 'enemy', { lane: 0, depth: 0 })
    const battle = start([swordsman, enemy], {
      skills: { strike: { ...strike, effects: [{ type: 'damage', flat: 10, hits: 3 }] }, cast },
    })
    expect(battle.cast('a')).toBe(true)
    expect(battle.units[0].statuses).toHaveLength(0)
    battle.advance(1.1)
    expect(battle.units[0].attributes.attackSpeed).toBeCloseTo(1.12)
    battle.advance(10)
    const buffs = battle.events.filter(event => event.type === 'statusAdded' && event.effectSource === 'weapon')
    expect(buffs).toHaveLength(2)
    expect(buffs[1].time - buffs[0].time).toBeGreaterThanOrEqual(6)
  })

  it('counts weapon follow-up damage separately and stops reactions between weapon and accessory effects', () => {
    const observer: PassiveDefinition = {
      id: 'accessory-observer', name: 'Watch', description: '', source: 'accessory',
      reactions: [{ event: 'damage', when: 'any', match: { source: 'weapon' }, effects: [{ type: 'shield', flat: 10 }] }],
    }
    const attacker = unit('a', 'ally', { lane: 0, depth: 0 }, [equip('weapon-test-impact-polearm', 5), observer])
    const battle = start([attacker, unit('x', 'enemy', { lane: 0, depth: 0 }), unit('y', 'enemy', { lane: 0, depth: 1 })])
    expect(battle.cast('a')).toBe(true)
    const effects = battle.events.filter(event => event.effectSource === 'weapon')
    expect(effects.filter(event => event.type === 'damage')).toEqual([
      expect.objectContaining({ targetId: 'x', amount: 23, calculation: expect.objectContaining({ damageSource: 'weapon' }) }),
    ])
    expect(effects.some(event => event.type === 'energy' || event.type === 'crit')).toBe(false)
    expect(battle.events.filter(event => event.type === 'skillAfter')).toHaveLength(1)
    expect(battle.events.some(event => event.type === 'shield')).toBe(false)
  })
})
