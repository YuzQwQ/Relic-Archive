import { describe, expect, it } from 'vitest'
import { characters } from '../content/characters'
import { skills, statuses } from '../content/skills'
import { Battle } from './battle'
import type {
  BaseStats, BattleConfig, BattleUnitConfig, Cell, DamageSource, Effect, PassiveDefinition, SkillDefinition, Team,
} from './types'

const farCall = 'nora-far-call'
const bridgeShot = 'nora-bridge-shot'
const fourthCall = 'nora-fourth-call'
const strike = 'nora-strike'
const idle: SkillDefinition = {
  id: 'nora-test-idle', name: '待机', description: '', icon: 'attack', type: 'attack', target: 'self', rule: 'self', effects: [],
}

function hit(overrides: Partial<Extract<Effect, { type: 'damage' }>> = {}): Effect {
  return { type: 'damage', flat: 10, scale: 0, canCrit: false, ...overrides }
}

function action(id: string, effects: Effect[] = [hit()], options: Partial<SkillDefinition> = {}): SkillDefinition {
  return { ...idle, id, name: id, type: 'active', target: 'enemy', rule: 'sameLaneFront', energy: 1, effects, ...options }
}

const respond = action('nora-test-respond')
const middle: Cell = { lane: 1, depth: 0 }
const partyCells: Cell[] = [{ lane: 1, depth: 2 }, { lane: 0, depth: 0 }, middle, { lane: 2, depth: 0 }, { lane: 0, depth: 1 }]
type UnitOptions = Omit<Partial<BattleUnitConfig>, 'stats'> & { stats?: Partial<BaseStats> }

function unit(id: string, team: Team, cell: Cell, { stats, ...options }: UnitOptions = {}): BattleUnitConfig {
  return {
    id, name: id, team, cell, sprite: id, attack: idle.id,
    stats: { maxHp: 2500, attack: 0, defense: 0, attackSpeed: 0.05, critRate: 0, ...stats },
    ...options,
  }
}

function nora(skill = farCall, cell = partyCells[0], id = 'nora', stats: Partial<BaseStats> = {}): BattleUnitConfig {
  const character = characters.nora
  return unit(id, 'ally', cell, {
    attack: character.attack, skill, passives: character.passives,
    stats: { ...character.stats, attackSpeed: 0.05, initialEnergy: skills[skill].energy, critRate: 0, ...stats },
  })
}

function ally(index: number, skill = respond, overrides: UnitOptions = {}): BattleUnitConfig {
  return unit('ally-' + index, 'ally', partyCells[index], { skill: skill.id, ...overrides })
}

const foe = (overrides: UnitOptions = {}) => unit('foe', 'enemy', middle, overrides)
const opener = (effects: Effect[]): PassiveDefinition => ({
  id: 'nora-test-opener', name: '起始状态', description: '', reactions: [{ event: 'start', target: 'self', effects }],
})

function fight(units: BattleUnitConfig[], extra: SkillDefinition[] = [], overrides: Partial<BattleConfig> = {}) {
  return new Battle({
    units, autoSkills: false, seed: 57, timeLimit: 30, statuses,
    skills: { ...skills, [idle.id]: idle, [respond.id]: respond, ...Object.fromEntries(extra.map(skill => [skill.id, skill])) },
    energyRules: { attack: { amount: 0 }, hit: { amount: 0 }, natural: { amount: 0 } },
    ...overrides,
  })
}

function get(battle: Battle, id = 'nora') {
  return battle.units.find(candidate => candidate.id === id)!
}

function cast(battle: Battle, id = 'nora') {
  const actor = get(battle, id)
  actor.energy = actor.energyCap
  expect(battle.cast(id)).toBe(true)
}

const damage = (battle: Battle, skillId: string) => battle.events.filter(event => event.type === 'damage' && event.skillId === skillId)
const followUps = (battle: Battle) => battle.events.filter(event => event.type === 'focusFollowUp')
const marks = (battle: Battle) => battle.getFocusMarks()
const removals = (battle: Battle) => battle.events.filter(event => event.type === 'focusMarkRemoved')

describe('Nora focus mark lifecycle', () => {
  it.each([[farCall, 111.6], [bridgeShot, 89.9]] as const)('applies one mark after the authored %s damage', (skill, expected) => {
    const battle = fight([nora(skill), foe()])
    cast(battle)
    const [impact] = damage(battle, skill)
    const mark = battle.events.find(event => event.type === 'focusMarkApplied')!
    expect(impact.amount).toBeCloseTo(expected, 12)
    expect(impact.seq).toBeLessThan(mark.seq)
    expect(marks(battle)).toEqual([{ sourceId: 'nora', targetId: 'foe', expiresAt: 7, responders: [], requiredAllies: 3 }])
    expect(mark.focusMark).toEqual(marks(battle)[0])
  })

  it('keeps progress on a same-target refresh, then clears it on a different target', () => {
    const back = unit('back', 'enemy', { lane: 1, depth: 2 })
    const rearHit = action('nora-test-rear-hit', [hit()], { rule: 'farthest' })
    const battle = fight([nora(), ally(1, rearHit), foe(), back], [rearHit])
    cast(battle)
    const original = battle.events.find(event => event.type === 'focusMarkApplied')!.focusMark!
    cast(battle, 'ally-1')
    battle.advance(2)
    cast(battle)
    const refreshed = battle.events.find(event => event.type === 'focusMarkRefreshed')!
    expect(refreshed.focusMark).toMatchObject({ targetId: 'back', responders: ['ally-1'], expiresAt: 9 })
    expect(original.responders).toEqual([])
    expect(original.expiresAt).toBe(7)
    expect(removals(battle)).toHaveLength(0)

    const actor = get(battle)
    actor.skill = bridgeShot
    cast(battle)
    expect(removals(battle)).toMatchObject([{ detail: 'replaced', focusMark: { targetId: 'back', responders: ['ally-1'] } }])
    expect(marks(battle)).toMatchObject([{ targetId: 'foe', responders: [], expiresAt: 9 }])
  })

  it.each(['dodge', 'immune', 'lethal'] as const)('preserves the old mark when the new target has a %s result', (outcome) => {
    const back = unit('back', 'enemy', { lane: 1, depth: 2 }, {
      stats: { ...(outcome === 'dodge' && { dodgeRate: 1 }), ...(outcome === 'lethal' && { maxHp: 1 }) },
      ...(outcome === 'immune' && { damageImmunities: ['physical'] }),
    })
    const battle = fight([nora(bridgeShot), foe(), back])
    cast(battle)
    const actor = get(battle)
    actor.skill = farCall
    actor.energyCap = skills[farCall].energy!
    cast(battle)
    expect(actor.energy).toBe(0)
    expect(marks(battle)).toMatchObject([{ targetId: 'foe', responders: [] }])
    expect(battle.events.filter(event => event.type === 'focusMarkApplied')).toHaveLength(1)
    expect(removals(battle)).toHaveLength(0)
    if (outcome === 'lethal') expect(get(battle, 'back').alive).toBe(false)
    else expect(battle.events).toContainEqual(expect.objectContaining({
      type: 'damageAvoided', skillId: farCall, calculation: expect.objectContaining({ outcome: outcome === 'dodge' ? 'dodged' : 'immune' }),
    }))
  })

  it('keeps the current mark on a rejected cast', () => {
    const battle = fight([nora(), foe()])
    cast(battle)
    const before = marks(battle)
    expect(battle.cast('nora')).toBe(false)
    expect(get(battle).energy).toBe(0)
    const actor = get(battle)
    actor.energy = actor.energyCap
    actor.statuses.push({ id: 'staggered', sourceId: 'foe', expiresAt: 3, layers: 1 })
    expect(battle.cast('nora')).toBe(false)
    expect(actor.energy).toBe(actor.energyCap)
    expect(marks(battle)).toEqual(before)
  })

  it('counts attacks after placement only and rejects the exact expiry boundary', () => {
    const beforeExpiry = action('before-expiry', [hit({ hits: 2, interval: 6.95 })])
    const atExpiry = action('at-expiry', [hit({ hits: 2, interval: 7 })])
    const battle = fight([nora(), ally(1, beforeExpiry), ally(2, atExpiry), foe()], [beforeExpiry, atExpiry])
    cast(battle, 'ally-1')
    cast(battle, 'ally-2')
    cast(battle)
    expect(marks(battle)[0].responders).toEqual([])
    battle.advance(6.95)
    expect(marks(battle)[0].responders).toEqual(['ally-1'])
    battle.advance(0.05)
    expect(damage(battle, atExpiry.id).at(-1)?.time).toBe(7)
    expect(marks(battle)).toEqual([])
    expect(removals(battle)).toMatchObject([{ detail: 'expired', time: 7, focusMark: { responders: ['ally-1'] } }])
    cast(battle)
    expect(marks(battle)[0]).toMatchObject({ responders: [], expiresAt: 14 })
  })

  it('removes a surviving mark when the battle ends', () => {
    const battle = fight([nora(), foe()], [], { timeLimit: 1 })
    cast(battle)
    expect(battle.run().outcome).toBe('timeout')
    expect(marks(battle)).toEqual([])
    expect(removals(battle)).toMatchObject([{ detail: 'finish' }])
  })

  it('clears the mark when the caster dies, even with another ally in battle', () => {
    const killer = action('kill-nora', [hit({ flat: 9999, damageType: 'true' })], { rule: 'farthest' })
    const battle = fight([nora(), ally(2), foe({ triggers: [{ skill: killer.id, when: { at: 1 } }] })], [killer])
    cast(battle)
    battle.advance(1)
    expect(get(battle).alive).toBe(false)
    expect(battle.result).toBeUndefined()
    expect(marks(battle)).toEqual([])
    expect(removals(battle)).toMatchObject([{ detail: 'source-death' }])
  })
})

describe('Nora responses and fourth call', () => {
  it('deduplicates segments, accepts a real line hit, and consumes the mark before one passive shot', () => {
    const multi = action('nora-test-three-segments', [hit({ hits: 3, interval: 0.1 })], { rule: 'farthest' })
    const line = action('nora-test-line', [hit()], { area: { shape: 'lane' } })
    const aimed = action('nora-test-aimed', [hit()], { rule: 'farthest' })
    const back = unit('back', 'enemy', { lane: 1, depth: 2 })
    const battle = fight([nora(), ally(1, multi), ally(2, line), ally(3, aimed), ally(4, aimed), foe(), back], [multi, line, aimed])
    cast(battle)
    cast(battle, 'ally-1')
    battle.advance(0.2)
    expect(damage(battle, multi.id)).toHaveLength(3)
    expect(marks(battle)[0].responders).toEqual(['ally-1'])

    cast(battle, 'ally-2')
    expect(damage(battle, line.id).map(event => event.targetId)).toEqual(['foe', 'back'])
    expect(marks(battle)[0].responders).toEqual(['ally-1', 'ally-2'])
    const actor = get(battle)
    actor.attributes.attack = 85
    actor.attributes.critRate = 1
    actor.attributes.normalDamageBonus = 0.8
    actor.attributes.skillDamageBonus = 0.8
    const energy = actor.energy
    cast(battle, 'ally-3')
    expect(actor.energy).toBe(energy)
    expect(marks(battle)).toEqual([])
    const [impact] = damage(battle, aimed.id)
    const third = battle.events.find(event => event.type === 'focusMarkResponded' && event.responderId === 'ally-3')!
    const [removed] = removals(battle)
    const [follow] = followUps(battle)
    const [extra] = damage(battle, fourthCall)
    expect(impact.seq).toBeLessThan(third.seq)
    expect(third.seq).toBeLessThan(removed.seq)
    expect(removed).toMatchObject({ detail: 'consumed', focusMark: { responders: ['ally-1', 'ally-2', 'ally-3'] } })
    expect(removed.seq).toBeLessThan(follow.seq)
    expect(follow.seq).toBeLessThan(extra.seq)
    expect(extra).toMatchObject({ sourceId: 'nora', targetId: 'back', effectSource: 'passive', critical: false })
    expect(extra.amount).toBeCloseTo(93.5, 12)
    expect(extra.calculation?.critChance).toBe(0)
    expect(battle.events.some(event => event.skillId === fourthCall && (event.type === 'attackBefore' || event.type === 'skillBefore'))).toBe(false)
    cast(battle, 'ally-4')
    expect(damage(battle, fourthCall)).toHaveLength(1)
  })

  it('allows four real hits in one fixed step, treating only the first three as responses', () => {
    const normal = action('nora-test-normal', [hit()], { type: 'attack' })
    const teammates = [1, 2, 3, 4].map(index => ally(index, respond, { attack: normal.id, stats: { attackSpeed: 1 } }))
    const battle = fight([nora(farCall, undefined, undefined, { attackSpeed: 1 }), ...teammates, foe()], [normal])
    cast(battle)
    battle.advance(1)
    expect(damage(battle, strike)[0].amount).toBe(62)
    expect(damage(battle, normal.id)).toHaveLength(4)
    expect(battle.events.filter(event => event.type === 'focusMarkResponded').map(event => event.responderId))
      .toEqual(['ally-1', 'ally-2', 'ally-3'])
    expect(followUps(battle)).toMatchObject([{ time: 1 }])
    expect(damage(battle, fourthCall)[0].amount).toBeCloseTo(68.2, 12)
    expect(marks(battle)).toEqual([])
  })

  it('accepts marks and responses on fully absorbed hits, then consumes the mark even when the shot is absorbed', () => {
    const shielded = foe({ passives: [opener([{ type: 'shield', flat: 1000 }])] })
    const battle = fight([nora(), ally(1), ally(2), ally(3), shielded])
    cast(battle)
    expect(damage(battle, farCall)[0].amount).toBe(0)
    expect(damage(battle, farCall)[0].calculation?.absorbed).toBeCloseTo(111.6, 12)
    expect(marks(battle)).toHaveLength(1)
    for (const index of [1, 2, 3]) cast(battle, 'ally-' + index)
    expect(damage(battle, respond.id).map(event => event.amount)).toEqual([0, 0, 0])
    const [extra] = damage(battle, fourthCall)
    expect(extra.amount).toBe(0)
    expect(extra.calculation?.absorbed).toBeCloseTo(68.2, 12)
    expect(marks(battle)).toEqual([])
  })

  it('keeps the mark consumed when the target is immune to the follow-up', () => {
    const magic = action('nora-test-magic', [hit({ damageType: 'magic' })])
    const battle = fight([nora(), ally(1, magic), ally(2, magic), ally(3, magic), foe()], [magic])
    cast(battle)
    get(battle, 'foe').damageImmunities = ['physical']
    for (const index of [1, 2, 3]) cast(battle, 'ally-' + index)
    expect(followUps(battle)).toHaveLength(1)
    expect(battle.events).toContainEqual(expect.objectContaining({
      type: 'damageAvoided', skillId: fourthCall, calculation: expect.objectContaining({ outcome: 'immune' }),
    }))
    expect(marks(battle)).toEqual([])
  })

  it('drops the mark when the third responder kills the target without redirecting a shot', () => {
    const decoy = unit('decoy', 'enemy', { lane: 0, depth: 0 })
    const front = action('nora-test-last-hit', [hit()], { rule: 'nearest' })
    const battle = fight([nora(bridgeShot), ally(1, front), ally(2, front), ally(3, front), foe(), decoy], [front])
    const aimed = (id: string) => {
      const actor = get(battle, id)
      actor.energy = actor.energyCap
      expect(battle.cast(id, middle)).toBe(true)
    }
    cast(battle)
    aimed('ally-1')
    aimed('ally-2')
    expect(marks(battle)[0].responders).toEqual(['ally-1', 'ally-2'])
    get(battle, 'foe').hp = 10
    aimed('ally-3')
    expect(get(battle, 'foe').alive).toBe(false)
    expect(get(battle, 'decoy').hp).toBe(2500)
    expect(followUps(battle)).toHaveLength(0)
    expect(marks(battle)).toEqual([])
    expect(battle.events.filter(event => event.type === 'focusMarkResponded').map(event => event.responderId))
      .toEqual(['ally-1', 'ally-2', 'ally-3'])
    expect(removals(battle)).toMatchObject([{ detail: 'target-death', focusMark: { responders: ['ally-1', 'ally-2', 'ally-3'] } }])
  })

  it('does not remove existing responses when a contributor later dies', () => {
    const killer = action('kill-responding-ally', [hit({ flat: 9999, damageType: 'true' })], { rule: 'farthest' })
    const battle = fight([nora(farCall, { lane: 1, depth: 1 }), ally(1, respond, { cell: { lane: 1, depth: 2 } }),
      ally(2), ally(3), foe({ triggers: [{ skill: killer.id, when: { at: 1 } }] })], [killer])
    cast(battle)
    cast(battle, 'ally-1')
    battle.advance(1)
    expect(get(battle, 'ally-1').alive).toBe(false)
    expect(marks(battle)[0].responders).toEqual(['ally-1'])
    cast(battle, 'ally-2')
    cast(battle, 'ally-3')
    expect(followUps(battle)).toHaveLength(1)
  })

  it('ignores scheduled actions, independent units, and passive and equipment damage sources', () => {
    const incidentalSources: DamageSource[] = ['reflect', 'periodic', 'passive', 'weapon', 'accessory', 'set']
    const incidental = action('nora-test-incidental', incidentalSources.map(source => hit({ source })))
    const scheduled = action('nora-test-scheduled')
    const battle = fight([nora(farCall, undefined, undefined, { attackSpeed: 1 }),
      ally(1, incidental), ally(2, respond, { countsAsPartyMember: false }),
      ally(3, respond, { triggers: [{ skill: scheduled.id, when: { at: 0.5 } }] }), foe()], [incidental, scheduled])
    cast(battle)
    cast(battle, 'ally-1')
    cast(battle, 'ally-2')
    battle.advance(1)
    expect(damage(battle, incidental.id)).toHaveLength(incidentalSources.length)
    expect(damage(battle, scheduled.id)).toHaveLength(1)
    expect(damage(battle, strike)).toHaveLength(1)
    expect(marks(battle)[0].responders).toEqual([])
    cast(battle, 'ally-3')
    expect(marks(battle)[0].responders).toEqual(['ally-3'])
  })

  it('does not count shield sharing damage as a hit on the marked unit', () => {
    const share = 'nora-test-share'
    const targets = [
      foe({ passives: [opener([{ type: 'status', status: share, guaranteed: true }])] }),
      unit('rear', 'enemy', { lane: 1, depth: 2 }),
    ]
    const battle = fight([nora(), ally(2), ...targets], [], {
      statuses: { ...statuses, [share]: { id: share, name: '分担', duration: 10, share: { fraction: 0.5, recipient: 'nearestAlly' } } },
    })
    cast(battle)
    cast(battle, 'ally-2')
    expect(damage(battle, respond.id).map(event => [event.targetId, event.amount])).toEqual([['foe', 5], ['rear', 5]])
    expect(marks(battle)[0].responders).toEqual([])
  })

  it.each(['dodge', 'immune'] as const)('does not count a responder whose direct attack runs into %s', (outcome) => {
    const vulnerableAttack = action('nora-test-dodgeable', [hit({ canDodge: true })])
    const battle = fight([nora(), ally(1, vulnerableAttack), foe()], [vulnerableAttack])
    cast(battle)
    if (outcome === 'dodge') get(battle, 'foe').attributes.dodgeRate = 1
    else get(battle, 'foe').damageImmunities = ['physical']
    cast(battle, 'ally-1')
    expect(marks(battle)[0].responders).toEqual([])
    expect(damage(battle, vulnerableAttack.id)).toHaveLength(0)
    expect(battle.events).toContainEqual(expect.objectContaining({ type: 'damageAvoided', skillId: vulnerableAttack.id }))
  })

  it('prevents one caster’s passive fourth call from completing another caster’s mark', () => {
    const second = nora(farCall, partyCells[1], 'second-nora')
    const battle = fight([nora(), second, ally(2), ally(3), ally(4), foe()])
    cast(battle, 'second-nora')
    cast(battle)
    cast(battle, 'ally-2')
    cast(battle, 'ally-3')
    expect(damage(battle, fourthCall)).toMatchObject([{ sourceId: 'second-nora' }])
    expect(marks(battle)).toMatchObject([{ sourceId: 'nora', responders: ['ally-2', 'ally-3'] }])
    cast(battle, 'ally-4')
    expect(damage(battle, fourthCall)).toMatchObject([{ sourceId: 'second-nora' }, { sourceId: 'nora' }])
    expect(marks(battle)).toEqual([])
  })

  it('delivers the same ordered mark events and combat outcome under framed and unrendered simulation', () => {
    const normal = action('nora-test-parity-normal', [hit()], { type: 'attack' })
    const make = () => fight([
      nora(),
      ...[1, 2, 3].map(index => ally(index, respond, { attack: normal.id, stats: { attackSpeed: 1 } })),
      foe({ stats: { maxHp: 175 } }),
    ], [normal], { autoSkills: true })
    const direct = make()
    const framed = make()
    const result = direct.run()
    while (!framed.result) framed.advance(1 / 144)
    expect(framed.result).toEqual(result)
    expect(framed.events).toEqual(direct.events)
    expect(damage(direct, fourthCall)[0].amount).toBeCloseTo(33.4, 12)
    expect(damage(direct, fourthCall)[0].calculation?.overkill).toBeCloseTo(34.8, 12)
    expect(marks(framed)).toEqual([])
  })
})
