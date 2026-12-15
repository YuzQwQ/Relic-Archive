import { describe, expect, it } from 'vitest'
import { equipmentRarities, equipmentTemplates, FORGE_MATERIAL_ID, getEquipmentAffixRolls, getWeaponAttributes, weaponTemplates } from '../content'
import { Battle } from '../core/battle'
import {
  addEquipment, buildBattle, createSave, equipItem, getActiveSets, getCharacterStats, getEquipmentAttributes,
  getEquipmentFeedXp, getEquipmentUpgradeProgress, migrateSave, previewEquipmentUpgrade, selectSkill, toggleLocked, upgradeEquipment,
} from './index'
import type { EquipmentInstance, SaveData } from './model'

function stock(dust = 100) {
  const save = addEquipment(createSave(), 'fogroot-chest', () => 0.23, { rarity: 'fine' }).save
  const [armor, seal, bark] = save.equipment
  return { save: { ...save, resources: { records: 12, [FORGE_MATERIAL_ID]: dust } }, armor, seal, bark }
}

function request(materialCount: number, ...fodderIds: string[]) {
  return { materialCount, fodderIds }
}

function itemIn(save: SaveData, item: EquipmentInstance) {
  const found = save.equipment.find(candidate => candidate.id === item.id)
  if (!found) throw new Error('强化目标不在仓库中')
  return found
}

describe('equipment reinforcement', () => {
  it.each([
    ['common', 4, 1.4, 1.8, 2, 1.6],
    ['fine', 8, 1.8, 2.6, 3, 2.2],
    ['rare', 12, 2.2, 3.4, 4, 2.8],
    ['epic', 16, 2.6, 4.2, 5, 3.4],
    ['legendary', 20, 3, 5, 6, 4],
  ] as const)('uses the linear %s multipliers for armor and weapons', (rarity, cap, base, main, attack, secondary) => {
    const armor = { templateId: 'vanguard-chest', rarity, mainStat: 'maxHp', upgradeLevel: 0 } as const
    const sword = rarity === 'common' ? weaponTemplates['weapon-training-sword'] : { ...weaponTemplates['weapon-standard-sword'], rarity }
    const freshArmor = getEquipmentAttributes(armor)
    const fullArmor = getEquipmentAttributes(armor, cap)
    expect(fullArmor.base[0].value).toBeCloseTo(freshArmor.base[0].value * base)
    expect(fullArmor.main.value).toBeCloseTo(freshArmor.main.value * main)

    const freshSword = getWeaponAttributes(sword, 0)
    const fullSword = getWeaponAttributes(sword, cap)
    expect(fullSword.base.value).toBeCloseTo(freshSword.base.value * attack)
    if (rarity === 'common') expect(fullSword.secondary).toBeUndefined()
    else expect(fullSword.secondary?.value).toBeCloseTo(freshSword.secondary!.value * secondary)
  })

  it('applies special growth only to the increase in an accessory or weapon secondary stat', () => {
    const accessory = { templateId: 'starweave-accessory', rarity: 'rare', mainStat: 'damageReduction', upgradeLevel: 0 } as const
    expect(getEquipmentAttributes(accessory).main.value).toBeCloseTo(.05 * 2.61 / 3.4)
    expect(getEquipmentAttributes(accessory, 12).main.value).toBeCloseTo(.05 * 2.61 / 3.4 * 1.6)
    const staff = weaponTemplates['weapon-test-recharge-catalyst']
    expect(getWeaponAttributes(staff, 0).secondary?.value).toBeCloseTo(.05 * 2.22 / 3.4)
    expect(getWeaponAttributes(staff, 16).secondary?.value).toBeCloseTo(.05 * 2.22 / 3.4 * 1.9)
  })

  it.each([
    ['common', 4, 40], ['fine', 8, 120], ['rare', 12, 360], ['epic', 16, 720], ['legendary', 20, 1400],
  ] as const)('uses the %s curve to reach +%i at %i total XP', (rarity, cap, cost) => {
    const templateId = 'test-forge-' + rarity
    equipmentTemplates[templateId] = {
      ...equipmentTemplates['vanguard-chest'], id: templateId, rarities: [rarity], defaultRarity: rarity,
    }
    try {
      const { save } = stock(cost)
      const { save: ready, item: target } = addEquipment(save, templateId, () => 0.45, { rarity })
      expect(target).toBeDefined()
      const beforeCap = upgradeEquipment(ready, target!.id, request(cost - 1))
      const finalCost = equipmentRarities[rarity].upgradeCosts.at(-1)!
      expect(getEquipmentUpgradeProgress(itemIn(beforeCap, target!))).toEqual({
        level: cap - 1, maxLevel: cap, xp: finalCost - 1, nextLevelXp: finalCost,
      })
      const full = upgradeEquipment(beforeCap, target!.id, request(1))
      expect(getEquipmentUpgradeProgress(itemIn(full, target!))).toEqual({ level: cap, maxLevel: cap, xp: 0, nextLevelXp: null })
      expect(upgradeEquipment(full, target!.id, request(0, ready.equipment[1].id))).toBe(full)
    } finally {
      delete equipmentTemplates[templateId]
    }
  })

  it('spends dust and spare gear together while keeping the target and unrelated save fields', () => {
    const { save, armor, seal, bark } = stock()
    const targetSave = toggleLocked(equipItem(save, 'tank', armor.id), armor.id)
    const inputs = request(25, seal.id, bark.id)
    const before = getEquipmentAttributes(armor)
    const preview = previewEquipmentUpgrade(targetSave, armor.id, inputs)
    expect(preview).toMatchObject({
      before: { level: 0, xp: 0 }, after: { level: 4, xp: 0 },
      spentMaterials: 25, fodderXp: 15, refundedMaterials: 0, gainedXp: 40,
      baseBefore: before.base, mainBefore: before.main,
    })
    expect(preview?.baseAfter[0].value).toBeCloseTo(before.base[0].value * 1.4)
    expect(preview?.mainAfter.value).toBeCloseTo(before.main.value * 1.8)

    const modified = upgradeEquipment(targetSave, armor.id, inputs)
    expect(modified.equipment).toEqual([{ ...armor, equippedTo: 'tank', locked: true, upgradeLevel: 4, upgradeXp: 0 }])
    expect(modified.resources).toEqual({ records: 12, [FORGE_MATERIAL_ID]: 75 })
    expect(targetSave.equipment).toHaveLength(3)
    expect(targetSave.resources[FORGE_MATERIAL_ID]).toBe(100)
    expect(modified.formation).toBe(targetSave.formation)
    expect(modified.nextEquipmentId).toBe(targetSave.nextEquipmentId)
    expect(upgradeEquipment(modified, armor.id, inputs)).toBe(modified)
  })

  it('preserves every input when a stale or invalid selection would make the transaction unsafe', () => {
    const { save, armor, seal, bark } = stock()
    const inputs = request(12, bark.id, seal.id)
    expect(previewEquipmentUpgrade(save, armor.id, inputs)).toBeDefined()
    const invalid = [
      [toggleLocked(save, bark.id), inputs],
      [equipItem(save, 'healer', bark.id), inputs],
      [save, request(12, seal.id, seal.id)],
      [save, request(12, seal.id, armor.id)],
      [save, request(12, seal.id, 'missing')],
      [save, request(101, seal.id)],
      [save, request(-1, seal.id)],
      [save, request(0.5, seal.id)],
      [save, request(Number.NaN, seal.id)],
      [save, request(0)],
    ] as const
    for (const [state, selection] of invalid) {
      const snapshot = structuredClone(state)
      expect(previewEquipmentUpgrade(state, armor.id, selection)).toBeUndefined()
      expect(upgradeEquipment(state, armor.id, selection)).toBe(state)
      expect(state).toEqual(snapshot)
    }
    expect(upgradeEquipment(save, 'missing', inputs)).toBe(save)
  })

  it('includes partial XP in rarity-specific refunds and returns cap overflow as dust', () => {
    const { save, armor, bark } = stock(102)
    const { save: stocked, item: blue } = addEquipment(save, 'fogroot-chest', () => 0.4, { rarity: 'rare' })
    const almostFull = upgradeEquipment(stocked, armor.id, request(34))
    const greenTrained = upgradeEquipment(almostFull, bark.id, request(26))
    const trained = upgradeEquipment(greenTrained, blue!.id, request(41))
    expect(getEquipmentFeedXp(itemIn(trained, bark))).toBe(10 + 26)
    expect(getEquipmentFeedXp(itemIn(trained, blue!))).toBe(20 + 36)

    const inputs = request(1, bark.id)
    expect(previewEquipmentUpgrade(trained, armor.id, inputs)).toMatchObject({
      after: { level: 4, xp: 0 }, spentMaterials: 1, fodderXp: 36, gainedXp: 6, refundedMaterials: 31,
    })
    const upgraded = upgradeEquipment(trained, armor.id, inputs)
    expect(upgraded.resources[FORGE_MATERIAL_ID]).toBe(31)
    expect(upgraded.equipment.some(item => item.id === bark.id)).toBe(false)
  })

  it('derives shared values by slot, quality and level while respecting distinct growth coefficients', () => {
    let save = createSave()
    const items: EquipmentInstance[] = []
    for (const templateId of ['fogroot-chest', 'ember-chest', 'ember-feet']) {
      const next = addEquipment(save, templateId, () => .31, { rarity: 'rare', mainStat: templateId.endsWith('feet') ? 'energyRecharge' : 'maxHp' })
      expect(next.item).toBeDefined()
      items.push(next.item!)
      save = next.save
    }
    const [bark, coat, boot] = items
    const a = getEquipmentAttributes(bark, 12)
    expect(a).toEqual(getEquipmentAttributes(coat, 12))
    expect(a.base.find(mod => mod.stat === 'maxHp')?.value).toBeCloseTo(100.35)
    expect(a.main.value).toBeCloseTo(195.75)
    expect(getEquipmentAttributes(boot, 12).main).toMatchObject({ stat: 'energyRecharge', mode: 'flat' })
    const energy = getEquipmentAttributes(boot, 0).main.value
    expect(energy).toBeCloseTo(.08 * 2.61 / 3.4)
    expect(getEquipmentAttributes(boot, 12).main.value).toBeCloseTo(energy * 1.9)
    expect(bark.affixes).toHaveLength(2)
    expect(new Set(bark.affixes.map(affix => affix.stat)).size).toBe(2)
    expect(bark.affixes.every(affix => getEquipmentAffixRolls('rare', 'maxHp').some(roll =>
      roll.stat === affix.stat && affix.value >= roll.min && affix.value <= roll.max))).toBe(true)
    expect(addEquipment(save, 'fogroot-chest', () => 0, { rarity: 'common' }).save).toBe(save)
    expect(addEquipment(save, 'fogroot-chest', () => 0, { mainStat: 'attackSpeed' }).save).toBe(save)
  })

  it('applies both reinforced curves in battle while retaining affixes across saved upgrades', () => {
    const { save } = stock(720)
    const chest = addEquipment(save, 'fogroot-chest', () => .38, { rarity: 'rare', mainStat: 'maxHp' })
    const accessory = addEquipment(chest.save, 'fogroot-accessory', () => .31, { rarity: 'fine', mainStat: 'healingReceivedBonus' })
    const wrists = addEquipment(accessory.save, 'fogroot-wrists', () => .26, { rarity: 'fine', mainStat: 'resistance' })
    const armor = chest.item!
    const seed = accessory.item!
    const equipped = equipItem(equipItem(wrists.save, 'tank', armor.id), 'tank', seed.id)
    const worn = equipItem(equipped, 'tank', wrists.item!.id)
    const before = getCharacterStats(worn, 'tank')
    const leveled = upgradeEquipment(upgradeEquipment(worn, armor.id, request(360)), seed.id, request(120))
    const afterSave = migrateSave(JSON.parse(JSON.stringify(leveled)))
    expect(afterSave).toEqual(leveled)
    const after = getCharacterStats(afterSave, 'tank')

    expect(itemIn(afterSave, armor).affixes).toEqual(armor.affixes)
    expect(itemIn(afterSave, seed).affixes).toEqual(seed.affixes)
    expect(getActiveSets(afterSave, 'tank')).toEqual(getActiveSets(worn, 'tank'))
    const baseDelta = 2.23 * (1 - 1 / 2.2)
    const mainDelta = 2.61 * (1 - 1 / 3.4)
    expect(after.maxHp).toBeCloseTo(before.maxHp + (45 * baseDelta + 75 * mainDelta) * 1.1)
    expect(after.healingReceivedBonus).toBeCloseTo(before.healingReceivedBonus + .12 * 1.19 * (1 - 1 / 2.6))
    expect(after.defense).toBeCloseTo(before.defense + 8 * baseDelta)
    expect(after.resistance).toBeCloseTo(before.resistance + 4 * baseDelta * 1.15)

    const fight = new Battle(buildBattle(selectSkill({ ...afterSave, slot: 'sandbox' }, 'healer', 'healing-cross'), 'forest', {
      autoSkills: false, allyStats: { healer: { initialEnergy: 45 } },
    }))
    expect(fight.unitStats('tank')).toEqual(after)
    const tank = fight.units.find(unit => unit.id === 'tank')!
    tank.hp = 500
    expect(fight.cast('healer')).toBe(true)
    const heal = fight.events.find(event => event.type === 'heal' && event.targetId === 'tank')
    expect(heal?.healingCalculation?.receivedMultiplier).toBeCloseTo(1 + after.healingReceivedBonus)
  })
})
