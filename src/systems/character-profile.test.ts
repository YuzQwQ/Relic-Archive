import { describe, expect, it } from 'vitest'
import { characters, skills } from '../content'
import { Battle } from '../core/battle'
import { buildBattle, createSave, equipItem, getCharacterStats, migrateSave, placeCharacter, selectSkill } from './index'
import type { SaveData } from './model'

// Recreate a sandbox from before the given recruit and all later additions.
function sandboxBefore(save: SaveData, id: string) {
  const legacy = structuredClone(save)
  const index = legacy.characters.indexOf(id)
  expect(index).toBeGreaterThanOrEqual(0)
  for (const recruit of legacy.characters.splice(index)) {
    delete legacy.skills[recruit]
    delete legacy.characterProgress[recruit]
  }
  return legacy
}

describe('character profiles', () => {
  it('adds Bran to new and existing sandbox rosters while retaining campaign unlocks and original deployments', () => {
    const campaign = createSave()
    expect(campaign.characters).toEqual(['tank', 'melee', 'pierce', 'ranged', 'mage', 'healer', 'support', 'debuff'])
    expect(placeCharacter(campaign, 'bran', 1, 0)).toBe(campaign)
    const sandbox = createSave('sandbox')
    expect(sandbox.characters).toEqual([...campaign.characters, 'bran', 'marta', 'nora', 'hettie', 'mira', 'sera', 'herd', 'liv', 'oren'])
    expect(sandbox.formation).toEqual(campaign.formation)
    expect(sandbox.skills.bran).toBe('bran-split-ridge')
    const legacy = selectSkill(migrateSave({ ...campaign, version: 6 }), 'tank', 'intercept')
    const migrated = migrateSave(legacy, 'sandbox')
    expect(migrated).toMatchObject({ characters: sandbox.characters, formation: legacy.formation, skills: { tank: 'intercept', bran: 'bran-split-ridge' } })

    const deployed = selectSkill(placeCharacter(migrated, 'bran', 1, 0), 'bran', 'bran-seal-mountain')
    expect(getCharacterStats(deployed, 'bran')).toMatchObject({ maxHp: 780, attack: 54, defense: 46, resistance: 25, attackSpeed: 0.8, blockRate: 0.22 })
    const reopened = migrateSave(deployed, 'sandbox')
    expect(buildBattle(reopened, 'forest').units).toContainEqual(expect.objectContaining({ id: 'bran', skill: 'bran-seal-mountain' }))
    const asCampaign = migrateSave(reopened)
    expect(asCampaign.characters).toEqual(campaign.characters)
    expect(asCampaign.formation.some(entry => entry.characterId === 'bran')).toBe(false)
    expect(asCampaign.skills.bran).toBeUndefined()
  })

  it('adds Marta to a sandbox with Bran without changing its formation, and preserves her skill choice', () => {
    const fresh = createSave('sandbox')
    const campaign = createSave()
    expect(fresh.skills.marta).toBe('marta-open-furnace')
    expect(fresh.formation).toEqual(campaign.formation)
    expect(placeCharacter(campaign, 'marta', 2, 1)).toBe(campaign)

    const legacy = sandboxBefore(selectSkill(placeCharacter(fresh, 'bran', 1, 0), 'bran', 'bran-seal-mountain'), 'marta')
    const migrated = migrateSave(legacy, 'sandbox')
    expect(migrated).toMatchObject({ characters: fresh.characters, formation: legacy.formation,
      skills: { bran: 'bran-seal-mountain', marta: 'marta-open-furnace' } })
    const deployed = selectSkill(placeCharacter(migrated, 'marta', 2, 1), 'marta', 'marta-temper')
    expect(getCharacterStats(deployed, 'marta')).toMatchObject({ maxHp: 640, attack: 68, defense: 29, resistance: 24,
      attackSpeed: 1.03, critRate: 0.05, critDamage: 1.5, blockStrength: 0.30, energyRecharge: 1, lifeSteal: 0 })
    const reopened = migrateSave(deployed, 'sandbox')
    expect(buildBattle(reopened, 'forest').units).toContainEqual(expect.objectContaining({
      id: 'marta', attack: 'marta-strike', skill: 'marta-temper', cell: { lane: 2, depth: 1 },
    }))
    const asCampaign = migrateSave(reopened)
    expect(asCampaign.characters).toEqual(campaign.characters)
    expect(asCampaign.formation.some(entry => entry.characterId === 'marta')).toBe(false)
    expect(asCampaign.skills.marta).toBeUndefined()
  })

  it('adds Nora to test rosters with Far Call and preserves a chosen Bridge Shot on reload', () => {
    const campaign = createSave()
    const sandbox = createSave('sandbox')
    expect(sandbox.skills.nora).toBe('nora-far-call')
    expect(sandbox.formation).toEqual(campaign.formation)
    expect(placeCharacter(campaign, 'nora', 0, 2)).toBe(campaign)

    const legacy = sandboxBefore(selectSkill(placeCharacter(sandbox, 'marta', 2, 1), 'marta', 'marta-temper'), 'nora')
    const migrated = migrateSave(legacy, 'sandbox')
    expect(migrated).toMatchObject({ characters: sandbox.characters, formation: legacy.formation,
      skills: { marta: 'marta-temper', nora: 'nora-far-call' } })
    const deployed = selectSkill(placeCharacter(migrated, 'nora', 0, 2), 'nora', 'nora-bridge-shot')
    expect(getCharacterStats(deployed, 'nora')).toMatchObject({ maxHp: 510, attack: 62, defense: 19, resistance: 25,
      attackSpeed: 1, critRate: 0.05, critDamage: 1.5, initialEnergy: 0, energyRecharge: 1 })
    const reopened = migrateSave(deployed, 'sandbox')
    expect(buildBattle(reopened, 'forest').units).toContainEqual(expect.objectContaining({
      id: 'nora', attack: 'nora-strike', skill: 'nora-bridge-shot', cell: { lane: 0, depth: 2 },
    }))
    const asCampaign = migrateSave(reopened)
    expect(asCampaign.characters).toEqual(campaign.characters)
    expect(asCampaign.formation.some(entry => entry.characterId === 'nora')).toBe(false)
    expect(asCampaign.skills.nora).toBeUndefined()
  })

  it('preserves held equipment, formation and selected skills when an existing profile reads the new roster', () => {
    const profile = migrateSave({ ...createSave(), version: 6 })
    const equipped = equipItem(profile, 'tank', profile.equipment[0].id)
    const previous = selectSkill(selectSkill(equipped, 'tank', 'intercept'), 'melee', 'heavy-strike')
    const restored = migrateSave(JSON.parse(JSON.stringify(previous)))
    expect(restored).toMatchObject({
      characters: previous.characters, formation: previous.formation, equipment: previous.equipment, skills: previous.skills,
    })
    const units = buildBattle(restored, 'forest').units.filter(unit => unit.team === 'ally')
    expect(units.find(unit => unit.id === 'tank')).toMatchObject({ name: '格兰特', skill: 'intercept' })
    expect(units.find(unit => unit.id === 'melee')).toMatchObject({ name: '蕾娜', skill: 'heavy-strike' })
    expect(skills[restored.skills.tank].name).toBe('守护誓约')
  })

  it('includes Hettie in the sandbox but not the starting eight, and preserves her sandbox alternate', () => {
    const campaign = createSave()
    const sandbox = createSave('sandbox')
    expect(sandbox.skills.hettie).toBe('hettie-line-aid')
    expect(sandbox.formation).toEqual(campaign.formation)
    expect(placeCharacter(campaign, 'hettie', 1, 2)).toBe(campaign)
    expect(characters.hettie.skillUnlockStars).toEqual({ 'hettie-white-line': 3 })

    const legacy = sandboxBefore(selectSkill(placeCharacter(sandbox, 'nora', 1, 2), 'nora', 'nora-bridge-shot'), 'hettie')
    const migrated = migrateSave(legacy, 'sandbox')
    expect(migrated).toMatchObject({ characters: sandbox.characters, formation: legacy.formation,
      skills: { nora: 'nora-bridge-shot', hettie: 'hettie-line-aid' } })
    const deployed = selectSkill(placeCharacter(migrated, 'hettie', 1, 2), 'hettie', 'hettie-white-line')
    expect(getCharacterStats(deployed, 'hettie')).toMatchObject({ maxHp: 560, attack: 54, defense: 26, resistance: 28,
      attackSpeed: 0.9, initialEnergy: 0, energyRecharge: 1 })
    const reopened = migrateSave(deployed, 'sandbox')
    expect(buildBattle(reopened, 'forest').units).toContainEqual(expect.objectContaining({
      id: 'hettie', attack: 'hettie-probe', skill: 'hettie-white-line', cell: { lane: 1, depth: 2 },
    }))
    const asCampaign = migrateSave(reopened)
    expect(asCampaign.characters).toEqual(campaign.characters)
    expect(asCampaign.formation.some(entry => entry.characterId === 'hettie')).toBe(false)
    expect(asCampaign.skills.hettie).toBeUndefined()
  })

  it('adds Mira to test rosters with Gorge Arrow, preserving alternate selection and keeping campaign progression separate', () => {
    const campaign = createSave()
    const sandbox = createSave('sandbox')
    expect(sandbox.formation).toEqual(campaign.formation)
    expect(sandbox.skills.mira).toBe('mira-gorge-arrow')
    expect(placeCharacter(campaign, 'mira', 1, 2)).toBe(campaign)

    const legacy = sandboxBefore(selectSkill(placeCharacter(sandbox, 'hettie', 1, 2), 'hettie', 'hettie-white-line'), 'mira')
    const restored = migrateSave(legacy, 'sandbox')
    expect(restored).toMatchObject({ characters: sandbox.characters, formation: legacy.formation,
      skills: { hettie: 'hettie-white-line', mira: 'mira-gorge-arrow' } })
    const deployed = selectSkill(placeCharacter(restored, 'mira', 1, 2), 'mira', 'mira-bank-echo')
    expect(getCharacterStats(deployed, 'mira')).toMatchObject({ maxHp: 485, attack: 64, defense: 18, resistance: 25,
      attackSpeed: 0.96, critRate: 0.05, physicalPenetration: 0, initialEnergy: 0, energyRecharge: 1, damageBonus: 0 })
    const reopened = migrateSave(deployed, 'sandbox')
    expect(buildBattle(reopened, 'forest').units).toContainEqual(expect.objectContaining({
      id: 'mira', attack: 'mira-test-wind', skill: 'mira-bank-echo', cell: { lane: 1, depth: 2 },
    }))
    const asCampaign = migrateSave(reopened)
    expect(asCampaign.characters).toEqual(campaign.characters)
    expect(asCampaign.formation.some(entry => entry.characterId === 'mira')).toBe(false)
    expect(asCampaign.skills.mira).toBeUndefined()
  })

  it('adds Sera to existing test saves without changing Mira’s selection or the campaign roster', () => {
    const campaign = createSave()
    const sandbox = createSave('sandbox')
    expect(sandbox.formation).toEqual(campaign.formation)
    expect(sandbox.skills.sera).toBe('sera-inch-thunder')
    expect(placeCharacter(campaign, 'sera', 1, 2)).toBe(campaign)

    const legacy = sandboxBefore(selectSkill(placeCharacter(sandbox, 'mira', 0, 2), 'mira', 'mira-bank-echo'), 'sera')
    const restored = migrateSave(legacy, 'sandbox')
    expect(restored).toMatchObject({ characters: sandbox.characters, formation: legacy.formation,
      skills: { mira: 'mira-bank-echo', sera: 'sera-inch-thunder' } })
    const deployed = selectSkill(placeCharacter(restored, 'sera', 1, 2), 'sera', 'sera-wall-echo')
    expect(getCharacterStats(deployed, 'sera')).toMatchObject({ maxHp: 485, attack: 70, defense: 17, resistance: 31,
      attackSpeed: 0.94, critRate: 0.05, magicPenetration: 0, initialEnergy: 0, energyRecharge: 1 })
    const reopened = migrateSave(deployed, 'sandbox')
    expect(buildBattle(reopened, 'forest').units).toContainEqual(expect.objectContaining({
      id: 'sera', attack: 'sera-tap-bottle', skill: 'sera-wall-echo', cell: { lane: 1, depth: 2 },
    }))
    const asCampaign = migrateSave(reopened)
    expect(asCampaign.characters).toEqual(campaign.characters)
    expect(asCampaign.formation.some(entry => entry.characterId === 'sera')).toBe(false)
    expect(asCampaign.skills.sera).toBeUndefined()
  })

  it('adds Herd to test rosters with Step Across and preserves the alternate after reopening the save', () => {
    const campaign = createSave()
    const sandbox = createSave('sandbox')
    expect(sandbox.formation).toEqual(campaign.formation)
    expect(sandbox.skills.herd).toBe('herd-step-across')
    expect(placeCharacter(campaign, 'herd', 1, 0)).toBe(campaign)
    expect(characters.herd.skillUnlockStars).toBeUndefined()

    const legacy = sandboxBefore(selectSkill(placeCharacter(sandbox, 'sera', 1, 2), 'sera', 'sera-wall-echo'), 'herd')
    const restored = migrateSave(legacy, 'sandbox')
    expect(restored).toMatchObject({ characters: sandbox.characters, formation: legacy.formation,
      skills: { sera: 'sera-wall-echo', herd: 'herd-step-across' } })
    const deployed = selectSkill(placeCharacter(restored, 'herd', 1, 0), 'herd', 'herd-seal-bridge')
    expect(getCharacterStats(deployed, 'herd')).toMatchObject({
      maxHp: 810, attack: 49, defense: 42, resistance: 35, attackSpeed: 0.88, blockRate: 0.05, initialEnergy: 0,
    })
    const reopened = migrateSave(deployed, 'sandbox')
    expect(buildBattle(reopened, 'forest').units).toContainEqual(expect.objectContaining({
      id: 'herd', attack: 'herd-probe', skill: 'herd-seal-bridge', cell: { lane: 1, depth: 0 },
    }))
    const asCampaign = migrateSave(reopened)
    expect(asCampaign.characters).toEqual(campaign.characters)
    expect(asCampaign.formation.some(entry => entry.characterId === 'herd')).toBe(false)
    expect(asCampaign.skills.herd).toBeUndefined()
  })

  it('adds Liv and Oren to existing sandboxes and keeps campaign unlocks separate', () => {
    const sandbox = createSave('sandbox')
    const legacy = sandboxBefore(selectSkill(placeCharacter(sandbox, 'herd', 1, 0), 'herd', 'herd-seal-bridge'), 'liv')
    let restored = migrateSave(legacy, 'sandbox')
    expect(restored).toMatchObject({ characters: sandbox.characters, formation: legacy.formation, skills: legacy.skills })
    expect(restored.skills).toMatchObject({ liv: 'liv-tide', oren: 'oren-raise' })
    const campaign = createSave()
    const recruits = [
      { id: 'liv', lane: 1, skill: 'liv-shelter', weaponType: 'catalyst' },
      { id: 'oren', lane: 0, skill: 'oren-point', weaponType: 'polearm' },
    ] as const
    for (const { id, lane, skill, weaponType } of recruits) {
      expect(placeCharacter(campaign, id, lane, 2)).toBe(campaign)
      expect(characters[id]).toMatchObject({ acquisition: 'recruit', rarity: 'SSR', weaponType })
      expect(restored.characterProgress[id].stars).toBe(3)
      restored = selectSkill(placeCharacter(restored, id, lane, 2), id, skill)
    }
    const reopened = migrateSave(restored, 'sandbox')
    const units = buildBattle(reopened, 'forest').units
    for (const { id, lane, skill } of recruits) {
      expect(units).toContainEqual(expect.objectContaining({
        id, cell: { lane, depth: 2 }, attack: characters[id].attack, skill, passives: characters[id].passives,
      }))
    }
    const isolated = migrateSave(reopened)
    expect(isolated.characters).toEqual(campaign.characters)
    expect(isolated.skills).toEqual(campaign.skills)
    expect(isolated.formation.every(entry => campaign.characters.includes(entry.characterId))).toBe(true)
  })

  it('gives each role its named normal attack with the configured targeting and effects', () => {
    const attackTemplates = {
      tank: 'strike', melee: 'strike', pierce: 'strike', ranged: 'ranged-strike',
      mage: 'magic-strike', healer: 'strike', support: 'strike', debuff: 'magic-strike',
    }
    const namedAttacks = new Set<string>()
    for (const [id, originalId] of Object.entries(attackTemplates)) {
      const renamed = skills[characters[id].attack]
      const original = skills[originalId]
      namedAttacks.add(renamed.name)
      expect(renamed).toMatchObject({
        type: original.type, target: original.target, rule: original.rule, effects: original.effects, visual: original.visual,
      })
    }
    expect(namedAttacks.size).toBe(Object.keys(attackTemplates).length)
  })

  it.each(['fracture', 'sever'])('uses magic resistance and penetration for Vesper’s normal attack and %s', skill => {
    const save = selectSkill(createSave(), 'debuff', skill)
    save.formation = [{ characterId: 'debuff', lane: 1, depth: 0 }, { characterId: 'ranged', lane: 0, depth: 2 }]
    const battle = new Battle(buildBattle(save, 'forest', {
      seed: 9, autoSkills: false,
      allyStats: { debuff: { critRate: 0, magicPenetration: 0.25 } },
      enemies: [{ enemyId: 'slime', lane: 1, depth: 0, stats: { maxHp: 5000, defense: 110, resistance: 60, effectResistance: 0 } }],
    }))
    const vesper = battle.units.find(unit => unit.id === 'debuff')!
    const sylvie = battle.units.find(unit => unit.id === 'ranged')!
    battle.advance(1)
    sylvie.energy = sylvie.energyCap
    expect(battle.cast(sylvie.id)).toBe(true)
    vesper.energy = vesper.energyCap
    expect(battle.cast(vesper.id)).toBe(true)

    const hits = battle.events.filter(event => event.type === 'damage' && event.sourceId === vesper.id)
    expect(hits.map(hit => hit.skillId)).toEqual([characters.debuff.attack, skill])
    for (const hit of hits) expect(hit.calculation).toMatchObject({ damageType: 'magic', defense: 45 })
    const enemy = battle.units.find(unit => unit.team === 'enemy')!
    expect(enemy.statuses.find(status => status.id === 'exposed')?.layers ?? 0).toBe(skill === 'fracture' ? 3 : 0)
  })
})
