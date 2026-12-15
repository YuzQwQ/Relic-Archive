import { describe, expect, it } from 'vitest'
import { characters } from '../content/characters'
import { skills, statuses } from '../content/skills'
import { Battle } from './battle'
import type { BaseStats, BattleConfig, BattleUnitConfig, DamageSource, Effect, GridIndex, PassiveDefinition, SkillDefinition, Team } from './types'

const strike = 'marta-strike'
const openFurnace = 'marta-open-furnace'
const temper = 'marta-temper'
const idle: SkillDefinition = {
  id: 'marta-test-idle', name: '待机', description: '', icon: 'attack', type: 'attack', target: 'self', rule: 'self', effects: [],
}

function unit(id: string, team: Team, lane: GridIndex, depth: GridIndex,
  { stats, ...options }: Omit<Partial<BattleUnitConfig>, 'stats'> & { stats?: Partial<BaseStats> } = {}): BattleUnitConfig {
  return {
    id, name: id, sprite: id, team, cell: { lane, depth }, attack: idle.id,
    stats: { maxHp: 1000, attack: 0, defense: 0, attackSpeed: 0.05, critRate: 0, ...stats },
    ...options,
  }
}

function marta(skill = openFurnace, stats: Partial<BaseStats> = {}, extraPassives: PassiveDefinition[] = []) {
  const data = characters.marta
  return unit('marta', 'ally', 1, 1, {
    attack: data.attack, skill, passives: [...data.passives, ...extraPassives],
    stats: { ...data.stats, initialEnergy: skills[skill].energy, critRate: 0, ...stats },
  })
}

function fight(caster = marta(), others = [unit('foe', 'enemy', 1, 0)], overrides: Partial<BattleConfig> = {}) {
  return new Battle({
    units: [caster, ...others], timeLimit: 30, seed: 47, autoSkills: false,
    statuses, skills: { ...skills, [idle.id]: idle }, ...overrides,
  })
}

function openingEffects(effects: Effect[]): PassiveDefinition {
  return { id: 'test-opening', name: '起始效果', description: '', reactions: [{ event: 'start', target: 'self', effects }] }
}

const shielded = (amount: number) => openingEffects([{ type: 'shield', flat: amount }])
const hits = (battle: Battle, id: string) => battle.events.filter(event => event.type === 'damage' && event.skillId === id)
const costs = (battle: Battle) => battle.events.filter(event => event.type === 'hpCost' && event.skillId === openFurnace)
const recovery = (battle: Battle) => battle.events.filter(event => event.type === 'heal' && event.recoveryKind === 'damageConversion')

describe('Marta furnace heat', () => {
  it.each([[399.999, 85], [400, 85], [400.001, 68]])('uses the exact current HP rate against a modified max at %s HP', (hp, damage) => {
    const caster = marta(openFurnace, undefined, [shielded(80)])
    caster.modifiers = [{ stat: 'maxHp', mode: 'flat', value: 160 }]
    const battle = fight(caster)
    battle.units[0].hp = hp
    battle.advance(1)
    expect(battle.units[0].attributes.maxHp).toBe(800)
    expect(battle.units[0].shield).toBe(80)
    expect(hits(battle, strike)).toMatchObject([{ amount: damage, calculation: { base: 68 } }])
  })

  it('keeps the bonus after taking a hit that breaks only the shield', () => {
    const breakShield: SkillDefinition = { ...idle, id: 'test-break-shield', type: 'active', target: 'enemy', rule: 'nearest',
      effects: [{ type: 'damage', damageType: 'true', flat: 80, scale: 0 }] }
    const foe = unit('foe', 'enemy', 1, 0, { triggers: [{ skill: breakShield.id, when: { at: 0.5 } }] })
    const battle = fight(marta(openFurnace, undefined, [shielded(80)]), [foe], {
      skills: { ...skills, [idle.id]: idle, [breakShield.id]: breakShield },
    })
    battle.units[0].hp = 320
    battle.advance(1)
    expect(hits(battle, breakShield.id)).toMatchObject([{ amount: 0, calculation: { absorbed: 80 } }])
    expect(battle.units[0].shield).toBe(0)
    expect(battle.units[0].hp).toBe(320)
    expect(hits(battle, strike)).toMatchObject([{ amount: 85, calculation: { conditionalDamageBonus: 0.25 } }])
  })

  it('adds furnace heat to the existing damage pool and ignores bonus-effect damage', () => {
    const passiveDamage = (id: string, source: DamageSource): PassiveDefinition => ({
      id, name: id, description: '',
      reactions: [{ event: 'attackAfter', when: 'source', target: 'eventTarget',
        effects: [{ type: 'damage', flat: 20, scale: 0, source }] }],
    })
    const battle = fight(marta(openFurnace, { normalDamageBonus: 0.2, physicalDamageBonus: 0.1, damageBonus: 0.15 }, [
      passiveDamage('test-equipment-hit', 'accessory'), passiveDamage('test-periodic-hit', 'periodic'),
      passiveDamage('test-return-hit', 'reflect'),
    ]))
    battle.units[0].hp = 320
    battle.advance(1)
    const [hit] = hits(battle, strike)
    expect(hit.calculation?.conditionalDamageBonus).toBe(0.25)
    expect(hit.calculation?.damageMultiplier).toBeCloseTo(1.7, 12)
    expect(hit.amount).toBeCloseTo(115.6, 12)
    for (const id of ['test-equipment-hit', 'test-periodic-hit', 'test-return-hit']) {
      const [bonus] = hits(battle, id)
      expect(bonus.amount).toBeCloseTo(25, 12)
      expect(bonus.calculation?.conditionalDamageBonus).toBeUndefined()
    }
  })
})

describe('Marta open furnace', () => {
  it.each([[640, 115.2, 524.8, 139.4], [384, 69.12, 314.88, 174.25], [1.1, 0.1, 1, 174.25], [1, 0, 1, 174.25]])(
    'pays the capped HP cost before striking from %s HP', (before, cost, after, damage) => {
      const battle = fight()
      const [caster] = battle.units
      caster.hp = before
      expect(battle.cast('marta')).toBe(true)
      expect(caster.alive).toBe(true)
      expect(caster.energy).toBe(0)
      expect(caster.hp).toBeCloseTo(after, 12)
      const [payment] = costs(battle)
      expect(costs(battle)).toHaveLength(1)
      expect(payment.amount).toBeCloseTo(cost, 12)
      expect(payment.hpCostCalculation).toMatchObject({ before, maxHp: 640 })
      expect(payment.hpCostCalculation?.after).toBeCloseTo(after, 12)
      expect(hits(battle, openFurnace)).toHaveLength(1)
      const [hit] = hits(battle, openFurnace)
      expect(hit.amount).toBeCloseTo(damage, 12)
      expect(payment.seq).toBeLessThan(hit.seq)
    })

  it.each(['stunned', 'insufficient energy', 'no living target'])('retains HP and energy when %s', (reason) => {
    const caster = reason === 'stunned'
      ? marta(openFurnace, undefined, [openingEffects([{ type: 'status', status: 'staggered', guaranteed: true }])])
      : marta(openFurnace, reason === 'insufficient energy' ? { initialEnergy: 43.99 } : undefined)
    const battle = fight(caster)
    if (reason === 'no living target') battle.units[1].alive = false
    const [actor] = battle.units
    const beforeEnergy = actor.energy
    expect(battle.cast(actor.id)).toBe(false)
    expect(actor.hp).toBe(640)
    expect(actor.energy).toBe(beforeEnergy)
    expect(costs(battle)).toHaveLength(0)
  })

  it.each(['immune', 'dodged'] as const)('does not refund an already committed cast that was %s', (outcome) => {
    const foe = outcome === 'immune'
      ? unit('foe', 'enemy', 1, 0, { damageImmunities: ['physical'] })
      : unit('foe', 'enemy', 1, 0, { stats: { dodgeRate: 1 } })
    const battle = fight(marta(), [foe])
    expect(battle.cast('marta')).toBe(true)
    expect(hits(battle, openFurnace)).toHaveLength(0)
    expect(battle.events).toContainEqual(expect.objectContaining({ type: 'damageAvoided', calculation: expect.objectContaining({ outcome }) }))
    expect(costs(battle)).toHaveLength(1)
    expect(battle.units[0].hp).toBeCloseTo(524.8, 12)
    expect(battle.units[0].energy).toBe(0)
  })

  it('records only a life cost and HP change even with shield, block, share, and reflect configured', () => {
    const share = 'test-cost-share'
    const react: PassiveDefinition = { id: 'test-cost-reflect', name: '反伤', description: '', reactions: [{
      event: 'damaged', when: 'target', target: 'eventSource', effects: [{ type: 'damage', flat: 100, source: 'reflect' }],
    }] }
    const battle = fight(marta(openFurnace, { blockRate: 1 }, [shielded(300), openingEffects([{ type: 'status', status: share }]), react]), [
      unit('partner', 'ally', 1, 0), unit('foe', 'enemy', 1, 0, { passives: [shielded(300)] }),
    ], { statuses: { ...statuses, [share]: { id: share, name: '分担', duration: 10, share: { fraction: 0.5, recipient: 'nearestAlly' } } } })
    const openingEvents = battle.events.length
    expect(battle.cast('marta')).toBe(true)
    const castEvents = battle.events.slice(openingEvents)
    expect(battle.units[0].shield).toBe(300)
    expect(battle.units[1].hp).toBe(1000)
    expect(battle.units.every(actor => actor.metrics.taken === 0)).toBe(true)
    expect(castEvents.filter(event => event.type === 'energy' && event.targetId === 'marta').map(event => [event.amount, event.energyCalculation?.source]))
      .toEqual([[-44, 'effect']])
    expect(castEvents.filter(event => event.type === 'hpChanged' && event.targetId === 'marta')).toEqual([
      expect.objectContaining({ skillId: openFurnace, amount: expect.any(Number) }),
    ])
    expect(castEvents.find(event => event.type === 'hpChanged' && event.targetId === 'marta')?.amount).toBeCloseTo(-115.2, 12)
    expect(castEvents.some(event => event.calculation?.damageSource === 'reflect')).toBe(false)
    expect(hits(battle, openFurnace)[0].calculation?.absorbed).toBeCloseTo(139.4, 12)
    expect(costs(battle)).toHaveLength(1)
  })
})

describe('Marta temper', () => {
  it('hits at low HP before healing above half, then immediately loses the bonus', () => {
    const battle = fight(marta(temper), [unit('foe', 'enemy', 1, 0, { passives: [shielded(40.25)] })])
    battle.units[0].hp = 300
    expect(battle.cast('marta')).toBe(true)
    const [hit] = hits(battle, temper)
    expect(hit.amount).toBeCloseTo(100, 12)
    expect(hit.calculation?.base).toBeCloseTo(112.2, 12)
    expect(hit.calculation?.conditionalDamageBonus).toBe(0.25)
    expect(recovery(battle)).toMatchObject([{ skillId: temper, sourceId: 'marta', targetId: 'marta' }])
    const [heal] = recovery(battle)
    expect(heal.seq).toBeGreaterThan(hit.seq)
    expect(heal.healingCalculation?.base).toBeCloseTo(60, 12)
    expect(battle.units[0].hp).toBeCloseTo(360, 12)
    battle.advance(1)
    expect(hits(battle, strike)).toMatchObject([{ amount: 68 }])
  })

  it.each([
    ['overkill', { maxHp: 20 }, 20, 12],
    ['physical defense', { defense: 100 }, 70.125, 42.075],
    ['damage immunity', {}, 0, 0],
    ['full shield', {}, 0, 0],
  ] as const)('recovers only the damage that reached HP through %s', (name, stats, lost, healed) => {
    const foe = unit('foe', 'enemy', 1, 0, {
      stats, ...(name === 'damage immunity' && { damageImmunities: ['physical'] }),
      ...(name === 'full shield' && { passives: [shielded(300)] }),
    })
    const battle = fight(marta(temper, { healingBonus: 2 }), [foe])
    battle.units[0].hp = 300
    expect(battle.cast('marta')).toBe(true)
    expect(battle.units[1].hp).toBeCloseTo(battle.units[1].attributes.maxHp - lost, 12)
    expect(battle.units[0].hp).toBeCloseTo(300 + healed, 12)
    expect(recovery(battle)).toHaveLength(healed ? 1 : 0)
    if (healed) expect(recovery(battle)[0].healingCalculation?.base).toBeCloseTo(healed, 12)
  })

  it('adheres to the existing healing block and caps recovery at missing HP', () => {
    const noHeal = 'test-no-healing'
    const locked = fight(marta(temper, {}, [openingEffects([{ type: 'status', status: noHeal }])]), undefined, {
      statuses: { ...statuses, [noHeal]: { id: noHeal, name: '禁疗', duration: 10,
        modifiers: [{ stat: 'healingReceivedBonus', mode: 'flat', value: -1 }] } },
    })
    locked.units[0].hp = 300
    expect(locked.cast('marta')).toBe(true)
    expect(locked.units[0].hp).toBe(300)
    expect(recovery(locked)).toHaveLength(0)

    const nearFull = fight(marta(temper))
    nearFull.units[0].hp = 635
    expect(nearFull.cast('marta')).toBe(true)
    expect(nearFull.units[0].hp).toBe(640)
    expect(recovery(nearFull)).toMatchObject([{ amount: 5 }])
    expect(recovery(nearFull)[0].healingCalculation?.base).toBeCloseTo(67.32, 12)
  })

  it('converts only the primary hit and leaves ordinary lifesteal separate', () => {
    const bonus: PassiveDefinition = { id: 'test-extra-hit', name: '装备伤害', description: '', source: 'weapon', reactions: [{
      event: 'damage', when: 'source', match: { source: 'skill' }, target: 'eventTarget',
      effects: [{ type: 'damage', flat: 30, scale: 0 }],
    }] }
    const battle = fight(marta(temper, { lifeSteal: 0.2, healingBonus: 1 }, [bonus]),
      [unit('foe', 'enemy', 1, 0, { passives: [shielded(40.25)] })])
    battle.units[0].hp = 300
    expect(battle.cast('marta')).toBe(true)
    expect(battle.events.filter(event => event.type === 'damage').map(event => event.skillId)).toEqual([temper, bonus.id])
    expect(recovery(battle)).toHaveLength(1)
    expect(recovery(battle)[0].amount).toBeCloseTo(60, 12)
    const passiveHeal = battle.events.find(event => event.type === 'heal' && !event.recoveryKind)
    expect(passiveHeal?.amount).toBeCloseTo(20, 12)
    expect(battle.units[0].hp).toBeCloseTo(380, 12)
  })
})

describe('Marta targeting and fixed timeline', () => {
  it.each([openFurnace, temper])('applies the intended target rule and deals only one hit to a large target with %s', skill => {
    const sameLane = unit('same-lane', 'enemy', 1, 2)
    const nearer = unit('nearer', 'enemy', 0, 0, { footprint: { lanes: 1, depths: 2 } })
    const contested = fight(marta(skill), [sameLane, nearer])
    expect(contested.cast('marta')).toBe(true)
    expect(hits(contested, skill)).toMatchObject([{ targetId: skill === openFurnace ? sameLane.id : nearer.id }])
    const fallback = fight(marta(skill), [nearer, unit('farther', 'enemy', 2, 2)])
    expect(fallback.cast('marta')).toBe(true)
    expect(hits(fallback, skill)).toMatchObject([{ targetId: nearer.id }])
  })

  it.each([openFurnace, temper])('gives the same automatic log when stepped as UI frames and when simulated for %s', (skill) => {
    const makeBattle = () => fight(marta(skill), [unit('foe', 'enemy', 1, 0, { stats: { maxHp: 800 } })], { autoSkills: true })
    const fast = makeBattle()
    const framed = makeBattle()
    const result = fast.run()
    while (!framed.result) framed.advance(0.016, 4)
    expect(framed.result).toEqual(result)
    expect(framed.events).toEqual(fast.events)
    const hit = hits(framed, skill)[0]
    expect(hit.time).toBe(0.05)
    expect(hit.calculation?.conditionalDamageBonus).toBeUndefined()
    if (skill === openFurnace) expect(costs(framed)[0].hpCostCalculation?.before).toBe(640)
  })
})
