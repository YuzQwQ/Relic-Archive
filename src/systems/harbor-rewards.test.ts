import { describe, expect, it } from 'vitest'
import {
  campaignStages, equipmentArmorSlots, equipmentTemplates, FORGE_MATERIAL_ID, getGearDropCandidates,
  harborStages, lootTables, railwayStages, resourceNames, stages, towerStages, validateContent,
} from '../content'
import { createSave, getAdventureProgress, isStageUnlocked, migrateSave, rewardVictory } from './index'

const storyClears = (count: number) => Object.fromEntries(campaignStages.slice(0, count).map(stage => [stage.id, 1]))
const railwaySets = ['bulwark', 'dawnprayer', 'prismfire', 'furnacebreak']
const harborSets = ['deepanchor', 'windrunner', 'tidechant', 'beacon']

describe('潮汐灯港行程与收益', () => {
  it('continues from an existing 4-10 save without paying old rewards or resetting a pending hunt, tower or SSR choice', () => {
    const old = {
      ...createSave(), level: 7, clears: { ...storyClears(40), 'tower-1': 1 },
      resources: { tickets: 0, records: 5, 'dispatch-plate': 1 },
      recruitment: { draws: 90, ssrClaimed: true },
      pendingHuntReward: { stageId: 'hunt-railway', setId: 'bulwark', seed: 12 },
    }
    const before = migrateSave({ ...old, clears: storyClears(39) })
    expect(() => rewardVictory(before, 'harbor-5-1')).toThrow('尚未解锁')
    let save = migrateSave(old)
    expect(save.resources).toEqual(old.resources)
    expect(getAdventureProgress(save)).toMatchObject({ level: 7, xp: 4000, xpForNextLevel: 1000 })
    expect(harborStages).toHaveLength(10)
    expect(harborStages[0].requires).toEqual([railwayStages.at(-1)!.id])
    expect(campaignStages.slice(40)).toEqual(harborStages)
    for (const [index, stage] of harborStages.entries()) {
      expect(stage.number).toBe(`5-${index + 1}`)
      expect(harborStages.filter(entry => isStageUnlocked(save, entry.id))).toEqual(harborStages.slice(0, index + 1))
      expect(isStageUnlocked(save, 'hunt-harbor')).toBe(false)
      const first = rewardVictory(save, stage.id, 17)
      expect(first.adventureXpGained).toBe(100)
      expect(first.resources.tickets).toBe(stage.number === '5-10' ? 6 : stage.number === '5-5' ? 5 : 3)
      save = migrateSave(first.save)
    }
    expect(isStageUnlocked(save, 'hunt-harbor')).toBe(true)
    expect(resourceNames['harbor-lens']).toBe('航灯透镜')
    expect(save.resources).toMatchObject({
      'harbor-lens': 1, 'dispatch-plate': 1, tickets: 35, records: 65, choice50: 1, choice60: 1,
      [FORGE_MATERIAL_ID]: 4540,
    })
    expect(save.clears['tower-1']).toBe(1)
    expect(save.recruitment).toEqual(old.recruitment)
    expect(save.pendingHuntReward).toEqual(old.pendingHuntReward)
    expect(getAdventureProgress(save)).toMatchObject({ level: 8, xp: 5000, xpForNextLevel: null })
  })

  it('completes all four epic armor sets through fixed first clears and preserves the combined reward budget', () => {
    const fixed = [...railwayStages, ...harborStages].flatMap(stage =>
      stage.firstClear.flatMap(item => item.type === 'equipment' && item.rarity === 'epic' ? [item.template] : []))
    for (const id of railwaySets) {
      for (const slot of equipmentArmorSlots) expect(fixed).toContain(`${id}-${slot.id}`)
    }
    const save = [...campaignStages, ...towerStages].reduce((profile, stage) =>
      rewardVictory(profile, stage.id, 17).save, createSave())
    expect(save.resources).toMatchObject({ tickets: 149, records: 242, 'harbor-lens': 1 })
    const hunt = rewardVictory(save, 'hunt-harbor', 17, 'furnacebreak')
    expect(hunt.resources).toEqual({ [FORGE_MATERIAL_ID]: 400 })
    expect(hunt.adventureXpGained).toBe(0)
    expect(hunt.equipment).toHaveLength(1)
    expect(hunt.equipment[0].rarity).toBe('epic')
    expect(equipmentTemplates[hunt.equipment[0].templateId].set).toBe('furnacebreak')
  })

  it('gives the appropriate armor and accessory pool on every replay, without repeating plot or recruitment rewards', () => {
    const save = migrateSave({ ...createSave(), clears: storyClears(50) })
    for (const stage of harborStages) {
      const repeat = rewardVictory(save, stage.id, 17)
      const normal = stage.kind === 'normal'
      expect(repeat.resources).toEqual({ [FORGE_MATERIAL_ID]: stage.forgeDust })
      expect(repeat.adventureXpGained).toBe(0)
      const armor = repeat.equipment.filter(item => equipmentTemplates[item.templateId].slot !== 'accessory')
      expect(armor.filter(item => item.rarity === 'rare')).toHaveLength(normal ? 1 : 0)
      expect(armor.filter(item => item.rarity === 'epic')).toHaveLength(stage.number === '5-10' ? 2 : 1)
      const accessories = repeat.equipment.filter(item => equipmentTemplates[item.templateId].slot === 'accessory')
      expect(accessories).toHaveLength(normal ? 0 : 1)
      if (!normal) expect(accessories[0].rarity).toBe('epic')
    }
  })

  it('switches the guaranteed epic pool after 5-5 and favors a different set at each stop before the finale', () => {
    for (const [index, stage] of harborStages.entries()) {
      const sets = index < 5 ? railwaySets : harborSets
      const featured = harborSets[index - 5]
      const draws = stage.number === '5-10' ? 2 : 1
      expect(lootTables[stage.lootTable].bonusWeighted).toEqual({
        draws, repeatOnly: false,
        entries: sets.map(set => ({
          weight: set === featured ? 7 : 1,
          item: { type: 'set', set, rarity: 'epic', preferMissing: true },
        })),
      })
      const first = rewardVictory({ ...createSave(), clears: storyClears(40 + index) }, stage.id, 15)
      const newPieces = first.equipment.filter(item => harborSets.includes(equipmentTemplates[item.templateId].set ?? ''))
      expect(newPieces).toHaveLength(index < 5 ? 0 : draws)
    }
  })

  it('keeps legendary harbor armor out of all current stage drops and first clears', () => {
    const sources = new Set<string>()
    for (const stage of Object.values(stages)) {
      const table = lootTables[stage.lootTable]
      const drops = [
        ...stage.firstClear, ...(table.fixed ?? []), ...(table.chances ?? []).map(entry => entry.item),
        ...(table.weighted?.entries ?? []).map(entry => entry.item),
        ...(table.bonusWeighted?.entries ?? []).map(entry => entry.item),
      ]
      for (const drop of drops) {
        if (drop.type === 'resource') continue
        for (const { template, rarities } of getGearDropCandidates(drop, table.rarityWeights)) {
          if (!harborSets.includes(template.set ?? '')) continue
          sources.add(stage.number)
          expect(rarities.map(entry => entry.rarity)).toEqual(['epic'])
        }
      }
    }
    expect(sources).toEqual(new Set([
      '5-6', '5-7', '5-8', '5-9', '5-10',
      '困难 2-1', '困难 2-2', '困难 2-3', '困难 2-4', '困难 2-6', '困难 2-7', '困难 2-8', '困难 2-9',
    ]))
  })

  it('rolls two independent sets on 5-10 and fills missing epic slots even within one victory', () => {
    const save = migrateSave({ ...createSave(), clears: storyClears(50) })
    const pairs = new Set<string>()
    for (let seed = 1; seed <= 128; seed++) {
      const reward = rewardVictory(save, 'harbor-5-10', seed)
      const drops = reward.equipment.filter(item => equipmentTemplates[item.templateId].slot !== 'accessory')
      expect(drops).toHaveLength(2)
      expect(drops[0].templateId).not.toBe(drops[1].templateId)
      pairs.add(drops.map(item => equipmentTemplates[item.templateId].set).join('/'))
    }
    expect(pairs.size).toBe(harborSets.length ** 2)
  })

  it('reports a misplaced fifth chapter if its gate is detached from the previous finale', () => {
    const [first] = harborStages
    const { requires } = first
    try {
      first.requires = ['railway-4-9']
      expect(validateContent()).toContain('harbor 需要先通关 railway-4-10')
    } finally {
      first.requires = requires
    }
  })
})
