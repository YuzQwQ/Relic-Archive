import { describe, expect, it } from 'vitest'
import { characters } from '../content/characters'
import { skills, statuses } from '../content/skills'
import { Battle } from './battle'
import type { BattleUnitConfig, Cell } from './types'

function fight(skill = 'oren-raise') {
  const oren = characters.oren
  const actor = (id: string, cell: Cell, active: string, attack: number): BattleUnitConfig => ({
    id, name: id, sprite: id, cell, team: id === 'enemy' ? 'enemy' : 'ally',
    stats: { maxHp: 10000, attack, defense: 0, critRate: 0, attackSpeed: 1, initialEnergy: 50 },
    attack: 'strike', skill: active,
  })
  const battle = new Battle({
    seed: 17, timeLimit: 20, autoSkills: false, skills, statuses,
    units: [
      { ...actor(oren.id, { lane: 1, depth: 1 }, skill, oren.stats.attack),
        attack: oren.attack, passives: oren.passives },
      actor('melee', { lane: 0, depth: 0 }, 'flurry', 100),
      actor('mage', { lane: 2, depth: 2 }, 'cross-sigil', 120),
      actor('healer', { lane: 0, depth: 2 }, 'mend', 60),
      actor('herd', { lane: 1, depth: 0 }, 'herd-step-across', 49),
      actor('enemy', { lane: 0, depth: 0 }, 'skewer', 10),
    ],
  })
  const [flagbearer, melee, mage, healer, herd, enemy] = battle.units
  return { battle, flagbearer, melee, mage, healer, herd, enemy }
}

describe('领旗手 · 奥伦', () => {
  it('buffs every living ally including Oren, refreshes without stacking, and expires after six seconds', () => {
    const { battle, flagbearer, melee, mage, healer, herd, enemy } = fight()
    healer.hp = 0
    healer.alive = false
    expect(battle.cast('oren')).toBe(true)
    expect(flagbearer.energy).toBe(0)
    for (const unit of [flagbearer, melee, mage, herd]) expect(unit.attributes.damageBonus).toBe(0.22)
    expect(healer.attributes.damageBonus).toBe(0)
    expect(enemy.attributes.damageBonus).toBe(0)
    battle.advance(1)
    expect(battle.events.find(event => event.type === 'damage' && event.sourceId === 'melee')?.amount).toBeCloseTo(122)
    flagbearer.energy = flagbearer.energyCap
    expect(battle.cast('oren')).toBe(true)
    expect(melee.statuses).toMatchObject([{ id: 'oren-banner', layers: 1, expiresAt: 7 }])
    battle.advance(5.95)
    expect(melee.attributes.damageBonus).toBe(0.22)
    battle.advance(0.05)
    expect(melee.attributes.damageBonus).toBe(0)
  })

  it('targets the highest attack by default and combines the first spell with the single ally buff', () => {
    const { battle, mage, melee } = fight('oren-point')
    expect(battle.cast('oren')).toBe(true)
    expect(mage.attributes.damageBonus).toBe(0.45)
    expect(melee.attributes.damageBonus).toBe(0)
    expect(battle.cast('mage')).toBe(true)
    const hit = battle.events.find(event => event.type === 'damage' && event.skillId === 'cross-sigil')
    expect(hit?.amount).toBeCloseTo(120 * 1.75 * 1.65)
    battle.advance(5)
    expect(mage.attributes.skillDamageBonus).toBe(0)
    expect(mage.attributes.damageBonus).toBe(0.45)
    battle.advance(2)
    expect(mage.attributes.damageBonus).toBe(0)
  })

  it('supports a manual ally override and rejects empty or defeated targets without spending energy', () => {
    const { battle, flagbearer, melee, mage, herd } = fight('oren-point')
    herd.hp = 0
    herd.alive = false
    expect(battle.cast('oren', herd.cell)).toBe(false)
    expect(battle.cast('oren', { lane: 2, depth: 1 })).toBe(false)
    expect(flagbearer.energy).toBe(42)
    expect(battle.cast('oren', melee.cell)).toBe(true)
    expect(melee.attributes.damageBonus).toBe(0.45)
    expect(mage.attributes.damageBonus).toBe(0)
  })

  it('reserves First Light for the first offensive ally cast, including its opening hit and delayed hits', () => {
    const { battle, melee, mage } = fight()
    melee.hp = 6000
    expect(battle.cast('herd')).toBe(true)
    expect(battle.cast('healer')).toBe(true)
    expect(battle.cast('oren')).toBe(true)
    battle.advance(1)
    expect(battle.events.some(event => event.type === 'skillBefore' && event.sourceId === 'enemy')).toBe(true)
    expect(battle.events.some(event => event.statusId === 'oren-sunrise')).toBe(false)
    expect(battle.cast('melee')).toBe(true)
    expect(battle.cast('mage')).toBe(true)
    battle.advance(0.5)
    const hits = battle.events.filter(event => event.type === 'damage' && event.skillId === 'flurry')
    expect(hits).toHaveLength(3)
    for (const hit of hits) expect(hit.amount).toBeCloseTo(100 * 0.74 * 1.42)
    expect(mage.attributes.skillDamageBonus).toBe(0)
    battle.advance(5)
    melee.energy = melee.energyCap
    expect(battle.cast('melee')).toBe(true)
    expect(battle.events.filter(event => event.type === 'statusAdded' && event.statusId === 'oren-sunrise'))
      .toMatchObject([{ sourceId: 'oren', targetId: 'melee', time: 1 }])
  })
})
