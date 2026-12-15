import { describe, expect, it } from 'vitest'
import { archiveStages, chapterStages, characters, equipmentRarities, equipmentSlots, equipmentTemplates, FORGE_MATERIAL_ID, lootTables, weaponTemplates } from '../content'
import { Battle } from '../core/battle'
import {
  buildBattle, claimFragments, createSave, equipItem, equipWeapon, getActiveSets, getCharacterStatBreakdown,
  getEquipmentUpgradeProgress, getEquipped, getEquippedWeapon, migrateSave, placeCharacter,
  rewardVictory, selectSkill, upgradeEquipment, upgradeStar, upgradeWeapon,
} from './index'
import type { EquipmentInstance, SaveData } from './model'

const seeds = [1, 7, 17, 31, 42]
const fogrootStage = 'forest-1-5'

function playStage(save: SaveData, stageId: string, seed: number) {
  const battle = new Battle(buildBattle(save, stageId, { seed }))
  const result = battle.run()
  const casualties = battle.units.filter(unit => unit.team === 'ally' && !unit.alive).length
  return { result, casualties }
}

function equipOwnedGear(save: SaveData, tankSet = 'vanguard'): SaveData {
  let equipped: SaveData = { ...save, equipment: save.equipment.map(item => ({ ...item, equippedTo: undefined })) }
  // Assemble the tank's defensive set first, then share the remaining loot by slot.
  for (const characterId of ['tank', 'melee', 'mage', 'healer', 'pierce']) {
    const preferred = characterId === 'tank' ? tankSet : characterId === 'healer' ? 'morningdew' : 'ember'
    for (const slot of equipmentSlots) {
      const candidates = equipped.equipment.filter(item =>
        !item.equippedTo && equipmentTemplates[item.templateId].slot === slot.id)
      const score = (item: EquipmentInstance) => equipmentRarities[item.rarity].stars * 3 +
        (equipmentTemplates[item.templateId].set === preferred ? 4 : 0) +
        (characterId === 'healer' && item.mainStat === 'healingBonus' ? 6 : 0)
      const [item] = candidates.sort((left, right) => score(right) - score(left))
      if (item) equipped = equipItem(equipped, characterId, item.id)
    }
    const weapon = equipped.weapons.filter(item => !item.equippedTo &&
      weaponTemplates[item.templateId].weaponType === characters[characterId].weaponType)
      .sort((left, right) => equipmentRarities[weaponTemplates[right.templateId].rarity].stars -
        equipmentRarities[weaponTemplates[left.templateId].rarity].stars)[0]
    if (weapon) equipped = equipWeapon(equipped, characterId, weapon.id)
  }
  return equipped
}

describe('first chapter balance', () => {
  it('lets the naked starter party clear the opening stages before taking losses at the outpost', () => {
    const save = { ...createSave(), equipment: [] }
    const atOutpost = migrateSave({ ...save, clears: { forest: 1, 'forest-1-2': 1 } })
    const entrance = seeds.map(seed => playStage(save, 'forest', seed))
    const fork = seeds.map(seed => playStage(save, 'forest-1-2', seed))
    const outpost = seeds.map(seed => playStage(atOutpost, 'forest-1-3', seed))

    expect(entrance.every(({ result, casualties }) => result.outcome === 'victory' && casualties === 0)).toBe(true)
    expect(fork.every(({ result }) => result.outcome === 'victory')).toBe(true)
    expect(outpost.some(({ result }) => result.outcome === 'victory')).toBe(true)
    expect(outpost.filter(({ casualties }) => casualties > 0).length).toBeGreaterThanOrEqual(3)
  })

  it.each([[1, 'vanguard'], [42, 'fogroot']] as const)('clears the chapter with earned gear (seed %i, tank set %s)', (seed, tankSet) => {
    let save = createSave()
    for (const [index, stage] of chapterStages.entries()) {
      const formation = stage.id === fogrootStage || stage.id === 'ruins' ? placeCharacter(save, 'tank', 0, 0) : save
      const preferred = stage.id === 'forest-1-7' || stage.id === 'ruins' ? tankSet : 'vanguard'
      const equipped = equipOwnedGear(formation, preferred)
      const prepared = index >= 4 ? reinforceCoreEquipment(equipped, 3) : equipped
      const geared = playStage(prepared, stage.id, seed)
      expect(geared.result.outcome, stage.number).toBe('victory')

      if (stage.number === '1-4') {
        const naked = playStage({ ...save, equipment: [], weapons: [] }, stage.id, seed)
        expect(naked.result.outcome, stage.number).not.toBe('victory')
      }
      if (stage.id === 'ruins') {
        const naked = playStage({ ...formation, equipment: [], weapons: [] }, stage.id, seed)
        expect(geared.casualties).toBeLessThan(naked.casualties)
      }

      save = rewardVictory({ ...prepared, formation: save.formation }, stage.id, seed).save
    }
  })
})

function reinforceCoreEquipment(save: SaveData, goal: number): SaveData {
  let trained = save
  for (const [role, slot] of [['tank', 'chest'], ['melee', 'wrists'], ['mage', 'head']]) {
    const item = getEquipped(trained, role).find(entry => equipmentTemplates[entry.templateId].slot === slot)
    if (!item) continue
    let progress = getEquipmentUpgradeProgress(item)
    while (progress.level < goal && progress.nextLevelXp !== null) {
      const materialCount = Math.min(trained.resources[FORGE_MATERIAL_ID] ?? 0, progress.nextLevelXp - progress.xp)
      if (!materialCount) break
      trained = upgradeEquipment(trained, item.id, { materialCount, fodderIds: [] })
      progress = getEquipmentUpgradeProgress(trained.equipment.find(entry => entry.id === item.id)!)
    }
  }
  return trained
}

function reinforceCarriedWeapons(save: SaveData, goal: number): SaveData {
  let trained = save
  for (const role of ['mage', 'tank', 'melee', 'pierce', 'healer']) {
    const item = getEquippedWeapon(trained, role)
    if (!item || item.upgradeLevel >= goal) continue
    const { upgradeCosts } = equipmentRarities[weaponTemplates[item.templateId].rarity]
    const remaining = upgradeCosts.slice(item.upgradeLevel, goal).reduce((sum, cost) => sum + cost, 0) - item.upgradeXp
    const materialCount = Math.min(trained.resources[FORGE_MATERIAL_ID] ?? 0, remaining)
    trained = upgradeWeapon(trained, item.id, materialCount)
  }
  return trained
}

describe('second chapter balance', () => {
  it.each([1, 17])('clears the Old Archive using earned gear and stage preparation (seed %i)', seed => {
    let save = chapterStages.reduce((profile, stage) => rewardVictory(profile, stage.id, seed).save, createSave())
    for (const pack of ['rChoice30', 'rChoice60']) {
      save = upgradeStar(claimFragments(save, pack, 'healer'), 'healer')
    }
    expect(save.characterProgress.healer).toMatchObject({ stars: 3, fragments: 0, purchased: 0 })
    for (const [index, stage] of archiveStages.entries()) {
      const number = index + 1
      const usesMagic = [3, 7, 9, 10].includes(number)
      let prepared = equipOwnedGear(save, usesMagic ? 'fogroot' : 'vanguard')
      if ([2, 3, 5, 7, 8, 9].includes(number)) prepared = placeCharacter(prepared, 'tank', 0, 0)
      if (number === 8) prepared = placeCharacter(prepared, 'mage', 1, 1)
      if (number >= 9) prepared = placeCharacter(prepared, 'healer', 2, 2)
      if (number === 6) prepared = selectSkill(prepared, 'pierce', 'crossfire')
      if ([3, 7].includes(number)) {
        prepared = selectSkill(prepared, 'healer', 'healing-cross')
        expect(prepared.skills.healer).toBe('healing-cross')
      }
      prepared = reinforceCoreEquipment(prepared, number <= 3 ? 3 : number <= 6 ? 5 : 8)
      if (number >= 7) prepared = reinforceCarriedWeapons(prepared, 4)

      const graded = playStage(prepared, stage.id, seed)
      expect(graded.result.outcome, stage.number).toBe('victory')
      if (number === 9 || number === 10) {
        const naked = playStage({ ...prepared, equipment: [], weapons: [] }, stage.id, seed)
        expect(naked.result.outcome, stage.number).not.toBe('victory')
      }
      save = rewardVictory({ ...prepared, formation: save.formation, skills: save.skills }, stage.id, seed).save
    }
    expect(save.resources['sealed-catalogue']).toBe(1)
  })
})

function saveBeforeFogroot(slot: SaveData['slot'] = 'campaign'): SaveData {
  const clears = Object.fromEntries(chapterStages.slice(0, 4).map(stage => [stage.id, 1]))
  return { ...createSave(slot), clears }
}

describe('Fogroot rewards', () => {
  it('keeps guaranteed first-clear pieces separate from repeat drops and preserves old clears', () => {
    const ready = saveBeforeFogroot()
    const first = rewardVictory(ready, fogrootStage, 12)
    expect(first.firstClear).toBe(true)
    expect(first.equipment.map(item => item.templateId)).toEqual(['fogroot-head', 'fogroot-chest'])
    expect(first.resources.records).toBe(3)

    const priorClear = migrateSave({ ...ready, clears: { ...ready.clears, [fogrootStage]: 3 } })
    expect(lootTables['fogroot-cache'].chances).toContainEqual({ chance: 0.20, item: { type: 'set', set: 'fogroot' } })
    const pieces = new Set<string>()
    const armorCounts = new Set<number>()
    for (let seed = 1; seed <= 32; seed++) {
      const repeat = rewardVictory(priorClear, fogrootStage, seed)
      expect(repeat.firstClear).toBe(false)
      expect(repeat.save.clears[fogrootStage]).toBe(4)
      expect(repeat.resources.records).toBeUndefined()
      expect(new Set(repeat.save.equipment.map(item => item.id)).size).toBe(repeat.save.equipment.length)
      armorCounts.add(repeat.equipment.filter(item => equipmentTemplates[item.templateId].set === 'fogroot').length)
      for (const item of repeat.equipment) {
        pieces.add(item.templateId)
        expect(item.rarity).toBe('fine')
        expect(item.affixes).toHaveLength(1)
      }
    }
    expect(armorCounts).toEqual(new Set([1, 2]))
    expect(pieces).toEqual(new Set(equipmentSlots.map(slot => `fogroot-${slot.id}`)))
  })

  it('applies the two-piece resistance and four-piece received healing in combat', () => {
    const first = rewardVictory(saveBeforeFogroot('sandbox'), fogrootStage, 1)
    const equip = (save: SaveData, items: EquipmentInstance[]) => items.reduce((equipped, item) => equipItem(equipped, 'tank', item.id), save)
    const two = equip(first.save, first.equipment)
    expect(getActiveSets(two, 'tank').map(bonus => bonus.pieces)).toEqual([2])
    const resistanceBonus = getCharacterStatBreakdown(two, 'tank').resistance.modifiers
      .find(modifier => modifier.source?.type === 'set' && modifier.source.id === 'fogroot')
    expect(resistanceBonus?.value).toBeCloseTo(0.15)

    let stock = two
    for (let seed = 1; seed <= 20; seed++) stock = rewardVictory(stock, fogrootStage, seed).save
    const remaining = ['fogroot-wrists', 'fogroot-feet'].map(id => stock.equipment.find(item => item.templateId === id))
      .filter(item => item !== undefined)
    expect(remaining).toHaveLength(2)
    const four = equip(stock, remaining)
    expect(getActiveSets(four, 'tank').map(bonus => bonus.pieces)).toEqual([2, 4])
    const healing = getCharacterStatBreakdown(four, 'tank').healingReceivedBonus
    const affixHealing = healing.modifiers.filter(modifier => modifier.source?.type === 'equipment')
      .reduce((total, modifier) => total + modifier.value, 0)
    expect(healing.value - affixHealing).toBeCloseTo(0.20)

    const healerReady = selectSkill(four, 'healer', 'healing-cross')
    expect(healerReady.skills.healer).toBe('healing-cross')
    const battle = new Battle(buildBattle(healerReady, fogrootStage, {
      autoSkills: false, allyStats: { healer: { initialEnergy: 45 } },
    }))
    const tank = battle.units.find(unit => unit.id === 'tank')!
    tank.hp = 500
    expect(battle.cast('healer')).toBe(true)
    const receivedHeal = battle.events.find(event => event.type === 'heal' && event.targetId === 'tank')
    expect(receivedHeal?.healingCalculation?.receivedMultiplier).toBeCloseTo(1.20 + affixHealing)
  })
})
