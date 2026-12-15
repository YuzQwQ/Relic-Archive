import { describe, expect, it } from 'vitest'
import {
  campaignStages, equipmentTemplates, FORGE_MATERIAL_ID, hardChapters, hardStages, lootTables, towerStages,
} from '../content'
import { createSave, equipItem, getAdventureProgress, migrateSave, rewardVictory } from './index'

const slots = ['head', 'chest', 'wrists', 'feet']
const routes = [
  { chapter: 1, gate: 30, sets: ['bulwark', 'dawnprayer', 'prismfire', 'furnacebreak'], bosses: ['hard-dew', 'hard-root'] },
  { chapter: 2, gate: 40, sets: ['deepanchor', 'windrunner', 'tidechant', 'beacon'], bosses: ['hard-quill', 'hard-orrery'] },
]

describe.each(routes)('困难第 $chapter 章掉落', ({ chapter, gate, sets, bosses }) => {
  const route = hardChapters[chapter - 1]
  const ready = (steps: number) => {
    const cleared = [...campaignStages.slice(0, gate), ...route.stages.slice(0, steps)]
    return migrateSave({ ...createSave(), clears: Object.fromEntries(cleared.map(stage => [stage.id, 1])) })
  }

  it('awards 15 tickets once, keeps the normal campaign XP unchanged and allows farming after reloading', () => {
    let save = ready(0)
    const progress = getAdventureProgress(save)
    for (const [i, stage] of route.stages.entries()) {
      expect(stage.forgeDust).toBeGreaterThan(0)
      expect(stage.forgeDust).toBeLessThan(route.counterpart.stages[i].forgeDust)
      const first = rewardVictory(save, stage.id, 7)
      const repeat = rewardVictory(migrateSave(first.save), stage.id, 7)
      expect(first.resources).toEqual({ tickets: i === 4 ? 3 : i === 9 ? 4 : 1, [FORGE_MATERIAL_ID]: stage.forgeDust })
      expect(repeat.resources).toEqual({ [FORGE_MATERIAL_ID]: stage.forgeDust })
      for (const result of [first, repeat]) {
        expect(result.equipment).toMatchObject([{ rarity: 'epic' }])
        expect(result.weapons).toEqual([])
        expect(result.adventureXpGained).toBe(0)
        expect(getAdventureProgress(result.save)).toEqual(progress)
      }
      save = repeat.save
    }
    expect(save.resources.tickets).toBe(15)
  })

  it('locks one slot per early stage and rolls each of its four epic sets at equal weight', () => {
    const save = ready(4)
    for (const [i, slot] of slots.entries()) {
      const stage = route.stages[i]
      const pool = lootTables[stage.lootTable].weighted!
      expect(pool.entries.map(entry => entry.weight)).toEqual([1, 1, 1, 1])
      const drops = new Set<string>()
      for (let seed = 1; seed <= 32; seed++) {
        const [item] = rewardVictory(save, stage.id, seed).equipment
        drops.add(item.templateId)
      }
      expect(drops).toEqual(new Set(sets.map(id => `${id}-${slot}`)))
    }
  })

  it('gives the same exclusive epic accessory with rerolled stats on every boss kill', () => {
    const save = ready(10)
    for (const [i, id] of bosses.entries()) {
      const stage = route.stages[i === 0 ? 4 : 9]
      const mainStats = new Set<string>()
      for (let seed = 1; seed <= 12; seed++) {
        const [drop] = rewardVictory(save, stage.id, seed).equipment
        expect(drop).toMatchObject({ templateId: id, rarity: 'epic' })
        mainStats.add(drop.mainStat)
      }
      expect(mainStats.size).toBeGreaterThan(1)
    }
  })

  it('completes the chosen set in four victories including pieces worn by the team', () => {
    for (const [i, id] of sets.entries()) {
      const stage = route.stages[i + 5]
      let save = ready(i + 5)
      const pieces = new Set<string>()
      for (let run = 0; run < 4; run++) {
        const reward = rewardVictory(save, stage.id, 27)
        const [piece] = reward.equipment
        pieces.add(piece.templateId)
        save = run === 0 ? equipItem(reward.save, 'tank', piece.id) : reward.save
      }
      expect(pieces).toEqual(new Set(slots.map(slot => `${id}-${slot}`)))
      const [extra] = rewardVictory(save, stage.id, 27).equipment
      expect(equipmentTemplates[extra.templateId].set).toBe(id)
    }
  })
})

it('adds 30 tickets to the normal campaign and tower budget, with no recruitment grants in sandbox', () => {
  const full = [...campaignStages, ...towerStages, ...hardStages].reduce((save, stage) =>
    rewardVictory(save, stage.id, 3).save, createSave())
  expect(full.resources).toMatchObject({ tickets: 179, records: 242 })
  const sandbox = createSave('sandbox')
  sandbox.clears = Object.fromEntries(campaignStages.map(stage => [stage.id, 1]))
  const result = hardStages.reduce((save, stage) => rewardVictory(save, stage.id, 3).save, sandbox)
  expect(result.resources.tickets).toBeUndefined()
})
