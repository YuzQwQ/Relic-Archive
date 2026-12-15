import { describe, expect, it } from 'vitest'
import { characters } from '../content/characters'
import { skills, statuses } from '../content/skills'
import { Battle } from './battle'
import type {
  BaseStats, BattleConfig, BattleUnitConfig, Cell, DamageSource, Effect, PassiveDefinition, SkillDefinition, Team,
} from './types'

const tap = 'sera-tap-bottle'
const inch = 'sera-inch-thunder'
const wall = 'sera-wall-echo'
const bottle = 'sera-bottle-thunder'
const idle: SkillDefinition = {
  id: 'sera-test-idle', name: '待机', description: '', icon: 'attack', type: 'attack', target: 'self', rule: 'self', effects: [],
}

function hit(overrides: Partial<Extract<Effect, { type: 'damage' }>> = {}): Effect {
  return { type: 'damage', damageType: 'magic', flat: 10, scale: 0, canCrit: false, ...overrides }
}

function spell(id: string, effects: Effect[] = [hit()], options: Partial<SkillDefinition> = {}): SkillDefinition {
  return { ...idle, id, name: id, type: 'active', target: 'enemy', rule: 'sameLaneFront', energy: 1, effects, ...options }
}

const spark = spell('sera-test-spark')
const front: Cell = { lane: 1, depth: 0 }
const back: Cell = { lane: 1, depth: 2 }
const side: Cell = { lane: 0, depth: 0 }
type UnitOptions = Omit<Partial<BattleUnitConfig>, 'stats'> & { stats?: Partial<BaseStats> }

function unit(id: string, team: Team, cell: Cell, { stats, ...options }: UnitOptions = {}): BattleUnitConfig {
  return {
    id, name: id, team, cell, sprite: id, attack: idle.id,
    stats: { maxHp: 3000, attack: 0, defense: 0, attackSpeed: 0.05, critRate: 0, ...stats }, ...options,
  }
}

function sera(skill = inch, { stats, ...options }: UnitOptions = {}) {
  const blueprint = characters.sera
  return unit('sera', 'ally', back, {
    attack: blueprint.attack, skill, passives: blueprint.passives,
    stats: { ...blueprint.stats, attackSpeed: 0.05, initialEnergy: skills[skill].energy, critRate: 0, ...stats }, ...options,
  })
}

const caster = (id = 'caster', cell = side, skill = spark.id, overrides: UnitOptions = {}) => unit(id, 'ally', cell, { skill, ...overrides })
const foe = (overrides: UnitOptions = {}) => unit('foe', 'enemy', front, overrides)
const opener = (effects: Effect[]): PassiveDefinition => ({
  id: 'sera-test-opener', name: '起始效果', description: '', reactions: [{ event: 'start', target: 'self', effects }],
})

function fight(units: BattleUnitConfig[], extra: SkillDefinition[] = [], overrides: Partial<BattleConfig> = {}) {
  return new Battle({
    units, autoSkills: false, seed: 37, timeLimit: 25, statuses,
    skills: { ...skills, [idle.id]: idle, [spark.id]: spark, ...Object.fromEntries(extra.map(skill => [skill.id, skill])) },
    energyRules: { natural: { amount: 0 }, attack: { amount: 0 }, hit: { amount: 0 } }, ...overrides,
  })
}

const actor = (battle: Battle, id = 'sera') => battle.units.find(unit => unit.id === id)!
const layers = (battle: Battle, id = 'sera') => actor(battle, id).statuses.filter(status => status.id === bottle).reduce((n, s) => n + s.layers, 0)
const progress = (battle: Battle, id = 'sera') => battle.getArcaneAttackProgress(id)
const hits = (battle: Battle, skillId: string) => battle.events.filter(event => event.type === 'damage' && event.skillId === skillId)
const seraCasts = (battle: Battle) => battle.events.filter(event => event.type === 'skillBefore' && event.sourceId === 'sera')
const overflow = (battle: Battle) => battle.events.filter(event => event.type === 'arcaneChargeOverflow')

function cast(battle: Battle, id = 'sera') {
  actor(battle, id).energy = actor(battle, id).energyCap
  expect(battle.cast(id)).toBe(true)
}

describe('Sera charge eligibility', () => {
  it('starts empty, rejects a dodged normal, and keeps odd progress through an active cast', () => {
    const battle = fight([sera(inch, { stats: { attackSpeed: 1 } }), foe({ stats: { dodgeRate: 1 } })])
    expect([progress(battle), layers(battle)]).toEqual([0, 0])
    battle.advance(1)
    expect(battle.events).toContainEqual(expect.objectContaining({ type: 'damageAvoided', skillId: tap, calculation: expect.objectContaining({ outcome: 'dodged' }) }))
    expect([progress(battle), layers(battle)]).toEqual([0, 0])

    actor(battle, 'foe').attributes.dodgeRate = 0
    battle.advance(1)
    expect([progress(battle), layers(battle)]).toEqual([1, 0])
    expect(hits(battle, tap)[0]).toMatchObject({ amount: 70, calculation: { damageType: 'magic', damageSource: 'normal' } })
    cast(battle)
    expect(seraCasts(battle)[0].spentStatusLayers).toBe(0)
    expect([progress(battle), layers(battle)]).toEqual([1, 0])
    battle.advance(1)
    expect([progress(battle), layers(battle)]).toEqual([2, 0])
    battle.advance(1)
    expect([progress(battle), layers(battle)]).toEqual([0, 1])
  })

  it('keeps an ordinary opening below full charge with the selected three-hit cadence', () => {
    const passive = characters.sera.passives.find(entry => entry.id === 'sera-silent-charge')!
    expect(passive.rules?.arcaneCharges?.attacksPerCharge).toBe(3)
    const twoHitBaseline: PassiveDefinition = {
      ...passive, rules: { ...passive.rules, arcaneCharges: { status: bottle, attacksPerCharge: 2 } },
    }
    const make = (passives: PassiveDefinition[]) => fight([
      sera(inch, { passives, stats: { attackSpeed: 0.94, initialEnergy: 0 } }), foe(),
    ], [], { autoSkills: true, timeLimit: 7, energyRules: {} })

    const current = make(characters.sera.passives)
    const baseline = make([twoHitBaseline])
    current.run()
    baseline.run()
    expect(hits(current, tap)).toHaveLength(6)
    expect(hits(baseline, tap)).toHaveLength(6)
    expect(seraCasts(current)).toMatchObject([{ spentStatusLayers: 2 }])
    expect(seraCasts(baseline)).toMatchObject([{ spentStatusLayers: 3 }])
  })

  it('counts a fully shielded normal hit and a lethal hit, then can gain more on a different target', () => {
    const guarded = foe({ stats: { maxHp: 70 }, passives: [opener([{ type: 'shield', flat: 70 }])] })
    const battle = fight([sera(inch, { stats: { attackSpeed: 1 } }), guarded, unit('reserve', 'enemy', side)])
    battle.advance(2)
    expect(hits(battle, tap)).toMatchObject([
      { targetId: 'foe', amount: 0, calculation: { absorbed: 70 } }, { targetId: 'foe', amount: 70 },
    ])
    expect(actor(battle, 'foe').alive).toBe(false)
    expect([progress(battle), layers(battle)]).toEqual([2, 0])
    battle.advance(1)
    expect(hits(battle, tap).slice(2).map(e => e.targetId)).toEqual(['reserve'])
    expect([progress(battle), layers(battle)]).toEqual([0, 1])
  })

  it('keeps normal hit progress even when the first target dies', () => {
    const battle = fight([sera(inch, { stats: { attackSpeed: 1 } }), foe({ stats: { maxHp: 1 } }), unit('reserve', 'enemy', side)])
    battle.advance(1)
    expect([progress(battle), layers(battle)]).toEqual([1, 0])
    battle.advance(2)
    expect(hits(battle, tap).map(e => e.targetId)).toEqual(['foe', 'reserve', 'reserve'])
    expect([progress(battle), layers(battle)]).toEqual([0, 1])
  })

  it('counts only one successful segment from a multi-hit normal action', () => {
    const groupedNormal = { ...skills[tap], effects: [hit({ hits: 3, interval: 0.2 }), hit({ source: 'passive' })] }
    const battle = fight([sera(inch, { stats: { attackSpeed: 1 } }), foe()], [groupedNormal])
    battle.advance(1.5)
    expect(hits(battle, tap)).toHaveLength(4)
    expect([progress(battle), layers(battle)]).toEqual([1, 0])
    battle.advance(1)
    expect(hits(battle, tap)).toHaveLength(8)
    expect([progress(battle), layers(battle)]).toEqual([2, 0])
    battle.advance(1)
    expect(hits(battle, tap)).toHaveLength(12)
    expect([progress(battle), layers(battle)]).toEqual([0, 1])
  })

  it('counts two allies using the same four-target Wildfire independently, and rejects the burns', () => {
    const square: Cell[] = [{ lane: 0, depth: 0 }, { lane: 0, depth: 1 }, front, { lane: 1, depth: 1 }]
    const stats = { attack: characters.mage.stats.attack }
    const battle = fight([sera(), caster('fia-a', side, 'wildfire', { stats }), caster('fia-b', front, 'wildfire', { stats }),
      ...square.map((cell, i) => unit(`foe-${i}`, 'enemy', cell))])
    cast(battle, 'fia-a')
    expect(hits(battle, 'wildfire')).toHaveLength(4)
    expect(layers(battle)).toBe(1)
    battle.advance(2.1)
    expect(hits(battle, 'burn').length).toBeGreaterThanOrEqual(4)
    expect(layers(battle)).toBe(1)
    cast(battle, 'fia-b')
    cast(battle, 'fia-a')
    expect(hits(battle, 'wildfire')).toHaveLength(12)
    expect(layers(battle)).toBe(3)
  })

  it('counts the first effective delayed magic segment, then deduplicates later segments', () => {
    const delayed = spell('sera-test-delayed', [hit({ damageType: 'physical' }), hit({ canDodge: true, hits: 3, interval: 0.5 })])
    const battle = fight([sera(), caster('caster', side, delayed.id), foe({ stats: { dodgeRate: 1 } })], [delayed])
    cast(battle, 'caster')
    expect(hits(battle, delayed.id)).toMatchObject([{ calculation: { damageType: 'physical' } }])
    expect(layers(battle)).toBe(0)
    actor(battle, 'foe').attributes.dodgeRate = 0
    battle.advance(0.5)
    expect(hits(battle, delayed.id)[1]).toMatchObject({ time: 0.5, calculation: { damageType: 'magic' } })
    expect(layers(battle)).toBe(1)
    battle.advance(0.5)
    expect(hits(battle, delayed.id)).toHaveLength(3)
    expect(layers(battle)).toBe(1)
  })

  it.each(['dodge', 'immune'] as const)('does not credit allied magic that failed through %s', outcome => {
    const dodgeable = spell('sera-test-dodgeable', [hit({ canDodge: true })])
    const battle = fight([sera(), caster('caster', side, dodgeable.id), foe({
      ...outcome === 'dodge' ? { stats: { dodgeRate: 1 } } : { damageImmunities: ['magic'] },
    })], [dodgeable])
    cast(battle, 'caster')
    expect(layers(battle)).toBe(0)
    expect(battle.events).toContainEqual(expect.objectContaining({ type: 'damageAvoided', skillId: dodgeable.id }))
  })

  it('credits allied magic absorbed by a shield or killing a target', () => {
    const guarded = foe({ stats: { maxHp: 10 }, passives: [opener([{ type: 'shield', flat: 10 }])] })
    const battle = fight([sera(), caster('caster', { lane: 1, depth: 1 }), guarded, unit('reserve', 'enemy', side)])
    cast(battle, 'caster')
    cast(battle, 'caster')
    expect(hits(battle, spark.id)).toMatchObject([{ amount: 0, calculation: { absorbed: 10 } }, { amount: 10 }])
    expect(layers(battle)).toBe(2)
    expect(actor(battle, 'foe').alive).toBe(false)
  })

  it('ignores other basics, derived actors, scheduled skills and non-direct magic sources', () => {
    const sources: DamageSource[] = ['accessory', 'weapon', 'set', 'periodic', 'passive', 'reflect']
    const incidental = spell('sera-test-incidental', [hit({ damageType: 'physical' }), hit({ damageType: 'true' }), ...sources.map(source => hit({ source }))])
    const utility = spell('sera-test-utility', [{ type: 'heal', flat: 100 }, { type: 'shield', flat: 100 }, { type: 'energy', amount: 5 }], { target: 'self', rule: 'self' })
    const magicNormal = spell('sera-test-magic-normal', [hit()], { type: 'attack' })
    const scheduled = spell('sera-test-scheduled')
    const battle = fight([sera(), caster('incidental', side, incidental.id, { attack: magicNormal.id, stats: { attackSpeed: 1 } }),
      caster('utility', front, utility.id, { triggers: [{ skill: scheduled.id, when: { at: 0.5 } }] }),
      caster('derived', { lane: 2, depth: 0 }, spark.id, { countsAsPartyMember: false }), foe()], [incidental, utility, magicNormal, scheduled])
    cast(battle, 'incidental')
    cast(battle, 'utility')
    cast(battle, 'derived')
    battle.advance(1)
    expect(hits(battle, incidental.id)).toHaveLength(8)
    expect(hits(battle, magicNormal.id)).toHaveLength(1)
    expect(hits(battle, scheduled.id)).toHaveLength(1)
    expect([progress(battle), layers(battle)]).toEqual([0, 0])
    cast(battle)
    expect(layers(battle)).toBe(0)
  })
})

describe('Sera spending and charge lifecycle', () => {
  it.each([[0, 133, 77], [1, 164.5, 94.5], [2, 196, 112], [3, 227.5, 129.5]])(
    'spends %i layers once, scaling Inch Thunder and every Wall Echo hit', (charge, expectedInch, expectedWall) => {
      for (const [skill, expected, targets] of [[inch, expectedInch, 1], [wall, expectedWall, 3]] as const) {
        const battle = fight([sera(skill), caster(), foe(), unit('upper', 'enemy', side), unit('lower', 'enemy', { lane: 2, depth: 0 })])
        for (let i = 0; i < charge; i++) cast(battle, 'caster')
        expect(layers(battle)).toBe(charge)
        cast(battle)
        expect(seraCasts(battle)).toMatchObject([{ spentStatusLayers: charge }])
        expect(hits(battle, skill)).toHaveLength(targets)
        for (const event of hits(battle, skill)) expect(event.amount).toBeCloseTo(expected, 8)
        expect(hits(battle, skill).reduce((n, e) => n + (e.amount ?? 0), 0)).toBeCloseTo(expected * targets, 8)
        expect(layers(battle)).toBe(0)
      }
    })

  it('caps at three and discards surplus layers from both sources with no hidden reserve', () => {
    const battle = fight([sera(inch, { stats: { attackSpeed: 1 } }), caster(), foe()])
    for (let i = 0; i < 4; i++) cast(battle, 'caster')
    expect(layers(battle)).toBe(3)
    expect(overflow(battle)).toMatchObject([{ amount: 1 }])
    battle.advance(3)
    expect([progress(battle), layers(battle)]).toEqual([0, 3])
    expect(overflow(battle)).toMatchObject([{ amount: 1 }, { amount: 1 }])
    cast(battle)
    expect(seraCasts(battle)[0].spentStatusLayers).toBe(3)
    battle.advance(1)
    expect([progress(battle), layers(battle)]).toEqual([1, 0])
  })

  it('does not decay while alive, and clears both layers and odd progress on death', () => {
    const lethal = spell('sera-test-lethal', [hit({ damageType: 'true', flat: 15000 })])
    const battle = fight([sera(inch, { stats: { attackSpeed: 0.05 } }), caster(),
      foe({ triggers: [{ skill: lethal.id, when: { at: 14 } }] })], [lethal])
    cast(battle, 'caster')
    battle.advance(11)
    expect(layers(battle)).toBe(1)
    actor(battle).attributes.attackSpeed = 1
    battle.advance(0.5)
    expect(progress(battle)).toBe(1)
    actor(battle).attributes.attackSpeed = 0.05
    battle.advance(2.5)
    expect(actor(battle).alive).toBe(false)
    expect([progress(battle), layers(battle)]).toEqual([0, 0])
    cast(battle, 'caster')
    expect(layers(battle)).toBe(0)
  })

  it('clears both counters at the end of the battle', () => {
    const battle = fight([sera(inch, { stats: { attackSpeed: 1 } }), caster(), foe()], [], { timeLimit: 1.5 })
    cast(battle, 'caster')
    battle.advance(1)
    expect([progress(battle), layers(battle)]).toEqual([1, 1])
    expect(battle.run().outcome).toBe('timeout')
    expect([progress(battle), layers(battle)]).toEqual([0, 0])
  })

  it.each(['stunned', 'insufficient energy', 'no valid target'])('keeps energy and layers when the cast is rejected: %s', reason => {
    const passives = reason === 'stunned' ? [...characters.sera.passives, opener([{ type: 'status', status: 'staggered', guaranteed: true }])] : characters.sera.passives
    const battle = fight([sera(inch, { passives }), caster(), foe()])
    cast(battle, 'caster')
    if (reason === 'insufficient energy') actor(battle).energy = 47
    if (reason === 'no valid target') actor(battle, 'foe').alive = false
    const energy = actor(battle).energy
    expect(battle.cast('sera')).toBe(false)
    expect(actor(battle).energy).toBe(energy)
    expect(layers(battle)).toBe(1)
    expect(seraCasts(battle)).toHaveLength(0)
  })

  it.each(['dodge', 'immune', 'killed before impact'])('does not refund a committed cast with %s', outcome => {
    const dodgeableInch = { ...skills[inch], effects: [hit({ canDodge: true })] }
    const eliminateBeforeHit: PassiveDefinition = {
      id: 'sera-test-eliminate', name: '命中前倒下', description: '',
      reactions: [{ event: 'skillBefore', when: 'target', target: 'self', effects: [hit({ damageType: 'true', flat: 9999 })] }],
    }
    const battle = fight([sera(), caster(), foe(), unit('reserve', 'enemy', { lane: 2, depth: 0 })], [dodgeableInch])
    cast(battle, 'caster')
    const target = actor(battle, 'foe')
    if (outcome === 'dodge') target.attributes.dodgeRate = 1
    else if (outcome === 'immune') target.damageImmunities = ['magic']
    else target.passives = [eliminateBeforeHit]
    cast(battle)
    expect(seraCasts(battle)).toMatchObject([{ spentStatusLayers: 1 }])
    expect(hits(battle, inch)).toHaveLength(0)
    expect([actor(battle).energy, layers(battle)]).toEqual([0, 0])
  })

  it('spends only the layers available when committed even if a teammate gains a layer in the same tick', () => {
    const charged = (id: string, cell: Cell) => caster(id, cell, spark.id, { stats: { initialEnergy: 1 } })
    const battle = fight([charged('first', side), sera(), charged('second', front), foe()], [], { autoSkills: true })
    battle.advance(0.05)
    expect(seraCasts(battle)).toMatchObject([{ time: 0.05, spentStatusLayers: 1 }])
    expect(hits(battle, inch)[0].amount).toBeCloseTo(164.5, 8)
    expect(layers(battle)).toBe(1)
  })
})

describe('Sera depth targeting and deterministic playback', () => {
  it.each([0, 1, 2] as const)('restricts Wall Echo to the selected depth %i', depth => {
    const battle = fight([sera(wall), unit('near-off-depth', 'enemy', { lane: 0, depth: depth === 0 ? 1 : 0 }),
      ...([0, 1, 2] as const).map(lane => unit(`depth-${lane}`, 'enemy', { lane, depth }))])
    cast(battle)
    expect(new Set(hits(battle, wall).map(e => e.targetId))).toEqual(new Set(['depth-0', 'depth-1', 'depth-2']))
    expect(seraCasts(battle)[0].area?.cells).toEqual([0, 1, 2].map(lane => ({ lane, depth })))
  })

  it('chooses the closest enemy and its row when Sera has no same-lane target', () => {
    const battle = fight([sera(wall), unit('near', 'enemy', side), unit('far', 'enemy', { lane: 2, depth: 2 })])
    expect(battle.cast('sera', { lane: 2, depth: 2 })).toBe(true)
    expect(hits(battle, wall).map(e => e.targetId)).toEqual(['near'])
    expect(seraCasts(battle)[0].area?.cells.map(cell => cell.depth)).toEqual([0, 0, 0])
  })

  it('uses the occupied depth of a big same-lane enemy and hits it only once', () => {
    const boss = unit('boss', 'enemy', { lane: 0, depth: 1 }, { footprint: { lanes: 2, depths: 2 } })
    const battle = fight([sera(wall), boss, unit('same-depth', 'enemy', { lane: 2, depth: 1 }),
      unit('nearer-off-lane', 'enemy', { lane: 2, depth: 0 })])
    cast(battle)
    expect(hits(battle, wall).map(e => e.targetId)).toEqual(['boss', 'same-depth'])
    expect(seraCasts(battle)[0].area?.cells.map(cell => cell.depth)).toEqual([1, 1, 1])
  })

  it('shares the charge snapshot but rolls critical chance and resistance per target', () => {
    const sturdy = unit('sturdy', 'enemy', side, { stats: { resistance: 100, critResistance: 1 } })
    const open = unit('open', 'enemy', { lane: 2, depth: 0 }, { stats: { resistance: 40 } })
    const battle = fight([sera(wall, { stats: { critRate: 1 } }), caster(), foe(), sturdy, open])
    cast(battle, 'caster')
    cast(battle)
    const sturdyHit = hits(battle, wall).find(e => e.targetId === sturdy.id)!
    const openHit = hits(battle, wall).find(e => e.targetId === open.id)!
    expect(sturdyHit).toMatchObject({ critical: false, calculation: { base: expect.closeTo(94.5, 6), defense: 100 }, amount: expect.closeTo(47.25, 6) })
    expect(openHit).toMatchObject({ critical: true, calculation: { base: expect.closeTo(94.5, 6), defense: 40 }, amount: expect.closeTo(101.25, 6) })
  })

  it('emits identical events and result whether run headlessly or advanced by 60/144 FPS frames', () => {
    const make = () => fight([sera(wall, { stats: { attackSpeed: 0.94, critRate: 0.05 } }), caster(), foe(), unit('extra', 'enemy', side)], [], {
      autoSkills: true, timeLimit: 9, energyRules: { natural: { amount: 9 }, attack: { amount: 5 }, hit: { amount: 2 } },
    })
    const reference = make()
    const result = reference.run()
    expect(seraCasts(reference).length).toBeGreaterThan(1)
    for (const fps of [60, 144]) {
      const framed = make()
      while (!framed.result) framed.advance(1 / fps)
      expect(framed.result).toEqual(result)
      expect(framed.events).toEqual(reference.events)
    }
  })
})
