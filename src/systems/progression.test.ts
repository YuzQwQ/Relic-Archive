import { describe, expect, it } from 'vitest'
import { campaignStages, chapterStages } from '../content/stages'
import { Battle } from '../core/battle'
import {
  addEquipment, buildBattle, claimHuntReward, createSave, equipItem, getAdventureProgress, getCharacterStats,
  migrateSave, rewardVictory, SAVE_VERSION,
} from './index'

describe('adventure company progression', () => {
  it('awards experience once per mainline stage and applies the next level to the whole roster', () => {
    const fresh = createSave()
    const opening = rewardVictory(fresh, chapterStages[0].id, 17)
    expect(opening).toMatchObject({ adventureXpGained: 100, previousAdventureLevel: 1, save: { level: 1 } })
    expect(getAdventureProgress(opening.save)).toMatchObject({ xp: 100, xpIntoLevel: 100, xpForNextLevel: 200 })
    const repeat = rewardVictory(opening.save, chapterStages[0].id, 17)
    expect(repeat.adventureXpGained).toBe(0)
    expect(getAdventureProgress(repeat.save)).toEqual(getAdventureProgress(opening.save))

    const second = rewardVictory(repeat.save, chapterStages[1].id, 17)
    expect(second).toMatchObject({ adventureXpGained: 100, previousAdventureLevel: 1, save: { level: 2 } })
    for (const id of second.save.characters) {
      const original = getCharacterStats(fresh, id)
      const leveled = getCharacterStats(second.save, id)
      expect(leveled.maxHp).toBeGreaterThan(original.maxHp)
      expect(leveled.attack).toBeGreaterThan(original.attack)
    }
    const battle = new Battle(buildBattle(second.save, chapterStages[2].id, { seed: 17 }))
    const tank = battle.units.find(unit => unit.id === 'tank')!
    expect(tank.hp).toBe(getCharacterStats(second.save, 'tank').maxHp)
  })

  it('restores experience from an old campaign without reapplying the accessory migration', () => {
    const equipped = addEquipment(createSave(), 'vanguard-accessory', () => 0, { rarity: 'common' })
    const profile = equipItem(equipItem(equipped.save, 'tank', equipped.save.equipment[0].id), 'tank', equipped.item!.id)
    const previous = {
      ...profile, version: 4, clears: Object.fromEntries(campaignStages.slice(0, 20).map(stage => [stage.id, 9])),
      resources: { records: 98 },
    }
    const migrated = migrateSave(previous)
    expect(migrated).toMatchObject({ version: SAVE_VERSION, level: 5, clears: previous.clears, resources: previous.resources })
    expect(migrated.equipment).toEqual(previous.equipment)
    expect(getAdventureProgress(migrated)).toMatchObject({ xp: 2000, xpIntoLevel: 0, xpForNextLevel: 1000 })
    expect(migrateSave(migrated)).toEqual(migrated)
    expect(migrateSave(createSave()).level).toBe(1)
  })

  it('keeps earlier clear levels, reaches the cap at 5-10 and excludes hunting experience', () => {
    const final = campaignStages.at(-1)!
    const profile = migrateSave({
      ...createSave(), clears: Object.fromEntries(campaignStages.slice(0, -1).map(stage => [stage.id, 1])),
    })
    const thirdChapterClear = migrateSave({
      ...createSave(), clears: Object.fromEntries(campaignStages.slice(0, 30).map(stage => [stage.id, 1])),
    })
    expect(getAdventureProgress(thirdChapterClear)).toMatchObject({ level: 6, xp: 3000, xpForNextLevel: 1000 })
    expect(getAdventureProgress(profile)).toMatchObject({ level: 7, xp: 4900, xpIntoLevel: 900, xpForNextLevel: 1000 })
    const capped = rewardVictory(profile, final.id, 19)
    expect(capped.save.level).toBe(8)
    expect(getAdventureProgress(capped.save)).toMatchObject({ level: 8, maxLevel: 8, xp: 5000, xpForNextLevel: null })

    const hunted = claimHuntReward({
      ...capped.save, pendingHuntReward: { stageId: 'hunt-cooling', seed: 19, setId: 'railsteel' },
    }, 'railsteel')!
    expect(hunted).toMatchObject({ adventureXpGained: 0, firstClear: true })
    expect(getAdventureProgress(hunted.save)).toEqual(getAdventureProgress(capped.save))
    expect(getAdventureProgress({ clears: { 'hunt-cooling': 20, unknown: 100 } }).xp).toBe(0)
  })
})
