import { describe, expect, it } from 'vitest'
import { Battle } from '../core/battle'
import { buildBattle, createSave } from '../systems'

function fight(floor: number, emptyRear = false) {
  const save = createSave()
  // Put the mage closest to the clock so an active spell is always available on cue.
  for (const entry of save.formation) {
    if (entry.depth !== 2) continue
    entry.lane = entry.characterId === 'mage' ? 1 : 0
    if (emptyRear) entry.depth = 1
  }
  const allyStats = Object.fromEntries(save.formation.map(({ characterId }) => [characterId, {
    maxHp: 100000, attackSpeed: 0.05, attack: characterId === 'pierce' ? 2500 : 100,
    initialEnergy: 50, energyRecharge: 0,
  }]))
  return new Battle(buildBattle(save, `tower-${floor}`, { autoSkills: false, seed: 17, allyStats }))
}

describe('回响之塔 · 守层机制', () => {
  it('splits a hit on the bridge core equally with a surviving guard, then stops when both are gone', () => {
    for (const defeated of [0, 1, 2]) {
      const battle = fight(15)
      const [upper, core, lower] = battle.units.filter(unit => unit.team === 'enemy')
      for (const guard of [upper, lower].slice(0, defeated)) {
        guard.alive = false
        guard.hp = 0
      }
      battle.step()
      expect(battle.cast('pierce', core.cell)).toBe(true)
      const hits = battle.events.filter(event => event.type === 'damage' && event.skillId === 'skewer')
      expect(hits[0].targetId).toBe(core.id)
      if (defeated === 2) {
        expect(hits).toHaveLength(1)
        expect(hits[0].calculation?.shared).toBe(0)
      } else {
        expect(hits).toHaveLength(2)
        expect(hits[1]).toMatchObject({ targetId: defeated ? lower.id : upper.id, amount: hits[0].amount })
      }
    }
  })

  it('marks the closest rear ally, drains after three seconds and lets a cast cancel the drain', () => {
    for (const respond of [true, false]) {
      const battle = fight(20)
      const mage = battle.units.find(unit => unit.id === 'mage')!
      battle.advance(6)
      expect(mage.statuses).toContainEqual(expect.objectContaining({ id: 'hunt-energy-mark', expiresAt: 9 }))
      if (respond) expect(battle.cast(mage.id)).toBe(true)
      const before = mage.energy
      battle.advance(3)
      expect(mage.energy).toBe(respond ? before : before - 22)
    }
  })

  it('allows an empty rear formation to avoid the clock but not the front sweep', () => {
    const battle = fight(20, true)
    battle.advance(12)
    expect(battle.events.some(event => event.skillId === 'tower-chime')).toBe(false)
    expect(battle.events.some(event => event.skillId === 'sump-sweep' && event.type === 'damage')).toBe(true)
  })

  it('opens a four-second window on shield break and reseals the summit every eighteen seconds', () => {
    const battle = fight(30)
    const boss = battle.units.find(unit => unit.id.endsWith('-tower-archivist'))!
    battle.advance(9)
    const shield = () => battle.getShieldWindow(boss.id, 'railway-emergency-brake')
    expect(shield()).toEqual({ amount: 1800, expiresAt: 15 })
    const { defense, resistance } = boss.attributes
    expect(battle.cast('pierce', boss.cell)).toBe(true)
    expect(shield()).toBeUndefined()
    expect(boss.attributes.defense).toBeCloseTo(defense * 0.75)
    expect(boss.attributes.resistance).toBeCloseTo(resistance * 0.75)
    battle.advance(4)
    expect(boss.attributes).toMatchObject({ defense, resistance })
    battle.advance(14)
    expect(shield()).toEqual({ amount: 1800, expiresAt: 33 })
  })
})
