import { describe, expect, it } from 'vitest'
import { archiveStages, campaignStages, chapterStages, crystalStages, equipmentTemplates, FORGE_MATERIAL_ID } from '../content'
import { Battle } from '../core/battle'
import { buildBattle, createSave, isStageUnlocked, migrateSave, rewardVictory } from './index'
import type { SaveData } from './model'

const archiveEnd = archiveStages.at(-1)!
const earlierStages = [...chapterStages, ...archiveStages]
const enter = (route: readonly { id: string }[]): SaveData => migrateSave({
  ...createSave(), clears: Object.fromEntries(route.map(stage => [stage.id, 1])),
})

function observeBoss(stageId: string, initialEnergy: Record<string, number> = {}) {
  const save = createSave()
  const allyStats = Object.fromEntries(save.formation.map(({ characterId }) => [characterId, {
    maxHp: 10000, attack: 2, energyRecharge: 0, initialEnergy: initialEnergy[characterId] ?? 0,
  }]))
  return new Battle(buildBattle(save, stageId, { seed: 17, autoSkills: false, allyStats }))
}

describe('裂晶沉井 campaign', () => {
  it('unlocks 3-1 from existing 2-10 clear records and advances one stage at a time', () => {
    const entrance = crystalStages[0]
    expect(entrance.requires).toEqual([archiveEnd.id])
    expect(campaignStages.slice(20, 30).map(stage => stage.number)).toEqual(
      Array.from({ length: 10 }, (_, index) => `3-${index + 1}`),
    )
    const before = enter(earlierStages.slice(0, -1))
    expect(isStageUnlocked(before, entrance.id)).toBe(false)
    expect(() => rewardVictory(before, entrance.id, 17)).toThrow('尚未解锁')
    expect(isStageUnlocked(rewardVictory(before, archiveEnd.id, 17).save, entrance.id)).toBe(true)

    let save = enter(earlierStages)
    for (const [index, stage] of crystalStages.entries()) {
      expect(crystalStages.filter(candidate => isStageUnlocked(save, candidate.id)).map(candidate => candidate.id))
        .toEqual(crystalStages.slice(0, index + 1).map(candidate => candidate.id))
      const reward = rewardVictory(save, stage.id, 17)
      expect(reward.resources[FORGE_MATERIAL_ID]).toBe(stage.forgeDust)
      expect(reward.equipment.every(item => item.rarity === 'fine' || item.rarity === 'rare')).toBe(true)
      save = reward.save
    }
    expect(save.resources['crystal-fragment']).toBe(1)
  })

  it.each([
    ['3-4', 'fogroot'], ['3-5', 'railsteel'], ['3-8', 'fogroot'],
    ['3-9', 'fogroot'], ['3-10', 'starweave'],
  ])('%s guarantees rare set %s on repeat clears', (number, setId) => {
    const stageIndex = crystalStages.findIndex(stage => stage.number === number)
    const stage = crystalStages[stageIndex]
    const save = enter([...earlierStages, ...crystalStages.slice(0, stageIndex + 1)])
    for (const seed of [1, 17, 42]) {
      const reward = rewardVictory(save, stage.id, seed)
      expect(reward.firstClear).toBe(false)
      expect(reward.equipment.some(item => item.rarity === 'rare' && equipmentTemplates[item.templateId].set === setId)).toBe(true)
      expect(reward.resources['crystal-fragment']).toBeUndefined()
    }
  })

  it('drains the highest current energy and chooses the next target after that energy falls', () => {
    const battle = observeBoss('crystal-3-5', { mage: 37, healer: 30 })
    battle.advance(24)
    const drains = battle.events.filter(event => event.type === 'energy' && event.skillId === 'sump-siphon')
    expect(drains.map(({ time, targetId, amount }) => [time, targetId, amount])).toEqual([
      [6, 'mage', -14], [18, 'healer', -14],
    ])
    const sweeps = battle.events.filter(event => event.type === 'skillBefore' && event.skillId === 'sump-sweep')
    expect(sweeps.map(({ time }) => time)).toEqual([11, 23])
  })

  it('opens the furnace once and restores its defense after the ten-second window', () => {
    const battle = observeBoss('crystal-3-10')
    const boss = battle.units.find(unit => unit.id.endsWith('-furnace-warden'))!
    const { attack, defense } = boss.attributes
    battle.advance(22)
    expect(battle.events.filter(event => event.type === 'skillBefore' && event.sourceId === boss.id)
      .map(({ time, skillId }) => [time, skillId])).toEqual([[6, 'furnace-burst'], [12, 'furnace-slag'], [18, 'furnace-burst']])
    boss.hp = boss.attributes.maxHp * 0.51
    battle.advance(0.05)
    expect(battle.unitStats(boss.id)?.defense).toBeCloseTo(defense)
    boss.hp = boss.attributes.maxHp * 0.50
    battle.advance(0.05)
    expect(battle.unitStats(boss.id)?.attack).toBeCloseTo(attack * 1.2)
    expect(battle.unitStats(boss.id)?.defense).toBeCloseTo(defense * 0.7)
    battle.advance(10.05)
    expect(battle.unitStats(boss.id)?.attack).toBeCloseTo(attack)
    expect(battle.unitStats(boss.id)?.defense).toBeCloseTo(defense)
    expect(battle.events.filter(event => event.type === 'skillBefore' && event.skillId === 'furnace-open')).toHaveLength(1)
  })
})
