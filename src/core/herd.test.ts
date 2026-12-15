import { describe, expect, it } from 'vitest'
import { characters } from '../content/characters'
import { skills, statuses } from '../content/skills'
import { COMBAT_RULES } from './attributes'
import { Battle } from './battle'
import type { BaseStats, BattleConfig, BattleEvent, BattleTrigger, BattleUnitConfig, Cell, Effect, PassiveDefinition, SkillDefinition, StatusDefinition, Team } from './types'

const stepAcross = 'herd-step-across'
const sealBridge = 'herd-seal-bridge'
const probe = 'herd-probe'
const posture = 'herd-posture'
const braced = 'herd-braced-spear'
const front: Cell = { lane: 1, depth: 0 }
const idle: SkillDefinition = {
  id: 'herd-test-idle', name: '待机', description: '', icon: 'attack', type: 'attack', target: 'self', rule: 'self', effects: [],
}

type UnitOptions = Omit<Partial<BattleUnitConfig>, 'stats'> & { stats?: Partial<BaseStats> }

function unit(id: string, team: Team, cell: Cell, { stats, ...options }: UnitOptions = {}): BattleUnitConfig {
  return {
    id, name: id, team, cell, sprite: id, attack: idle.id,
    stats: { maxHp: 2000, attack: 0, defense: 0, resistance: 0, attackSpeed: 0.05, critRate: 0, ...stats },
    ...options,
  }
}

function herd(skill = stepAcross, cell: Cell = front, { stats, ...options }: UnitOptions = {}) {
  const character = characters.herd
  return unit('herd', 'ally', cell, {
    attack: character.attack, skill, passives: character.passives,
    stats: { ...character.stats, attackSpeed: 0.05, critRate: 0, blockRate: 0, initialEnergy: skills[skill].energy, ...stats }, ...options,
  })
}

function hit(overrides: Partial<Extract<Effect, { type: 'damage' }>> = {}): Extract<Effect, { type: 'damage' }> {
  return { type: 'damage', damageType: 'physical', flat: 300, scale: 0, canCrit: false, ...overrides }
}

function action(id: string, effects: Effect[], overrides: Partial<SkillDefinition> = {}): SkillDefinition {
  return { ...idle, id, name: id, type: 'active', target: 'enemy', rule: 'sameLaneFront', effects, ...overrides }
}

const pierce = (id: string, damage = hit(), extra: Effect[] = [], options: Partial<SkillDefinition> = {}) => action(id, [
  { ...damage, falloff: { mode: 'list', values: [1, 0.4, 0.2] } }, ...extra,
], { area: { shape: 'lane' }, interceptable: true, ...options })
const at = (skill: SkillDefinition, time: number): BattleTrigger => ({ skill: skill.id, when: { at: time } })
const marks = (effects: Effect[]): PassiveDefinition => ({
  id: 'herd-test-start', name: '起始测试效果', description: '', reactions: [{ event: 'start', target: 'self', effects }],
})
const onHerd = (effects: Effect[]): PassiveDefinition[] => [...characters.herd.passives, marks(effects)]

function fight(units: BattleUnitConfig[], extraSkills: SkillDefinition[] = [], extraStatuses: StatusDefinition[] = [], overrides: Partial<BattleConfig> = {}) {
  return new Battle({
    units, timeLimit: 22, seed: 49, autoSkills: false,
    skills: { ...skills, [idle.id]: idle, ...Object.fromEntries(extraSkills.map(skill => [skill.id, skill])) },
    statuses: { ...statuses, ...Object.fromEntries(extraStatuses.map(status => [status.id, status])) },
    energyRules: { natural: { amount: 0 }, attack: { amount: 0 }, hit: { amount: 0 } }, ...overrides,
  })
}

const actor = (battle: Battle, id = 'herd') => battle.units.find(unit => unit.id === id)!
const layers = (battle: Battle, id = 'herd', status = posture) => actor(battle, id).statuses.find(entry => entry.id === status)?.layers ?? 0
const events = (battle: Battle, type: BattleEvent['type'], skill: string) => battle.events.filter(event => event.type === type && event.skillId === skill)

describe('Herd cross-lane interception', () => {
  it('keeps the telegraphed line and falloff, transfers the first hit and its status, and rolls the new target’s defense', () => {
    const attached: StatusDefinition = { id: 'herd-test-attachment', name: '贯穿附带状态', duration: 3 }
    const sweep = pierce('herd-test-sweep', hit(), [{ type: 'status', status: attached.id, guaranteed: true }], { telegraph: 1 })
    const lineup = [0, 1, 2].map(depth => unit(`ally-${depth}`, 'ally', { lane: 2, depth: depth as Cell['depth'] }, {
      stats: { defense: depth ? 0 : 300 },
    }))
    const battle = fight([
      herd(stepAcross, front, { stats: { defense: COMBAT_RULES.defenseScale } }), ...lineup,
      unit('boss', 'enemy', { lane: 2, depth: 0 }, { triggers: [at(sweep, 0.5), at(sweep, 1.8)] }),
    ], [sweep], [attached])

    battle.advance(0.5)
    const [warning] = battle.getTelegraphs()
    expect(warning.targetId).toBe('ally-0')
    expect(battle.cast('herd')).toBe(true)
    battle.advance(1)
    expect(events(battle, 'skillBefore', sweep.id)).toMatchObject([{ targetId: 'ally-0', area: warning.area }])
    expect(events(battle, 'intercept', sweep.id)).toMatchObject([{
      sourceId: 'herd', targetId: 'ally-0', interception: { originalTargetId: 'ally-0', attackerId: 'boss', spentPosture: 0 },
    }])
    expect(events(battle, 'damage', sweep.id)).toMatchObject([
      { targetId: 'herd', amount: 150, calculation: { base: 300, defense: COMBAT_RULES.defenseScale, falloff: 1 } },
      { targetId: 'ally-1', amount: 120, calculation: { falloff: 0.4 } },
      { targetId: 'ally-2', amount: 60, calculation: { falloff: 0.2 } },
    ])
    expect(actor(battle, 'ally-0').hp).toBe(2000)
    expect(layers(battle, 'ally-0', attached.id)).toBe(0)
    expect(layers(battle, 'herd', attached.id)).toBe(1)
    expect(layers(battle, 'ally-1', attached.id)).toBe(1)
    expect(layers(battle)).toBe(1)
    expect(layers(battle, 'herd', braced)).toBe(0)

    battle.advance(1.3)
    expect(events(battle, 'intercept', sweep.id)).toHaveLength(1)
    expect(events(battle, 'damage', sweep.id).slice(3).map(event => event.targetId)).toEqual(['ally-0', 'ally-1', 'ally-2'])
  })

  it('spends one old posture before a magic block and shield absorption, then earns one for the next attack', () => {
    const sweep = pierce('herd-test-shield-pierce', hit({ damageType: 'magic' }))
    const guarded = onHerd([{ type: 'status', status: posture, layers: 1, guaranteed: true }, { type: 'shield', flat: 200 }])
    const battle = fight([
      herd(stepAcross, front, { passives: guarded, stats: { defense: 400, resistance: COMBAT_RULES.defenseScale, blockRate: 1, blockStrength: 0.3 } }),
      unit('frontliner', 'ally', { lane: 2, depth: 0 }),
      unit('boss', 'enemy', { lane: 2, depth: 0 }, { triggers: [at(sweep, 0.5)] }),
    ], [sweep])
    expect(battle.cast('herd')).toBe(true)
    battle.advance(0.5)
    expect(events(battle, 'intercept', sweep.id)).toMatchObject([{ interception: { spentPosture: 1 } }])
    expect(events(battle, 'damage', sweep.id)).toMatchObject([{
      targetId: 'herd', amount: 0,
      calculation: { defense: COMBAT_RULES.defenseScale, blocked: true, absorbed: expect.closeTo(84, 8) },
    }])
    expect(actor(battle).hp).toBe(810)
    expect(actor(battle).shield).toBeCloseTo(116, 8)
    expect(layers(battle)).toBe(1)
    const postureTrace = battle.events.filter(event => event.time === 0.5 && event.statusId === posture)
    expect(postureTrace.map(event => event.type)).toEqual(['statusRemoved', 'statusAdded'])
  })

  it('uses Herd’s dodge on the redirected segment and skips the missed hit’s attached status', () => {
    const attached: StatusDefinition = { id: 'herd-test-dodge-attachment', name: '破空印记', duration: 3 }
    const sweep = pierce('herd-test-dodged-pierce', hit({ canDodge: true }), [{ type: 'status', status: attached.id, guaranteed: true }])
    const battle = fight([
      herd(stepAcross, front, { stats: { dodgeRate: 1 }, passives: onHerd([{ type: 'status', status: posture, guaranteed: true }]) }),
      unit('frontliner', 'ally', { lane: 2, depth: 0 }),
      unit('boss', 'enemy', { lane: 2, depth: 0 }, { triggers: [at(sweep, 0.5)] }),
    ], [sweep], [attached])
    expect(battle.cast('herd')).toBe(true)
    battle.advance(0.5)
    expect(events(battle, 'intercept', sweep.id)).toHaveLength(1)
    expect(events(battle, 'damage', sweep.id)).toHaveLength(0)
    expect(events(battle, 'damageAvoided', sweep.id)).toMatchObject([{ targetId: 'herd', calculation: { outcome: 'dodged' } }])
    expect(layers(battle, 'frontliner', attached.id)).toBe(0)
    expect(layers(battle, 'herd', attached.id)).toBe(0)
    expect(layers(battle)).toBe(0)
    expect(layers(battle, 'herd', braced)).toBe(0)
  })

  it.each([0, 1, 2] as const)('lets an edge guard intercept a neighboring first target at depth %i', depth => {
    const sweep = pierce('herd-test-gapped-lane', hit({ canDodge: true }))
    const battle = fight([
      herd(stepAcross, { lane: 0, depth: 0 }),
      unit('protected', 'ally', { lane: 1, depth }, { stats: { dodgeRate: 1 } }),
      unit('boss', 'enemy', { lane: 1, depth: 0 }, { triggers: [at(sweep, 0.5)] }),
    ], [sweep])
    expect(battle.cast('herd')).toBe(true)
    battle.advance(0.5)
    expect(events(battle, 'intercept', sweep.id)).toMatchObject([{ targetId: 'protected' }])
    expect(events(battle, 'damageAvoided', sweep.id)).toEqual([])
    expect(events(battle, 'damage', sweep.id)).toMatchObject([{ targetId: 'herd', calculation: { falloff: 1, dodgeChance: 0 } }])
  })

  it.each([
    ['opposite edge', { lane: 0, depth: 0 }, 2, 0.5, true],
    ['own lane', front, 1, 0.5, true],
    ['expired stance', front, 2, 4, true],
    ['untagged lane damage', front, 2, 0.5, false],
  ] as const)('does not intercept %s', (_, cell, lane, time, tagged) => {
    const sweep = pierce('herd-test-unintercepted', hit(), [], { interceptable: tagged })
    const battle = fight([
      herd(stepAcross, cell, { passives: onHerd([{ type: 'status', status: posture, guaranteed: true }]) }),
      unit('first', 'ally', { lane, depth: 1 }),
      unit('boss', 'enemy', { lane, depth: 0 }, { triggers: [at(sweep, time)] }),
    ], [sweep])
    expect(battle.cast('herd')).toBe(true)
    battle.advance(time)
    expect(events(battle, 'intercept', sweep.id)).toHaveLength(0)
    expect(events(battle, 'damage', sweep.id).map(event => event.targetId)).toEqual(cell.lane === lane ? ['herd', 'first'] : ['first'])
    expect(layers(battle, 'herd', braced)).toBe(time >= 4 ? 0 : 1)
    expect(layers(battle)).toBe(cell.lane === lane ? 2 : 1)
    expect(actor(battle).energy).toBe(0)
  })

  it('never changes the first target of an unmarked single attack or a transverse volley', () => {
    const shot = action('herd-test-single', [hit()])
    const volley = action('herd-test-transverse', [hit()], { area: { shape: 'depth' } })
    const battle = fight([
      herd(),
      unit('side', 'ally', { lane: 2, depth: 0 }),
      unit('boss', 'enemy', { lane: 2, depth: 0 }, { triggers: [at(shot, 0.5), at(volley, 1)] }),
    ], [shot, volley])
    expect(battle.cast('herd')).toBe(true)
    battle.advance(1)
    expect(events(battle, 'intercept', shot.id)).toEqual([])
    expect(events(battle, 'intercept', volley.id)).toEqual([])
    expect(events(battle, 'damage', shot.id)).toMatchObject([{ targetId: 'side' }])
    expect(events(battle, 'damage', volley.id).map(event => event.targetId)).toEqual(['side', 'herd'])
    expect(layers(battle, 'herd', braced)).toBe(1)
  })
})

describe('Herd posture and Bridge Seal', () => {
  it('counts the first effective direct segment of each action only, caps at two, and removes posture at the end', () => {
    const mixed = action('herd-test-posture-action', [
      hit({ damageType: 'magic', flat: 10 }), hit({ flat: 10, hits: 3, interval: 0.2 }),
    ])
    const battle = fight([
      herd(sealBridge, front, { damageImmunities: ['magic'], passives: onHerd([{ type: 'shield', flat: 200 }]) }),
      unit('boss', 'enemy', front, { triggers: [at(mixed, 0.5), at(mixed, 2), at(mixed, 3)] }),
    ], [mixed])
    battle.advance(0.95)
    expect(events(battle, 'damageAvoided', mixed.id)).toMatchObject([{ calculation: { outcome: 'immune' } }])
    expect(events(battle, 'damage', mixed.id)).toHaveLength(3)
    expect(layers(battle)).toBe(1)
    battle.advance(2.5)
    expect(layers(battle)).toBe(2)
    expect(actor(battle).hp).toBe(810)
    expect(battle.run().outcome).toBe('timeout')
    expect(layers(battle)).toBe(0)
  })

  it('ignores ordinary attacks, periodic damage, and redirected damage received through an ally’s share', () => {
    const aura: StatusDefinition = { id: 'herd-test-share', name: '分担', duration: 6, share: { fraction: 0.5, recipient: 'nearestAlly' } }
    const poison: StatusDefinition = { id: 'herd-test-poison', name: '毒', duration: 3, period: { every: 0.2, effects: [hit({ flat: 10 })] } }
    const applyPoison = action('herd-test-apply-periodic', [{ type: 'status', status: poison.id, guaranteed: true }])
    const normal = { ...action('herd-test-normal', [hit({ flat: 5 })]), type: 'attack' } satisfies SkillDefinition
    const direct = action('herd-test-share-direct', [hit({ flat: 20 })])
    const battle = fight([
      herd(),
      unit('side', 'ally', { lane: 2, depth: 0 }, { passives: [marks([{ type: 'status', status: aura.id, guaranteed: true }])] }),
      unit('boss', 'enemy', front, { attack: normal.id, stats: { attackSpeed: 2 }, triggers: [at(applyPoison, 0.2)] }),
      unit('side-boss', 'enemy', { lane: 2, depth: 0 }, { triggers: [at(direct, 0.75)] }),
    ], [applyPoison, normal, direct], [aura, poison])
    battle.advance(1)
    const sources = battle.events.filter(event => event.targetId === 'herd' && event.type === 'damage').map(event => event.skillId)
    expect(sources).toEqual(expect.arrayContaining([normal.id, poison.id, direct.id]))
    expect(layers(battle)).toBe(0)
  })

  it('ignores an effective direct hit while Herd is behind the front line', () => {
    const strike = action('herd-test-offfront-hit', [hit({ flat: 40 })])
    const battle = fight([
      herd(stepAcross, { lane: 1, depth: 1 }),
      unit('boss', 'enemy', front, { triggers: [at(strike, 0.5)] }),
    ], [strike])
    battle.advance(0.5)
    expect(events(battle, 'damage', strike.id)).toMatchObject([{ targetId: 'herd' }])
    expect(layers(battle)).toBe(0)
    expect(battle.cast('herd')).toBe(false)
    expect(actor(battle).energy).toBe(42)
  })

  it.each([
    [0, 73.5, 82.8],
    [1, 88.2, 99],
    [2, 102.9, 115.2],
  ])('uses the authored Bridge Seal damage and shield at %i posture', (count, damage, shield) => {
    const battle = fight([
      herd(sealBridge, front, count ? { passives: onHerd([{ type: 'status', status: posture, layers: count, guaranteed: true }]) } : {}),
      unit('other', 'enemy', { lane: 2, depth: 0 }),
      unit('nearest-in-lane', 'enemy', { lane: 1, depth: 1 }),
      unit('rear-in-lane', 'enemy', { lane: 1, depth: 2 }),
    ])
    expect(battle.cast('herd')).toBe(true)
    expect(events(battle, 'skillBefore', sealBridge)).toMatchObject([{ targetId: 'nearest-in-lane', spentStatusLayers: count }])
    expect(events(battle, 'damage', sealBridge)).toMatchObject([{ targetId: 'nearest-in-lane', amount: expect.closeTo(damage, 7) }])
    expect(events(battle, 'shield', sealBridge)).toMatchObject([{ targetId: 'herd', amount: expect.closeTo(shield, 7) }])
    expect(layers(battle)).toBe(0)
    expect(actor(battle).energy).toBe(0)
    battle.advance(3.95)
    expect(actor(battle).shield).toBeCloseTo(shield, 7)
    battle.advance(0.05)
    expect(actor(battle).shield).toBe(0)
  })

  it('does not spend when Bridge Seal has no live same-lane target', () => {
    const battle = fight([
      herd(sealBridge, front, { passives: onHerd([{ type: 'status', status: posture, layers: 2, guaranteed: true }]) }),
      unit('other', 'enemy', { lane: 2, depth: 0 }),
    ])
    expect(battle.cast('herd')).toBe(false)
    expect(actor(battle).energy).toBe(40)
    expect(layers(battle)).toBe(2)
  })

  it('gives the self shield even when the damage kills its target and spends zero posture automatically', () => {
    const battle = fight([
      herd(sealBridge),
      unit('enemy', 'enemy', front, { stats: { maxHp: 5 } }),
    ], [], [], { autoSkills: true })
    battle.advance(COMBAT_RULES.tickSeconds)
    expect(events(battle, 'skillBefore', sealBridge)).toMatchObject([{ spentStatusLayers: 0 }])
    expect(actor(battle, 'enemy').alive).toBe(false)
    expect(actor(battle).shield).toBeCloseTo(82.8, 8)
  })

  it('uses the authored physical Probe without changing posture', () => {
    const battle = fight([
      herd(stepAcross, front, { stats: { attackSpeed: 1 } }),
      unit('other', 'enemy', { lane: 0, depth: 0 }),
      unit('same-lane', 'enemy', { lane: 1, depth: 2 }),
    ])
    battle.advance(1)
    expect(events(battle, 'damage', probe)).toMatchObject([{ targetId: 'same-lane', amount: 49, calculation: { damageType: 'physical' } }])
    actor(battle, 'same-lane').alive = false
    battle.advance(1)
    expect(events(battle, 'damage', probe).at(-1)).toMatchObject({ targetId: 'other', amount: 49 })
    expect(layers(battle)).toBe(0)
  })
})

describe('Herd automatic bracing', () => {
  it.each([
    ['has both requirements', true, true],
    ['has no qualifying hostile skill', false, true],
    ['has no adjacent ally', true, false],
  ] as const)('spends energy only when it %s', (_, tagged, adjacent) => {
    const sweep = pierce('herd-test-auto-pierce', hit(), [], { interceptable: tagged, telegraph: 1 })
    const battle = fight([
      herd(),
      unit('side', 'ally', { lane: adjacent ? 2 : 1, depth: 1 }),
      unit('boss', 'enemy', { lane: 2, depth: 0 }, { triggers: [at(sweep, 8)] }),
    ], [sweep], [], { autoSkills: true })
    battle.advance(COMBAT_RULES.tickSeconds)
    expect(battle.getTelegraphs()).toEqual([])
    expect(events(battle, 'skillBefore', stepAcross)).toHaveLength(tagged && adjacent ? 1 : 0)
    expect(actor(battle).energy).toBe(tagged && adjacent ? 0 : 42)
    if (!(tagged && adjacent)) expect(battle.cast('herd')).toBe(true)
  })
})
