import { describe, expect, it } from 'vitest'
import { campaignChapters, campaignStages, huntingStages } from '../content/stages'
import { FORGE_MATERIAL_ID } from '../content/loot'
import { isRecruitmentResource, recruitmentRewards } from '../content/recruitRewards'
import { upgradeEquipment } from './forge'
import type { SaveData } from './model'
import { buyFragments } from './recruitment'
import { rewardVictory } from './rewards'
import { createSave } from './save'
import { upgradeWeapon } from './weapons'

function limitedResources(save: SaveData) {
  return Object.fromEntries(Object.entries(save.resources).filter(([id]) => isRecruitmentResource(id)))
}

describe('first-clear recruitment rewards', () => {
  it('pays the ticket and choice schedule once, retaining only existing first-clear records', () => {
    let save = createSave()
    const milestones = [
      { tickets: 15, records: 14, rChoice30: 1, rChoice60: 1 },
      { tickets: 35, records: 30, choice20: 1, choice30: 1 },
      { tickets: 60, records: 82, choice30: 2, choice40: 1 },
      { tickets: 90, records: 134, choice50: 1, choice60: 1 },
      { tickets: 125, records: 194, choice50: 2, choice60: 2 },
    ]
    for (const [index, chapter] of campaignChapters.entries()) {
      for (const stage of chapter.stages) {
        const victory = rewardVictory(save, stage.id, 71)
        expect(victory.resources).toMatchObject(recruitmentRewards(stage.number))
        save = victory.save
        const replay = rewardVictory(save, stage.id, 72)
        expect(replay.resources).toEqual({ [FORGE_MATERIAL_ID]: stage.forgeDust })
        expect(limitedResources(replay.save)).toEqual(limitedResources(save))
      }
      expect(save.resources).toMatchObject(milestones[index])
    }
    for (const hunt of huntingStages) {
      const [setId] = hunt.rewardSets
      const first = rewardVictory(save, hunt.id, 71, setId)
      const repeat = rewardVictory(first.save, hunt.id, 72, setId)
      expect(limitedResources(repeat.save)).toEqual(limitedResources(save))
    }
  })

  it('keeps 1,000 replays and subsequent gear and weapon feed refunds outside character progression', () => {
    const cleared = campaignStages.reduce((save, stage) => rewardVictory(save, stage.id, 71).save, createSave())
    const original = limitedResources(cleared)
    let save = cleared
    for (let run = 0; run < 1000; run++) save = rewardVictory(save, 'forest', run).save
    expect(save.equipment.length).toBeGreaterThanOrEqual(cleared.equipment.length + 1000)
    expect(save.weapons.length).toBe(cleared.weapons.length + 2000)
    expect(save.resources[FORGE_MATERIAL_ID]).toBe(cleared.resources[FORGE_MATERIAL_ID] + 12000)
    expect(limitedResources(save)).toEqual(original)

    const armor = upgradeEquipment(save, save.equipment.at(-1)!.id, {
      materialCount: 0, fodderIds: save.weapons.slice(-16).map(item => item.id),
    })
    const weapon = upgradeWeapon(armor, armor.weapons.at(-1)!.id, {
      materialCount: 0, fodderIds: armor.equipment.slice(-17, -1).map(item => item.id),
    })
    expect(armor.resources[FORGE_MATERIAL_ID]).toBeGreaterThan(save.resources[FORGE_MATERIAL_ID])
    expect(weapon.resources[FORGE_MATERIAL_ID]).toBeGreaterThan(armor.resources[FORGE_MATERIAL_ID])
    expect(limitedResources(weapon)).toEqual(original)
    expect(weapon.recruitment).toEqual(cleared.recruitment)
    expect(weapon.characterProgress).toEqual(cleared.characterProgress)
    // Only the 194 first-clear records are spendable. The next price boundary is 196 for 79 fragments.
    expect(buyFragments(weapon, 'tank', 78).resources.records).toBe(2)
    expect(buyFragments(weapon, 'tank', 79)).toBe(weapon)
  })

  it('keeps practice victories out of the recruitment economy', () => {
    const victory = rewardVictory(createSave('sandbox'), 'forest', 71)
    expect(limitedResources(victory.save)).toEqual({})
  })

  it('rejects a balance overflow before publishing a first clear', () => {
    const save = { ...createSave(), resources: { tickets: Number.MAX_SAFE_INTEGER } }
    expect(() => rewardVictory(save, 'forest', 71)).toThrow('超过存档容量')
    expect(save.clears).toEqual({})
    expect(save.resources).toEqual({ tickets: Number.MAX_SAFE_INTEGER })
  })
})
