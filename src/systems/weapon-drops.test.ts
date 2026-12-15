import { describe, expect, it } from 'vitest'
import { campaignStages, validateContent, weaponTemplates } from '../content'
import { createSave, equipWeapon, migrateSave, rewardVictory } from './index'

describe('mainline weapon rewards', () => {
  it('covers the four available types at each early rarity through ordinary wins', () => {
    let save = createSave()
    for (const stage of campaignStages) {
      const victory = rewardVictory(save, stage.id, 17)
      expect(victory.weapons.map(weapon => weapon.templateId)).toEqual(stage.weaponDrops ?? [])
      for (const weapon of victory.weapons) {
        expect(weapon).toMatchObject({ upgradeLevel: 0, upgradeXp: 0, refinementLevel: 1, locked: false })
        expect(['common', 'fine', 'rare']).toContain(weaponTemplates[weapon.templateId].rarity)
      }
      save = victory.save
      const quality = { '1-3': 'common', '1-8': 'fine', '2-10': 'rare' }[stage.number]
      if (quality) {
        const availableTypes = save.weapons.map(weapon => weaponTemplates[weapon.templateId])
          .filter(template => template.rarity === quality)
          .map(template => template.weaponType)
        expect(new Set(availableTypes)).toEqual(new Set(['sword', 'polearm', 'ranged', 'catalyst']))
      }
    }
    expect(new Set(save.weapons.map(weapon => weapon.id)).size).toBe(save.weapons.length)
    expect(validateContent()).toEqual([])
  })

  it('gives an existing Chapter 3 save a predictable weapon on replay, with unique persisted instances', () => {
    const clearData = Object.fromEntries(campaignStages.map(stage => [stage.id, 1]))
    const formerSave = migrateSave({ ...createSave(), clears: clearData })
    const first = rewardVictory(formerSave, 'crystal-3-10', 4)
    expect(first.firstClear).toBe(false)
    expect(first.weapons.map(weapon => weapon.templateId)).toEqual(['weapon-standard-sword'])
    const second = rewardVictory(first.save, 'crystal-3-10', 5)
    expect(second.weapons.map(weapon => weapon.templateId)).toEqual(['weapon-standard-sword'])
    expect(second.weapons[0].id).not.toBe(first.weapons[0].id)
    const afterEquip = equipWeapon(second.save, 'tank', first.weapons[0].id)
    expect(migrateSave(afterEquip).weapons[0]).toMatchObject({ equippedTo: 'tank' })
  })
})
