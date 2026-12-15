import { describe, expect, it } from 'vitest'
import type { EquipmentRarity } from '../content/equipment'
import { Battle } from '../core/battle'
import type { PassiveDefinition } from '../core/types'
import { buildBattle } from './battle'
import { addEquipment, equipItem } from './equipment'
import { getAccessoryPassive, getCharacterStats } from './party'
import { createSave } from './save'
import type { SaveData } from './model'

function wear(save: SaveData, role: string, template: string, rarity: EquipmentRarity) {
  const { save: added, item } = addEquipment(save, template, () => 0.4, { rarity })
  return equipItem(added, role, item!.id)
}

describe('accessory combat effects', () => {
  it('dampens only the first direct hit of a hostile area skill per cooldown', () => {
    const save = wear(createSave(), 'tank', 'railway-shock-charm', 'epic')
    const config = buildBattle(save, 'forest', {
      autoSkills: false, enemies: [{ enemyId: 'slime', lane: 1, depth: 0, stats: { maxHp: 10000 } }],
      allyStats: { tank: { maxHp: 10000 } },
    })
    const enemy = config.units.find(unit => unit.team === 'enemy')!
    enemy.triggers = [{ skill: 'test-bolt', when: { at: 0.5 } }, { skill: 'test-pulse', when: { at: 1, every: 6 } }]
    const hit = { type: 'damage', flat: 40, canCrit: false, canDodge: false, canBlock: false } as const
    config.skills = {
      ...config.skills,
      'test-bolt': { ...config.skills.strike, id: 'test-bolt', type: 'active', effects: [hit] },
      'test-pulse': { ...config.skills.strike, id: 'test-pulse', type: 'active', area: { shape: 'all' }, effects: [{ ...hit, hits: 2 }] },
    }
    const battle = new Battle(config)
    battle.advance(13.1)
    const hits = battle.events.filter(event => event.type === 'damage' && event.targetId === 'tank')
    expect(hits.find(event => event.skillId === 'test-bolt')?.calculation?.specialMultiplier).toBe(1)
    expect(hits.filter(event => event.skillId === 'test-pulse')
      .map(event => event.calculation?.specialMultiplier)).toEqual([0.75, 1, 1, 1, 0.75, 1])
  })

  it('spends only a remaining shield and treats multiple hits as one cast', () => {
    const save = wear(createSave(), 'tank', 'railway-wedge', 'epic')
    const config = buildBattle(save, 'forest', { autoSkills: false, enemies: [{ enemyId: 'slime', lane: 1, depth: 0, stats: { defense: 0 } }] })
    const tank = config.units.find(unit => unit.id === 'tank')!
    tank.modifiers = []
    tank.skill = 'test-wedge-skill'
    config.skills = { ...config.skills, 'test-wedge-skill': {
      ...config.skills.strike, id: 'test-wedge-skill', type: 'active', energy: 10,
      effects: [{ type: 'damage', scale: 0, flat: 100, hits: 2, canCrit: false, canBlock: false, canDodge: false }],
    } }
    const enemy = config.units.find(unit => unit.team === 'enemy')!
    enemy.passives = [{
      id: 'test-shell', name: '护盾', description: '', reactions: [{ event: 'start', effects: [{ type: 'shield', flat: 120 }] }],
    }]
    const battle = new Battle(config)
    battle.units.find(unit => unit.id === 'tank')!.energy = 10
    expect(battle.cast('tank')).toBe(true)
    const hits = battle.events.filter(event => event.type === 'damage' && event.skillId === 'test-wedge-skill')
    expect(hits[0]).toMatchObject({ amount: 0, calculation: { absorbed: 100, extraShieldDamage: 20 } })
    expect(hits[1]).toMatchObject({ amount: 100, calculation: { absorbed: 0 } })
    expect(hits[1].calculation?.extraShieldDamage).toBeUndefined()
  })

  it('refunds half the actual hostile drain after one second and enforces the cooldown', () => {
    const save = wear(createSave(), 'tank', 'railway-flow-charm', 'epic')
    save.formation = save.formation.filter(unit => unit.characterId === 'tank')
    const config = buildBattle(save, 'forest', {
      autoSkills: false, enemies: [{ enemyId: 'slime', lane: 1, depth: 0, stats: { maxHp: 10000 } }],
    })
    config.energyRules = { natural: { amount: 0 }, attack: { amount: 0 }, hit: { amount: 0 } }
    const enemy = config.units.find(unit => unit.team === 'enemy')!
    enemy.triggers = [{ skill: 'test-drain', when: { at: 1, every: 3 } }]
    config.skills = { ...config.skills, 'test-drain': {
      ...config.skills.strike, id: 'test-drain', type: 'active', effects: [{ type: 'energy', amount: -14 }],
    } }
    const battle = new Battle(config)
    const tank = battle.units.find(unit => unit.id === 'tank')!
    tank.energy = 10
    battle.advance(1.9)
    expect(tank.energy).toBe(0)
    battle.advance(0.1)
    expect(tank.energy).toBe(5)
    tank.energy = 20
    battle.advance(3)
    expect(tank.energy).toBe(6)
    battle.advance(7.9)
    tank.energy = 20
    battle.advance(1.1)
    expect(battle.events.filter(event => event.type === 'energy' && event.effectSource === 'accessory')
      .map(({ time, amount }) => [time, amount])).toEqual([[2, 5], [14, 6]])
  })

  it('wards the lowest-health ally successfully cleansed and blocks only their next hostile effect', () => {
    const save = wear(createSave(), 'healer', 'railway-silver-bell', 'epic')
    save.formation = save.formation.filter(unit => ['tank', 'healer'].includes(unit.characterId))
    const config = buildBattle(save, 'forest', { autoSkills: false, enemies: [{ enemyId: 'slime', lane: 1, depth: 0 }] })
    const enemy = config.units.find(unit => unit.team === 'enemy')!
    enemy.triggers = [{ skill: 'test-fissure', when: { at: 0.1, every: 1 } }]
    config.units.find(unit => unit.id === 'healer')!.skill = 'test-cleanse'
    config.skills = {
      ...config.skills,
      'test-fissure': { ...config.skills.strike, id: 'test-fissure', type: 'active', area: { shape: 'all' },
        effects: [{ type: 'status', status: 'crystal-fissure', guaranteed: true }] },
      'test-cleanse': { ...config.skills['healing-cross'], id: 'test-cleanse', area: { shape: 'all' },
        effects: [{ type: 'cleanse', tags: ['harmful'], count: 1 }] },
    }
    const battle = new Battle(config)
    const tank = battle.units.find(unit => unit.id === 'tank')!
    const healer = battle.units.find(unit => unit.id === 'healer')!
    tank.hp *= .5
    battle.advance(.1)
    healer.energy = healer.energyCap
    expect(battle.cast('healer')).toBe(true)
    expect(tank.statuses.map(status => status.id)).toContain('accessory-silver-bell-ward')
    expect(healer.statuses).toHaveLength(0)
    battle.advance(1)
    expect(tank.statuses).toHaveLength(0)
    expect(healer.statuses.map(status => status.id)).toContain('crystal-fissure')
    battle.advance(1)
    expect(tank.statuses.map(status => status.id)).toContain('crystal-fissure')
  })

  it('shows passive accessory stats in the role panel and applies the same amount in battle', () => {
    const initial = createSave()
    const base = wear(initial, 'tank', 'archive-seal', 'common')
    expect(getAccessoryPassive(base, 'tank')).toBeUndefined()
    expect(getCharacterStats(base, 'tank').hpRegen).toBe(getCharacterStats(initial, 'tank').hpRegen)

    const save = wear(initial, 'tank', 'fogroot-accessory', 'fine')
    const withAccessory = getCharacterStats(save, 'tank')
    const battle = new Battle(buildBattle(save, 'forest'))
    expect(withAccessory.hpRegen - getCharacterStats(initial, 'tank').hpRegen).toBeCloseTo(1.5)
    expect(battle.unitStats('tank')?.hpRegen).toBe(withAccessory.hpRegen)
  })

  it('gives each owner of the same pendant one skill refund per battle', () => {
    const save = wear(wear(createSave(), 'tank', 'ember-accessory', 'fine'), 'healer', 'ember-accessory', 'fine')
    const config = buildBattle(save, 'forest', { autoSkills: false })
    config.units.find(unit => unit.id === 'healer')!.skill = 'bulwark'
    for (const battle of [new Battle(config), new Battle(config)]) {
      for (const id of ['tank', 'healer']) {
        const actor = battle.units.find(unit => unit.id === id)!
        for (let cast = 0; cast < 2; cast++) {
          actor.energy = actor.energyCap
          expect(battle.cast(id)).toBe(true)
        }
      }
      const refunds = battle.events.filter(event => event.type === 'energy' && event.effectSource === 'accessory')
      expect(refunds.map(event => [event.targetId, event.amount])).toEqual([['tank', 4], ['healer', 4]])
    }
  })

  it('uses the healing accessory only on the first effective direct skill heal', () => {
    const save = wear(createSave(), 'healer', 'morningdew-accessory', 'fine')
    const config = buildBattle(save, 'forest', { autoSkills: false, enemies: [{ enemyId: 'slime', lane: 2, depth: 2 }] })
    config.skills = {
      ...config.skills,
      'test-renewal': { ...config.skills.mend, id: 'test-renewal', effects: [{ type: 'status', status: 'renewal' }] },
    }
    config.units.find(unit => unit.id === 'healer')!.skill = 'test-renewal'
    const battle = new Battle(config)
    const healer = battle.units.find(unit => unit.id === 'healer')!
    const tank = battle.units.find(unit => unit.id === 'tank')!
    tank.hp = 300
    healer.energy = healer.energyCap
    expect(battle.cast('healer')).toBe(true)
    battle.advance(1.05)
    expect(battle.events.some(event => event.type === 'heal' && event.effectSource === 'periodic')).toBe(true)
    expect(battle.events.some(event => event.type === 'shield' && event.effectSource === 'accessory')).toBe(false)

    healer.skill = 'mend'
    for (let cast = 0; cast < 2; cast++) {
      healer.energy = healer.energyCap
      tank.hp = 300
      expect(battle.cast('healer')).toBe(true)
    }
    const shields = battle.events.filter(event => event.type === 'shield' && event.effectSource === 'accessory')
    expect(shields).toHaveLength(1)
    expect(shields[0]).toMatchObject({ sourceId: 'healer', targetId: 'tank', skillId: 'accessory-morningdew-accessory' })
  })

  it('does not let accessory status ticks or passive follow-ups activate a different accessory', () => {
    const save = createSave()
    const config = buildBattle(save, 'forest', { autoSkills: false })
    const tank = config.units.find(unit => unit.id === 'tank')!
    const healer = config.units.find(unit => unit.id === 'healer')!
    const onlyStart: PassiveDefinition = {
      id: 'test-accessory-start', name: 'Test', description: '', source: 'accessory',
      reactions: [{
        event: 'start', limit: 1, effects: [{ type: 'status', status: 'test-accessory-renewal' }],
      }],
    }
    tank.passives = [onlyStart, {
      id: 'test-follow-up', name: 'Test', description: '',
      reactions: [{
        event: 'statusAdded', when: 'target', limit: 1,
        effects: [{ type: 'energy', amount: 3, useRecharge: false }],
      }],
    }]
    healer.passives = [{
      id: 'test-accessory-observer', name: 'Test', description: '', source: 'accessory',
      reactions: [
        { event: 'energy', when: 'any', match: { source: 'accessory' }, effects: [{ type: 'shield', flat: 20 }] },
        { event: 'heal', when: 'any', effects: [{ type: 'shield', flat: 20 }] },
      ],
    }]
    config.statuses = {
      ...config.statuses,
      'test-accessory-renewal': {
        id: 'test-accessory-renewal', name: 'Test', duration: 1, period: { every: 0.25, effects: [{ type: 'heal', flat: 10 }] },
      },
    }
    const battle = new Battle(config)
    battle.units.find(unit => unit.id === 'tank')!.hp = 300
    battle.advance(0.25)
    expect(battle.events).toContainEqual(expect.objectContaining({ type: 'energy', effectSource: 'accessory', amount: 3 }))
    expect(battle.events).toContainEqual(expect.objectContaining({ type: 'heal', effectSource: 'accessory', amount: 10 }))
    expect(battle.events.some(event => event.type === 'shield')).toBe(false)
  })

  it('uses the steel badge only once after the owner actually blocks', () => {
    const save = wear(createSave(), 'tank', 'railsteel-accessory', 'rare')
    save.formation = save.formation.filter(entry => entry.characterId === 'tank')
    const battle = new Battle(buildBattle(save, 'forest', {
      autoSkills: false, allyStats: { tank: { blockRate: 1 } },
      enemies: [{ enemyId: 'slime', lane: 1, depth: 0, stats: { attackSpeed: 2 } }],
    }))
    battle.advance(2)
    const blocks = battle.events.filter(event => event.type === 'damaged' && event.targetId === 'tank' && event.calculation?.blocked)
    expect(blocks.length).toBeGreaterThan(1)
    const shields = battle.events.filter(event => event.type === 'shield' && event.effectSource === 'accessory')
    expect(shields).toHaveLength(1)
    expect(shields[0].time).toBe(blocks[0].time)
  })

  it('triggers the star pendant on direct magic skill damage and the tuning fork on an enemy debuff', () => {
    const save = wear(wear(createSave(), 'mage', 'starweave-accessory', 'rare'), 'debuff', 'echo-accessory', 'rare')
    save.formation = [
      { characterId: 'mage', lane: 0, depth: 0 },
      { characterId: 'debuff', lane: 1, depth: 0 },
    ]
    const battle = new Battle(buildBattle(save, 'forest', {
      autoSkills: false, enemies: [{ enemyId: 'slime', lane: 1, depth: 0, stats: { maxHp: 5000 } }],
    }))
    const mage = battle.units.find(unit => unit.id === 'mage')!
    const debuff = battle.units.find(unit => unit.id === 'debuff')!
    battle.advance(2)
    expect(battle.events.some(event => event.type === 'damage' && event.sourceId === 'mage' && event.effectSource === 'normal')).toBe(true)
    expect(mage.statuses).toEqual([])
    const startingBonus = mage.attributes.magicDamageBonus
    mage.energy = mage.energyCap
    expect(battle.cast('mage')).toBe(true)
    expect(mage.attributes.magicDamageBonus).toBeCloseTo(startingBonus + 0.08)
    for (let cast = 0; cast < 2; cast++) {
      debuff.energy = debuff.energyCap
      expect(battle.cast('debuff')).toBe(true)
    }
    const gains = battle.events.filter(event => event.type === 'energy' && event.effectSource === 'accessory')
    expect(gains.map(event => [event.targetId, event.amount])).toEqual([['debuff', 5]])
  })

  it('keeps the calibration charm armed through uncleansable effects and cleanses the first eligible one', () => {
    const save = wear(createSave(), 'tank', 'calibration-charm', 'rare')
    save.formation = save.formation.filter(entry => entry.characterId === 'tank')
    const config = buildBattle(save, 'forest', {
      autoSkills: false, enemies: [{ enemyId: 'slime', lane: 1, depth: 0 }],
    })
    const enemy = config.units.find(unit => unit.team === 'enemy')!
    enemy.triggers = [{ skill: 'test-debuff', when: { at: 0, every: 1 } }]
    config.skills = {
      ...config.skills,
      'test-debuff': {
        ...config.skills[enemy.attack], id: 'test-debuff',
        effects: [
          { type: 'status', status: 'test-locked', guaranteed: true },
          { type: 'status', status: 'test-harmful', guaranteed: true },
        ],
      },
    }
    config.statuses = {
      ...config.statuses,
      'test-locked': { id: 'test-locked', name: 'Test locked', tags: ['harmful'], cleansable: false, duration: 5 },
      'test-harmful': { id: 'test-harmful', name: 'Test harmful', tags: ['harmful'], cleansable: true, duration: 5 },
    }
    const battle = new Battle(config)
    battle.advance(1.05)
    const removed = battle.events.filter(event => event.type === 'statusRemoved' && event.effectSource === 'accessory')
    expect(removed.map(event => event.statusId)).toEqual(['test-harmful'])
    expect(battle.units.find(unit => unit.id === 'tank')?.statuses.map(status => status.id)).toEqual(['test-locked', 'test-harmful'])
  })
})
