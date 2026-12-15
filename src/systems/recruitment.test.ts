import { describe, expect, it } from 'vitest'
import { characters } from '../content/characters'
import { fragmentChoices } from '../content/recruitRewards'
import { campaignStages, chapterStages } from '../content/stages'
import { Battle } from '../core/battle'
import {
  buildBattle, buyFragments, chooseSsr, claimFragments, createSave, equipItem, fragmentPrice,
  getCharacterStats, getStarProgress, migrateSave, placeCharacter, recruit, recruitmentError,
  recruitPool, recruitRates, rewardVictory, selectSkill, skillUnlocked, upgradeStar,
} from './index'

function wallet(tickets: number, records = 0) {
  return { ...createSave(), resources: { tickets, records } }
}

function firstChapter() {
  return chapterStages.reduce((save, stage) => rewardVictory(save, stage.id, 17).save, createSave())
}

describe('permanent recruitment', () => {
  it('starts with eight gifts and five deployed, and separates the test roster', () => {
    const save = createSave()
    expect(save.characters).toHaveLength(8)
    expect(save.formation).toHaveLength(5)
    expect(save.resources.records).toBeUndefined()
    expect(save.recruitment).toEqual({ draws: 0, ssrClaimed: false })
    expect(recruitPool).toEqual({
      R: ['tank', 'melee', 'healer', 'hettie'],
      SR: ['pierce', 'ranged', 'mage', 'support', 'debuff', 'marta', 'mira'],
      SSR: ['bran', 'nora', 'sera', 'herd', 'liv', 'oren'],
    })
    const sandbox = { ...createSave('sandbox'), resources: { tickets: 10, records: 500, rChoice30: 1 } }
    expect(recruit(sandbox, 10)).toBeUndefined()
    expect(claimFragments(sandbox, 'rChoice30', 'tank')).toBe(sandbox)
    expect(buyFragments(sandbox, 'tank', 1)).toBe(sandbox)
    const isolated = migrateSave(sandbox)
    expect(isolated.characters).toEqual(save.characters)
    expect(isolated.resources).toEqual({})
  })

  it('picks rarity first, including the exact breakpoints, then picks within that tier', () => {
    for (const [roll, id, records] of [
      [0, 'tank', 1], [0.789999, 'tank', 1], [0.79, 'pierce', 10],
      [0.969999, 'pierce', 10], [0.97, 'bran', 0], [0.99999, 'bran', 0],
    ] as const) {
      const values = [roll, 0]
      const result = recruit(wallet(1), 1, () => values.shift()!)
      expect(result?.results).toEqual([{ id, records }])
    }
  })

  it('splits the 3% SSR tier evenly across all six characters with both skills available', () => {
    const pool = recruitPool.SSR
    expect(recruitRates.SSR.probability / pool.length).toBeCloseTo(0.005, 6)
    for (const [index, id] of pool.entries()) {
      for (const offset of [0, 0.99999]) {
        const rolls = [0.99, (index + offset) / pool.length]
        const draw = recruit(wallet(1), 1, () => rolls.shift()!)!
        expect(draw.results).toEqual([{ id, records: 0 }])
        expect(draw.save.characterProgress[id].stars).toBe(3)
        expect(draw.save.skills[id]).toBe(characters[id].skills[0])
        expect(skillUnlocked(draw.save, id, characters[id].skills[1])).toBe(true)
      }
    }
  })

  it('settles ten sequential draws once and refunds immediate repeats with no bonus roll', () => {
    const save = wallet(10)
    const rolls = [0.99, 0, 0.99, 0, ...Array(16).fill(0)]
    const draw = recruit(save, 10, () => rolls.shift()!)!
    expect(draw.results.slice(0, 2)).toEqual([{ id: 'bran', records: 0 }, { id: 'bran', records: 50 }])
    expect(draw.results.slice(2)).toEqual(Array(8).fill({ id: 'tank', records: 1 }))
    expect(draw.save.resources).toEqual({ tickets: 0, records: 58 })
    expect(draw.save.recruitment.draws).toBe(10)
    expect(draw.save.characters).toEqual([...save.characters, 'bran'])
    expect(draw.save.formation).toEqual(save.formation)
    expect(save).toEqual(wallet(10))
    expect(recruit(draw.save, 1)).toBeUndefined()
    expect(recruit(wallet(9), 10)).toBeUndefined()
    expect(recruit(wallet(10), 10, () => 0)!.results.every(result => result.id === 'tank')).toBe(true)
  })

  it('keeps the wallet intact if a tier is empty or a draw fails midway', () => {
    const save = wallet(10)
    const original = recruitPool.SR
    try {
      recruitPool.SR = []
      expect(recruitmentError()).toContain('SR')
      expect(recruit(save, 10)).toBeUndefined()
    } finally {
      recruitPool.SR = original
    }
    let count = 0
    expect(recruit(save, 10, () => ++count < 10 ? 0.99 : NaN)).toBeUndefined()
    expect(recruit(wallet(10, Number.MAX_SAFE_INTEGER), 10, () => 0)).toBeUndefined()
    expect(save).toEqual(wallet(10))
  })

  it('keeps the one SSR choice through natural SSR #59, reload, duplicate selection and draw 120', () => {
    const base = wallet(62)
    base.recruitment.draws = 58
    const rolls = [0.9999, 0.55]
    const at59 = recruit(base, 1, () => rolls.shift()!)!.save
    expect(at59.characters).toContain('herd')
    expect(chooseSsr(at59, 'nora')).toBeUndefined()
    const at60 = migrateSave(recruit(at59, 1, () => 0)!.save)
    expect(chooseSsr(at60, 'tank')).toBeUndefined()
    const extra = chooseSsr(at60, 'nora')!
    expect(extra.save.recruitment).toEqual({ draws: 60, ssrClaimed: true })
    expect(extra.save.resources).toEqual(at60.resources)
    expect(extra.save.characters).toContain('nora')
    const duplicate = chooseSsr(at60, 'herd')!
    expect(duplicate.results).toEqual([{ id: 'herd', records: 50 }])
    let save = migrateSave(duplicate.save)
    expect(save.resources.records).toBe(51)
    expect(chooseSsr(save, 'herd')).toBeUndefined()
    for (let i = 0; i < 6; i++) save = recruit(save, 10, () => 0)!.save
    expect(save.recruitment.draws).toBe(120)
    expect(chooseSsr(migrateSave(save), 'bran')).toBeUndefined()
  })

  it.each(['liv', 'oren'])('supports choosing, promoting and deploying %s on a campaign save', id => {
    const base = wallet(1, 300)
    base.recruitment.draws = 59
    expect(chooseSsr(base, id)).toBeUndefined()
    const eligible = migrateSave(recruit(base, 1, () => 0)!.save)
    const chosen = chooseSsr(eligible, id)!
    expect(chosen.results).toEqual([{ id, records: 0 }])
    expect(chosen.save.formation).toEqual(base.formation)
    expect(chosen.save.characterProgress[id]).toEqual({ stars: 3, purchased: 0, fragments: 0 })
    const promoted = upgradeStar(buyFragments(chosen.save, id, 100), id)
    const alternate = characters[id].skills[1]
    const ready = migrateSave(selectSkill(placeCharacter(promoted, id, 1, 2), id, alternate))
    expect(ready.characterProgress[id]).toEqual({ stars: 4, purchased: 100, fragments: 0 })
    expect(ready.resources.records).toBe(1)
    expect(chooseSsr(ready, id)).toBeUndefined()
    expect(buildBattle(ready, 'forest').units).toContainEqual(expect.objectContaining({
      id, cell: { lane: 1, depth: 2 }, skill: alternate,
    }))
  })
})

describe('character fragments and stars', () => {
  it('uses the same crossing price for preview and checkout and refuses partial payment', () => {
    expect([20, 40, 60, 80, 90, 250, 310, 340].map(n => fragmentPrice(0, n)))
      .toEqual([20, 60, 120, 200, 250, 1050, 1350, 1500])
    expect(fragmentPrice(18, 5)).toBe(8)
    const poor = buyFragments(wallet(0, 25), 'tank', 18)
    expect(buyFragments(poor, 'tank', 5)).toBe(poor)
    const save = buyFragments(wallet(0, 26), 'tank', 18)
    const next = buyFragments(save, 'tank', 5)
    expect(next.resources.records).toBe(0)
    expect(next.characterProgress.tank).toMatchObject({ fragments: 23, purchased: 23 })
    for (const n of [0, -1, 0.5, Infinity, NaN, 341]) expect(buyFragments(save, 'tank', n)).toBe(save)
    expect(buyFragments(save, 'hettie', 1)).toBe(save)
  })

  it('keeps promotional fragments out of purchase tiers and counts purchases per character after promotion', () => {
    const save = firstChapter()
    expect(claimFragments(save, 'rChoice30', 'mage')).toBe(save)
    expect(claimFragments(save, 'rChoice30', 'hettie')).toBe(save)
    const purchase = buyFragments({ ...save, resources: { ...save.resources, records: 100 } }, 'tank', 20)
    const gift = claimFragments(purchase, 'rChoice30', 'tank')
    expect(claimFragments(gift, 'rChoice30', 'tank')).toBe(gift)
    const leveled = migrateSave(upgradeStar(gift, 'tank'))
    expect(leveled.characterProgress.tank).toMatchObject({ stars: 2, purchased: 20, fragments: 20 })
    const next = buyFragments(leveled, 'tank', 1)
    expect(next.resources.records).toBe(78)
    expect(buyFragments(next, 'melee', 1).resources.records).toBe(77)
  })

  it('enforces the R lock in selection, save loading and battle, then equips exactly one active', () => {
    const save = firstChapter()
    const healer = 'healer'
    const alternate = 'healing-cross'
    expect(selectSkill(save, healer, alternate)).toBe(save)
    const invalid = { ...save, skills: { ...save.skills, healer: alternate } }
    expect(migrateSave(invalid).skills.healer).toBe('mend')
    expect(buildBattle(invalid, 'forest').units.find(unit => unit.id === healer)?.skill).toBe('mend')
    const two = upgradeStar(claimFragments(save, 'rChoice30', healer), healer)
    expect(selectSkill(two, healer, alternate)).toBe(two)
    expect(getStarProgress(two, healer, 60)).toMatchObject({ projectedStars: 3, projectedFragments: 0, projectedRequired: 100 })
    const three = upgradeStar(claimFragments(two, 'rChoice60', healer), healer)
    expect(three.resources.tickets).toBe(15)
    const selected = migrateSave(selectSkill(three, healer, alternate))
    expect(selected.characterProgress.healer).toEqual({ stars: 3, fragments: 0, purchased: 0 })
    expect(buildBattle(selected, 'forest').units.find(unit => unit.id === healer)?.skill).toBe(alternate)
    expect(selectSkill(selected, healer, 'mend').skills.healer).toBe('mend')
    expect(skillUnlocked(save, 'mage', 'cross-sigil')).toBe(true)
  })

  it('allows deferring both R packs until Hettie joins, even on a legacy profile', () => {
    const fresh = migrateSave({ ...createSave(), version: 6, clears: { 'forest-1-5': 5, ruins: 4 } })
    const rolls = [0, 0.999]
    const save = recruit(fresh, 1, () => rolls.shift()!)!.save
    expect(skillUnlocked(save, 'hettie', 'hettie-white-line')).toBe(false)
    const stocked = claimFragments(claimFragments(save, 'rChoice60', 'hettie'), 'rChoice30', 'hettie')
    const three = upgradeStar(upgradeStar(stocked, 'hettie'), 'hettie')
    expect(skillUnlocked(three, 'hettie', 'hettie-white-line')).toBe(true)
    const ready = selectSkill(placeCharacter(three, 'hettie', 1, 0), 'hettie', 'hettie-white-line')
    expect(buildBattle(ready, 'forest').units.find(unit => unit.id === 'hettie')?.skill).toBe('hettie-white-line')
  })

  it('caps purchases and gifts at five and still refunds duplicates at the cap', () => {
    const rich = { ...wallet(1, 2000), resources: { tickets: 1, records: 2000, choice20: 1 } }
    const partial = buyFragments(rich, 'tank', 321)
    expect(claimFragments(partial, 'choice20', 'tank')).toBe(partial)
    expect(buyFragments(partial, 'tank', 20)).toBe(partial)
    let save = buyFragments(partial, 'tank', 19)
    for (let i = 0; i < 4; i++) save = upgradeStar(save, 'tank')
    expect(save.characterProgress.tank).toEqual({ stars: 5, purchased: 340, fragments: 0 })
    expect(buyFragments(save, 'tank', 1)).toBe(save)
    expect(upgradeStar(save, 'tank')).toBe(save)
    expect(recruit(save, 1, () => 0)!.save.resources.records).toBe(501)
    const future = { ...save, characterProgress: { ...save.characterProgress, tank: { ...save.characterProgress.tank, fragments: 200 } } }
    expect(upgradeStar(future, 'tank')).toBe(future)
  })

  it('uses only the template for growth and carries the same stats into combat', () => {
    const base = wallet(0, 400)
    const geared = equipItem(base, 'tank', base.equipment[0].id)
    const promote = (save: typeof geared) => upgradeStar(buyFragments(save, 'tank', 30), 'tank')
    const newPanel = getCharacterStats(promote(geared), 'tank')
    const previous = getCharacterStats(geared, 'tank')
    const naked = getCharacterStats(base, 'tank')
    const promoted = getCharacterStats(promote(base), 'tank')
    for (const key of ['maxHp', 'attack', 'defense', 'resistance'] as const) {
      expect(newPanel[key] - previous[key]).toBeCloseTo(promoted[key] - naked[key])
      expect(promoted[key]).toBeCloseTo(naked[key] * 1.04)
    }
    expect(newPanel.attackSpeed).toEqual(previous.attackSpeed)
    expect(new Battle(buildBattle(promote(geared), 'forest')).unitStats('tank')).toEqual(newPanel)
  })

  it('backfills only the new grants once, preserving old unlocks, wallet, formation and equipment', () => {
    const base = createSave()
    const equipped = equipItem(base, 'tank', base.equipment[0].id)
    const legacy = { ...equipped, version: 6, skills: { ...base.skills, tank: 'intercept' },
      resources: { records: 1327 }, clears: Object.fromEntries(campaignStages.slice(0, 40).map(stage => [stage.id, 8])) }
    const migrated = migrateSave(legacy)
    expect(migrated.characters).toEqual(base.characters)
    expect(migrated.equipment).toEqual(equipped.equipment)
    expect(migrated.formation).toEqual(equipped.formation)
    expect(migrated.skills.tank).toBe('intercept')
    expect(skillUnlocked(migrated, 'melee', 'heavy-strike')).toBe(true)
    expect(migrated.resources).toMatchObject({ tickets: 90, records: 1327 })
    expect(fragmentChoices.reduce((sum, pack) => sum + migrated.resources[pack.id], 0)).toBe(8)
    const spent = claimFragments(recruit(migrated, 10, () => 0)!.save, 'choice30', 'tank')
    expect(migrateSave(migrateSave(spent))).toEqual(spent)
    expect(spent.resources).toMatchObject({ tickets: 80, records: 1337, choice30: 1 })
  })
})
