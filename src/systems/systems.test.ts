import { describe, expect, it } from 'vitest'
import { chapterStages, characters, equipmentRarities, equipmentTemplates, FORGE_MATERIAL_ID, getEquipmentAffixRolls, skills, stages, validateContent } from '../content'
import type { EquipmentRarity } from '../content'
import { Battle } from '../core/battle'
import {
  addEquipment, buildBattle, createSave, equipItem, generateDebugEquipment, getActiveSets, getCharacterStatBreakdown, getCharacterStats, getEquipmentAttributes, isStageUnlocked,
  migrateSave, placeCharacter, removeCharacter, rewardVictory, SAVE_VERSION, selectSkill, toggleLocked, unequipItem, upgradeEquipment,
} from './index'

describe('campaign content', () => {
  it('validates the chapter chain and unlocks only the next stage after the opening victory', () => {
    expect(validateContent()).toEqual([])
    expect(chapterStages.map(stage => stage.number)).toEqual(Array.from({ length: 10 }, (_, index) => `1-${index + 1}`))
    expect(chapterStages.map(stage => stage.requires ?? [])).toEqual(chapterStages.map((_, index) => index ? [chapterStages[index - 1].id] : []))
    const fresh = createSave()
    expect(chapterStages.filter(stage => isStageUnlocked(fresh, stage.id)).map(stage => stage.number)).toEqual(['1-1'])
    const forest = new Battle(buildBattle(fresh, 'forest', { seed: 17 }))
    expect(forest.run().outcome).toBe('victory')
    const rewarded = rewardVictory(fresh, 'forest', forest.seed)
    expect(chapterStages.filter(stage => isStageUnlocked(rewarded.save, stage.id)).map(stage => stage.number)).toEqual(['1-1', '1-2'])
    expect(() => rewardVictory(rewarded.save, 'ruins', 17)).toThrow('尚未解锁')
  })

  it('retains old clear records without letting a gap unlock later stages', () => {
    const previous = migrateSave({ ...createSave(), clears: { forest: 3, ruins: 2, 'forest-1-9': 1 } })
    expect(previous.clears).toEqual({ forest: 3, ruins: 2, 'forest-1-9': 1 })
    expect(isStageUnlocked(previous, 'forest-1-2')).toBe(true)
    expect(isStageUnlocked(previous, 'ruins')).toBe(false)
  })

  it('pays every stage’s forge dust on first and repeat victories and grants the opening bonus once', () => {
    const victoryDust = [12, 16, 20, 26, 36, 40, 40, 45, 50, 70]
    let save = createSave()
    for (const [index, stage] of chapterStages.entries()) {
      const first = rewardVictory(save, stage.id, 17)
      expect(first.resources[FORGE_MATERIAL_ID]).toBe(victoryDust[index] + (index === 0 ? 12 : 0))
      const repeat = rewardVictory(migrateSave(first.save), stage.id, 17)
      expect(repeat.resources[FORGE_MATERIAL_ID]).toBe(victoryDust[index])
      expect(repeat.save.resources[FORGE_MATERIAL_ID]).toBe(first.save.resources[FORGE_MATERIAL_ID] + victoryDust[index])
      save = first.save
    }
    expect(save.resources[FORGE_MATERIAL_ID]).toBe(367)
  })

  it('records the first clear, issues the repeat pool, and rolls independent equipment instances', () => {
    const fresh = createSave()
    expect(isStageUnlocked(fresh, 'ruins')).toBe(false)
    const first = rewardVictory(fresh, 'forest', 71)
    expect(rewardVictory(fresh, 'forest', 71)).toEqual(first)
    expect(first.firstClear).toBe(true)
    expect(first.resources).toMatchObject({ records: 3, tickets: 1 })
    expect(first.equipment.map(item => item.templateId)).toEqual(expect.arrayContaining(['vanguard-head', 'vanguard-chest']))
    expect(first.equipment.every(item => equipmentTemplates[item.templateId].tier === 1)).toBe(true)
    const finalReady = chapterStages.slice(1, -1).reduce((save, stage) => rewardVictory(save, stage.id, 71).save, first.save)
    expect(rewardVictory(finalReady, 'ruins', 71).equipment.some(item => equipmentTemplates[item.templateId].tier === 2)).toBe(true)

    const repeat = rewardVictory(migrateSave(first.save), 'forest', 71)
    expect(repeat.firstClear).toBe(false)
    expect(repeat.resources.records).toBeUndefined()
    expect(repeat.resources.tickets).toBeUndefined()
    expect(repeat.save.clears.forest).toBe(2)
    expect(repeat.save.resources).toMatchObject({ records: 3, tickets: 1 })
    expect(new Set(repeat.save.equipment.map(item => item.id)).size).toBe(repeat.save.equipment.length)
    for (const item of repeat.save.equipment) {
      expect(item.rarity).toBe('common')
      expect(item.affixes).toHaveLength(equipmentRarities[item.rarity].affixCount)
      expect(getEquipmentAffixRolls(item.rarity, item.mainStat).some(roll => roll.stat === item.mainStat)).toBe(false)
    }
  })

  it('delays blue gear until the chapter boss and guarantees useful opening main attributes', () => {
    let save = createSave()
    for (const stage of chapterStages.slice(0, -1)) {
      const result = rewardVictory(save, stage.id, 1)
      expect(result.equipment.every(item => item.rarity === 'common' || item.rarity === 'fine')).toBe(true)
      if (stage.number === '1-3') {
        expect(result.equipment.find(item => item.templateId === 'ember-wrists')).toMatchObject({ rarity: 'fine', mainStat: 'attack' })
      }
      save = result.save
    }
    expect(rewardVictory(save, 'ruins', 1).equipment).toEqual(expect.arrayContaining([
      expect.objectContaining({ templateId: 'ember-wrists', rarity: 'rare', mainStat: 'attack' }),
    ]))
  })

  it('validates sandbox enemies and feeds sandbox base stats through the shared battle calculation', () => {
    const fresh = createSave()
    const original = stages.forest.enemies
    expect(() => buildBattle(fresh, 'forest', { enemies: [...original, { enemyId: 'slime', lane: 0, depth: 0 }] })).toThrow('敌方站位有重叠')
    expect(() => buildBattle(fresh, 'forest', { enemies: [{ enemyId: 'guardian', lane: 1, depth: 0 }] })).toThrow('超出')
    const battle = new Battle(buildBattle(fresh, 'forest', {
      allyStats: { tank: { maxHp: 1000 } }, enemies: [{ enemyId: 'slime', lane: 2, depth: 2, statScale: 2 }],
    }))
    expect(battle.unitStats('tank')?.maxHp).toBeCloseTo(1100)
    expect(battle.units.find(unit => unit.team === 'enemy')?.attributes.maxHp).toBe(730)
    expect(battle.units.find(unit => unit.team === 'enemy')?.attributes.resistance).toBe(30)
  })

  it('uses magic resistance for the mage normal attack', () => {
    const battle = new Battle(buildBattle(createSave(), 'forest', { seed: 17, autoSkills: false }))
    battle.step(25)
    const normal = battle.events.find(event => event.type === 'damage' && event.sourceId === 'mage')
    expect(normal?.calculation).toMatchObject({ damageType: 'magic', damageSource: 'normal' })
    expect(normal?.calculation?.defense).toBe(battle.unitStats(normal!.targetId!)?.resistance)
  })

  it('centers the healing cross on a wounded tank before a full-health low-HP ally', () => {
    const save = selectSkill(createSave('sandbox'), 'healer', 'healing-cross')
    expect(save.skills.healer).toBe('healing-cross')
    const battle = new Battle(buildBattle(save, 'forest', { autoSkills: false, allyStats: { healer: { initialEnergy: 45 } } }))
    const tank = battle.units.find(unit => unit.id === 'tank')!
    tank.hp = 500
    expect(battle.cast('healer')).toBe(true)
    expect(battle.events.find(event => event.type === 'skillBefore')?.targetId).toBe('tank')
    expect(tank.hp).toBeGreaterThan(500)
  })
})

describe('loadouts and local save data', () => {
  it('isolates the set bonuses for all available characters at identical quality, mains, affixes and upgrade levels', () => {
    const pieces = [
      ['head', 'attack'], ['chest', 'maxHp'], ['wrists', 'resistance'], ['feet', 'maxHp'],
    ] as const
    function withSet(set: string, characterId: string) {
      let save = createSave('sandbox')
      save = { ...save, equipment: [], formation: [{ characterId, lane: 1, depth: 0 }], resources: { [FORGE_MATERIAL_ID]: 200 } }
      for (const [slot, mainStat] of pieces) {
        const dropped = addEquipment(save, `${set}-${slot}`, () => 0.42, { rarity: 'fine', mainStat })
        const item = dropped.item!
        const raised = upgradeEquipment(dropped.save, item.id, { materialCount: 50, fodderIds: [] })
        save = equipItem(raised, characterId, item.id)
      }
      const modifiers = save.equipment.map(item => ({ ...getEquipmentAttributes(item), affixes: item.affixes }))
      const stats = getCharacterStats(save, characterId)
      const breakdown = getCharacterStatBreakdown(save, characterId)
      const battle = new Battle(buildBattle(save, 'forest', { seed: 22 }))
      expect(battle.unitStats(characterId)).toEqual(stats)
      const result = battle.run()
      expect(result.units.find(unit => unit.id === characterId)?.metrics.damage).toBeGreaterThan(0)
      return { modifiers, stats, breakdown }
    }

    for (const characterId of Object.keys(characters)) {
      const guard = withSet('vanguard', characterId)
      const fire = withSet('ember', characterId)
      const roots = withSet('fogroot', characterId)
      expect(guard.modifiers).toEqual(fire.modifiers)
      expect(guard.modifiers).toEqual(roots.modifiers)
      const health = roots.breakdown.maxHp
      expect(guard.stats.maxHp - roots.stats.maxHp).toBeCloseTo((health.base + health.flat) * health.multiplier * .18)
      expect(guard.stats.defense).toBeCloseTo(fire.stats.defense * 1.15)
      expect(fire.stats.attack).toBeCloseTo(roots.stats.attack * 1.12)
      expect(fire.stats.critRate).toBeCloseTo(guard.stats.critRate + .10)
      expect(roots.stats.resistance).toBeCloseTo(guard.stats.resistance * 1.15)
      expect(roots.stats.healingReceivedBonus).toBeCloseTo(fire.stats.healingReceivedBonus + .20)
    }
  })

  it('stacks separate 2-piece bonuses and keeps a free slot alongside a 4-piece set', () => {
    let save = createSave()
    const baseline = getCharacterStats(save, 'tank')
    const equip = (templateId: string, rarity?: EquipmentRarity) => {
      save = generateDebugEquipment(save, templateId, 13 + save.equipment.length, { rarity })
      const item = save.equipment.at(-1)!
      save = equipItem(save, 'tank', item.id)
      return item.id
    }
    equip('vanguard-head')
    equip('vanguard-chest', 'fine')
    equip('ember-wrists')
    equip('ember-feet', 'rare')
    expect(getActiveSets(save, 'tank').map(bonus => `${bonus.setId}/${bonus.pieces}`).sort()).toEqual(['ember/2', 'vanguard/2'])

    equip('vanguard-wrists')
    equip('vanguard-feet')
    const seal = equip('archive-seal')
    expect(getActiveSets(save, 'tank').map(bonus => `${bonus.setId}/${bonus.pieces}`)).toEqual(['vanguard/2', 'vanguard/4'])
    const stats = getCharacterStats(save, 'tank')
    expect(stats.maxHp).toBeGreaterThan(baseline.maxHp)
    expect(stats.attack).toBeGreaterThan(baseline.attack)
    expect(new Battle(buildBattle(save, 'forest')).unitStats('tank')).toEqual(stats)
    expect(save.equipment.filter(item => item.equippedTo === 'tank')).toHaveLength(5)
    save = toggleLocked(save, seal)
    expect(save.equipment.find(item => item.id === seal)?.locked).toBe(true)
    save = unequipItem(save, 'tank', seal)
    expect(save.equipment.find(item => item.id === seal)?.equippedTo).toBeUndefined()
    expect(getCharacterStatBreakdown(save, 'tank')[save.equipment.find(item => item.id === seal)!.mainStat]
      .modifiers.every(modifier => modifier.source?.id !== seal)).toBe(true)
  })

  it('enforces the five-unit cap, swaps cells and carries only the selected equipped skill', () => {
    const fresh = createSave()
    expect(placeCharacter(fresh, 'ranged', 2, 2)).toBe(fresh)
    const swapped = placeCharacter(fresh, 'tank', 0, 0)
    expect(swapped.formation.find(entry => entry.characterId === 'melee')).toEqual({ characterId: 'melee', lane: 1, depth: 0 })
    const moved = placeCharacter(removeCharacter(swapped, 'mage'), 'ranged', 0, 2)
    const selected = selectSkill(moved, 'ranged', 'volley')
    expect(buildBattle(selected, 'forest').units.find(unit => unit.id === 'ranged')?.skill).toBe('volley')
    expect(selectSkill(selected, 'ranged', 'bulwark')).toBe(selected)
  })

  it('upgrades older profiles, retaining counters, skill and gear while resolving duplicate placements', () => {
    const fresh = createSave()
    const first = { ...fresh.equipment[0], base: { stat: 'defense', mode: 'flat', value: 14 }, equippedTo: 'tank' }
    const duplicateSlot = { ...first, id: 'gear-99' }
    const older = migrateSave({
      ...fresh, version: 0, characters: ['tank', 'melee', 'unknown'],
      skills: { tank: 'intercept', melee: 'intercept' }, clears: { forest: 3 },
      formation: [{ characterId: 'tank', lane: 0, depth: 1 }, { characterId: 'melee', lane: 0, depth: 1 }],
      equipment: [first, first, duplicateSlot], settings: { autoSkills: false, speed: 4 },
    })
    expect(older.version).toBe(SAVE_VERSION)
    expect(older.characters).toEqual(['tank', 'melee'])
    expect(older.formation).toEqual([{ characterId: 'tank', lane: 0, depth: 1 }])
    expect(older.skills).toEqual({ tank: 'intercept', melee: 'flurry' })
    expect(older.equipment.map(item => item.equippedTo)).toEqual(['tank', undefined])
    expect(older.clears.forest).toBe(3)
    expect(older.settings).toEqual({ autoSkills: false, speed: 4 })
    expect(() => migrateSave({ version: 100 })).toThrow('无法读取存档版本')
  })

  it('migrates V1 primary and secondary stat aliases without rerolling or losing ownership', () => {
    const fresh = createSave()
    const equipment = [{
      id: 'gear-97', templateId: 'vanguard-accessory', locked: true, equippedTo: 'tank', upgradeLevel: 3,
      base: { stat: 'shieldPower', mode: 'flat', value: 0.14 },
      affixes: [
        { stat: 'receivedHealing', mode: 'flat', value: 0.05 },
        { stat: 'energyRegen', mode: 'flat', value: 0.07 },
        { stat: 'effectResist', mode: 'flat', value: 0.03 },
      ],
    }, {
      id: 'gear-98', templateId: 'ember-head', locked: false, equippedTo: 'tank', upgradeLevel: 0,
      base: { stat: 'defensePenetration', mode: 'flat', value: 0.09 }, affixes: [],
    }]
    const old = { ...fresh, version: 1, equipment, clears: { forest: 2 }, resources: { records: 12 } }
    const migrated = migrateSave(old)
    expect(migrated.equipment[0]).toMatchObject({
      id: 'gear-97', rarity: 'fine', mainStat: 'shieldBonus', locked: true, equippedTo: 'tank',
      affixes: [
        { stat: 'healingReceivedBonus', mode: 'flat', value: 0.05 },
        { stat: 'energyRecharge', mode: 'flat', value: 0.07 },
        { stat: 'effectResistance', mode: 'flat', value: 0.03 },
      ],
    })
    expect(migrated.equipment[1]).toMatchObject({
      id: 'gear-98', rarity: 'rare', mainStat: 'attack', locked: false, equippedTo: 'tank',
      affixes: [{ stat: 'magicPenetration', mode: 'flat', value: 0.09 }],
    })
    expect(getCharacterStats(migrated, 'tank').energyRecharge).toBeCloseTo(1.07)
    expect(migrated.formation).toEqual(fresh.formation)
    expect(migrated.clears).toEqual(old.clears)
    expect(migrated.resources).toEqual({ ...old.resources, tickets: 1 })
    expect(migrateSave(migrated)).toEqual(migrated)
  })

  it('converts v2 invested XP once and retains eligible stored affixes and chapter progress', () => {
    const fresh = createSave()
    const old = {
      ...fresh, version: 2, clears: { ruins: 1, 'archive-2-5': 2 }, resources: { [FORGE_MATERIAL_ID]: 12, records: 5 },
      equipment: [
        { id: 'gear-7', templateId: 'calibration-charm', locked: true, equippedTo: 'tank', upgradeLevel: 15,
          base: { stat: 'effectResistance', mode: 'flat', value: 0.11 }, affixes: [{ stat: 'healingReceivedBonus', mode: 'flat', value: 0.043 }] },
        { id: 'gear-8', templateId: 'archive-seal', locked: false, upgradeLevel: 5,
          base: { stat: 'attack', mode: 'flat', value: 8 }, affixes: [{ stat: 'defense', mode: 'flat', value: 4 }] },
      ],
    }
    const result = migrateSave(old)
    expect(result.equipment).toMatchObject([
      { id: 'gear-7', rarity: 'rare', mainStat: 'effectResistance', equippedTo: 'tank', locked: true, upgradeLevel: 12, affixes: old.equipment[0].affixes },
      { id: 'gear-8', rarity: 'common', mainStat: 'normalDamageBonus', upgradeLevel: 4, affixes: old.equipment[1].affixes },
    ])
    expect(result.resources).toEqual({ [FORGE_MATERIAL_ID]: 362, records: 5, tickets: 9, rChoice60: 1, choice20: 1 })
    expect(result.clears).toEqual(old.clears)
    expect(result.equipmentMigration).toMatchObject({ equipmentCount: 2, refundedXp: 350, changedMains: 1 })
    expect(migrateSave(JSON.parse(JSON.stringify(result)))).toEqual(result)
  })

  it('retains equipment, set, growth and passive source attribution and removes unequipped contributions', () => {
    let save = { ...createSave(), level: 3 }
    for (const template of ['vanguard-head', 'vanguard-chest']) {
      save = generateDebugEquipment(save, template, 51)
      save = equipItem(save, 'tank', save.equipment.at(-1)!.id)
    }
    const chest = save.equipment.at(-1)!
    const breakdown = getCharacterStatBreakdown(save, 'tank')
    expect(breakdown.defense.value).toBe(getCharacterStats(save, 'tank').defense)
    expect(breakdown.defense.modifiers.map(entry => entry.source?.type)).toEqual(expect.arrayContaining(['growth', 'equipment', 'set']))
    expect(breakdown.maxHp.modifiers.some(entry => entry.source?.type === 'passive')).toBe(true)
    const stripped = getCharacterStatBreakdown(unequipItem(save, 'tank', chest.id), 'tank')
    expect(stripped.defense.modifiers.some(entry => entry.source?.id === chest.id || entry.source?.type === 'set')).toBe(false)
  })

  it('uses the selected skill energy capacity consistently in the loadout and battle', () => {
    const save = createSave('sandbox')
    save.equipment[0].equippedTo = 'tank'
    save.equipment[0].affixes.push({ stat: 'initialEnergy', mode: 'flat', value: 90 })
    const alternative = selectSkill(save, 'tank', 'intercept')
    expect(alternative.skills.tank).toBe('intercept')
    for (const loadout of [save, alternative]) {
      const cap = skills[loadout.skills.tank].energy!
      expect(getCharacterStats(loadout, 'tank').initialEnergy).toBe(cap)
      expect(getCharacterStatBreakdown(loadout, 'tank').initialEnergy).toMatchObject({ flat: 90, value: cap })
      expect(new Battle(buildBattle(loadout, 'forest')).units.find(unit => unit.id === 'tank')?.energy).toBe(cap)
    }
  })
})
