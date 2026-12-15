import { describe, expect, it } from 'vitest'
import { characters } from '../content/characters'
import { skills, statuses } from '../content/skills'
import { Battle } from './battle'
import type { BaseStats, BattleUnitConfig, Cell, Effect, PassiveDefinition, SkillDefinition, Team } from './types'

const lineAid = 'hettie-line-aid'
const whiteLine = 'hettie-white-line'
const probe = 'hettie-probe'
const idle: SkillDefinition = { id: 'hettie-test-idle', name: '待机', description: '', icon: 'attack', type: 'attack', target: 'self', rule: 'self', effects: [] }

function unit(id: string, team: Team, cell: Cell, overrides: Partial<BattleUnitConfig> = {}): BattleUnitConfig {
  return {
    id, name: id, team, cell, sprite: id, attack: idle.id,
    stats: { maxHp: 1000, attack: 0, defense: 0, attackSpeed: 0.05, critRate: 0 },
    ...overrides,
  }
}

function ally(id: string, depth: Cell['depth'], lane: Cell['lane'] = 1, overrides?: Partial<BattleUnitConfig>) {
  return unit(id, 'ally', { lane, depth }, overrides)
}

function hettie(skill = lineAid, depth: Cell['depth'] = 1, stats: Partial<BaseStats> = {}, id = 'hettie'): BattleUnitConfig {
  const character = characters.hettie
  return ally(id, depth, 1, {
    attack: character.attack, skill, passives: character.passives,
    stats: { ...character.stats, critRate: 0, initialEnergy: skills[skill].energy, ...stats },
  })
}

function fight(allies: BattleUnitConfig[], foe = unit('foe', 'enemy', { lane: 1, depth: 0 }), extraSkills: SkillDefinition[] = [], autoSkills = false) {
  return new Battle({
    units: [...allies, foe], timeLimit: 20, seed: 41, autoSkills, statuses,
    skills: { ...skills, [idle.id]: idle, ...Object.fromEntries(extraSkills.map(skill => [skill.id, skill])) },
    energyRules: { natural: { amount: 0 } },
  })
}

function find(battle: Battle, id = 'hettie') {
  return battle.units.find(actor => actor.id === id)!
}

function recastShield(battle: Battle, id = 'hettie') {
  find(battle, id).energy = skills[whiteLine].energy!
  expect(battle.cast(id)).toBe(true)
}

function openingEffects(effects: Effect[]): PassiveDefinition {
  return { id: 'hettie-test-opening', name: '起始效果', description: '', reactions: [{ event: 'start', target: 'self', effects }] }
}

describe('Hettie line aid', () => {
  it.each([0, 1, 2] as const)('treats all occupied depths in the caster lane from depth %i', depth => {
    const [criticalDepth, moderateDepth] = ([0, 1, 2] as const).filter(index => index !== depth)
    const battle = fight([hettie(lineAid, depth), ally('critical', criticalDepth), ally('moderate', moderateDepth), ally('off-lane', 0, 0)])
    find(battle).hp = 540
    find(battle, 'critical').hp = 350
    find(battle, 'moderate').hp = 800
    find(battle, 'off-lane').hp = 200
    expect(battle.cast('hettie')).toBe(true)
    expect(find(battle).energy).toBe(0)
    expect(battle.events.find(event => event.type === 'skillBefore')).toMatchObject({
      area: { team: 'ally', cells: [0, 1, 2].map(depth => ({ lane: 1, depth })) },
    })
    const heals = battle.events.filter(event => event.type === 'heal' && event.skillId === lineAid)
    expect(heals).toHaveLength(3)
    expect(heals).toEqual(expect.arrayContaining([
      expect.objectContaining({ targetId: 'hettie', amount: 20, healingCalculation: expect.objectContaining({ overhealing: expect.closeTo(69.1, 8) }) }),
      expect.objectContaining({ targetId: 'critical', amount: expect.closeTo(106.92, 8), healingCalculation: expect.objectContaining({ conditionalMultiplier: 1.2 }) }),
      expect.objectContaining({ targetId: 'moderate', amount: expect.closeTo(89.1, 8) }),
    ]))
    expect(heals.find(event => event.targetId === 'moderate')?.healingCalculation?.conditionalMultiplier).toBeUndefined()
    expect(find(battle, 'off-lane').hp).toBe(200)
    expect(battle.units.every(actor => actor.shield === 0)).toBe(true)
  })

  it('ignores cross-lane and dead allies, requires strictly below 90%, and reaches past an empty middle tile', () => {
    const battle = fight([hettie(lineAid, 0), ally('back', 2), ally('off-lane', 0, 0)])
    const back = find(battle, 'back')
    find(battle, 'off-lane').hp = 200
    back.hp = 0
    back.alive = false
    expect(battle.cast('hettie')).toBe(false)
    back.hp = 900
    back.alive = true
    expect(battle.cast('hettie')).toBe(false)
    expect(find(battle).energy).toBe(39)
    back.hp = 899.999
    expect(battle.cast('hettie')).toBe(true)
    expect(back.hp).toBeCloseTo(989.099, 8)
    expect(find(battle, 'off-lane').hp).toBe(200)
  })

  it('allows a lone same-lane caster to self-heal and receive the low-health bonus', () => {
    const battle = fight([hettie(), ally('off-lane', 2, 0)])
    find(battle).hp = 224
    expect(battle.cast('hettie')).toBe(true)
    expect(battle.events.filter(event => event.type === 'heal')).toMatchObject([
      { targetId: 'hettie', amount: expect.closeTo(106.92, 8), healingCalculation: { conditionalMultiplier: 1.2 } },
    ])
    expect(find(battle).hp).toBeCloseTo(330.92, 8)
  })

  it.each([[400, 1.2], [400.001, 1]])('uses pre-heal HP against effective max and preserves outgoing and incoming modifiers at %f HP', (hp, boost) => {
    const recipient = ally('recipient', 0, 1, {
      stats: { maxHp: 800, attack: 0, defense: 0, attackSpeed: 0.05, healingReceivedBonus: 0.25 },
      modifiers: [{ stat: 'maxHp', mode: 'flat', value: 200 }],
    })
    const battle = fight([hettie(lineAid, 1, { healingBonus: 0.5 }), recipient])
    find(battle, 'recipient').hp = hp
    expect(battle.cast('hettie')).toBe(true)
    const heal = battle.events.find(event => event.type === 'heal' && event.targetId === 'recipient')!
    expect(heal.healingCalculation).toMatchObject({ base: expect.closeTo(89.1 * boost, 8), healingMultiplier: 1.5, receivedMultiplier: 1.25 })
    expect(heal.amount).toBeCloseTo(89.1 * boost * 1.5 * 1.25, 8)
    expect(find(battle, 'recipient').hp).toBeGreaterThan(400)
  })
})

describe('Hettie white line', () => {
  it('requires another living same-lane ally at or below half and applies a single normal shield', () => {
    const battle = fight([hettie(whiteLine), ally('rear', 2), ally('off-lane', 0, 0)])
    find(battle).hp = 100
    find(battle, 'rear').hp = 500.001
    find(battle, 'off-lane').hp = 20
    expect(battle.cast('hettie')).toBe(false)
    expect(find(battle).energy).toBe(43)
    find(battle, 'rear').hp = 500
    expect(battle.cast('hettie')).toBe(true)
    expect(battle.events.filter(event => event.type === 'shield')).toMatchObject([
      { targetId: 'rear', amount: expect.closeTo(113.4, 8), shieldCalculation: { base: expect.closeTo(113.4, 8) } },
    ])
    expect(find(battle, 'rear').hp).toBe(500)
    expect(find(battle, 'off-lane').shield).toBe(0)
    expect(find(battle).shield).toBe(0)
    expect(battle.events.some(event => event.type === 'heal' || event.type === 'hpChanged')).toBe(false)
  })

  it('chooses the smallest HP ratio and uses stable deployment order for a tie', () => {
    const rear = ally('rear', 2, 1, { stats: { maxHp: 2000, attack: 0, defense: 0, attackSpeed: 0.05 } })
    const makeBattle = (rearHp: number) => {
      const battle = fight([hettie(whiteLine), rear, ally('front', 0)])
      find(battle, 'rear').hp = rearHp
      find(battle, 'front').hp = 450
      expect(battle.cast('hettie', { lane: 1, depth: 0 })).toBe(true)
      return battle.events.find(event => event.type === 'shield')?.targetId
    }
    expect(makeBattle(800)).toBe('rear')
    expect(makeBattle(900)).toBe('rear')
    expect(makeBattle(900.001)).toBe('front')
  })

  it.each([[400, 136.08], [400.001, 113.4]])('gives the correct base at %f HP, then applies shield strength', (hp, base) => {
    const battle = fight([hettie(whiteLine, 1, { shieldBonus: 0.5 }), ally('target', 0)])
    find(battle, 'target').hp = hp
    expect(battle.cast('hettie')).toBe(true)
    const event = battle.events.find(entry => entry.type === 'shield')!
    expect(event.shieldCalculation).toMatchObject({ base: expect.closeTo(base, 8), shieldMultiplier: 1.5 })
    expect(event.amount).toBeCloseTo(base * 1.5, 8)
  })

  it('keeps stronger remainders, replaces weaker remainders, and refreshes a matching amount', () => {
    const chip: SkillDefinition = { ...idle, id: 'hettie-test-chip', type: 'active', target: 'enemy', rule: 'sameLaneFront',
      effects: [{ type: 'damage', damageType: 'true', flat: 50, scale: 0 }] }
    const foe = unit('foe', 'enemy', { lane: 1, depth: 0 }, { triggers: [{ skill: chip.id, when: { at: 2 } }] })
    const battle = fight([hettie(whiteLine), ally('target', 0)], foe, [chip])
    const target = find(battle, 'target')
    target.hp = 400
    recastShield(battle)
    expect(target.shield).toBeCloseTo(136.08, 8)
    expect(battle.getShieldWindow(target.id, whiteLine)?.expiresAt).toBe(5)
    battle.advance(1)
    target.hp = 450
    recastShield(battle)
    expect(target.shield).toBeCloseTo(136.08, 8)
    expect(battle.getShieldWindow(target.id, whiteLine)?.expiresAt).toBe(5)
    battle.advance(1)
    expect(target.shield).toBeCloseTo(86.08, 8)
    expect(target.hp).toBe(450)
    recastShield(battle)
    expect(target.shield).toBeCloseTo(113.4, 8)
    expect(battle.getShieldWindow(target.id, whiteLine)?.expiresAt).toBe(7)
    battle.advance(1)
    recastShield(battle)
    expect(target.shield).toBeCloseTo(113.4, 8)
    expect(battle.getShieldWindow(target.id, whiteLine)?.expiresAt).toBe(8)
    battle.advance(4.95)
    expect(target.shield).toBeCloseTo(113.4, 8)
    battle.advance(0.05)
    expect(target.shield).toBe(0)
  })

  it('keeps shields from other casters and skills independent', () => {
    const target = ally('target', 0, 1, { passives: [openingEffects([{ type: 'shield', flat: 20, scale: 0 }])] })
    const battle = fight([hettie(whiteLine), hettie(whiteLine, 2, {}, 'other-hettie'), target])
    find(battle, 'target').hp = 450
    recastShield(battle)
    recastShield(battle, 'other-hettie')
    recastShield(battle)
    expect(find(battle, 'target').shield).toBeCloseTo(20 + 2 * 113.4, 8)
  })
})

describe('Hettie effect attribution', () => {
  it.each([[lineAid, 900, 899.999], [whiteLine, 500.001, 500]])(
    'retains charge until a living same-lane target qualifies during automatic use of %s', (skill, before, eligible) => {
      const battle = fight([hettie(skill), ally('target', 0)], undefined, [], true)
      find(battle, 'target').hp = before
      battle.step()
      expect(find(battle).energy).toBe(skills[skill].energy)
      expect(battle.events.some(event => event.type === 'skillBefore')).toBe(false)
      find(battle, 'target').hp = eligible
      battle.step()
      expect(find(battle).energy).toBe(0)
      expect(battle.events.find(event => event.type === 'skillBefore')).toMatchObject({ skillId: skill, time: 0.1 })
    })

  it.each([lineAid, whiteLine])('leaves energy untouched when control or insufficient charge blocks %s', skill => {
    const stunned = hettie(skill)
    stunned.passives = [...stunned.passives!, openingEffects([{ type: 'status', status: 'staggered', guaranteed: true }])]
    const noEnergy = hettie(skill, 1, { initialEnergy: skills[skill].energy! - 0.01 })
    for (const caster of [stunned, noEnergy]) {
      const battle = fight([caster, ally('target', 0)])
      find(battle, 'target').hp = 350
      const initialEnergy = find(battle).energy
      expect(battle.cast('hettie')).toBe(false)
      expect(find(battle).energy).toBe(initialEnergy)
      expect(battle.events.some(event => event.type === 'heal' || event.type === 'shield')).toBe(false)
    }
  })

  it('does not boost healing from an accessory reaction', () => {
    const accessory: PassiveDefinition = { id: 'hettie-test-accessory', name: '饰品补给', description: '', source: 'accessory',
      reactions: [{ event: 'skillAfter', when: 'source', effects: [{ type: 'heal', flat: 10, scale: 0 }] }] }
    const caster = hettie()
    caster.passives = [...caster.passives!, accessory]
    const battle = fight([caster])
    find(battle).hp = 100
    expect(battle.cast('hettie')).toBe(true)
    expect(battle.events.filter(event => event.type === 'heal')).toMatchObject([
      { amount: expect.closeTo(106.92, 8), effectSource: 'skill' },
      { amount: 10, effectSource: 'accessory' },
    ])
    expect(battle.events.filter(event => event.type === 'heal').at(-1)?.healingCalculation?.conditionalMultiplier).toBeUndefined()
  })

  it.each([[whiteLine, 300, 85], [lineAid, 389.1, 68]])('preserves or clears Marta furnace heat according to actual HP after %s', (skill, expectedHp, damage) => {
    const character = characters.marta
    const marta = ally('marta', 0, 1, { attack: character.attack, passives: character.passives, stats: { ...character.stats, critRate: 0 } })
    const battle = fight([hettie(skill), marta])
    find(battle, 'marta').hp = 300
    expect(battle.cast('hettie')).toBe(true)
    expect(find(battle, 'marta').hp).toBeCloseTo(expectedHp, 8)
    battle.advance(1)
    expect(battle.events.find(event => event.type === 'damage' && event.skillId === 'marta-strike')?.amount).toBeCloseTo(damage, 8)
  })

  it('uses the existing same-lane basic attack rule and nearest fallback', () => {
    const far = unit('same-lane', 'enemy', { lane: 1, depth: 2 })
    const near = unit('nearer', 'enemy', { lane: 0, depth: 0 })
    const make = (hasLane: boolean) => new Battle({ units: [hettie(), near, ...(hasLane ? [far] : [])],
      timeLimit: 20, seed: 41, autoSkills: false, skills: { ...skills, [idle.id]: idle }, statuses })
    for (const hasLane of [true, false]) {
      const battle = make(hasLane)
      battle.advance(1.15)
      expect(battle.events.filter(event => event.type === 'damage' && event.skillId === probe)).toMatchObject([
        { targetId: hasLane ? far.id : near.id, amount: 54, calculation: { damageType: 'physical' } },
      ])
    }
  })
})
