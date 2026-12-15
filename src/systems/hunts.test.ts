import { describe, expect, it } from 'vitest'
import { campaignChapters, campaignStages, equipmentArmorSlots, equipmentTemplates, FORGE_MATERIAL_ID, huntingStages, huntSetRewards } from '../content'
import type { HuntSetId } from '../content'
import { Battle } from '../core/battle'
import type { BaseStats } from '../core/types'
import { buildBattle, claimHuntReward, createSave, getAdventureProgress, isStageUnlocked, migrateSave, placeCharacter, rewardVictory } from './index'

function clearedThrough(stageId: string) {
  const last = campaignStages.findIndex(stage => stage.id === stageId)
  const clears = Object.fromEntries(campaignStages.slice(0, last + 1).map(stage => [stage.id, 1]))
  return migrateSave({ ...createSave(), clears })
}

const betweenChapters = () => clearedThrough('archive-2-10')
const crystalSets = ['vanguard', 'ember', 'fogroot', 'mosswalker', 'morningdew', 'railsteel', 'starweave', 'echo']

function observeHunt(stageId: string, prepared = betweenChapters(), openings: Record<string, Partial<BaseStats>> = {}) {
  const allyStats = Object.fromEntries(prepared.formation.map(({ characterId }) => [characterId, {
    maxHp: 10000, attack: 15, energyRecharge: 0, ...openings[characterId],
  }]))
  return new Battle(buildBattle(prepared, stageId, { seed: 17, allyStats, autoSkills: false }))
}

describe('深层狩猎', () => {
  it('offers at least one hunt for every campaign chapter', () => {
    expect(new Set(huntingStages.map(hunt => hunt.chapterId))).toEqual(new Set(campaignChapters.map(chapter => chapter.id)))
  })

  it.each([
    { id: 'hunt-grove', chapter: 'forest', gate: 'ruins', sets: ['mosswalker', 'morningdew', 'vanguard'] },
    { id: 'hunt-archive', chapter: 'archive', gate: 'archive-2-5', sets: ['railsteel', 'starweave', 'ember', 'fogroot'] },
    { id: 'hunt-cooling', chapter: 'crystal', gate: 'archive-2-10', sets: crystalSets },
    { id: 'hunt-backflow', chapter: 'crystal', gate: 'archive-2-10', sets: crystalSets },
    { id: 'hunt-railway', chapter: 'railway', gate: 'railway-4-10', sets: ['bulwark', 'dawnprayer', 'prismfire', 'furnacebreak'] },
    { id: 'hunt-harbor', chapter: 'harbor', gate: 'harbor-5-10',
      sets: ['bulwark', 'dawnprayer', 'prismfire', 'furnacebreak', 'deepanchor', 'windrunner', 'tidechant', 'beacon'] },
  ])('opens $id after $gate and limits claims to its reward pool', ({ id, chapter, gate, sets }) => {
    const hunt = huntingStages.find(entry => entry.id === id)!
    expect(hunt.chapterId).toBe(chapter)
    expect([...hunt.rewardSets].sort()).toEqual([...sets].sort())
    const [setId, alternate] = hunt.rewardSets
    const ready = clearedThrough(gate)
    const before = { ...ready, clears: { ...ready.clears, [gate]: 0 } }
    expect(isStageUnlocked(before, id)).toBe(false)
    expect(() => rewardVictory(before, id, 1, setId)).toThrow('尚未解锁')
    expect(isStageUnlocked(ready, id)).toBe(true)
    expect(buildBattle(ready, id).units.filter(unit => unit.team === 'enemy')).toHaveLength(hunt.enemies.length)

    const pendingHuntReward = { stageId: id, seed: 42, setId }
    expect(migrateSave({ ...before, pendingHuntReward }).pendingHuntReward).toBeUndefined()
    const pending = migrateSave({ ...ready, pendingHuntReward })
    expect(pending.pendingHuntReward).toEqual(pendingHuntReward)
    const invalid = sets.includes('bulwark') ? 'railsteel' : 'bulwark'
    expect(() => claimHuntReward(pending, invalid)).toThrow('套装')
    expect(migrateSave({ ...ready, pendingHuntReward: { ...pendingHuntReward, setId: invalid } }).pendingHuntReward).toBeUndefined()

    const reward = claimHuntReward(pending, alternate)!
    expect(equipmentTemplates[reward.equipment[0].templateId].set).toBe(alternate)
    expect(reward.equipment[0].rarity).toBe(huntSetRewards[alternate])
    expect(reward.resources).toEqual({ [FORGE_MATERIAL_ID]: hunt.forgeDust })
    expect(reward.adventureXpGained).toBe(0)
    const restored = migrateSave(reward.save)
    expect(restored.clears).toEqual({ ...ready.clears, [id]: 1 })
    expect(getAdventureProgress(restored)).toEqual(getAdventureProgress(ready))
    expect(claimHuntReward(restored, setId)).toBeUndefined()
  })

  it('requires a target set only in hunts', () => {
    const ready = betweenChapters()
    expect(() => rewardVictory(ready, 'forest', 1, 'railsteel')).toThrow('仅适用于深层狩猎')
    expect(() => rewardVictory(ready, 'hunt-cooling', 1)).toThrow('请选择')
  })

  it.each(Object.entries(huntSetRewards) as [HuntSetId, typeof huntSetRewards[HuntSetId]][])(
    'fills missing %s armor slots before switching to random slots',
    (setId, rarity) => {
      const hunt = huntingStages.find(entry => entry.rewardSets.includes(setId))!
      let save = clearedThrough(hunt.requires![0])
      const slots = new Set<string>()
      for (let clear = 0; clear < equipmentArmorSlots.length; clear++) {
        const reward = rewardVictory(save, hunt.id, 1, setId)
        const [item] = reward.equipment
        expect(reward.firstClear).toBe(clear === 0)
        expect(reward.equipment).toHaveLength(1)
        expect(item.rarity).toBe(rarity)
        const { slot, set } = equipmentTemplates[item.templateId]
        expect(set).toBe(setId)
        expect(slots.has(slot)).toBe(false)
        slots.add(slot)
        save = reward.save
      }
      expect(slots).toEqual(new Set(equipmentArmorSlots.map(slot => slot.id)))
      slots.clear()
      for (let seed = 1; seed <= 32; seed++) {
        const reward = rewardVictory(save, hunt.id, seed, setId)
        expect(reward.firstClear).toBe(false)
        expect(reward.equipment).toHaveLength(1)
        const [item] = reward.equipment
        const template = equipmentTemplates[item.templateId]
        expect(template.set).toBe(setId)
        expect(item.rarity).toBe(rarity)
        expect(reward.resources[FORGE_MATERIAL_ID]).toBe(hunt.forgeDust)
        slots.add(template.slot)
      }
      expect(slots).toEqual(new Set(equipmentArmorSlots.map(slot => slot.id)))
    },
  )

  it('retains an older harbor claim and lets the player retarget it to any new epic set', () => {
    const profile = clearedThrough('harbor-5-10')
    const pendingHuntReward = { stageId: 'hunt-harbor', setId: 'furnacebreak', seed: 35 }
    const save = migrateSave({ ...profile, pendingHuntReward })
    expect(save.pendingHuntReward).toEqual(pendingHuntReward)
    for (const id of ['deepanchor', 'windrunner', 'tidechant', 'beacon'] as const) {
      const reward = claimHuntReward(save, id)!
      expect(reward.equipment).toHaveLength(1)
      expect(reward.equipment[0].rarity).toBe('epic')
      expect(equipmentTemplates[reward.equipment[0].templateId].set).toBe(id)
      expect(reward.resources).toEqual({ [FORGE_MATERIAL_ID]: 400 })
      expect(claimHuntReward(migrateSave(reward.save), id)).toBeUndefined()
      expect(() => rewardVictory(profile, 'hunt-railway', 1, id)).toThrow('套装')
    }
  })

  it('keeps previous crystal clears and the original target when loading an existing save', () => {
    const profile = betweenChapters()
    const save = migrateSave({
      ...profile, clears: { ...profile.clears, 'hunt-cooling': 2, 'hunt-backflow': 5 },
      pendingHuntReward: { stageId: 'hunt-cooling', setId: 'railsteel', seed: 42 },
    })
    expect(save.pendingHuntReward?.setId).toBe('railsteel')
    const reward = claimHuntReward(save, 'morningdew')!
    expect(reward.firstClear).toBe(false)
    expect(reward.equipment).toHaveLength(1)
    expect(equipmentTemplates[reward.equipment[0].templateId].set).toBe('morningdew')
    expect(reward.save.clears).toMatchObject({ 'hunt-cooling': 3, 'hunt-backflow': 5 })
  })

  it('drops the core protection when its node dies, while the attack node still pulses', () => {
    const battle = observeHunt('hunt-cooling', betweenChapters(), { melee: { initialEnergy: 44 } })
    battle.advance(0.1)
    const shieldNode = battle.units.find(unit => unit.id.endsWith('-hunt-shield-node'))!
    const core = battle.units.find(unit => unit.id.endsWith('-hunt-cooling-core'))!
    expect(core.attributes.damageReduction).toBeCloseTo(0.55)
    shieldNode.hp = 1
    expect(battle.cast('melee', shieldNode.cell)).toBe(true)
    battle.advance(6)
    expect(shieldNode.alive).toBe(false)
    expect(core.attributes.damageReduction).toBe(0)
    expect(battle.events.some(event => event.type === 'skillBefore' && event.skillId === 'hunt-circuit-pulse')).toBe(true)
  })

  it('stops later pulses when the attack node dies and leaves the core protection intact', () => {
    const prepared = placeCharacter(betweenChapters(), 'melee', 2, 0)
    const battle = observeHunt('hunt-cooling', prepared, { melee: { initialEnergy: 44 } })
    battle.advance(6.05)
    const attackNode = battle.units.find(unit => unit.id.endsWith('-hunt-attack-node'))!
    attackNode.hp = 1
    expect(battle.cast('melee', attackNode.cell)).toBe(true)
    battle.advance(8.05)
    const pulses = battle.events.filter(event => event.type === 'skillBefore' && event.skillId === 'hunt-circuit-pulse')
    expect(pulses.map(pulse => pulse.time)).toEqual([6])
    expect(battle.units.find(unit => unit.id.endsWith('-hunt-cooling-core'))?.attributes.damageReduction).toBeCloseTo(0.55)
  })

  it('drains the marked ally after three seconds unless that ally casts during the warning', () => {
    const charged = { tank: { initialEnergy: 42 }, mage: { initialEnergy: 30 } }
    for (const respond of [false, true]) {
      const battle = observeHunt('hunt-backflow', betweenChapters(), charged)
      battle.advance(6)
      const tank = battle.units.find(unit => unit.id === 'tank')!
      expect(tank.statuses.some(status => status.id === 'hunt-energy-mark' && status.nextTick === 9)).toBe(true)
      if (respond) {
        expect(battle.cast('tank')).toBe(true)
        expect(tank.statuses.some(status => status.id === 'hunt-energy-mark')).toBe(false)
      }
      battle.advance(3)
      const drains = battle.events.filter(event => event.type === 'energy' && event.skillId === 'hunt-energy-mark')
      expect(drains.map(({ time, targetId, amount }) => [time, targetId, amount])).toEqual(respond ? [] : [[9, 'tank', -22]])
      battle.advance(9)
      const mage = battle.units.find(unit => unit.id === 'mage')!
      expect(mage.statuses.some(status => status.id === 'hunt-energy-mark' && status.nextTick === 21)).toBe(true)
    }
  })
})
