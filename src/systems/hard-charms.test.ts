import { describe, expect, it } from 'vitest'
import { equipmentTemplates } from '../content/equipment'
import { Battle } from '../core/battle'
import { addEquipment, buildBattle, createSave, equipItem, migrateSave } from './index'

function wearing(role: string, template: string) {
  const { save, item } = addEquipment(createSave(), template, () => 0, { mainStat: equipmentTemplates[template].defaultMainStat })
  expect(item?.rarity).toBe('epic')
  expect(item!.affixes).toHaveLength(3)
  return migrateSave(equipItem(save, role, item!.id))
}

const foe = { enemyId: 'slime', lane: 1, depth: 0, stats: { attackSpeed: 1, maxHp: 20000, resistance: 100 } } as const

describe('困难主线专属饰品', () => {
  it('凝露心坠为群体治疗的首个有效目标固定回能，同一穿戴者共享冷却', () => {
    const save = wearing('healer', 'hard-dew')
    save.characterProgress.healer.stars = 5
    save.skills.healer = 'healing-cross'
    const battle = new Battle(buildBattle(save, 'forest', {
      autoSkills: false, enemies: [foe], allyStats: { tank: { energyRecharge: 3 } },
    }))
    const healer = battle.units.find(unit => unit.id === 'healer')!
    const tank = battle.units.find(unit => unit.id === 'tank')!
    const melee = battle.units.find(unit => unit.id === 'melee')!
    function heal() {
      healer.energy = healer.energyCap
      tank.hp = 100
      tank.energy = 0
      melee.hp = 200
      melee.energy = 0
      expect(battle.cast('healer')).toBe(true)
    }
    heal()
    expect(melee.hp).toBeGreaterThan(200)
    expect(melee.energy).toBe(0)
    expect(tank.energy).toBe(4)
    battle.advance(9)
    heal()
    expect(tank.energy).toBe(0)
    battle.advance(1)
    heal()
    expect(battle.events.filter(event => event.effectSource === 'accessory' && event.type === 'energy')).toMatchObject([
      { sourceId: 'healer', targetId: 'tank', time: 0, amount: 4, energyCalculation: { rechargeMultiplier: 1 } },
      { sourceId: 'healer', targetId: 'tank', time: 10, amount: 4 },
    ])
  })

  it('古木年轮只在前排受到普攻并实际损失生命后触发', () => {
    const save = wearing('melee', 'hard-root')
    for (const depth of [0, 1] as const) {
      save.formation = [{ characterId: 'melee', lane: 1, depth }]
      const battle = new Battle(buildBattle(save, 'forest', { autoSkills: false, enemies: [foe] }))
      const owner = battle.units[0]
      const initial = owner.attributes.damageReduction
      battle.advance(1)
      expect(owner.attributes.damageReduction).toBeCloseTo(initial + (depth === 0 ? 0.12 : 0))
      battle.advance(4)
      expect(owner.attributes.damageReduction).toBeCloseTo(initial)
      battle.advance(8)
      const procs = battle.events.filter(event => event.type === 'statusAdded' && event.effectSource === 'accessory')
      expect(procs.map(event => event.time)).toEqual(depth === 0 ? [1, 13] : [])
    }
  })

  it('蚀墨羽笔只降低一名目标的魔抗，普攻和灼痕都不触发', () => {
    const battle = new Battle(buildBattle(wearing('mage', 'hard-quill'), 'forest', {
      autoSkills: false, enemies: [foe, { ...foe, depth: 1 }],
    }))
    const mage = battle.units.find(unit => unit.id === 'mage')!
    const enemies = battle.units.filter(unit => unit.team === 'enemy')
    const ink = () => battle.events.filter(event => event.type === 'statusAdded' && event.effectSource === 'accessory')
    function cast() {
      mage.energy = mage.energyCap
      expect(battle.cast('mage')).toBe(true)
    }
    battle.advance(2)
    expect(ink()).toHaveLength(0)
    cast()
    expect(enemies.map(unit => unit.attributes.resistance).sort((a, b) => a - b)).toEqual([85, 100])
    battle.advance(6)
    expect(enemies.map(unit => unit.attributes.resistance)).toEqual([100, 100])
    cast()
    battle.advance(4)
    expect(ink()).toHaveLength(1)
    cast()
    expect(ink().map(event => event.time)).toEqual([2, 12])
  })

  it('昼夜星仪在普攻伤害结算后生效，主动技能和触发当次都不吃增伤', () => {
    const save = wearing('melee', 'hard-orrery')
    save.formation = [{ characterId: 'melee', lane: 1, depth: 0 }]
    const battle = new Battle(buildBattle(save, 'forest', {
      autoSkills: false, enemies: [foe], allyStats: { melee: { attackSpeed: 1 } },
    }))
    const owner = battle.units[0]
    const initial = owner.attributes.normalDamageBonus
    owner.energy = owner.energyCap
    expect(battle.cast('melee')).toBe(true)
    expect(owner.attributes.normalDamageBonus).toBe(initial)
    battle.advance(2)
    expect(owner.attributes.normalDamageBonus).toBeCloseTo(initial + 0.20)
    const normals = battle.events.filter(event => event.type === 'damage' && event.sourceId === 'melee' && event.effectSource === 'normal')
    expect(normals[1].calculation!.damageMultiplier - normals[0].calculation!.damageMultiplier).toBeCloseTo(0.20)
    battle.advance(3)
    expect(owner.attributes.normalDamageBonus).toBeCloseTo(initial)
    battle.advance(4)
    const procs = battle.events.filter(event => event.type === 'statusAdded' && event.effectSource === 'accessory')
    expect(procs.map(event => event.time)).toEqual([1, 9])
  })
})
