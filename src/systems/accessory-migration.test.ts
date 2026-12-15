import { expect, it } from 'vitest'
import { equipmentTemplates } from '../content'
import type { EquipmentRarity } from '../content'
import { addEquipment, createSave, equipItem, getActiveSets, getEquipped, migrateSave, SAVE_VERSION } from './index'

it('keeps worn legacy accessories and replaces the missing set piece once on a V3 reload', () => {
  let save = createSave()
  const equip = (character: string, templateId: string, rarity: EquipmentRarity) => {
    const added = addEquipment(save, templateId, () => 0.31, { rarity })
    save = equipItem(added.save, character, added.item!.id)
    return added.item!.id
  }

  const replacedHead = equip('melee', 'fogroot-head', 'rare')
  for (const slot of ['chest', 'wrists', 'feet']) equip('melee', `ember-${slot}`, 'rare')
  const pendantId = equip('melee', 'ember-accessory', 'rare')

  equip('tank', 'fogroot-head', 'fine')
  equip('tank', 'fogroot-wrists', 'fine')
  equip('tank', 'vanguard-chest', 'fine')
  const replacedFeet = equip('tank', 'mosswalker-feet', 'fine')
  equip('tank', 'vanguard-accessory', 'fine')
  equip('pierce', 'railsteel-accessory', 'rare')

  const original = {
    ...save, version: 3, resources: { 'forge-dust': 97 }, clears: { forest: 3 },
    equipment: save.equipment.map(item => item.id === pendantId ? { ...item, upgradeLevel: 5, upgradeXp: 8, locked: true } : item),
  }
  const migrated = migrateSave(original)
  expect(migrated.version).toBe(SAVE_VERSION)
  expect(migrated.accessoryArmorRestored).toBe(2)
  expect(migrated.equipment).toHaveLength(original.equipment.length + 2)
  expect(migrated.equipment.find(item => item.id === pendantId)).toEqual(original.equipment.find(item => item.id === pendantId))
  expect(migrated.equipment.find(item => item.id === replacedHead)?.equippedTo).toBeUndefined()
  expect(migrated.equipment.find(item => item.id === replacedFeet)?.equippedTo).toBeUndefined()
  expect(getActiveSets(migrated, 'melee').map(bonus => [bonus.setId, bonus.pieces])).toEqual([['ember', 2], ['ember', 4]])
  expect(getActiveSets(migrated, 'tank').map(bonus => bonus.setId)).toEqual(['fogroot', 'vanguard'])
  expect(getActiveSets(migrated, 'pierce')).toEqual([])
  expect(getEquipped(migrated, 'melee').filter(item => equipmentTemplates[item.templateId].set === 'ember').every(item => item.rarity === 'rare')).toBe(true)
  expect(migrated.resources).toEqual({ ...original.resources, tickets: 1 })
  expect(migrated.clears).toEqual(original.clears)
  expect(migrateSave(migrated)).toEqual(migrated)
})
