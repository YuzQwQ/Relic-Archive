import { describe, expect, it } from 'vitest'
import { skills, statuses } from '../content/skills'
import { Battle } from './battle'
import type { BattleTrigger, BattleUnitConfig, Cell, SkillDefinition, Team } from './types'

const idle: SkillDefinition = {
  id: 'test-idle', name: '待机', description: '', icon: 'attack',
  type: 'attack', target: 'self', rule: 'self', effects: [],
}
const breakShield: SkillDefinition = {
  id: 'test-break-shield', name: '破盾验证', description: '', icon: 'attack',
  type: 'active', energy: 20, target: 'enemy', rule: 'nearest',
  effects: [{ type: 'damage', damageType: 'true', flat: 1800, scale: 0, canCrit: false }],
}

function unit(id: string, team: Team, cell: Cell, triggers?: BattleTrigger[]): BattleUnitConfig {
  return {
    id, name: id, sprite: id, cell, team, attack: idle.id, skill: team === 'ally' ? breakShield.id : undefined, triggers,
    stats: { maxHp: 6000, attack: 100, defense: 0, resistance: 0, critRate: 0, attackSpeed: 0.05, initialEnergy: 20 },
  }
}

function setup(units: BattleUnitConfig[]) {
  return new Battle({
    units, timeLimit: 40, seed: 5, autoSkills: false, statuses,
    skills: { ...skills, [idle.id]: idle, [breakShield.id]: breakShield },
    energyRules: { natural: { amount: 0 } },
  })
}

describe('railway encounter mechanics', () => {
  it('locks the densest route, prefers the middle on ties and directs the largest hit to its front', () => {
    const battle = setup([
      unit('upper-front', 'ally', { lane: 0, depth: 0 }),
      unit('upper-back', 'ally', { lane: 0, depth: 2 }),
      unit('middle-back', 'ally', { lane: 1, depth: 2 }),
      unit('middle-front', 'ally', { lane: 1, depth: 0 }),
      unit('dispatcher', 'enemy', { lane: 0, depth: 0 }, [
        { skill: 'railway-dispatch-impact', when: { at: 6, every: 12 } },
      ]),
    ])
    battle.advance(6)
    expect(battle.getTelegraphs()).toMatchObject([{
      sourceId: 'dispatcher', dueAt: 8, targetId: 'middle-front',
      area: { team: 'ally', cells: [{ lane: 1, depth: 0 }, { lane: 1, depth: 1 }, { lane: 1, depth: 2 }] },
    }])
    expect(battle.events.some(event => event.skillId === 'railway-dispatch-impact')).toBe(false)
    battle.advance(2)
    expect(battle.events.filter(event => event.type === 'damage').map(event => [event.targetId, event.amount])).toEqual([
      ['middle-front', 175], ['middle-back', 65],
    ])
    battle.advance(10)
    const front = battle.units.find(entry => entry.id === 'middle-front')!
    front.alive = false
    front.hp = 0
    expect(battle.getTelegraphs()[0].targetId).toBe('middle-back')
    battle.advance(2)
    expect(battle.events.filter(event => event.type === 'damage').at(-1)).toMatchObject({ targetId: 'middle-back', amount: 175 })
  })

  it('commits a single energy-drain target and can only take the energy remaining on impact', () => {
    const battle = setup([
      unit('top', 'ally', { lane: 0, depth: 0 }),
      unit('lower', 'ally', { lane: 2, depth: 2 }),
      unit('drainer', 'enemy', { lane: 1, depth: 0 }, [{ skill: 'railway-drain', when: { at: 1 } }]),
    ])
    const [top, lower] = battle.units
    top.energy = 19
    lower.energy = 16
    battle.advance(1)
    expect(battle.getTelegraphs()[0]).toMatchObject({ targetId: 'top', dueAt: 3 })
    top.energy = 4
    battle.advance(2)
    expect(battle.events.filter(event => event.type === 'energy')).toMatchObject([{ targetId: 'top', amount: -4 }])
    expect(lower.energy).toBe(16)
  })

  it('repeats a crystal pulse on the original cells after the densest formation changes', () => {
    const battle = setup([
      unit('top', 'ally', { lane: 0, depth: 1 }),
      unit('top-front', 'ally', { lane: 0, depth: 0 }),
      unit('top-back', 'ally', { lane: 0, depth: 2 }),
      unit('lower-front', 'ally', { lane: 2, depth: 0 }),
      unit('lower-middle', 'ally', { lane: 2, depth: 1 }),
      unit('conductor', 'enemy', { lane: 0, depth: 0 }, [{ skill: 'railway-refraction', when: { at: 1 } }]),
    ])
    battle.advance(1)
    const pulse = battle.events.find(event => event.type === 'skillBefore' && event.skillId === 'railway-refraction')!
    expect(battle.getTelegraphs()[0]).toMatchObject({ skillId: 'railway-fissure-echo', dueAt: 4, area: pulse.area })
    battle.units[1].alive = false
    battle.units[2].alive = false
    battle.advance(3)
    const echo = battle.events.find(event => event.type === 'skillBefore' && event.skillId === 'railway-fissure-echo')
    expect(echo).toMatchObject({ area: pulse.area, targetId: 'top' })
    expect(battle.events.some(event => event.type === 'statusAdded' && event.skillId === 'railway-fissure-echo' &&
      event.targetId === 'lower-front')).toBe(false)
  })

  it('stops the pending attack throughout braking and unloading after a successful shield break', () => {
    const dispatcher = unit('dispatcher', 'enemy', { lane: 1, depth: 0 }, [
      { skill: 'railway-emergency-brake', when: { hpBelow: 0.5 } },
      { skill: 'railway-dispatch-impact', when: { at: 6, every: 12 }, pauseWhileStatus: ['railway-braking', 'railway-unloading'] },
    ])
    dispatcher.stats.defense = dispatcher.stats.resistance = 100
    const battle = setup([unit('breaker', 'ally', { lane: 1, depth: 0 }), dispatcher])
    battle.advance(7)
    const boss = battle.units[1]
    boss.hp = 3000
    battle.step()
    expect(battle.getShieldWindow(boss.id, 'railway-emergency-brake')?.amount).toBe(1800)
    expect(battle.getTelegraphs()[0].paused).toBe(true)
    expect(battle.cast('breaker')).toBe(true)
    expect(boss.hp).toBe(3000)
    expect(battle.getShieldWindow(boss.id, 'railway-emergency-brake')).toBeUndefined()
    expect(boss.attributes).toMatchObject({ defense: 75, resistance: 75 })
    battle.advance(4)
    expect(boss.attributes).toMatchObject({ defense: 100, resistance: 100 })
    expect(battle.events.some(event => event.skillId === 'railway-dispatch-impact')).toBe(false)
    battle.advance(1)
    expect(battle.events.some(event => event.type === 'damage' && event.skillId === 'railway-dispatch-impact')).toBe(true)
  })

  it('only shuts down the lockwork when its shield is actually broken', () => {
    const play = () => setup([
      unit('breaker', 'ally', { lane: 1, depth: 0 }),
      unit('lockwork', 'enemy', { lane: 1, depth: 0 }, [
        { skill: 'railway-lock-shield', when: { at: 10 } },
        { skill: 'railway-lock-sweep', when: { at: 15 } },
      ]),
    ])
    const broken = play()
    broken.advance(14)
    expect(broken.getShieldWindow('lockwork', 'railway-lock-shield')?.amount).toBe(1100)
    broken.cast('breaker')
    expect(broken.units[1].statuses.some(status => status.id === 'railway-lock-stalled')).toBe(true)
    broken.advance(1)
    expect(broken.events.some(event => event.skillId === 'railway-lock-sweep')).toBe(false)

    const expired = play()
    expired.advance(15)
    expect(expired.events.some(event => event.type === 'shieldExpired' && event.skillId === 'railway-lock-shield')).toBe(true)
    expect(expired.events.some(event => event.statusId === 'railway-lock-stalled')).toBe(false)
    expect(expired.events.some(event => event.skillId === 'railway-lock-sweep')).toBe(true)
  })
})
