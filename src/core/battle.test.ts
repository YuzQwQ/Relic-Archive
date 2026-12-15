import { describe, expect, it } from 'vitest'
import { resolveStats } from './attributes'
import { Battle } from './battle'
import { getArea } from './grid'
import type { BaseStats, BattleConfig, BattleUnitConfig, Cell, Effect, GridIndex, SkillDefinition, Team } from './types'

const attack: SkillDefinition = {
  id: 'attack', name: 'Attack', description: '', icon: 'attack', type: 'attack',
  target: 'enemy', rule: 'sameLaneFront', effects: [{ type: 'damage', scale: 1 }],
}

function active(id: string, effects: Effect[], options: Partial<SkillDefinition> = {}): SkillDefinition {
  return { ...attack, id, type: 'active', energy: 40, effects, ...options }
}

function unit(id: string, team: Team, lane: GridIndex, depth: GridIndex,
  { stats, ...overrides }: Omit<Partial<BattleUnitConfig>, 'stats'> & { stats?: Partial<BaseStats> } = {}): BattleUnitConfig {
  return {
    id, name: id, team, cell: { lane, depth }, sprite: id, attack: 'attack',
    stats: { maxHp: 1000, attack: 100, defense: 0, resistance: 0, attackSpeed: 1, critRate: 0, initialEnergy: 100, ...stats },
    ...overrides,
  }
}

function manual(units: BattleConfig['units'], skill: SkillDefinition, config: Partial<BattleConfig> = {}) {
  return new Battle({ units, timeLimit: 30, seed: 7, autoSkills: false, skills: { attack, [skill.id]: skill }, ...config })
}

describe('combat grid and targeting', () => {
  it('clips area shapes against grid edges', () => {
    const middle: Cell = { lane: 1, depth: 1 }
    expect(getArea(middle, 'all')).toHaveLength(9)
    expect(getArea(middle, 'x')).toHaveLength(5)
    expect(getArea(middle, 'adjacent')).toHaveLength(4)
    expect(getArea(middle, 'surrounding')).toHaveLength(8)
    expect(getArea({ lane: 2, depth: 0 }, 'cross')).toHaveLength(3)
    expect(getArea({ lane: 2, depth: 1 }, 'square2')).toEqual([{ lane: 2, depth: 1 }, { lane: 2, depth: 2 }])
  })

  it('uses actual hit order for penetration and skips an empty position', () => {
    const lance = active('lance', [{ type: 'damage', falloff: { mode: 'list', values: [1, 0.4, 0.2] } }], { area: { shape: 'lane' } })
    const ally = unit('hero', 'ally', 1, 0, { skill: lance.id })
    const targets = [unit('back', 'enemy', 1, 2), unit('front', 'enemy', 1, 0), unit('other', 'enemy', 0, 0)]
    const gap = manual([ally, ...targets], lance)
    expect(gap.cast('hero')).toBe(true)
    expect(gap.events.filter(e => e.type === 'damage').map(e => [e.targetId, e.amount])).toEqual([['front', 100], ['back', 40]])

    const full = manual([ally, ...targets, unit('middle', 'enemy', 1, 1)], lance)
    full.cast('hero')
    expect(full.events.filter(e => e.type === 'damage').map(e => [e.targetId, e.amount])).toEqual([
      ['front', 100], ['middle', 40], ['back', 20],
    ])
  })

  it('hits a 3×3 boss once unless a skill opts into one hit per covered cell', () => {
    const boss = unit('boss', 'enemy', 0, 0, { footprint: { lanes: 3, depths: 3 } })
    const allies = unit('hero', 'ally', 0, 0, { skill: 'blast' })
    const blast = active('blast', [{ type: 'damage' }], { area: { shape: 'all' } })
    const standard = manual([allies, boss], blast)
    standard.cast('hero')
    expect(standard.units[1].hp).toBe(900)
    expect(standard.events.find(e => e.type === 'skillBefore')?.area?.cells).toHaveLength(9)

    const allCells = manual([allies, boss], { ...blast, area: { shape: 'all', hitPerCell: true } })
    allCells.cast('hero')
    expect(allCells.units[1].hp).toBe(100)
  })

  it('selects the area covering the most units and enforces legal caster positions', () => {
    const blast = active('blast', [{ type: 'damage' }], { rule: 'mostTargets', positions: [0], area: { shape: 'square2' } })
    const squad = [unit('hero', 'ally', 1, 0, { skill: blast.id }), unit('reserve', 'ally', 1, 2, { skill: blast.id })]
    const targets = [unit('stray', 'enemy', 0, 0), unit('a', 'enemy', 1, 1), unit('b', 'enemy', 2, 1), unit('c', 'enemy', 2, 2)]
    const battle = manual([...squad, ...targets], blast)
    expect(battle.canCast('reserve')).toBe(false)
    expect(battle.cast('hero')).toBe(true)
    expect(battle.events.filter(e => e.type === 'damage').map(e => e.targetId).sort()).toEqual(['a', 'b', 'c'])
  })

  it('prefers a marked enemy and falls back to the same seeded random targeting when none are marked', () => {
    const preferred = active('fracture', [{ type: 'damage' }], { rule: 'random', preferTargetStatus: 'exposed' })
    const hero = unit('hero', 'ally', 1, 0, { skill: preferred.id })
    const foes = [unit('first', 'enemy', 0, 0), unit('second', 'enemy', 1, 0), unit('third', 'enemy', 2, 0)]
    const withoutMarks = manual([hero, ...foes], preferred)
    const ordinary = manual([hero, ...foes], { ...preferred, preferTargetStatus: undefined })
    expect(withoutMarks.canCast('hero')).toBe(true)
    expect(withoutMarks.canCast('hero')).toBe(true)
    expect(withoutMarks.cast('hero')).toBe(true)
    ordinary.cast('hero')
    expect(withoutMarks.events).toEqual(ordinary.events)

    const marked = unit('marked', 'enemy', 0, 1, {
      passives: [{
        id: 'mark', name: 'Mark', description: '',
        reactions: [{ event: 'start', effects: [{ type: 'status', status: 'exposed' }] }],
      }],
    })
    const withMark = manual([hero, ...foes, marked], preferred, {
      statuses: { exposed: { id: 'exposed', name: 'Exposed', duration: 6 } },
    })
    expect(withMark.cast('hero')).toBe(true)
    expect(withMark.events.find(e => e.type === 'skillBefore')?.targetId).toBe('marked')
  })

  it('orders fixed-row hits by distance and preserves deployment order for equal distances', () => {
    const volley = active('volley', [{ type: 'damage', falloff: { mode: 'fixed', step: 0.2 } }], {
      rule: 'middle', area: { shape: 'depth', center: 'cell', cell: { lane: 1, depth: 1 } },
    })
    const battle = manual([
      unit('hero', 'ally', 1, 0, { skill: volley.id }), unit('bottom', 'enemy', 2, 1),
      unit('top', 'enemy', 0, 1), unit('center', 'enemy', 1, 1),
    ], volley)
    battle.cast('hero')
    expect(battle.events.filter(e => e.type === 'damage').map(e => [e.targetId, e.amount])).toEqual([
      ['center', 100], ['bottom', 80], ['top', 60],
    ])
  })
})

describe('fixed timeline and effect resolution', () => {
  it('keeps combat events and results identical at every speed and with alternate art', () => {
    const skill = active('random', [{ type: 'damage', hits: 3, interval: 0.18 }], { rule: 'random' })
    const units = [
      unit('hero', 'ally', 0, 0, { skill: skill.id, stats: { maxHp: 1000, attack: 60, defense: 5, attackSpeed: 1.12, critRate: 0.28 } }),
      unit('foe', 'enemy', 0, 0, { skill: skill.id }), unit('foe2', 'enemy', 2, 0),
    ]
    const makeBattle = (changeArt = false) => manual(
      units.map(actor => ({ ...actor, sprite: changeArt ? 'alternate' : actor.sprite })), skill, { autoSkills: true, timeLimit: 10 },
    )
    const runAt = (speed: 1 | 2 | 4, changeArt = false) => {
      const battle = makeBattle(changeArt)
      battle.setPaused(true)
      battle.advance(1, speed)
      expect(battle.elapsed).toBe(0)
      battle.setPaused(false)
      let frame = 0
      while (!battle.result) battle.advance(frame++ % 2 ? 0.016 : 0.023, speed)
      return { result: battle.result, events: battle.events }
    }
    const normal = runAt(1)
    expect(runAt(2)).toEqual(normal)
    expect(runAt(4, true)).toEqual(normal)
    expect(normal.events.some(e => e.type === 'crit')).toBe(true)
  })

  it('processes periodic damage, independent refresh and layer attribute changes on the timeline', () => {
    const skill = active('curse', [{ type: 'status', status: 'burn', layers: 2 }], { energyCap: 80 })
    const battle = manual([unit('hero', 'ally', 0, 0, { skill: 'curse' }), unit('foe', 'enemy', 0, 0)], skill, {
      statuses: {
        burn: { id: 'burn', name: 'Burn', duration: 0.55, maxStacks: 3, stacking: 'independent', refresh: 'keep',
          modifiers: [{ stat: 'attack', mode: 'percent', value: -0.1 }], period: { every: 0.25, effects: [{ type: 'damage', scale: 0.1 }] } },
      },
    })
    battle.cast('hero')
    battle.step(2)
    battle.cast('hero')
    expect(battle.units[1].statuses.map(status => status.layers)).toEqual([2, 1])
    expect(battle.units[1].attributes.attack).toBeCloseTo(70)
    battle.step(9)
    expect(battle.units[1].statuses.map(status => status.layers)).toEqual([1])
    expect(battle.units[1].hp).toBe(950)
    battle.step(2)
    expect(battle.units[1].statuses).toHaveLength(0)
    expect(battle.units[1].attributes.attack).toBe(100)
    expect(battle.units[1].hp).toBe(940)
  })

  it('shares damage after the original defense calculation and before each shield absorbs', () => {
    const skill = active('guard', [{ type: 'shield', flat: 10 }, { type: 'status', status: 'guarded' }], {
      rule: 'self', target: 'ally', area: { shape: 'adjacent', center: 'caster' },
    })
    const battle = manual([
      unit('guard', 'ally', 0, 0, { skill: 'guard', attack: '', stats: { defense: 900, damageReduction: 0.5, blockRate: 1 } }),
      unit('protected', 'ally', 1, 0, { attack: '', stats: { defense: 100 } }),
      unit('foe', 'enemy', 1, 0),
    ], skill, { statuses: { guarded: { id: 'guarded', name: 'Guarded', share: { fraction: 0.5, recipient: 'source' }, duration: 3 } } })
    expect(battle.cast('guard')).toBe(true)
    battle.step(20)
    expect(battle.units.map(actor => actor.hp)).toEqual([975, 985, 1000])
    expect(battle.units[2].metrics.damage).toBe(40)
    expect(battle.events.find(e => e.type === 'damage' && e.targetId === 'protected')?.calculation)
      .toMatchObject({ defense: 100, absorbed: 10, shared: 25 })
  })

  it('keeps natural and normal recharge low and grants hit recharge for each direct segment through shields', () => {
    const multi = active('multi', [
      { type: 'damage', hits: 3, interval: 0.1 },
      { type: 'status', status: 'burn' },
    ])
    const battle = manual([
      unit('hero', 'ally', 0, 0, { skill: multi.id }),
      unit('foe', 'enemy', 0, 0, { attack: '', stats: { initialEnergy: 0 },
        passives: [{
          id: 'ward', name: 'Ward', description: '',
          reactions: [{ event: 'start', effects: [{ type: 'shield', flat: 500 }] }],
        }],
      }),
    ], multi, {
      statuses: { burn: {
        id: 'burn', name: 'Burn', duration: 0.25, period: { every: 0.05, effects: [{ type: 'damage', scale: 0.1 }] },
      } },
    })
    expect(battle.cast('hero')).toBe(true)
    battle.step(20)
    const hits = battle.events.filter(e => e.type === 'energy' && e.energyCalculation?.source === 'hit')
    expect(hits.map(e => e.time)).toEqual([0, 0.1, 0.2, 1])
    for (const e of hits) expect(e.amount).toBeCloseTo(2)
    expect(battle.units[0].energy).toBeCloseTo(8)
    expect(battle.units[1].energy).toBeCloseTo(11)
    expect(battle.units[1].hp).toBe(1000)
  })

  it('does not interrupt a ready normal attack or retarget a scheduled hit after a target dies', () => {
    const multi = active('multi', [{ type: 'damage', hits: 3, interval: 0.15 }], { energy: 8 })
    const battle = manual([
      unit('hero', 'ally', 0, 0, { skill: multi.id, stats: { initialEnergy: 5, attack: 30 } }),
      unit('first', 'enemy', 0, 0, { attack: '', stats: { maxHp: 70 } }),
      unit('second', 'enemy', 0, 1, { attack: '' }),
    ], multi, { autoSkills: true })
    battle.step(26)
    expect(battle.events.filter(e => e.time === 1 && (e.type === 'skillBefore' || e.type === 'attackBefore'))
      .map(e => e.type)).toEqual(['skillBefore', 'attackBefore'])
    expect(battle.events.find(e => e.type === 'death' && e.targetId === 'first')?.time).toBe(1.15)
    expect(battle.units[2].hp).toBe(1000)
  })

  it('triggers configured boss times and only one cast per HP threshold', () => {
    const pulse = active('pulse', [{ type: 'shield', flat: 1 }], { target: 'self', rule: 'self' })
    const battle = manual([
      unit('boss', 'enemy', 0, 0, { attack: '', triggers: [{ skill: pulse.id, when: { at: 0.2, every: 1 } }, { skill: pulse.id, when: { hpBelow: 0.87 } }] }),
      unit('hero', 'ally', 0, 0),
    ], pulse)
    battle.step(50)
    expect(battle.events.filter(e => e.type === 'skillBefore').map(e => e.time)).toEqual([0.2, 1.2, 2.05, 2.2])
  })

  it('limits recursive status listeners and reports the problem in the event log', () => {
    const skill = active('loop', [{ type: 'status', status: 'loop' }], { target: 'self', rule: 'self' })
    const battle = manual([unit('hero', 'ally', 0, 0, { skill: skill.id }), unit('foe', 'enemy', 0, 0)], skill, {
      statuses: { loop: { id: 'loop', name: 'Loop', duration: 5, reactions: [{ event: 'statusAdded', effects: skill.effects }] } },
    })
    expect(battle.cast('hero')).toBe(true)
    expect(battle.events.filter(e => e.type === 'debug')).toHaveLength(1)
    expect(battle.events.length).toBeLessThan(25)
  })

  it('combines flat, additive percentage and independent multiplier modifiers', () => {
    const base = unit('hero', 'ally', 0, 0).stats
    expect(resolveStats(base, [
      { stat: 'attack', mode: 'flat', value: 20 },
      { stat: 'attack', mode: 'percent', value: 0.25 }, { stat: 'attack', mode: 'percent', value: 0.25 },
      { stat: 'attack', mode: 'multiply', value: 0.5 }, { stat: 'attack', mode: 'multiply', value: 2 },
    ]).attack).toBe(180)
  })
})

describe('attribute V0.1 through the fixed combat timeline', () => {
  it('applies physical penetration after defense modifiers from armor break', () => {
    const skill = active('piercing', [
      { type: 'status', status: 'exposed', layers: 3 },
      { type: 'damage', damageType: 'physical' },
    ])
    const battle = manual([
      unit('hero', 'ally', 0, 0, { skill: skill.id, stats: { physicalPenetration: 0.1 } }),
      unit('foe', 'enemy', 0, 0, { stats: { defense: 100 } }),
    ], skill, {
      statuses: { exposed: {
        id: 'exposed', name: 'Exposed', duration: 6, maxStacks: 3,
        modifiers: [{ stat: 'defense', mode: 'percent', value: -0.14 }],
      } },
    })
    battle.cast('hero')
    expect(battle.units[1].attributes.defense).toBeCloseTo(58)
    expect(battle.events.find(e => e.type === 'damage')?.calculation?.defense).toBeCloseTo(52.2)
  })

  it('routes magic by resistance and applies skill bonuses to periodic damage only when requested', () => {
    const skill = active('magic', [
      { type: 'damage', damageType: 'magic', scale: 0.3 },
      { type: 'status', status: 'inherited' },
      { type: 'status', status: 'ordinary' },
    ])
    const period = { every: 0.25, effects: [{ type: 'damage', damageType: 'magic', scale: 0.3 } as const] }
    const battle = manual([
      unit('hero', 'ally', 0, 0, { skill: skill.id, stats: { skillDamageBonus: 0.2, magicDamageBonus: 0.3, damageBonus: 0.1, magicPenetration: 0.5 } }),
      unit('foe', 'enemy', 0, 0, { stats: { defense: 1000, resistance: 100 } }),
    ], skill, {
      statuses: {
        inherited: { id: 'inherited', name: 'Inherited', duration: 0.25,
          period: { ...period, effects: [{ ...period.effects[0], inheritSourceBonus: true }] } },
        ordinary: { id: 'ordinary', name: 'Ordinary', duration: 0.25, period },
      },
    })
    battle.cast('hero')
    battle.step(5)
    const hits = battle.events.filter(e => e.type === 'damage')
    expect(hits.map(e => e.calculation?.damageSource)).toEqual(['skill', 'periodic', 'periodic'])
    expect(hits.map(e => e.calculation?.defense)).toEqual([50, 50, 50])
    expect(hits[0].amount).toBeCloseTo(32)
    expect(hits[1].amount).toBeCloseTo(32)
    expect(hits[2].amount).toBeCloseTo(28)
  })

  it('keeps damage evasion, damage immunity and status immunity independent', () => {
    const skill = active('marks', [
      { type: 'damage', canDodge: true },
      { type: 'damage', damageType: 'true' },
      { type: 'status', status: 'stun', guaranteed: true },
      { type: 'status', status: 'slow', guaranteed: true },
      { type: 'status', status: 'fizzle', chance: 0 },
    ])
    const battle = manual([
      unit('hero', 'ally', 0, 0, { skill: skill.id, stats: { effectHit: 0.25 } }),
      unit('foe', 'enemy', 0, 0, { damageImmunities: ['true'], statusImmunities: ['stun'],
        stats: { dodgeRate: 1, effectResistance: 1, initialEnergy: 0 } }),
    ], skill, {
      statuses: {
        stun: { id: 'stun', name: 'Stun', duration: 1, stun: true },
        slow: { id: 'slow', name: 'Slow', duration: 1 },
        fizzle: { id: 'fizzle', name: 'Fizzle', duration: 1 },
      },
    })
    battle.cast('hero')
    expect(battle.events.filter(e => e.type === 'damageAvoided').map(e => e.calculation?.outcome)).toEqual(['dodged', 'immune'])
    expect(battle.events.filter(e => e.type === 'statusResisted').map(e => [e.statusId, e.statusCalculation?.outcome]))
      .toEqual([['stun', 'immune'], ['fizzle', 'missed']])
    expect(battle.units[1].statuses.map(s => s.id)).toEqual(['slow'])
    expect(battle.units[1].hp).toBe(1000)
    expect(battle.units[1].energy).toBe(0)
  })

  it('uses HP damage after shields for direct leech and omits leech on ordinary damage-over-time', () => {
    const skill = active('drain', [{ type: 'damage' }, { type: 'status', status: 'poison' }])
    const battle = manual([
      unit('hero', 'ally', 0, 0, { skill: skill.id,
        stats: { lifeSteal: 0.5, healingBonus: 1, healingReceivedBonus: 1, critRate: 1 } }),
      unit('foe', 'enemy', 0, 0, {
        passives: [{ id: 'barrier', name: 'Barrier', description: '',
          reactions: [{ event: 'start', effects: [{ type: 'shield', flat: 50 }] }] }],
      }),
    ], skill, {
      statuses: { poison: { id: 'poison', name: 'Poison', duration: 0.25, period: { every: 0.25, effects: [{ type: 'damage' }] } } },
    })
    battle.units[0].hp = 600
    battle.cast('hero')
    expect(battle.units[0].hp).toBe(650)
    expect(battle.events.find(e => e.type === 'damage')?.calculation?.absorbed).toBe(50)
    battle.step(5)
    expect(battle.units[0].hp).toBe(650)
    expect(battle.events.filter(e => e.type === 'damage').map(e => e.critical)).toEqual([true, false])
  })

  it('keeps shield group strengths, expirations, overhealing and natural regeneration distinct', () => {
    const skill = active('care', [
      { type: 'shield', flat: 25, duration: 0.2, group: 'barrier' },
      { type: 'shield', flat: 10, duration: 1, group: 'barrier', stacking: 'strongest' },
      { type: 'shield', flat: 40, duration: 0.35, group: 'ward' },
      { type: 'shield', flat: 35, duration: 0.5, group: 'ward', stacking: 'replace' },
      { type: 'heal', terms: [{ stat: 'defense', scale: 0.25 }, { stat: 'attack', scale: 0.05 }] },
      { type: 'damage', flat: 0 },
    ], { target: 'self', rule: 'self' })
    // Self-damage from the standard attack basis opens room for natural regeneration after the heal.
    const battle = manual([
      unit('hero', 'ally', 0, 0, { skill: skill.id, attack: '', stats: { defense: 20, hpRegen: 2, healingBonus: 1 } }),
      unit('foe', 'enemy', 0, 0, { attack: '' }),
    ], skill)
    battle.units[0].hp = 995.5
    battle.cast('hero')
    expect(battle.units[0].metrics.healing).toBe(4.5)
    expect(battle.units[0].metrics.overhealing).toBe(15.5)
    expect(battle.units[0].shield).toBe(0)
    battle.step(2)
    expect(battle.events.filter(e => e.type === 'hpRegen').map(e => e.amount)).toEqual([0.1, 0.1])
    expect(battle.events.filter(e => e.type === 'heal')).toHaveLength(1)

    const wardsOnly = manual([
      unit('hero', 'ally', 0, 0, { skill: 'wards', attack: '' }),
      unit('foe', 'enemy', 0, 0, { attack: '' }),
    ], { ...skill, id: 'wards', effects: skill.effects.slice(0, 4) })
    wardsOnly.cast('hero')
    expect(wardsOnly.units[0].shield).toBe(60)
    wardsOnly.step(4)
    expect(wardsOnly.units[0].shield).toBe(35)
    wardsOnly.step(6)
    expect(wardsOnly.units[0].shield).toBe(0)
    expect(wardsOnly.events.filter(e => e.type === 'shieldExpired').map(e => e.amount)).toEqual([25, 35])
  })

  it('clips augmented opening energy to the selected skill and configures recharge per source', () => {
    const skill = active('charge', [{ type: 'energy', amount: 4, useRecharge: false }], {
      target: 'self', rule: 'self', energyCap: 80,
    })
    const battle = manual([
      unit('hero', 'ally', 0, 0, { skill: skill.id, attack: '', stats: { initialEnergy: 50, energyRecharge: 2 },
        modifiers: [{ stat: 'initialEnergy', mode: 'flat', value: 35,
          source: { type: 'equipment', id: 'boot', label: 'Boot' } }] }),
      unit('foe', 'enemy', 0, 0, { stats: { initialEnergy: 0 } }),
    ], skill, { energyRules: { natural: { amount: 2, useRecharge: false }, hit: { amount: 3 } } })
    expect(battle.units[0].energy).toBe(80)
    expect(battle.unitStatBreakdown('hero')?.initialEnergy).toMatchObject({ value: 80, flat: 35 })
    battle.cast('hero')
    expect(battle.units[0].energy).toBe(44)
    battle.step(20)
    expect(battle.units[0].energy).toBeCloseTo(52)
    expect(battle.events.find(e => e.type === 'energy' && e.energyCalculation?.source === 'hit')?.amount).toBe(6)
  })

  it('records fully wasted healing separately from successful heal reactions', () => {
    const heal = active('heal', [{ type: 'heal', flat: 30 }], { target: 'self', rule: 'self' })
    const battle = manual([
      unit('hero', 'ally', 0, 0, { skill: heal.id,
        passives: [{ id: 'ward', name: 'Ward', description: '',
          reactions: [{ event: 'heal', when: 'target', effects: [{ type: 'shield', flat: 5 }] }] }],
      }),
      unit('foe', 'enemy', 0, 0),
    ], heal)
    battle.cast('hero')
    expect(battle.units[0].shield).toBe(0)
    expect(battle.units[0].metrics.overhealing).toBe(30)
    expect(battle.events.filter(e => e.type === 'heal')).toHaveLength(0)
    expect(battle.events.find(e => e.type === 'overheal')?.healingCalculation?.overhealing).toBe(30)
  })
})
