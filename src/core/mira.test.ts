import { describe, expect, it } from 'vitest'
import { characters } from '../content/characters'
import { skills, statuses } from '../content/skills'
import { Battle } from './battle'
import type { BaseStats, BattleUnitConfig, Cell, DamageSource, PassiveDefinition, SkillDefinition, Team } from './types'

const strike = 'mira-test-wind'
const gorgeArrow = 'mira-gorge-arrow'
const bankEcho = 'mira-bank-echo'
const idle: SkillDefinition = {
  id: 'mira-fixture-idle', name: '待机', description: '', icon: 'attack', type: 'attack', target: 'self', rule: 'self', effects: [],
}

type UnitOptions = Omit<Partial<BattleUnitConfig>, 'stats'> & { stats?: Partial<BaseStats> }

function unit(id: string, team: Team, lane: Cell['lane'], depth: Cell['depth'], { stats, ...options }: UnitOptions = {}): BattleUnitConfig {
  return {
    id, name: id, team, cell: { lane, depth }, sprite: id, attack: idle.id,
    stats: { maxHp: 2000, attack: 0, defense: 0, attackSpeed: 0.05, critRate: 0, ...stats },
    ...options,
  }
}

function mira(skill = gorgeArrow, lane: Cell['lane'] = 1, depth: Cell['depth'] = 1, { stats, ...options }: UnitOptions = {}) {
  const character = characters.mira
  return unit('mira', 'ally', lane, depth, {
    attack: character.attack, skill, passives: character.passives,
    stats: { ...character.stats, critRate: 0, initialEnergy: skills[skill].energy, ...stats },
    ...options,
  })
}

function fight(units: BattleUnitConfig[], extraSkills: SkillDefinition[] = []) {
  return new Battle({
    units, autoSkills: false, timeLimit: 20, seed: 27, statuses,
    skills: { ...skills, [idle.id]: idle, ...Object.fromEntries(extraSkills.map(skill => [skill.id, skill])) },
    energyRules: { natural: { amount: 0 }, hit: { amount: 0 }, attack: { amount: 0 } },
  })
}

const upper = () => unit('upper', 'enemy', 0, 0)
const lower = () => unit('lower', 'enemy', 2, 0)
const middle = () => unit('middle', 'enemy', 1, 0)
const hits = (battle: Battle, skillId: string) => battle.events.filter(event => event.type === 'damage' && event.skillId === skillId)
const actor = (battle: Battle, id = 'mira') => battle.units.find(unit => unit.id === id)!

function killSelfOnFirstImpact(id: string): PassiveDefinition {
  return {
    id, name: id, description: '',
    reactions: [{ event: 'damage', when: 'any', match: { source: 'skill' }, limit: 1, target: 'self',
      effects: [{ type: 'damage', flat: 5000, scale: 0, damageType: 'true', canCrit: false }] }],
  }
}

describe('Mira clear lane action snapshot', () => {
  it.each([
    [0, undefined, false], [1, undefined, true], [1, 0, false], [1, 2, true],
    [2, undefined, true], [2, 0, false], [2, 1, false],
  ] as const)('uses only living same-lane cells ahead from depth %i with ally at %s', (depth, teammate, boosted) => {
    const battle = fight([
      mira(gorgeArrow, 1, depth), unit('off-lane', 'ally', 0, 0),
      ...(teammate === undefined ? [] : [unit('same-lane', 'ally', 1, teammate)]), middle(),
    ])
    battle.advance(1.05)
    expect(battle.cast('mira')).toBe(true)
    const [normal] = hits(battle, strike)
    const [skill] = hits(battle, gorgeArrow)
    expect(normal).toMatchObject({ amount: expect.closeTo(boosted ? 76.8 : 64, 8), calculation: { base: 64 } })
    expect(skill).toMatchObject({ amount: expect.closeTo(boosted ? 168.96 : 140.8, 8), calculation: { base: expect.closeTo(140.8, 8) } })
    for (const event of [normal, skill]) expect(event.calculation?.conditionalDamageBonus).toBe(boosted ? 0.2 : undefined)
  })

  it('checks the complete footprint of a blocking ally', () => {
    const ally = unit('wide-ally', 'ally', 0, 0, { footprint: { lanes: 2, depths: 1 } })
    const battle = fight([mira(), ally, middle()])
    expect(battle.cast('mira')).toBe(true)
    expect(hits(battle, gorgeArrow)[0].amount).toBeCloseTo(140.8, 8)
  })

  it('retains the action-start condition across hits, then enables the bonus after the blocker dies', () => {
    const blocker = unit('blocker', 'ally', 1, 0, { passives: [killSelfOnFirstImpact('mira-fixture-blocker-recoil')] })
    const battle = fight([mira(bankEcho), blocker, upper(), lower()])
    expect(battle.cast('mira')).toBe(true)
    const firstCast = hits(battle, bankEcho)
    expect(firstCast.map(event => event.targetId)).toEqual(['upper', 'lower'])
    for (const event of firstCast) {
      expect(event.amount).toBeCloseTo(92.8, 8)
      expect(event.calculation?.conditionalDamageBonus).toBeUndefined()
    }
    const blockerDeath = battle.events.find(event => event.type === 'death' && event.targetId === blocker.id)!
    expect(blockerDeath.seq).toBeGreaterThan(firstCast[0].seq)
    expect(blockerDeath.seq).toBeLessThan(firstCast[1].seq)

    actor(battle).energy = 48
    expect(battle.cast('mira')).toBe(true)
    const secondCast = hits(battle, bankEcho).slice(2)
    for (const event of secondCast) expect(event.calculation?.conditionalDamageBonus).toBe(0.2)
    expect(secondCast.reduce((sum, event) => sum + event.amount!, 0)).toBeCloseTo(222.72, 8)
  })

  it('adds the lane bonus in the usual damage pool and excludes non-direct effects', () => {
    const additionalSources: DamageSource[] = ['accessory', 'weapon', 'set', 'periodic', 'reflect']
    const layeredArrow: SkillDefinition = {
      ...skills[gorgeArrow], effects: [...skills[gorgeArrow].effects, ...additionalSources.map(source => ({
        type: 'damage' as const, damageType: 'physical' as const, flat: 10, scale: 0, source, canCrit: false,
      }))],
    }
    const archer = mira(gorgeArrow, 1, 1, { stats: { damageBonus: 0.1, skillDamageBonus: 0.25, physicalDamageBonus: 0.3 } })
    const battle = fight([archer, middle()], [layeredArrow])
    expect(battle.cast('mira')).toBe(true)
    const [direct, ...additional] = hits(battle, gorgeArrow)
    expect(direct.calculation).toMatchObject({ conditionalDamageBonus: 0.2, damageMultiplier: expect.closeTo(1.85, 8), specialMultiplier: 1 })
    expect(direct.amount).toBeCloseTo(140.8 * 1.85, 8)
    expect(additional.map(event => event.calculation?.damageSource)).toEqual(additionalSources)
    for (const event of additional) {
      expect(event.calculation?.conditionalDamageBonus).toBeUndefined()
      expect(event.calculation?.damageMultiplier).toBeCloseTo(1.4, 8)
    }
  })
})

describe('Mira target selection', () => {
  it('aims both the basic attack and Gorge Arrow at the foremost same-lane enemy before using stable nearest fallback', () => {
    const front = unit('same-front', 'enemy', 1, 1)
    const rear = unit('same-rear', 'enemy', 1, 2)
    for (const sameLane of [true, false]) {
      const battle = fight([mira(), lower(), upper(), ...(sameLane ? [rear, front] : [])])
      battle.advance(1.05)
      expect(battle.cast('mira', { lane: 0, depth: 0 })).toBe(true)
      expect(hits(battle, strike)).toMatchObject([{ targetId: sameLane ? front.id : 'lower' }])
      expect(hits(battle, gorgeArrow)).toMatchObject([{ targetId: sameLane ? front.id : 'lower' }])
    }
  })

  it.each([[0, ['middle']], [1, ['upper', 'lower']], [2, ['middle']]] as const)(
    'chooses the actual adjacent lane fronts for caster lane %i', (lane, targetIds) => {
      const battle = fight([mira(bankEcho, lane), lower(), unit('lower-rear', 'enemy', 2, 2), middle(), upper()])
      expect(battle.cast('mira', { lane, depth: 0 })).toBe(true)
      const damage = hits(battle, bankEcho)
      expect(damage.map(event => event.targetId)).toEqual(targetIds)
      for (const event of damage) {
        expect(event.amount).toBeCloseTo(111.36, 8)
        expect(event.calculation).toMatchObject({ base: expect.closeTo(92.8, 8), conditionalDamageBonus: 0.2 })
      }
      expect(battle.events.find(event => event.type === 'skillBefore')?.area?.cells)
        .toEqual(targetIds.map(target => actor(battle, target).cell))
    })

  it('uses one adjacent target without padding the shot onto a same-lane foe', () => {
    const battle = fight([mira(bankEcho), middle(), unit('far-upper', 'enemy', 0, 2)])
    expect(battle.cast('mira')).toBe(true)
    expect(hits(battle, bankEcho)).toMatchObject([{ targetId: 'far-upper' }])
  })

  it('falls back to the foremost own-lane target only when no adjacent enemy lives', () => {
    const battle = fight([mira(bankEcho), lower(), upper(), unit('same-rear', 'enemy', 1, 2), middle()])
    for (const id of ['lower', 'upper']) {
      actor(battle, id).alive = false
      actor(battle, id).hp = 0
    }
    expect(battle.cast('mira')).toBe(true)
    expect(hits(battle, bankEcho)).toMatchObject([{ targetId: 'middle' }])
  })

  it('counts a boss across both adjacent lanes once, without replacing the duplicate with another enemy', () => {
    const boss = unit('boss', 'enemy', 0, 0, { footprint: { lanes: 3, depths: 1 } })
    const battle = fight([mira(bankEcho), unit('rear', 'enemy', 2, 1), boss])
    expect(battle.cast('mira')).toBe(true)
    expect(hits(battle, bankEcho)).toMatchObject([{ targetId: 'boss', amount: expect.closeTo(111.36, 8) }])
    expect(battle.events.find(event => event.type === 'skillBefore')?.area?.cells).toHaveLength(1)
  })

  it('resolves independent critical hits by target, using one shared clear-lane snapshot', () => {
    const resistant = unit('resistant', 'enemy', 0, 0, { stats: { critResistance: 1 } })
    const archer = mira(bankEcho, 1, 1, { stats: { critRate: 1 }, ignoreStatCaps: ['critRate'] })
    const battle = fight([archer, resistant, lower()])
    expect(battle.cast('mira')).toBe(true)
    expect(hits(battle, bankEcho)).toMatchObject([
      { targetId: 'resistant', critical: false, amount: expect.closeTo(111.36, 8), calculation: { conditionalDamageBonus: 0.2 } },
      { targetId: 'lower', critical: true, amount: expect.closeTo(167.04, 8), calculation: { conditionalDamageBonus: 0.2 } },
    ])
  })

  it('does not select a substitute if a locked second target dies during the first hit', () => {
    const doomed = unit('doomed', 'enemy', 2, 0, { passives: [killSelfOnFirstImpact('mira-fixture-foe-recoil')] })
    const battle = fight([mira(bankEcho), upper(), doomed, unit('same-side-rear', 'enemy', 2, 1)])
    expect(battle.cast('mira')).toBe(true)
    expect(battle.events.find(event => event.type === 'skillBefore')?.area?.cells).toEqual([upper().cell, doomed.cell])
    expect(hits(battle, bankEcho)).toMatchObject([{ targetId: 'upper' }])
    expect(actor(battle, 'doomed').alive).toBe(false)
  })

  it.each([gorgeArrow, bankEcho])('holds energy when %s has no legal target or cannot commit', skillId => {
    const stunned: PassiveDefinition = { id: 'mira-fixture-stun', name: '受控', description: '',
      reactions: [{ event: 'start', target: 'self', effects: [{ type: 'status', status: 'staggered', guaranteed: true }] }] }
    const make = (options: UnitOptions) => fight([mira(skillId, 1, 1, options), upper()])
    const unaffordable = make({ stats: { initialEnergy: skills[skillId].energy! - 0.01 } })
    const controlled = make({ passives: [...characters.mira.passives, stunned] })
    const noTarget = skillId === bankEcho ? fight([mira(skillId, 0), lower()]) : fight([mira(skillId)])
    for (const battle of [unaffordable, controlled, noTarget]) {
      const initial = actor(battle).energy
      expect(battle.cast('mira')).toBe(false)
      expect(actor(battle).energy).toBe(initial)
      expect(battle.events.some(event => event.type === 'skillBefore')).toBe(false)
    }
  })
})

describe('Mira ally interactions', () => {
  it.each([true, false])('reads ordinary target-specific armor shred when Sylvie shares Mira’s target: %s', sharesTarget => {
    const sylvie = characters.ranged
    const archer = unit('sylvie', 'ally', 0, 2, {
      attack: sylvie.attack, skill: 'marked-shot', passives: sylvie.passives,
      stats: { ...sylvie.stats, initialEnergy: skills['marked-shot'].energy },
    })
    const front = unit('front', 'enemy', 1, 0, { stats: { attack: sharesTarget ? 50 : 20, defense: 100, critResistance: 1 } })
    const rear = unit('rear', 'enemy', 1, 2, { stats: { attack: 40, defense: 100, critResistance: 1 } })
    const battle = fight([mira(), archer, front, rear])
    expect(battle.cast('sylvie')).toBe(true)
    const subject = actor(battle, sharesTarget ? 'front' : 'rear')
    const original = { ...subject.statuses.find(status => status.id === 'exposed')! }
    expect(original).toMatchObject({ layers: 1, expiresAt: 6, sourceId: 'sylvie' })
    battle.advance(1.05)
    expect(battle.cast('mira')).toBe(true)
    const [hit] = hits(battle, gorgeArrow)
    expect(hit).toMatchObject({ targetId: 'front', calculation: { defense: sharesTarget ? 86 : 100, conditionalDamageBonus: 0.2 } })
    expect(hit.amount).toBeCloseTo(168.96 * 100 / (sharesTarget ? 186 : 200), 8)
    expect(subject.statuses.find(status => status.id === 'exposed')).toEqual(original)
    expect(battle.events.filter(event => event.statusId === 'exposed' && event.sourceId === 'mira')).toEqual([])
  })

  it.each([['nora-bridge-shot', ['mira']], ['nora-far-call', []]] as const)(
    'responds to Nora only if %s actually marked the same target', (noraSkill, responders) => {
      const nora = characters.nora
      const marksman = unit('nora', 'ally', 1, 2, {
        attack: nora.attack, skill: noraSkill, passives: nora.passives,
        stats: { ...nora.stats, critRate: 0, initialEnergy: skills[noraSkill].energy },
      })
      const battle = fight([mira(), marksman, middle(), unit('rear', 'enemy', 1, 2)])
      expect(battle.cast('nora')).toBe(true)
      expect(battle.cast('mira')).toBe(true)
      expect(battle.getFocusMarks()).toMatchObject([{ responders }])
      expect(hits(battle, gorgeArrow)).toMatchObject([{ targetId: 'middle' }])
    })
})
