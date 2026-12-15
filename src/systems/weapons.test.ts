import { describe, expect, it } from 'vitest'
import { characters, FORGE_MATERIAL_ID, getWeaponAttributes, weaponTemplates, weaponTypes } from '../content'
import { Battle } from '../core/battle'
import {
  addWeapon, buildBattle, createSave, equipItem, equipWeapon, getActiveSets, getCharacterStats,
  getEquippedWeapon, getUpgradeFodder, getWeaponUpgradeProgress, migrateSave, previewEquipmentUpgrade,
  previewWeaponRefinement, previewWeaponUpgrade, refineWeapon, toggleLocked, toggleWeaponLocked,
  unequipWeapon, upgradeEquipment, upgradeWeapon,
} from './index'
import type { SaveData } from './model'

const sword = 'weapon-standard-sword'
const focus = 'weapon-test-recharge-catalyst'

function grant(save: SaveData, templateId: string) {
  const result = addWeapon(save, templateId)
  expect(result.item).toBeDefined()
  return { save: result.save, item: result.item! }
}

describe('weapon loadout', () => {
  it('enforces the five categories and replaces or transfers a single weapon', () => {
    expect(Object.keys(weaponTypes)).toEqual(['sword', 'greatsword', 'polearm', 'ranged', 'catalyst'])
    expect(Object.fromEntries(Object.values(characters).map(role => [role.id, role.weaponType]))).toEqual({
      tank: 'sword', melee: 'sword', pierce: 'polearm', ranged: 'ranged',
      mage: 'catalyst', healer: 'catalyst', support: 'catalyst', debuff: 'catalyst',
      bran: 'greatsword', marta: 'greatsword', nora: 'ranged', hettie: 'polearm',
      mira: 'ranged', sera: 'catalyst', herd: 'polearm', liv: 'catalyst', oren: 'polearm',
    })
    const first = grant(createSave(), sword)
    const second = grant(equipWeapon(first.save, 'tank', first.item.id), 'weapon-training-sword')
    expect(equipWeapon(second.save, 'mage', second.item.id)).toBe(second.save)
    const replaced = equipWeapon(second.save, 'tank', second.item.id)
    const moved = equipWeapon(replaced, 'melee', second.item.id)
    expect(getEquippedWeapon(moved, 'tank')).toBeUndefined()
    expect(getEquippedWeapon(moved, 'melee')?.id).toBe(second.item.id)
    expect(getEquippedWeapon(unequipWeapon(moved, 'melee', second.item.id), 'melee')).toBeUndefined()
    expect(moved.equipment).toEqual(first.save.equipment)
    expect(getActiveSets(moved, 'melee')).toEqual(getActiveSets(first.save, 'melee'))
  })

  it('uses deterministic attributes in both the character panel and the battle loadout', () => {
    const first = grant(createSave(), sword)
    const second = grant(first.save, sword)
    const attributes = getWeaponAttributes(weaponTemplates[sword], 0)
    const other = getWeaponAttributes(weaponTemplates['weapon-standard-polearm'], 0)
    expect(attributes.base.value).toBe(other.base.value)
    const equipped = equipWeapon(equipWeapon(second.save, 'tank', first.item.id), 'melee', second.item.id)
    const panel = getCharacterStats(equipped, 'tank')
    expect(panel.attack - getCharacterStats(first.save, 'tank').attack)
      .toBeCloseTo(attributes.base.value + attributes.secondary!.value)
    const unit = new Battle(buildBattle(equipped, 'forest', { seed: 11 })).units.find(unit => unit.id === 'tank')!
    expect(unit.attributes.attack).toBeCloseTo(panel.attack)
    expect(unit.attributes.damageBonus).toBeCloseTo(panel.damageBonus)
  })

  it('migrates old saves and round-trips weapon ownership, XP, refinement and lock state', () => {
    const { weapons: _weapons, nextWeaponId: _next, ...previous } = createSave()
    const migrated = migrateSave({ ...previous, version: 5 })
    expect(migrated.weapons).toEqual([])
    expect(migrated.equipment).toEqual(previous.equipment)
    const first = grant({ ...migrated, resources: { [FORGE_MATERIAL_ID]: 120 } }, sword)
    const second = grant(first.save, sword)
    const upgraded = upgradeWeapon(second.save, first.item.id, 31)
    const refined = refineWeapon(upgraded, first.item.id, second.item.id)
    const equipped = toggleWeaponLocked(equipWeapon(refined, 'tank', first.item.id), first.item.id)
    const roundTrip = migrateSave(JSON.parse(JSON.stringify(equipped)))
    expect(roundTrip.weapons).toEqual(equipped.weapons)
    expect(roundTrip.resources).toEqual(equipped.resources)
    const invalid = migrateSave({ ...roundTrip, weapons: [{ ...roundTrip.weapons[0], equippedTo: 'mage' }, roundTrip.weapons[0]] })
    expect(invalid.weapons).toHaveLength(1)
    expect(invalid.weapons[0].equippedTo).toBeUndefined()
  })
})

describe('weapon training and refinement', () => {
  it('matches the upgrade preview and carries excess dust over at the level cap', () => {
    const { save, item } = grant({ ...createSave(), resources: { [FORGE_MATERIAL_ID]: 400 } }, sword)
    const preview = previewWeaponUpgrade(save, item.id, 400)!
    expect(preview.after.level).toBe(12)
    expect(preview.refundedMaterials).toBe(40)
    expect(preview.baseAfter.value).toBeGreaterThan(preview.baseBefore.value)
    expect(preview.secondaryAfter!.value).toBeGreaterThan(preview.secondaryBefore!.value)
    const upgraded = upgradeWeapon(save, item.id, 400)
    expect(getWeaponUpgradeProgress(upgraded.weapons[0])).toEqual(preview.after)
    expect(upgraded.resources[FORGE_MATERIAL_ID]).toBe(40)
    expect(upgradeWeapon(upgraded, item.id, 1)).toBe(upgraded)
    expect(upgradeWeapon(save, item.id, 401)).toBe(save)
    expect(upgradeWeapon(save, item.id, 0.5)).toBe(save)
  })

  it('protects locked and worn copies and refunds completed and partial XP once', () => {
    const first = grant({ ...createSave(), resources: { [FORGE_MATERIAL_ID]: 100 } }, sword)
    const { save, item } = grant(first.save, sword)
    const spent = upgradeWeapon(save, item.id, 71)
    const target = first.item.id
    expect(previewWeaponRefinement(toggleWeaponLocked(spent, item.id), target, item.id)).toBeUndefined()
    expect(previewWeaponRefinement(equipWeapon(spent, 'tank', item.id), target, item.id)).toBeUndefined()
    expect(previewWeaponRefinement(spent, target, target)).toBeUndefined()
    expect(previewWeaponRefinement(spent, target, item.id)).toEqual({ before: 1, after: 2, refundedMaterials: 63 })
    const refined = refineWeapon(spent, target, item.id)
    expect(refined.weapons[0].refinementLevel).toBe(2)
    expect(refined.resources[FORGE_MATERIAL_ID]).toBe(92)
    expect(refineWeapon(refined, target, item.id)).toBe(refined)
    expect(getWeaponUpgradeProgress(refined.weapons[0]).level).toBe(0)
  })

  it('preserves the copies in refined materials and rejects an overflow without consuming them', () => {
    const first = grant(createSave(), focus)
    const second = grant(first.save, focus)
    const third = grant(second.save, focus)
    const fourth = grant(third.save, focus)
    const fifth = grant(fourth.save, focus)
    const sixth = grant(fifth.save, focus)
    const rankTwo = refineWeapon(sixth.save, first.item.id, second.item.id)
    const rankThree = refineWeapon(refineWeapon(rankTwo, third.item.id, fourth.item.id), third.item.id, fifth.item.id)
    const rankFour = refineWeapon(rankThree, first.item.id, sixth.item.id)
    const full = refineWeapon(rankThree, first.item.id, third.item.id)
    expect(full.weapons.find(item => item.id === first.item.id)?.refinementLevel).toBe(5)
    expect(refineWeapon(full, first.item.id, sixth.item.id)).toBe(full)
    expect(refineWeapon(rankFour, first.item.id, third.item.id)).toBe(rankFour)
  })

  it('feeds armor and a refined weapon together, returning overflow and crediting each copy once', () => {
    const target = grant({ ...createSave(), resources: { [FORGE_MATERIAL_ID]: 100 } }, 'weapon-training-sword')
    const first = grant(target.save, sword)
    const second = grant(first.save, sword)
    const trainedMaterial = upgradeWeapon(second.save, first.item.id, 23)
    const refined = refineWeapon(trainedMaterial, first.item.id, second.item.id)
    const save = upgradeWeapon(refined, target.item.id, 36)
    const recipe = { materialCount: 1, fodderIds: [save.equipment[0].id, first.item.id] }
    const preview = previewWeaponUpgrade(save, target.item.id, recipe)!
    expect(preview).toMatchObject({ after: { level: 4, xp: 0 }, fodderXp: 65, gainedXp: 4, refundedMaterials: 62 })

    const result = upgradeWeapon(save, target.item.id, recipe)
    expect(result.weapons).toHaveLength(1)
    expect(result.weapons[0]).toMatchObject({ id: target.item.id, upgradeLevel: 4, refinementLevel: 1 })
    expect(result.equipment.map(item => item.id)).toEqual([save.equipment[1].id])
    expect(result.resources[FORGE_MATERIAL_ID]).toBe(102)
    expect(upgradeWeapon(result, target.item.id, recipe)).toBe(result)
  })

  it('uses the same weapon fodder values when strengthening defense equipment', () => {
    const { save, item } = grant(createSave(), 'weapon-training-sword')
    const [armor, accessory] = save.equipment
    const request = { materialCount: 0, fodderIds: [item.id, accessory.id] }
    expect(previewEquipmentUpgrade(save, armor.id, request)).toMatchObject({ after: { level: 1, xp: 4 }, fodderXp: 10 })
    const result = upgradeEquipment(save, armor.id, request)
    expect(result.weapons).toEqual([])
    expect(result.equipment).toEqual([{ ...armor, upgradeLevel: 1, upgradeXp: 4 }])
    expect(upgradeEquipment(result, armor.id, request)).toBe(result)
  })

  it('rejects locked, worn, self, duplicate and missing fodder as one transaction', () => {
    const target = grant(createSave(), sword)
    const donor = grant(target.save, sword)
    const [armor, charm] = donor.save.equipment
    let save = equipItem(donor.save, 'tank', armor.id)
    save = toggleLocked(save, charm.id)
    save = equipWeapon(save, 'melee', donor.item.id)
    expect(getUpgradeFodder(save, target.item.id)).toEqual([])
    for (const id of [armor.id, charm.id, donor.item.id, target.item.id, 'unused']) {
      expect(upgradeWeapon(save, target.item.id, { materialCount: 0, fodderIds: [id] })).toBe(save)
    }
    save = unequipWeapon(save, 'melee', donor.item.id)
    expect(upgradeWeapon(save, target.item.id, { materialCount: 0, fodderIds: [donor.item.id, donor.item.id] })).toBe(save)
    save = toggleWeaponLocked(save, donor.item.id)
    expect(upgradeWeapon(save, target.item.id, { materialCount: 0, fodderIds: [donor.item.id] })).toBe(save)
  })
})
