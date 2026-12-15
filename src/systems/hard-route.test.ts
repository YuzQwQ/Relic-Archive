import { describe, expect, it } from 'vitest'
import { campaignStages, hardChapters, hardStages, huntingStages, towerStages, validateContent } from '../content'
import { createSave, isStageUnlocked, migrateSave, rewardVictory } from './index'

function normalSave(count: number) {
  return migrateSave({
    ...createSave(), clears: Object.fromEntries(campaignStages.slice(0, count).map(stage => [stage.id, 1])),
  })
}

describe('困难主线解锁', () => {
  it.each([[29, []], [30, ['hard-1-1']], [39, ['hard-1-1']], [40, ['hard-1-1', 'hard-2-1']]] as const)(
    'opens independent entrances after %i normal clears, including on an existing save', (count, expected) => {
      const save = normalSave(count)
      expect(hardStages.filter(stage => isStageUnlocked(save, stage.id)).map(stage => stage.id)).toEqual(expected)
      expect(save.resources.tickets ?? 0).toBe(0)
      expect(() => rewardVictory(save, 'hard-1-2')).toThrow('尚未解锁')
    },
  )

  it('keeps hard progression isolated from the main route, other modes and pending rewards', () => {
    const old = normalSave(30)
    old.clears['tower-1'] = 1
    old.pendingHuntReward = { stageId: 'hunt-cooling', setId: 'railsteel', seed: 7 }
    const pending = migrateSave(old)
    expect(pending.pendingHuntReward).toEqual(old.pendingHuntReward)
    let save = pending
    for (const [index, step] of hardChapters[0].stages.entries()) {
      expect(hardStages.filter(stage => isStageUnlocked(save, stage.id))).toEqual(hardStages.slice(0, index + 1))
      save = migrateSave(rewardVictory(save, step.id, 17).save)
    }
    const normal = [...campaignStages, ...towerStages, ...huntingStages]
    for (const { id } of normal) {
      expect(save.clears[id]).toBe(old.clears[id])
      expect(isStageUnlocked(save, id)).toBe(isStageUnlocked(old, id))
    }
    expect(save.pendingHuntReward).toEqual(old.pendingHuntReward)
    expect(() => rewardVictory(save, 'hard-2-1')).toThrow('尚未解锁')
    expect(save.resources.tickets).toBe(15)
  })

  it('allows starting the second hard chapter directly and catches an accidental hard-to-hard chapter gate', () => {
    const save = rewardVictory(normalSave(40), 'hard-2-1', 42).save
    expect(isStageUnlocked(save, 'hard-2-2')).toBe(true)
    expect(isStageUnlocked(save, 'hard-1-2')).toBe(false)
    const stage = hardChapters[1].stages[0]
    const gate = stage.requires
    try {
      stage.requires = ['hard-1-10']
      expect(validateContent()).toContain('hard-2-1 需要先通关 railway-4-10')
    } finally {
      stage.requires = gate
    }
  })
})
