import { describe, expect, it } from 'vitest'
import { archiveStages, campaignStages, chapterStages, FORGE_MATERIAL_ID, stages } from '../content'
import { Battle } from '../core/battle'
import { buildBattle, createSave, isStageUnlocked, migrateSave, rewardVictory } from './index'
import type { SaveData } from './model'

function clearStages(save: SaveData, route: readonly { id: string }[]) {
  return route.reduce((profile, stage) => rewardVictory(profile, stage.id, 17).save, save)
}

function observeBoss(stage: string) {
  const save = createSave()
  const allyStats = Object.fromEntries(save.formation.map(({ characterId }) => [characterId, {
    maxHp: 10000, attack: characterId === 'mage' ? 30 : 5, effectResistance: 0,
  }]))
  return new Battle(buildBattle(save, stage, { seed: 17, autoSkills: false, allyStats }))
}

describe('Old Archive campaign', () => {
  it('continues the linear route after the Chapter 1 boss and reads existing clear records', () => {
    expect(campaignStages.slice(0, 20).map(stage => stage.number)).toEqual([
      ...Array.from({ length: 10 }, (_, index) => `1-${index + 1}`),
      ...Array.from({ length: 10 }, (_, index) => `2-${index + 1}`),
    ])
    expect(archiveStages.map(stage => stage.requires)).toEqual([
      ['ruins'], ...archiveStages.slice(0, -1).map(stage => [stage.id]),
    ])
    const entry = archiveStages[0].id
    const early = clearStages(createSave(), chapterStages.slice(0, -1))
    expect(isStageUnlocked(early, entry)).toBe(false)
    expect(() => rewardVictory(early, entry, 17)).toThrow('尚未解锁')

    const oldClear = migrateSave({ ...early, clears: { ...early.clears, ruins: 1 } })
    expect(isStageUnlocked(oldClear, entry)).toBe(true)
    expect(isStageUnlocked(oldClear, archiveStages[1].id)).toBe(false)
    expect(isStageUnlocked(rewardVictory(oldClear, entry, 17).save, archiveStages[1].id)).toBe(true)
    expect(isStageUnlocked(migrateSave({ ...createSave(), clears: { ruins: 1 } }), entry)).toBe(false)
  })

  it('guarantees the rare charm on the first inspector clear and awards the story item once', () => {
    const inspector = archiveStages[4].id
    const ready = clearStages(createSave(), [...chapterStages, ...archiveStages.slice(0, 4)])
    const inspected = rewardVictory(ready, inspector, 17)
    expect(inspected.firstClear).toBe(true)
    expect(inspected.equipment.map(item => item.templateId)).toContain('calibration-charm')
    expect(inspected.equipment.find(item => item.templateId === 'calibration-charm')).toMatchObject({ rarity: 'rare', mainStat: 'effectResistance' })
    expect(inspected.resources[FORGE_MATERIAL_ID]).toBe(stages[inspector].forgeDust)
    const repeats = Array.from({ length: 32 }, (_, seed) => rewardVictory(inspected.save, inspector, seed))
    expect(repeats.every(reward => !reward.firstClear)).toBe(true)
    expect(repeats.some(reward => reward.equipment.some(item => item.templateId === 'calibration-charm'))).toBe(true)
    expect(repeats.some(reward => reward.equipment.every(item => item.templateId !== 'calibration-charm'))).toBe(true)

    const finalReady = clearStages(inspected.save, archiveStages.slice(5, -1))
    const final = archiveStages[9].id
    const finished = rewardVictory(finalReady, final, 17)
    expect(finished.resources).toMatchObject({ 'sealed-catalogue': 1, [FORGE_MATERIAL_ID]: 140 })
    const repeated = rewardVictory(migrateSave(finished.save), final, 17)
    expect(repeated.resources['sealed-catalogue']).toBeUndefined()
    expect(repeated.save.resources['sealed-catalogue']).toBe(1)
    expect(repeated.resources[FORGE_MATERIAL_ID]).toBe(140)
  })

  it('starts inspection at six seconds and repeats the highest-attack targeting every twelve seconds', () => {
    const battle = observeBoss(archiveStages[4].id)
    battle.advance(18.05)
    const inspections = battle.events.filter(event => event.type === 'skillBefore' && event.skillId === 'inspect-strongest')
    expect(inspections.map(event => Math.round(event.time))).toEqual([6, 18])
    expect(inspections.map(event => event.targetId)).toEqual(['mage', 'mage'])
    expect(battle.unitStats('mage')?.attack).toBeCloseTo(24)
  })

  it('alternates the final boss attacks and applies its eight-second weak point only once', () => {
    const battle = observeBoss(archiveStages[9].id)
    const regent = battle.units.find(unit => unit.triggers?.some(trigger => trigger.skill === 'regent-destabilize'))!
    battle.advance(24)
    const rotation = battle.events.filter(event => event.type === 'skillBefore' && event.sourceId === regent.id)
    expect(rotation.slice(0, 4).map(event => event.skillId)).toEqual([
      'regent-impact', 'regent-pulse', 'regent-impact', 'regent-pulse',
    ])

    const { attackSpeed, resistance } = regent.attributes
    regent.hp = regent.attributes.maxHp * 0.39
    battle.advance(0.05)
    expect(battle.unitStats(regent.id)?.attackSpeed).toBeCloseTo(attackSpeed * 1.20)
    expect(battle.unitStats(regent.id)?.resistance).toBeCloseTo(resistance * 0.80)
    battle.advance(8.05)
    expect(battle.unitStats(regent.id)?.attackSpeed).toBeCloseTo(attackSpeed)
    expect(battle.unitStats(regent.id)?.resistance).toBeCloseTo(resistance)
    expect(battle.events.filter(event => event.type === 'skillBefore' && event.skillId === 'regent-destabilize')).toHaveLength(1)
  })
})
