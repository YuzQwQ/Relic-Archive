import { describe, expect, it } from 'vitest'
import { campaignStages, FORGE_MATERIAL_ID, getTowerStage, isHuntStage, stages, towerStages, validateContent } from '../content'
import { buildBattle, claimHuntReward, createSave, getAdventureProgress, isStageUnlocked, migrateSave, rewardVictory } from './index'

const campaignClears = (count: number) => Object.fromEntries(campaignStages.slice(0, count).map(stage => [stage.id, 1]))

describe('回响之塔', () => {
  it('registers 30 playable floors separately from the campaign and hunting stages', () => {
    expect(validateContent()).toEqual([])
    expect(towerStages).toHaveLength(30)
    const save = createSave()
    for (const [index, stage] of towerStages.entries()) {
      const floor = index + 1
      expect(stage).toMatchObject({ floor, id: `tower-${floor}`, number: `T-${floor}` })
      expect(getTowerStage(stage.id)).toBe(stages[stage.id])
      expect(isHuntStage(stage.id)).toBe(false)
      expect(buildBattle(save, stage.id).units.filter(unit => unit.team === 'enemy')).toHaveLength(stage.enemies.length)
    }
    expect(campaignStages.some(stage => getTowerStage(stage.id))).toBe(false)
    expect(getTowerStage('hunt-backflow')).toBeUndefined()
    expect(getTowerStage('tower-31')).toBeUndefined()
  })

  it('opens after 3-10 and rejects gaps in either route, including after reload', () => {
    const before = migrateSave({ ...createSave(), clears: campaignClears(29) })
    expect(() => rewardVictory(before, 'tower-1')).toThrow('尚未解锁')
    const ready = migrateSave(rewardVictory(before, 'crystal-3-10').save)
    expect(isStageUnlocked(ready, 'tower-1')).toBe(true)
    expect(() => rewardVictory(ready, 'tower-2')).toThrow('尚未解锁')
    const gap = migrateSave({ ...ready, clears: { ...ready.clears, 'tower-1': 1, 'tower-3': 2 } })
    expect(isStageUnlocked(gap, 'tower-4')).toBe(false)
    const missingChapter = migrateSave({ ...gap, clears: { ...gap.clears, ruins: 0 } })
    expect(isStageUnlocked(missingChapter, 'tower-2')).toBe(false)
  })

  it('flags stages that skip floors or introduce repeat loot', () => {
    const floor = towerStages[2]
    const { requires, lootTable } = floor
    try {
      floor.requires = ['tower-1']
      floor.lootTable = 'forest-cache'
      const errors = validateContent()
      expect(errors).toContain('tower-3 需要先通关 tower-2')
      expect(errors).toContain('tower-3 的回响之塔奖励必须仅配置在首通掉落中')
    } finally {
      Object.assign(floor, { requires, lootTable })
    }
  })

  it('pays each first clear once across reloads while preserving campaign progress and unclaimed hunt loot', () => {
    const pendingHuntReward = { stageId: 'hunt-cooling', seed: 42, setId: 'echo' }
    const ready = migrateSave({ ...createSave(), clears: campaignClears(30), pendingHuntReward })
    let save = ready
    for (const { id, floor } of towerStages) {
      const first = rewardVictory(save, id, 71)
      expect(first.firstClear).toBe(true)
      expect(first.resources).toEqual(floor % 5 === 0
        ? { tickets: floor % 10 === 0 ? 5 : 3 }
        : { records: 2, [FORGE_MATERIAL_ID]: 60 + Math.ceil(floor / 5) * 10 })
      expect(first.adventureXpGained).toBe(0)
      const replay = rewardVictory(migrateSave(first.save), id, 72)
      expect(replay).toMatchObject({ firstClear: false, resources: {}, equipment: [], weapons: [], adventureXpGained: 0 })
      expect(replay.save.resources).toEqual(first.save.resources)
      save = replay.save
    }
    expect(save.resources).toEqual({ records: 48, tickets: 24, [FORGE_MATERIAL_ID]: 2280 })
    expect(getAdventureProgress(save)).toEqual(getAdventureProgress(ready))
    expect(save.clears).toMatchObject(ready.clears)
    expect(isStageUnlocked(save, 'railway-4-2')).toBe(false)
    expect(save.recruitment).toEqual(ready.recruitment)
    expect(save.equipment).toEqual(ready.equipment)
    expect(save.weapons).toEqual(ready.weapons)
    expect(save.pendingHuntReward).toEqual(pendingHuntReward)
    expect(claimHuntReward(save, 'echo')!.save.resources.tickets).toBe(24)
  })

  it('keeps old campaign rewards separate and preserves tower progress when the tickets are spent', () => {
    const old = migrateSave({ ...createSave(), version: 6, clears: campaignClears(40) })
    expect(old.resources.tickets).toBe(90)
    const cleared = towerStages.reduce((save, floor) => rewardVictory(save, floor.id).save, old)
    expect(cleared.resources.tickets).toBe(114)
    const spent = migrateSave({ ...cleared, resources: { ...cleared.resources, tickets: 0 } })
    expect(rewardVictory(spent, 'tower-30').save.resources.tickets).toBe(0)
  })

  it('grants no tower loot in the sandbox and rejects targeted hunt rewards', () => {
    const ready = { ...createSave('sandbox'), clears: campaignClears(30) }
    expect(() => rewardVictory(ready, 'tower-1', 1, 'echo')).toThrow('仅适用于深层狩猎')
    const practiced = towerStages.reduce((save, floor) => rewardVictory(save, floor.id).save, ready)
    expect(practiced.resources).toEqual(ready.resources)
  })
})
