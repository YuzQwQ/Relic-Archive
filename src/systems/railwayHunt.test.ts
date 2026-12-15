import { describe, expect, it } from 'vitest'
import { Battle } from '../core/battle'
import { buildBattle, createSave, placeCharacter } from './index'

function observeCharge() {
  const save = placeCharacter(createSave('sandbox'), 'herd', 0, 0)
  const allyStats = Object.fromEntries(save.formation.map(({ characterId }) => [characterId, {
    maxHp: 10000, attackSpeed: 0.05, attack: characterId === 'pierce' ? 1600 : 20,
    energyRecharge: 0, initialEnergy: 50,
  }]))
  const battle = new Battle(buildBattle(save, 'hunt-railway', { seed: 17, autoSkills: false, allyStats }))
  const boss = battle.units.find(unit => unit.id.endsWith('-hunt-railway-lockwork'))!
  return { battle, boss }
}

const charge = 'hunt-railway-charge'
const shield = 'railway-lock-shield'

describe('末班冲闸', () => {
  it('drains energy before charging, then hits the locked lane if the shield expires', () => {
    const { battle, boss } = observeCharge()
    battle.advance(3)
    expect(battle.getTelegraphs()).toMatchObject([{ skillId: 'railway-drain', targetId: 'mage', dueAt: 5 }])
    battle.advance(3)
    expect(battle.events).toContainEqual(expect.objectContaining({
      type: 'energy', skillId: 'railway-drain', targetId: 'mage', amount: -12, time: 5,
    }))
    expect(battle.getShieldWindow(boss.id, shield)).toEqual({ amount: 1500, expiresAt: 9 })
    expect(battle.getTelegraphs()).toMatchObject([{ skillId: charge, targetId: 'tank', dueAt: 9 }])
    battle.advance(3)
    expect(battle.getShieldWindow(boss.id, shield)).toBeUndefined()
    expect(battle.events.filter(event => event.skillId === charge && event.type === 'damage')
      .map(event => [event.time, event.targetId])).toEqual([[9, 'tank'], [9, 'healer']])
  })

  it.each([6, 8.95])('breaking the shield at %s cancels only this charge and clears its warning', time => {
    const { battle, boss } = observeCharge()
    battle.advance(time)
    expect(battle.getTelegraphs()).toMatchObject([{ skillId: charge }])
    expect(battle.cast('pierce', boss.cell)).toBe(true)
    expect(battle.getShieldWindow(boss.id, shield)).toBeUndefined()
    expect(boss.statuses).toContainEqual(expect.objectContaining({ id: 'hunt-railway-stalled', expiresAt: time + 4 }))
    expect(battle.getTelegraphs()).toEqual([])
    battle.advance(21 - time)
    expect(battle.getShieldWindow(boss.id, shield)).toEqual({ amount: 1500, expiresAt: 24 })
    expect(battle.getTelegraphs()).toMatchObject([{ skillId: charge, dueAt: 24 }])
    battle.advance(3)
    expect(battle.events.filter(event => event.skillId === charge && event.type === 'skillBefore')
      .map(event => event.time)).toEqual([24])
  })

  it('lets Herd intercept the first hit while the rest of the lane still takes damage', () => {
    const { battle } = observeCharge()
    battle.advance(6)
    expect(battle.cast('herd')).toBe(true)
    battle.advance(3)
    expect(battle.events.filter(event => event.skillId === charge && event.type === 'damage')
      .map(event => event.targetId)).toEqual(['herd', 'healer'])
  })
})
