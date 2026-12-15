import { describe, expect, it } from 'vitest'
import { characters } from '../content/characters'
import { skills, statuses } from '../content/skills'
import { DEFAULT_ENERGY_RULES } from './attributes'
import { Battle } from './battle'
import type { BaseStats, BattleTrigger, BattleUnit, BattleUnitConfig, Cell, Effect, PassiveDefinition, SkillDefinition, StatusDefinition, Team } from './types'

const splitRidge = 'bran-split-ridge'
const sealMountain = 'bran-seal-mountain'
const ironStrike = 'bran-strike'
const momentum = 'bran-momentum'
const idle: SkillDefinition = { id: 'test-idle', name: '待机', description: '', icon: 'attack', type: 'attack', target: 'self', rule: 'self', effects: [] }

function action(id: string, effects: Effect[]): SkillDefinition {
  return { id, name: id, description: '', icon: 'attack', type: 'active', target: 'enemy', rule: 'sameLaneFront', effects }
}

function hit(overrides: Partial<Extract<Effect, { type: 'damage' }>> = {}): Extract<Effect, { type: 'damage' }> {
  return { type: 'damage', damageType: 'physical', flat: 30, scale: 0, canCrit: false, ...overrides }
}

function at(skill: SkillDefinition, time: number): BattleTrigger {
  return { skill: skill.id, when: { at: time } }
}

function unit(id: string, team: Team, cell: Cell, overrides: Partial<BattleUnitConfig> = {}): BattleUnitConfig {
  return {
    id, name: id, team, cell, sprite: id, attack: idle.id,
    stats: { maxHp: 1000, attack: 0, defense: 0, attackSpeed: 0.05, critRate: 0 },
    ...overrides,
  }
}

function bran(skill = splitRidge, cell: Cell = { lane: 1, depth: 0 }, stats: Partial<BaseStats> = {}, id = 'bran'): BattleUnitConfig {
  const character = characters.bran
  return unit(id, 'ally', cell, {
    attack: character.attack, skill, passives: character.passives,
    stats: { ...character.stats, attackSpeed: 0.05, critRate: 0, initialEnergy: skills[skill].energy, ...stats },
  })
}

function enemy(id: string, cell: Cell, triggers?: BattleTrigger[], overrides?: Partial<BattleUnitConfig>) {
  return unit(id, 'enemy', cell, { triggers, ...overrides })
}

function fight(units: BattleUnitConfig[], extraSkills: SkillDefinition[] = [], extraStatuses: StatusDefinition[] = [], hitEnergy = 0, autoSkills = false) {
  return new Battle({
    units, timeLimit: 45, seed: 41, autoSkills,
    statuses: { ...statuses, ...Object.fromEntries(extraStatuses.map(status => [status.id, status])) },
    skills: { ...skills, [idle.id]: idle, ...Object.fromEntries(extraSkills.map(skill => [skill.id, skill])) },
    energyRules: { natural: { amount: 0 }, hit: { amount: hitEnergy } },
  })
}

function findUnit(battle: Battle, id = 'bran'): BattleUnit {
  return battle.units.find(candidate => candidate.id === id)!
}

function layers(battle: Battle) {
  return findUnit(battle).statuses.find(status => status.id === momentum)?.layers ?? 0
}

function refill(battle: Battle, id = 'bran') {
  const caster = findUnit(battle, id)
  caster.energy = caster.energyCap
}

function startingEffects(effects: Effect[]): PassiveDefinition {
  return { id: 'test-opening-effects', name: '起始效果', description: '', reactions: [{ event: 'start', target: 'self', effects }] }
}

describe('Bran momentum', () => {
  it('treats a shield-absorbed hit as valid and keeps incoming energy separate', () => {
    const config = bran(splitRidge, undefined, { initialEnergy: 0, blockRate: 0 })
    config.passives = [...config.passives!, startingEffects([{ type: 'shield', flat: 500 }])]
    const chain = action('test-chain', [hit({ hits: 3, interval: 0.1 })])
    const battle = fight([config, enemy('striker', { lane: 1, depth: 0 }, [at(chain, 0.5)])], [chain], [], DEFAULT_ENERGY_RULES.hit.amount)
    expect(layers(battle)).toBe(0)
    battle.advance(0.7)
    expect(layers(battle)).toBe(1)
    expect(findUnit(battle).hp).toBe(780)
    const hits = battle.events.filter(event => event.type === 'damage')
    expect(hits).toHaveLength(3)
    expect(hits.every(event => event.amount === 0 && event.calculation!.absorbed > 0)).toBe(true)
    expect(findUnit(battle).energy).toBe(3 * DEFAULT_ENERGY_RULES.hit.amount)
  })

  it('counts blocked hits twice and remembers an action whose first hit was on cooldown', () => {
    const one = action('test-one', [hit()])
    const multi = action('test-multi', [hit({ hits: 3, interval: 1.1 })])
    const battle = fight([
      bran(splitRidge, undefined, { blockRate: 1 }),
      enemy('striker', { lane: 1, depth: 0 }, [at(one, 0.5), at(multi, 0.85), at(one, 3.5), at(one, 4.6)]),
    ], [one, multi])
    battle.advance(0.5)
    expect(layers(battle)).toBe(2)
    battle.advance(2.65)
    expect(layers(battle)).toBe(2)
    expect(battle.events.filter(event => event.type === 'damage' && event.skillId === multi.id)).toHaveLength(3)
    battle.advance(0.35)
    expect(layers(battle)).toBe(4)
    battle.advance(1.1)
    expect(layers(battle)).toBe(4)
    battle.advance(13)
    expect(layers(battle)).toBe(4)
    expect(battle.run().outcome).toBe('timeout')
    expect(layers(battle)).toBe(0)
  })

  it('allows a distinct attack action exactly one second later', () => {
    const strike = action('test-boundary-hit', [hit()])
    const battle = fight([
      bran(splitRidge, undefined, { blockRate: 0 }),
      enemy('striker', { lane: 1, depth: 0 }, [at(strike, 0.5), at(strike, 1.45), at(strike, 1.5)]),
    ], [strike])
    battle.advance(1.45)
    expect(layers(battle)).toBe(1)
    battle.advance(0.05)
    expect(layers(battle)).toBe(2)
  })

  it('checks the first valid segment and suppresses further valid segments even beyond one second', () => {
    const mixed = action('test-mixed', [hit({ damageType: 'magic' }), hit({ hits: 2, interval: 1.2 })])
    const battle = fight([
      { ...bran(splitRidge, undefined, { blockRate: 0 }), damageImmunities: ['magic'] },
      enemy('striker', { lane: 1, depth: 0 }, [at(mixed, 0.5)]),
    ], [mixed])
    battle.advance(1.7)
    expect(battle.events.filter(event => event.type === 'damageAvoided')).toMatchObject([{ calculation: { outcome: 'immune' } }])
    expect(battle.events.filter(event => event.type === 'damage')).toHaveLength(2)
    expect(layers(battle)).toBe(1)
  })

  it.each([
    ['dodge', { dodgeRate: 1 }, { canDodge: true }],
    ['cannot block', { blockRate: 1 }, { canBlock: false }],
    ['zero damage after block', { blockRate: 1, blockStrength: 1 }, {}],
    ['zero damage after reduction', { damageReduction: 1 }, {}],
  ] as const)('ignores a hit with %s', (_, stats, options) => {
    const strike = action('test-ineligible', [hit(options)])
    const battle = fight([
      { ...bran(splitRidge, undefined, stats), ignoreStatCaps: ['blockStrength', 'damageReduction'] },
      enemy('striker', { lane: 1, depth: 0 }, [at(strike, 0.5)]),
    ], [strike])
    battle.advance(0.5)
    expect(battle.events.some(event => event.type === 'skillAfter' && event.skillId === strike.id)).toBe(true)
    expect(layers(battle)).toBe(0)
  })

  it('ignores incoming periodic damage and damage shared from an adjacent ally', () => {
    const bleed: StatusDefinition = {
      id: 'test-bleed', name: '流血', duration: 1, period: { every: 0.5, effects: [hit({ canBlock: true })] },
    }
    const transfer: StatusDefinition = { id: 'test-share', name: '分担', duration: 5, share: { fraction: 0.5, recipient: 'nearestAlly' } }
    const applyBleed = action('test-apply-bleed', [{ type: 'status', status: bleed.id, guaranteed: true }])
    const strike = action('test-share-strike', [hit()])
    const battle = fight([
      bran(splitRidge, undefined, { blockRate: 0 }),
      unit('ally', 'ally', { lane: 0, depth: 0 }, { passives: [startingEffects([{ type: 'status', status: transfer.id }])] }),
      enemy('bleeder', { lane: 1, depth: 0 }, [at(applyBleed, 0.5)]),
      enemy('striker', { lane: 0, depth: 0 }, [at(strike, 2)]),
    ], [applyBleed, strike], [bleed, transfer])
    battle.advance(2)
    expect(battle.events.filter(event => event.type === 'damage' && event.targetId === 'bran').map(event => event.skillId))
      .toEqual([bleed.id, bleed.id, strike.id])
    expect(layers(battle)).toBe(0)
  })

  it('does not add momentum on a lethal hit', () => {
    const lethal = action('test-lethal', [hit({ flat: 2000 })])
    const battle = fight([bran(), enemy('striker', { lane: 1, depth: 0 }, [at(lethal, 1)])], [lethal])
    battle.advance(1)
    expect(findUnit(battle).alive).toBe(false)
    expect(layers(battle)).toBe(0)
  })

  it('retains energy and layers after a stun or lack of eligible targets prevents casting', () => {
    const strike = action('test-charge', [hit()])
    const stun = action('test-stun', [{ type: 'status', status: 'staggered', guaranteed: true }])
    const battle = fight([
      bran(splitRidge, undefined, { blockRate: 1 }),
      enemy('striker', { lane: 1, depth: 0 }, [at(strike, 0.5), at(stun, 0.7)]),
    ], [strike, stun])
    battle.advance(0.7)
    expect(findUnit(battle).energy).toBe(44)
    expect(battle.cast('bran')).toBe(false)
    expect(findUnit(battle).energy).toBe(44)
    expect(layers(battle)).toBe(2)
    battle.advance(1.5)
    const foe = findUnit(battle, 'striker')
    foe.alive = false
    expect(battle.cast('bran')).toBe(false)
    expect(findUnit(battle).energy).toBe(44)
    expect(layers(battle)).toBe(2)
    foe.alive = true
    expect(battle.cast('bran')).toBe(true)
    expect(findUnit(battle).energy).toBe(0)
    expect(layers(battle)).toBe(0)
    expect(battle.events.find(event => event.skillId === splitRidge && event.type === 'skillBefore')?.spentStatusLayers).toBe(2)
  })

  it('lets auto-cast spend zero layers and leaves basic attacks independent of momentum', () => {
    const battle = fight([
      bran(splitRidge, { lane: 1, depth: 2 }, { attackSpeed: 0.8 }),
      enemy('closer', { lane: 0, depth: 0 }),
      enemy('in-lane', { lane: 1, depth: 2 }),
    ], [], [], 0, true)
    battle.advance(1.25)
    expect(battle.events.find(event => event.skillId === splitRidge && event.type === 'skillBefore')).toMatchObject({
      targetId: 'in-lane', spentStatusLayers: 0,
    })
    expect(battle.events.find(event => event.skillId === ironStrike && event.type === 'damage')).toMatchObject({
      targetId: 'in-lane', amount: 54, calculation: { damageType: 'physical' },
    })
    findUnit(battle, 'in-lane').alive = false
    battle.advance(1.25)
    expect(battle.events.filter(event => event.skillId === ironStrike && event.type === 'damage').at(-1)).toMatchObject({
      targetId: 'closer', amount: 54,
    })
    expect(layers(battle)).toBe(0)
  })
})

describe('Bran active skills', () => {
  it.each([
    [0, 108.60, 65.16, 92, 55.20],
    [2, 140.80, 84.48, 142.60, 85.56],
    [4, 173, 103.80, 193.20, 115.92],
  ])('matches the design table at %i momentum', (count, mainHit, sideHit, mainShield, allyShield) => {
    const strike = action('test-charge-table', [hit()])
    const triggers = Array.from({ length: count / 2 }, (_, index) => at(strike, 0.5 + index))
    const makeBattle = (skill: string) => fight([
      bran(skill, undefined, { blockRate: 1 }),
      enemy('main', { lane: 1, depth: 0 }, triggers),
      enemy('side', { lane: 0, depth: 0 }),
      unit('behind', 'ally', { lane: 1, depth: 2 }),
    ], [strike])
    for (const skill of [splitRidge, sealMountain]) {
      const battle = makeBattle(skill)
      battle.advance(1.5)
      expect(layers(battle)).toBe(count)
      expect(battle.cast('bran')).toBe(true)
      expect(layers(battle)).toBe(0)
      expect(battle.events.find(event => event.type === 'skillBefore' && event.skillId === skill)?.spentStatusLayers).toBe(count)
      if (skill === splitRidge) {
        expect(battle.events.filter(event => event.type === 'damage' && event.skillId === skill)).toMatchObject([
          { targetId: 'main', amount: expect.closeTo(mainHit, 6) }, { targetId: 'side', amount: expect.closeTo(sideHit, 6) },
        ])
      } else {
        expect(findUnit(battle).shield).toBeCloseTo(mainShield, 6)
        expect(findUnit(battle, 'behind').shield).toBeCloseTo(allyShield, 6)
      }
    }
  })

  it('uses attack and defense from the successful cast even if a cast-start reaction changes them', () => {
    const rising: StatusDefinition = {
      id: 'test-raise-stats', duration: 5, name: '蓄力', modifiers: [
        { stat: 'attack', mode: 'flat', value: 40 }, { stat: 'defense', mode: 'flat', value: 50 },
      ],
    }
    const config = bran()
    config.passives = [...config.passives!, {
      id: 'test-reaction', name: '额外蓄力', description: '',
      reactions: [{ event: 'skillBefore', when: 'source', effects: [{ type: 'status', status: rising.id }] }],
    }]
    const battle = fight([
      config, enemy('main', { lane: 1, depth: 0 }), enemy('side', { lane: 0, depth: 0 }),
    ], [], [rising])
    expect(battle.cast('bran')).toBe(true)
    expect(findUnit(battle).attributes).toMatchObject({ attack: 94, defense: 96 })
    expect(battle.events.filter(event => event.type === 'damage')).toMatchObject([
      { targetId: 'main', amount: expect.closeTo(108.6, 6) }, { targetId: 'side', amount: expect.closeTo(65.16, 6) },
    ])
  })

  it('centers on the occupied same-lane cell of the primary boss and hits each entity once', () => {
    const battle = fight([
      bran(),
      enemy('side', { lane: 2, depth: 0 }),
      enemy('boss', { lane: 0, depth: 0 }, undefined, { footprint: { lanes: 2, depths: 2 } }),
      enemy('deeper', { lane: 2, depth: 1 }),
    ])
    expect(battle.cast('bran')).toBe(true)
    expect(battle.events.find(event => event.type === 'skillBefore')).toMatchObject({
      targetId: 'boss',
      area: { cells: [{ lane: 0, depth: 0 }, { lane: 1, depth: 0 }, { lane: 2, depth: 0 }] },
    })
    expect(battle.events.filter(event => event.type === 'damage')).toMatchObject([
      { targetId: 'boss', amount: expect.closeTo(108.6, 6) }, { targetId: 'side', amount: expect.closeTo(65.16, 6) },
    ])
  })

  it('falls back by occupied-cell distance and centers on the selected occupied cell', () => {
    const battle = fight([
      bran(splitRidge, { lane: 2, depth: 0 }),
      enemy('boss', { lane: 0, depth: 0 }, undefined, { footprint: { lanes: 2, depths: 2 } }),
    ])
    expect(battle.cast('bran')).toBe(true)
    expect(battle.events.find(event => event.type === 'skillBefore')).toMatchObject({
      targetId: 'boss',
      area: { cells: [{ lane: 0, depth: 0 }, { lane: 1, depth: 0 }, { lane: 2, depth: 0 }] },
    })
    expect(battle.events.filter(event => event.type === 'damage')).toHaveLength(1)
  })

  it('uses stable fallback ordering for equally close units and clips the edge without skipping a lane', () => {
    const battle = fight([
      bran(),
      enemy('chosen', { lane: 0, depth: 0 }),
      enemy('other', { lane: 2, depth: 0 }),
      enemy('deeper', { lane: 0, depth: 1 }),
    ])
    expect(battle.cast('bran')).toBe(true)
    expect(battle.events.find(event => event.type === 'skillBefore')).toMatchObject({
      targetId: 'chosen', area: { cells: [{ lane: 0, depth: 0 }, { lane: 1, depth: 0 }] },
    })
    expect(battle.events.filter(event => event.type === 'damage').map(event => event.targetId)).toEqual(['chosen'])
  })

  it.each([0, 1])('settles the side hit independently when the primary dodge chance is %i', dodgeRate => {
    const main = enemy('main', { lane: 1, depth: 0 })
    main.stats.dodgeRate = dodgeRate
    const side = enemy('side', { lane: 2, depth: 0 })
    side.stats.critResistance = 1
    const battle = fight([bran(splitRidge, undefined, { critRate: 1 }), side, main])
    expect(battle.cast('bran')).toBe(true)
    const outcomes = battle.events.filter(event => event.type === 'damage' || event.type === 'damageAvoided')
    expect(outcomes).toMatchObject([
      dodgeRate ? { type: 'damageAvoided', targetId: 'main', calculation: { outcome: 'dodged' } }
        : { type: 'damage', targetId: 'main', critical: true, amount: expect.closeTo(162.9, 6) },
      { type: 'damage', targetId: 'side', critical: false, amount: expect.closeTo(65.16, 6) },
    ])
  })

  it.each([0, 1, 2] as const)('shields only self and allies deeper in the same lane from depth %i', depth => {
    const allies = ([0, 1, 2] as const).filter(index => depth !== index).map(index =>
      unit('ally-' + index, 'ally', { lane: 1, depth: index }, {
        stats: { maxHp: 1000, attack: 10, defense: 200, attackSpeed: 0.05, shieldBonus: 0.8 },
      }),
    )
    const battle = fight([
      bran(sealMountain, { lane: 1, depth }, { shieldBonus: 0.5 }),
      ...allies,
      unit('other-lane', 'ally', { lane: 2, depth: 2 }),
      enemy('observer', { lane: 2, depth: 1 }),
    ])
    expect(battle.cast('bran')).toBe(true)
    expect(findUnit(battle).energy).toBe(0)
    expect(findUnit(battle).shield).toBeCloseTo(138, 6)
    for (const ally of allies) expect(findUnit(battle, ally.id).shield).toBeCloseTo(ally.cell.depth > depth ? 82.8 : 0, 6)
    expect(findUnit(battle, 'other-lane').shield).toBe(0)
    battle.advance(5)
    expect(battle.units.every(entry => entry.shield === 0)).toBe(true)
  })

  it('refreshes an equal shield, keeps a stronger old remainder, then replaces it once the remainder is lower', () => {
    const stack = action('test-shield-stack', [hit()])
    const chip = action('test-shield-chip', [hit({ damageType: 'true', flat: 150, canBlock: false })])
    const battle = fight([
      bran(sealMountain, undefined, { blockRate: 1 }),
      enemy('striker', { lane: 1, depth: 0 }, [at(stack, 0.5), at(stack, 1.5), at(chip, 2.5)]),
    ], [stack, chip])
    battle.advance(1.5)
    expect(battle.cast('bran')).toBe(true)
    expect(findUnit(battle).shield).toBeCloseTo(193.2, 6)
    battle.advance(0.5)
    refill(battle)
    expect(battle.cast('bran')).toBe(true)
    expect(findUnit(battle).shield).toBeCloseTo(193.2, 6)
    expect(battle.events.filter(event => event.type === 'shield')).toHaveLength(1)
    expect(battle.getShieldWindow('bran', sealMountain)?.expiresAt).toBe(6.5)
    battle.advance(0.5)
    expect(findUnit(battle).shield).toBeCloseTo(43.2, 6)
    refill(battle)
    expect(battle.cast('bran')).toBe(true)
    expect(findUnit(battle).shield).toBeCloseTo(92, 6)
    battle.advance(1)
    refill(battle)
    expect(battle.cast('bran')).toBe(true)
    expect(findUnit(battle).shield).toBeCloseTo(92, 6)
    battle.advance(4)
    expect(findUnit(battle).shield).toBeCloseTo(92, 6)
    battle.advance(1)
    expect(findUnit(battle).shield).toBe(0)
  })

  it('keeps other skills and other casters in separate shield layers', () => {
    const battle = fight([
      bran(sealMountain),
      bran(sealMountain, { lane: 1, depth: 1 }, {}, 'other-bran'),
      unit('rear', 'ally', { lane: 1, depth: 2 }, { passives: [startingEffects([{ type: 'shield', flat: 20 }])] }),
      enemy('observer', { lane: 1, depth: 0 }),
    ])
    expect(battle.cast('bran')).toBe(true)
    expect(battle.cast('other-bran')).toBe(true)
    expect(findUnit(battle, 'rear').shield).toBeCloseTo(130.4, 6)
    refill(battle)
    expect(battle.cast('bran')).toBe(true)
    expect(findUnit(battle, 'rear').shield).toBeCloseTo(130.4, 6)
  })
})
