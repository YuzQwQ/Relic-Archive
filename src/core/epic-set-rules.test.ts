import { describe, expect, it } from 'vitest'
import { statuses } from '../content/skills'
import { Battle } from './battle'
import type { BattleUnitConfig, Cell, Effect, PassiveDefinition, PassiveRules, SkillDefinition, Team } from './types'

const idle = makeSkill('idle', [], { type: 'attack', target: 'self', rule: 'self' })
const strike = makeSkill('strike', [{
  type: 'damage', damageType: 'physical', scale: 0, flat: 100, canCrit: false,
}])

function makeSkill(id: string, effects: Effect[], overrides: Partial<SkillDefinition> = {}): SkillDefinition {
  return { id, name: id, description: '', icon: 'attack', type: 'active', energy: 20, target: 'enemy', rule: 'nearest', effects, ...overrides }
}

function unit(id: string, team: Team, cell: Cell, overrides: Partial<BattleUnitConfig> = {}): BattleUnitConfig {
  return {
    id, name: id, sprite: id, cell, team, attack: idle.id,
    stats: { maxHp: 1000, attack: 100, defense: 0, resistance: 0, attackSpeed: 0.05, critRate: 0, initialEnergy: 20 },
    ...overrides,
  }
}

function set(id: string, rules: PassiveRules): PassiveDefinition {
  return { id, description: '', name: id, source: 'set', rules }
}

function fight(units: BattleUnitConfig[], skills: SkillDefinition[] = []) {
  return new Battle({
    units, timeLimit: 25, seed: 4, autoSkills: false,
    statuses: { ...statuses, 'test-exposed': { id: 'test-exposed', name: '破甲', duration: 2 } },
    skills: Object.fromEntries([idle, strike, ...skills].map(skill => [skill.id, skill])),
    energyRules: { natural: { amount: 0 } },
  })
}

describe('epic four-piece combat rules', () => {
  it('escorts a weak ally a single row behind the blocker, including a diagonal', () => {
    const tank = unit('tank', 'ally', { lane: 1, depth: 0 })
    tank.stats.blockRate = 1
    tank.passives = [set('set-escort', { blockEscort: { fraction: 0.08, duration: 4, cooldown: 8 } })]
    const battle = fight([
      tank,
      unit('behind', 'ally', { lane: 1, depth: 1 }),
      unit('diagonal', 'ally', { lane: 0, depth: 1 }),
      unit('too-far', 'ally', { lane: 0, depth: 2 }),
      unit('enemy', 'enemy', { lane: 1, depth: 0 }, {
        triggers: [{ skill: strike.id, when: { at: 1, every: 1 } }],
      }),
    ])
    battle.units.find(unit => unit.id === 'diagonal')!.hp = 300
    battle.units.find(unit => unit.id === 'too-far')!.hp = 2
    battle.advance(1)
    expect(battle.getShieldWindow('diagonal', 'set-block-escort')).toEqual({ amount: 80, expiresAt: 5 })
    battle.advance(7.95)
    expect(battle.events.filter(event => event.type === 'shield')).toMatchObject([
      { sourceId: 'tank', targetId: 'diagonal', amount: 80, effectSource: 'set' },
    ])
    battle.step()
    expect(battle.events.filter(event => event.type === 'shield')).toHaveLength(2)
  })

  it('keeps the fracture bonus locked to one marked enemy across delayed hits and consumes no armor mark', () => {
    const swipe = makeSkill('swipe', [{
      type: 'damage', damageType: 'physical', scale: 0, flat: 50, hits: 2, interval: 3, canCrit: false,
    }], { area: { shape: 'all' } })
    const mark: PassiveDefinition = { id: 'mark', name: 'mark', description: '',
      reactions: [{ event: 'start', effects: [{ type: 'status', status: 'test-exposed', guaranteed: true }] }] }
    const battle = fight([
      unit('sword', 'ally', { lane: 0, depth: 0 }, {
        skill: swipe.id, passives: [set('set-fracture', { fractureFocus: { status: 'test-exposed', bonus: 0.18, cooldown: 8 } })],
      }),
      unit('first', 'enemy', { lane: 0, depth: 0 }, { passives: [mark] }),
      unit('second', 'enemy', { lane: 1, depth: 0 }, { passives: [mark] }),
    ], [swipe])
    expect(battle.cast('sword')).toBe(true)
    expect(battle.units[1].statuses).toMatchObject([{ id: 'test-exposed' }])
    battle.advance(1)
    battle.units[0].energy = 20
    expect(battle.cast('sword')).toBe(true)
    battle.advance(3)
    const results = battle.events.filter(event => event.type === 'damage')
      .map(event => [event.time, event.targetId, event.calculation?.specialMultiplier])
    expect(results).toEqual([
      [0, 'first', 1.18], [0, 'second', 1],
      [1, 'first', 1], [1, 'second', 1],
      [3, 'first', 1.18], [3, 'second', 1],
      [4, 'first', 1], [4, 'second', 1],
    ])
  })

  it('makes one separately sourced magic follow-up after the full cast, using surviving enemies', () => {
    const blast = makeSkill('blast', [{
      type: 'damage', damageType: 'magic', scale: 0, flat: 50, hits: 2, interval: 0.5, canCrit: false,
    }], { area: { shape: 'all' } })
    const battle = fight([
      unit('caster', 'ally', { lane: 0, depth: 0 }, {
        skill: blast.id, passives: [set('set-ember', { magicFollowUp: { minTargets: 3, scale: 0.70, cooldown: 8 } })],
      }),
      unit('first', 'enemy', { lane: 0, depth: 0 }),
      unit('second', 'enemy', { lane: 1, depth: 0 }),
      unit('third', 'enemy', { lane: 2, depth: 0 }),
    ], [blast])
    battle.units[1].hp = 10
    battle.units[2].hp = 450
    expect(battle.cast('caster')).toBe(true)
    expect(battle.events.filter(event => event.effectSource === 'set')).toHaveLength(0)
    battle.advance(0.5)
    const followUp = battle.events.filter(event => event.type === 'damage' && event.effectSource === 'set')
    expect(followUp).toMatchObject([{ time: 0.5, targetId: 'second', amount: 70,
      calculation: { damageSource: 'set', critChance: 0 } }])
    expect(battle.events.filter(event => event.type === 'energy' && event.effectSource === 'set')).toHaveLength(0)
    expect(battle.events.filter(event => event.type === 'skillAfter')).toHaveLength(1)
  })

  it('selects emergency aid by pre-heal HP ratio and protects against one direct hit', () => {
    const heal = makeSkill('heal', [{ type: 'heal', flat: 400 }], {
      target: 'ally', area: { shape: 'all' },
    })
    const weakest = unit('weakest-first', 'ally', { lane: 1, depth: 0 })
    weakest.stats.maxHp = 200
    const battle = fight([
      unit('healer', 'ally', { lane: 1, depth: 2 }, {
        skill: heal.id, passives: [set('set-aid', { triageWard: { hpBelow: 0.45, cooldown: 8, status: 'dawnprayer-ward' } })],
      }),
      weakest,
      unit('weaker-after-aid', 'ally', { lane: 0, depth: 0 }),
      unit('enemy', 'enemy', { lane: 1, depth: 0 }, {
        triggers: [{ skill: strike.id, when: { at: 1, every: 1 } }],
      }),
    ], [heal])
    battle.units[1].hp = 40
    battle.units[2].hp = 300
    expect(battle.cast('healer')).toBe(true)
    expect(battle.events.filter(event => event.type === 'statusAdded')).toMatchObject([
      { sourceId: 'healer', targetId: 'weakest-first', effectSource: 'set', statusId: 'dawnprayer-ward' },
    ])
    battle.advance(2)
    const hits = battle.events.filter(event => event.type === 'damage')
    expect(hits).toMatchObject([{ targetId: 'weakest-first', amount: expect.closeTo(82, 5) }, { targetId: 'weakest-first', amount: 100 }])
    expect(battle.units[1].statuses).toHaveLength(0)
  })
})
