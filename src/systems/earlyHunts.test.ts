import { describe, expect, it } from 'vitest'
import { Battle } from '../core/battle'
import { buildBattle, createSave } from './index'

function observeHunt(stageId: string) {
  const save = createSave()
  const allyStats = Object.fromEntries(save.formation.map(({ characterId }) => [characterId, {
    maxHp: 10000, attack: 30, initialEnergy: 50, effectHit: 1,
  }]))
  const battle = new Battle(buildBattle(save, stageId, { seed: 17, autoSkills: false, allyStats }))
  const boss = battle.units.find(unit => unit.team === 'enemy' && unit.sprite.startsWith('bosses/'))!
  return { battle, boss }
}

describe('雾林回春', () => {
  it('heals once after four seconds despite normal attacks, burning and a defensive cast', () => {
    const { battle, boss } = observeHunt('hunt-grove')
    boss.hp -= 1000
    battle.advance(5.5)
    expect(battle.cast('mage', boss.cell)).toBe(true)
    battle.advance(0.5)
    expect(boss.statuses).toContainEqual(expect.objectContaining({ id: 'hunt-grove-bloom', nextTick: 10 }))
    expect(battle.cast('tank')).toBe(true)
    battle.advance(4)
    expect(battle.events.some(event => event.time > 6 && event.type === 'damage' && event.skillId === 'burn')).toBe(true)
    const heals = battle.events.filter(event => event.type === 'heal' && event.targetId === boss.id)
    expect(heals.map(event => [event.time, event.amount])).toEqual([[10, 900]])
  })

  it('interrupts the current bloom with a damaging skill but can charge again', () => {
    const { battle, boss } = observeHunt('hunt-grove')
    battle.advance(8)
    expect(boss.statuses.some(status => status.id === 'hunt-grove-bloom')).toBe(true)
    expect(battle.cast('melee', boss.cell)).toBe(true)
    expect(boss.statuses.some(status => status.id === 'hunt-grove-bloom')).toBe(false)
    battle.advance(10)
    expect(battle.events.some(event => event.type === 'heal' && event.targetId === boss.id)).toBe(false)
    expect(boss.statuses).toContainEqual(expect.objectContaining({ id: 'hunt-grove-bloom', nextTick: 22 }))
  })
})

describe('双重封印', () => {
  it.each([
    [1, 'physical', 'magic'],
    [7, 'magic', 'physical'],
  ] as const)('blocks only the sealed damage type at %i seconds', (time, blocked, allowed) => {
    const { battle, boss } = observeHunt('hunt-archive')
    battle.advance(time)
    expect(battle.cast('melee', boss.cell)).toBe(true)
    expect(battle.cast('mage', boss.cell)).toBe(true)
    const casts = battle.events.filter(event => event.time === time && event.targetId === boss.id && event.effectSource === 'skill')
    expect(casts.some(event => event.calculation?.outcome === 'immune' && event.calculation.damageType === blocked)).toBe(true)
    expect(casts.some(event => event.type === 'damage' && event.calculation?.damageType === allowed)).toBe(true)
  })

  it('accepts both attacks between seals and returns to physical immunity after one cycle', () => {
    const { battle, boss } = observeHunt('hunt-archive')
    battle.advance(5.5)
    expect(battle.cast('melee', boss.cell)).toBe(true)
    expect(battle.cast('mage', boss.cell)).toBe(true)
    const hits = battle.events.filter(event => event.time === 5.5 && event.targetId === boss.id && event.type === 'damage')
    expect(hits.map(event => event.calculation?.damageType)).toEqual(['physical', 'magic'])
    battle.advance(6.5)
    expect(boss.statuses.some(status => status.id === 'hunt-physical-seal')).toBe(true)
    expect(boss.statuses.some(status => status.id === 'hunt-magic-seal')).toBe(false)
  })
})
