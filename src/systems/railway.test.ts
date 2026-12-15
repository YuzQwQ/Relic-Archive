import { describe, expect, it } from 'vitest'
import { campaignStages, crystalStages, equipmentTemplates, FORGE_MATERIAL_ID, railwayStages, validateContent } from '../content'
import { createSave, getAdventureProgress, isStageUnlocked, migrateSave, rewardVictory } from './index'
import type { VictoryRewards } from './rewards'

function clearThrough(number: string) {
  const index = campaignStages.findIndex(stage => stage.number === number)
  return migrateSave({
    ...createSave(), clears: Object.fromEntries(campaignStages.slice(0, index + 1).map(stage => [stage.id, 1])),
  })
}

function epicArmor(reward: VictoryRewards) {
  return reward.equipment.filter(item => item.rarity === 'epic' && equipmentTemplates[item.templateId].slot !== 'accessory')
}

const epicArmorSets = ['bulwark', 'dawnprayer', 'prismfire', 'furnacebreak']

describe('断轨转运站 campaign', () => {
  it('registers ten valid stages and unlocks from the previous chapter in sequence', () => {
    expect(validateContent()).toEqual([])
    expect(railwayStages.map(stage => stage.number)).toEqual(
      Array.from({ length: 10 }, (_, index) => `4-${index + 1}`),
    )
    const first = railwayStages[0]
    expect(first.requires).toEqual([crystalStages.at(-1)!.id])
    const before = clearThrough('3-9')
    expect(isStageUnlocked(before, first.id)).toBe(false)
    expect(() => rewardVictory(before, first.id, 17)).toThrow('尚未解锁')

    let save = clearThrough('3-10')
    expect(save.level).toBe(6)
    for (const [index, stage] of railwayStages.entries()) {
      expect(railwayStages.filter(candidate => isStageUnlocked(save, candidate.id))).toEqual(railwayStages.slice(0, index + 1))
      save = rewardVictory(save, stage.id, 17).save
    }
    expect(save.level).toBe(7)
    expect(getAdventureProgress(save)).toMatchObject({ maxLevel: 8, xp: 4000, xpForNextLevel: 1000 })
  })

  it.each([
    ['4-2', 'railway-shock-charm', 'damageReduction'],
    ['4-3', 'railway-wedge', 'skillDamageBonus'],
    ['4-5', 'railway-flow-charm', 'initialEnergy'],
    ['4-7', 'railway-silver-bell', 'effectResistance'],
  ])('%s awards %s with a fixed first-clear main and a randomized repeat main', (number, templateId, mainStat) => {
    const index = railwayStages.findIndex(stage => stage.number === number)
    const stage = railwayStages[index]
    const previous = index === 0 ? '3-10' : railwayStages[index - 1].number
    const first = rewardVictory(clearThrough(previous), stage.id, 17)
    expect(first.firstClear).toBe(true)
    expect(first.equipment.filter(item => item.rarity === 'epic' && equipmentTemplates[item.templateId].slot === 'accessory')).toEqual([
      expect.objectContaining({ templateId, mainStat }),
    ])
    expect(first.equipment.some(item => item.rarity === 'rare')).toBe(true)
    expect(equipmentTemplates[templateId]).toMatchObject({ slot: 'accessory' })
    expect(equipmentTemplates[templateId].set).toBeUndefined()

    const repeatMains = new Set(Array.from({ length: 24 }, (_, seed) => {
      const repeat = rewardVictory(first.save, stage.id, seed)
      expect(repeat.firstClear).toBe(false)
      const purpleDrops = repeat.equipment.filter(item => item.rarity === 'epic' && equipmentTemplates[item.templateId].slot === 'accessory')
      expect(purpleDrops).toEqual([expect.objectContaining({ templateId })])
      return purpleDrops[0].mainStat
    }))
    expect(repeatMains.size).toBeGreaterThan(1)
  })

  it('starts epic armor after 4-5, with earlier rewards restricted to the previous pools', () => {
    let save = clearThrough('3-10')
    for (const stage of railwayStages.slice(0, 5)) {
      const first = rewardVictory(save, stage.id, 17)
      const repeat = rewardVictory(first.save, stage.id, 27)
      expect(epicArmor(first)).toEqual([])
      expect(epicArmor(repeat)).toEqual([])
      save = first.save
    }
  })

  it.each([
    ['4-6', 'bulwark'], ['4-7', 'dawnprayer'], ['4-8', 'prismfire'], ['4-9', 'furnacebreak'],
  ])('%s introduces %s, then favors it while dropping all four sets', (number, setId) => {
    const index = railwayStages.findIndex(stage => stage.number === number)
    const stage = railwayStages[index]
    const first = rewardVictory(clearThrough(railwayStages[index - 1].number), stage.id, 17)
    expect(epicArmor(first).map(item => item.templateId)).toEqual([`${setId}-head`, `${setId}-chest`])
    expect(first.equipment.some(item => item.rarity === 'rare')).toBe(true)
    const counts = new Map<string | undefined, number>()
    const runs = 512
    for (let seed = 0; seed < runs; seed++) {
      const drops = epicArmor(rewardVictory(first.save, stage.id, seed))
      expect(drops).toHaveLength(1)
      const template = equipmentTemplates[drops[0].templateId]
      counts.set(template.set, (counts.get(template.set) ?? 0) + 1)
      if (template.set === setId) expect(['wrists', 'feet']).toContain(template.slot)
    }
    expect(new Set(counts.keys())).toEqual(new Set(epicArmorSets))
    for (const set of epicArmorSets) expect(counts.get(set)! / runs).toBeCloseTo(set === setId ? 0.7 : 0.1, 1)
  })

  it('lets a pre-expansion save complete a set through replay without a new first clear', () => {
    let save = clearThrough('4-10')
    const drops = new Set<string>()
    for (let seed = 1; seed <= 30 && drops.size < 4; seed++) {
      const repeat = rewardVictory(save, 'railway-4-6', seed)
      expect(repeat.firstClear).toBe(false)
      expect(repeat.adventureXpGained).toBe(0)
      expect(epicArmor(repeat)).toHaveLength(1)
      const { templateId } = epicArmor(repeat)[0]
      if (equipmentTemplates[templateId].set === 'bulwark') {
        expect(drops.has(templateId)).toBe(false)
        drops.add(templateId)
      }
      save = migrateSave(repeat.save)
    }
    expect(drops).toEqual(new Set(['bulwark-head', 'bulwark-chest', 'bulwark-wrists', 'bulwark-feet']))
  })

  it('grants the dispatch plate and the extra forge dust only on the first 4-10 win', () => {
    const last = railwayStages.at(-1)!
    const first = rewardVictory(clearThrough('4-9'), last.id, 17)
    expect(first.resources).toMatchObject({ 'dispatch-plate': 1, [FORGE_MATERIAL_ID]: last.forgeDust + 360 })
    expect(epicArmor(first)).toHaveLength(2)
    expect(first.equipment.filter(item => item.rarity === 'rare')).toHaveLength(2)
    expect(first.weapons).toEqual([])
    const repeat = rewardVictory(migrateSave(first.save), last.id, 41)
    expect(repeat.adventureXpGained).toBe(0)
    expect(repeat.resources[FORGE_MATERIAL_ID]).toBe(last.forgeDust)
    expect(repeat.resources['dispatch-plate']).toBeUndefined()
    expect(repeat.save.resources['dispatch-plate']).toBe(1)
  })

  it('drops two equally weighted epic armor pieces per chapter boss replay', () => {
    const save = clearThrough('4-10')
    const counts = new Map<string | undefined, number>()
    const runs = 512
    for (let seed = 0; seed < runs; seed++) {
      const drops = epicArmor(rewardVictory(save, 'railway-4-10', seed))
      expect(drops).toHaveLength(2)
      expect(drops[0].templateId).not.toBe(drops[1].templateId)
      for (const { templateId } of drops) {
        const { set } = equipmentTemplates[templateId]
        counts.set(set, (counts.get(set) ?? 0) + 1)
      }
    }
    expect(new Set(counts.keys())).toEqual(new Set(epicArmorSets))
    for (const set of epicArmorSets) expect(counts.get(set)! / (2 * runs)).toBeCloseTo(0.25, 1)
  })
})
