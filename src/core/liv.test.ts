import { describe, expect, it } from 'vitest'
import { characters } from '../content/characters'
import { skills, statuses } from '../content/skills'
import { Battle } from './battle'
import type { BattleUnitConfig, Cell, SkillDefinition } from './types'

function fight({ skill = 'liv-tide', wave = false, hits = 1, targetLiv = false } = {}) {
  const member = (id: string, cell: Cell): BattleUnitConfig => ({
    id, name: id, sprite: id, cell, team: 'ally', attack: 'strike',
    stats: { maxHp: 1000, attack: 100, defense: 0, critRate: 0, attackSpeed: 0.05 },
  })
  const danger: SkillDefinition = {
    id: 'danger', name: '重击', type: 'active', target: 'enemy', icon: 'attack', description: '',
    rule: targetLiv ? 'farthest' : 'sameLaneFront', area: { shape: wave ? 'all' : 'single' },
    effects: [{ type: 'damage', damageType: 'true', flat: 500, scale: 0, hits }],
  }
  const battle = new Battle({
    seed: 71, timeLimit: 20, autoSkills: false, statuses, skills: { ...skills, danger },
    units: [
      member('front', { lane: 0, depth: 0 }), member('second', { lane: 1, depth: 0 }),
      { ...member('liv', { lane: 2, depth: 2 }), attack: characters.liv.attack, skill, passives: characters.liv.passives },
      { ...member('enemy', { lane: 0, depth: 0 }), team: 'enemy', triggers: [{ skill: 'danger', when: { at: 1, every: 1 } }] },
    ],
  })
  const [front, second, liv, enemy] = battle.units
  liv.energy = liv.energyCap
  return { battle, front, second, liv, enemy }
}

describe('引渡铃医 · 莉芙', () => {
  it('revives once per battle in place, blocks consecutive hits for two seconds and resets for a rematch', () => {
    for (let round = 0; round < 2; round++) {
      const { battle, front, liv } = fight({ hits: 2 })
      front.hp = 10
      front.statuses.push({ id: 'exposed', layers: 1, sourceId: 'enemy', expiresAt: 6 })
      liv.attributes.healingBonus = 1
      battle.advance(1)
      expect(front).toMatchObject({ alive: true, hp: 350, cell: { lane: 0, depth: 0 } })
      expect(front.statuses).toMatchObject([{ id: 'liv-bell-guard', expiresAt: 3 }])
      expect(liv.metrics.healing).toBe(350)
      expect(liv.energy).toBe(liv.energyCap)
      expect(battle.events.filter(e => e.type === 'death' || e.type === 'revive')).toMatchObject([
        { type: 'death', targetId: 'front' },
        { type: 'revive', sourceId: 'liv', targetId: 'front', skillId: 'liv-return', amount: 350, time: 1 },
      ])
      battle.advance(1.95)
      expect(front.hp).toBe(350)
      expect(battle.events.filter(e => e.calculation?.outcome === 'immune')).toHaveLength(3)
      battle.step()
      expect(front.alive).toBe(false)
      expect(battle.events.filter(e => e.type === 'revive')).toHaveLength(1)
      expect(battle.events.filter(e => e.type === 'death')).toHaveLength(2)
    }
  })

  it('rescues only the first casualty of a team-wide hit and never raises another ally afterwards', () => {
    const { battle, front, second, liv } = fight({ wave: true })
    front.hp = second.hp = 5
    battle.advance(1)
    expect(front.hp).toBe(350)
    expect(second.alive).toBe(false)
    expect(liv.hp).toBe(500)
    expect(battle.run().outcome).toBe('defeat')
    expect(battle.events.filter(e => e.type === 'revive').map(e => e.targetId)).toEqual(['front'])
  })

  it('cannot rescue herself or act after death', () => {
    const { battle, liv } = fight({ targetLiv: true })
    liv.hp = 1
    battle.advance(1)
    expect(liv.alive).toBe(false)
    expect(battle.run().outcome).toBe('defeat')
    expect(battle.events.some(e => e.type === 'revive')).toBe(false)
  })

  it('does not spend the bell on units outside the party or on enemy deaths', () => {
    const { battle, front, second } = fight({ wave: true })
    front.countsAsPartyMember = false
    front.hp = second.hp = 20
    battle.advance(1)
    expect(front.alive).toBe(false)
    expect(second.hp).toBe(350)
    const other = fight()
    other.front.attributes.attackSpeed = 10
    other.enemy.hp = 1
    expect(other.battle.run().outcome).toBe('victory')
    expect(other.battle.events.some(e => e.type === 'revive')).toBe(false)
  })

  it('heals across lanes only below 80% and leaves fallen teammates down', () => {
    const { battle, front, second, liv, enemy } = fight()
    front.hp = 800
    expect(battle.cast('liv')).toBe(false)
    front.hp = 600
    second.hp = 0
    second.alive = false
    liv.hp = 700
    expect(battle.cast('liv')).toBe(true)
    expect([front.hp, second.hp, liv.hp, enemy.hp]).toEqual([750, 0, 850, 1000])
    expect(liv.energy).toBe(0)
  })

  it.each([false, true])('heals and shields the lowest ratio or a manually selected ally (manual %s)', manual => {
    const { battle, front, second, liv } = fight({ skill: 'liv-shelter' })
    front.hp = 100
    second.hp = 300
    expect(battle.cast('liv', manual ? second.cell : undefined)).toBe(true)
    expect([front.hp, front.shield, second.hp, second.shield]).toEqual(manual ? [100, 0, 535, 125] : [335, 125, 300, 0])
    expect(liv.energy).toBe(0)
  })
})
