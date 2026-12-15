import { describe, expect, it } from 'vitest'
import { Battle } from '../core/battle'
import { buildBattle, createSave } from '../systems'

function observe(stageId: string, centerOnly = false) {
  const save = createSave()
  if (centerOnly) save.formation = save.formation.filter(member => member.lane === 1)
  const allyStats = Object.fromEntries(save.formation.map(({ characterId }) => [characterId, {
    maxHp: 30000, attack: 600, attackSpeed: characterId === 'pierce' ? 1 : 0.05,
    initialEnergy: 100, critRate: 0, energyRecharge: 1,
  }]))
  return new Battle(buildBattle(save, stageId, { allyStats, seed: 19, autoSkills: false }))
}

describe('潮汐灯港', () => {
  it('targets the rear-most occupied cell of each ray’s own lane and leaves empty lanes alone', () => {
    const battle = observe('harbor-5-2')
    battle.advance(4)
    expect(battle.getTelegraphs()).toMatchObject([
      { skillId: 'harbor-dive', dueAt: 6, targetId: 'mage' },
      { skillId: 'harbor-dive', dueAt: 6, targetId: 'pierce' },
    ])
    battle.advance(2)
    expect(battle.events.filter(event => event.skillId === 'harbor-dive' && event.type === 'damage')
      .map(event => event.targetId)).toEqual(['mage', 'pierce'])

    const empty = observe('harbor-5-2', true)
    empty.advance(15)
    expect(empty.events.some(event => event.skillId === 'harbor-dive' || event.skillId === 'harbor-glide')).toBe(false)
  })

  it('does not stack the two lanterns and restores recharge after the jellyfish pulse', () => {
    const battle = observe('harbor-5-7')
    const jelly = battle.units.find(unit => unit.sprite === 'harbor-jelly')!
    battle.advance(2)
    expect(jelly.attributes.damageBonus).toBeCloseTo(0.3)
    battle.advance(5)
    expect(jelly.attributes.damageBonus).toBe(0)
    const tank = battle.units.find(unit => unit.id === 'tank')!
    expect(tank.attributes.energyRecharge).toBeCloseTo(0.7)
    battle.advance(4)
    expect(tank.attributes.energyRecharge).toBeCloseTo(1)
  })

  it.each(['harbor-5-10', 'hunt-harbor'])('alternates flood, ebb and calm water every 15 seconds in %s', stageId => {
    const battle = observe(stageId)
    const keeper = battle.units.find(unit => unit.sprite === 'bosses/harbor-keeper')!
    expect(keeper.attributes.damageReduction).toBe(0)
    for (const reduction of [0.4, -0.3, 0, 0.4, -0.3, 0]) {
      battle.advance(5)
      expect(keeper.attributes.damageReduction).toBeCloseTo(reduction)
    }
  })

  it('reflects direct skill hits once per second during the hunt flood, ignoring burn and normal attacks', () => {
    const battle = observe('hunt-harbor')
    const keeper = battle.units.find(unit => unit.id.endsWith('hunt-harbor-keeper'))!
    const heals = () => battle.events.filter(event => event.type === 'heal' && event.skillId === 'hunt-harbor-reflection')
    keeper.hp -= 6000
    battle.advance(5)
    expect(battle.cast('mage', keeper.cell)).toBe(true)
    expect(battle.cast('pierce', keeper.cell)).toBe(true)
    expect(heals()).toMatchObject([{ time: 5, amount: 850 }])
    battle.advance(4)
    expect(battle.events.some(event => event.type === 'damage' && event.skillId === 'burn' && event.targetId === keeper.id)).toBe(true)
    expect(battle.events.some(event => event.time > 6 && event.type === 'damage'
      && event.effectSource === 'normal' && event.targetId === keeper.id)).toBe(true)
    expect(heals()).toHaveLength(1)
    const pierce = battle.units.find(unit => unit.id === 'pierce')!
    pierce.energy = pierce.energyCap
    expect(battle.cast('pierce', keeper.cell)).toBe(true)
    expect(heals()).toMatchObject([{ time: 5 }, { time: 9, amount: 850 }])
    battle.advance(1)
    pierce.energy = pierce.energyCap
    expect(battle.cast('pierce', keeper.cell)).toBe(true)
    expect(heals()).toHaveLength(2)
  })

  it('keeps the campaign mirror free from the hunt-only healing reaction', () => {
    const battle = observe('harbor-5-10')
    const keeper = battle.units.find(unit => unit.id.endsWith('harbor-keeper'))!
    battle.advance(5)
    expect(battle.cast('pierce', keeper.cell)).toBe(true)
    expect(battle.events.some(event => event.type === 'damage' && event.targetId === keeper.id)).toBe(true)
    expect(battle.events.some(event => event.type === 'heal' && event.targetId === keeper.id)).toBe(false)
  })
})
