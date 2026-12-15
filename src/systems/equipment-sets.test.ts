import { describe, expect, it } from 'vitest'
import { campaignStages, equipmentArmorSlots, equipmentTemplates, harborArmorSets, sets, validateContent } from '../content'
import type { EquipmentRarity, EquipmentSet } from '../content'
import { addEquipment, buildBattle, createSave, equipItem, getActiveSets, getCharacterStatBreakdown, getEquipped, getSetPassives, migrateSave, rewardVictory, unequipItem } from './index'
import type { SaveData } from './model'

const newSets = [
  { id: 'mosswalker', stage: 'forest-1-6', rarity: 'fine', rewardSlot: 'feet', mainStat: 'attackSpeed',
    two: { stat: 'attackSpeed', mode: 'percent', value: 0.07 }, four: { stat: 'normalDamageBonus', mode: 'flat', value: 0.12 } },
  { id: 'morningdew', stage: 'forest-1-7', rarity: 'fine', rewardSlot: 'accessory', mainStat: 'healingBonus',
    two: { stat: 'healingBonus', mode: 'flat', value: 0.10 }, four: { stat: 'initialEnergy', mode: 'flat', value: 6 } },
  { id: 'railsteel', stage: 'archive-2-5', rarity: 'rare', rewardSlot: 'wrists', mainStat: 'defense',
    two: { stat: 'blockRate', mode: 'flat', value: 0.08 }, four: { stat: 'blockStrength', mode: 'flat', value: 0.15 } },
  { id: 'starweave', stage: 'archive-2-8', rarity: 'rare', rewardSlot: 'accessory', mainStat: 'magicDamageBonus',
    two: { stat: 'magicPenetration', mode: 'flat', value: 0.08 }, four: { stat: 'skillDamageBonus', mode: 'flat', value: 0.14 } },
  { id: 'echo', stage: 'archive-2-10', rarity: 'rare', rewardSlot: 'feet', mainStat: 'energyRecharge',
    two: { stat: 'effectHit', mode: 'flat', value: 0.10 }, four: { stat: 'energyRecharge', mode: 'flat', value: 0.12 } },
] as const

describe.each(newSets)('$id equipment set', ({ id, stage, rarity, rewardSlot, mainStat, two, four }) => {
  it('grants a fixed first-clear item and drops all five slots in the correct rarity on replays', () => {
    const earlier = campaignStages.slice(0, campaignStages.findIndex(entry => entry.id === stage))
    const ready = { ...createSave(), clears: Object.fromEntries(earlier.map(entry => [entry.id, 1])) }
    const first = rewardVictory(ready, stage, 1)
    expect(first.firstClear).toBe(true)
    expect(first.equipment).toContainEqual(expect.objectContaining({ templateId: `${id}-${rewardSlot}`, rarity, mainStat }))

    const oldClear = migrateSave({ ...ready, clears: { ...ready.clears, [stage]: 1 } })
    const dropped = new Set<string>()
    for (let seed = 1; seed <= 32; seed++) {
      const repeat = rewardVictory(oldClear, stage, seed)
      expect(repeat.firstClear).toBe(false)
      const featured = repeat.equipment.filter(item => equipmentTemplates[item.templateId].set === id)
      expect(featured).toHaveLength(1)
      expect(featured[0].rarity).toBe(rarity)
      expect(featured[0].affixes).toHaveLength(rarity === 'fine' ? 1 : 2)
      dropped.add(featured[0].templateId)
    }
    expect(dropped).toEqual(new Set(equipmentArmorSlots.map(slot => `${id}-${slot.id}`)))
  })

  it('applies both bonuses at the intended piece counts after reloading a worn set', () => {
    const pieces = equipmentArmorSlots.map(slot => {
      const template = equipmentTemplates[`${id}-${slot.id}`]
      return { id: template.id, templateId: template.id, rarity, mainStat: template.defaultMainStat, affixes: [], upgradeLevel: 0, locked: false }
    })
    let save: SaveData = { ...createSave(), equipment: pieces }
    for (const [index, item] of pieces.entries()) {
      save = equipItem(save, 'tank', item.id)
      expect(getActiveSets(save, 'tank').map(bonus => bonus.pieces)).toEqual([2, 4].filter(count => count <= index + 1))
    }
    const breakdown = getCharacterStatBreakdown(migrateSave(save), 'tank')
    for (const expected of [two, four]) {
      expect(breakdown[expected.stat].modifiers).toContainEqual(expect.objectContaining({
        ...expected, source: expect.objectContaining({ type: 'set', id }),
      }))
    }
  })
})

function validateSetFixture(fields: Pick<EquipmentSet, 'kind' | 'minRarity' | 'maxRarity'>, rarity?: EquipmentRarity) {
  const id = 'test-quality-set'
  const templateId = 'test-quality-head'
  sets[id] = { id, name: '测试套装', bonuses: [], ...fields }
  if (rarity) {
    equipmentTemplates[templateId] = {
      id: templateId, name: '测试头盔', slot: 'head', icon: 'head', tier: 1, set: id,
      rarities: [rarity], defaultRarity: rarity, defaultMainStat: 'attack',
    }
  }
  try {
    return validateContent()
  } finally {
    delete sets[id]
    delete equipmentTemplates[templateId]
  }
}

describe('V0.4 set rarity', () => {
  it.each([
    { kind: 'stats', minRarity: 'common', maxRarity: 'legendary' },
    { kind: 'trigger', minRarity: 'epic', maxRarity: 'legendary' },
    { kind: 'build', minRarity: 'legendary', maxRarity: 'legendary' },
  ] as const)('accepts a legal $kind set through legendary', fields => {
    expect(validateSetFixture(fields, 'legendary')).toEqual([])
  })

  it('rejects unknown kinds, invalid endpoints and inverted bounds', () => {
    expect(validateSetFixture({ kind: 'other' as EquipmentSet['kind'], minRarity: 'common', maxRarity: 'fine' }))
      .toContain('test-quality-set 的套装机制类型无效')
    expect(validateSetFixture({ kind: 'stats', minRarity: 'constructor' as EquipmentRarity, maxRarity: 'fine' }))
      .toContain('test-quality-set 的套装品质区间无效')
    expect(validateSetFixture({ kind: 'stats', minRarity: 'rare', maxRarity: 'fine' }))
      .toContain('test-quality-set 的套装品质区间无效')
  })

  it('requires epic as the reaction floor and legendary as the build floor', () => {
    expect(validateSetFixture({ kind: 'trigger', minRarity: 'rare', maxRarity: 'legendary' }))
      .toContain('test-quality-set 的机制类型要求最低品质为 史诗 或更高')
    expect(validateSetFixture({ kind: 'build', minRarity: 'epic', maxRarity: 'legendary' }))
      .toContain('test-quality-set 的机制类型要求最低品质为 传说 或更高')
  })

  it.each(['common', 'epic'] as const)('rejects a %s template outside a fine-to-rare set', rarity => {
    expect(validateSetFixture({ kind: 'stats', minRarity: 'fine', maxRarity: 'rare' }, rarity))
      .toContain('test-quality-head 的装备品质超出套装 test-quality-set 的品质区间')
  })

  it('preserves a four-piece bonus across fine and rare pieces on save reload', () => {
    let save = createSave()
    const mix = ['fine', 'rare', 'rare', 'fine'] as const
    for (const [index, rarity] of mix.entries()) {
      const templateId = `ember-${equipmentArmorSlots[index].id}`
      const generated = addEquipment(save, templateId, () => 0, { rarity })
      expect(generated.item?.rarity).toBe(rarity)
      save = equipItem(generated.save, 'tank', generated.item!.id)
    }
    const reloaded = migrateSave(save)
    expect(reloaded.equipment.filter(item => item.equippedTo === 'tank').map(item => item.rarity)).toEqual(mix)
    expect(getActiveSets(reloaded, 'tank').map(bonus => [bonus.setId, bonus.pieces])).toEqual([
      ['ember', 2], ['ember', 4],
    ])
  })
})

describe('史诗防具套装在战斗中生效', () => {
  it.each([
    ['bulwark', 'tank', 'blockRate', 0.06, 'blockEscort'],
    ['furnacebreak', 'melee', 'physicalPenetration', 0.06, 'fractureFocus'],
    ['prismfire', 'mage', 'magicDamageBonus', 0.08, 'magicFollowUp'],
    ['dawnprayer', 'healer', 'healingBonus', 0.10, 'triageWard'],
    ['deepanchor', 'tank', 'maxHp', 0.12, 'lowHpBarrier'],
    ['windrunner', 'melee', 'attackSpeed', 0.08, 'normalVolley'],
    ['tidechant', 'mage', 'skillDamageBonus', 0.10, 'magicRefund'],
    ['beacon', 'healer', 'energyRecharge', 0.10, 'rallyAlly'],
  ] as const)('counts the pieces of %s before applying its rule', (setId, role, stat, value, effect) => {
    let save = createSave()
    let last = ''
    for (const [index, slot] of equipmentArmorSlots.entries()) {
      const { save: added, item } = addEquipment(save, `${setId}-${slot.id}`, () => 0.3, { rarity: 'epic' })
      expect(item).toBeDefined()
      last = item!.id
      save = equipItem(added, role, last)
      const unit = buildBattle(save, 'forest').units.find(unit => unit.id === role)!
      expect(unit.passives?.some(passive => passive.source === 'set')).toBe(index === 3)
      expect(getActiveSets(save, role).map(bonus => bonus.pieces)).toEqual([2, 4].filter(pieces => pieces <= index + 1))
    }
    const restored = migrateSave(JSON.parse(JSON.stringify(save)))
    const equipped = buildBattle(restored, 'forest').units.find(unit => unit.id === role)!
    expect(equipped.passives).toContainEqual(expect.objectContaining({
      source: 'set', rules: expect.objectContaining({ [effect]: expect.any(Object) }),
    }))
    expect(getCharacterStatBreakdown(restored, role)[stat].modifiers).toContainEqual(expect.objectContaining({
      value, source: expect.objectContaining({ type: 'set', id: setId }),
    }))
    const removed = buildBattle(unequipItem(restored, role, last), 'forest').units.find(unit => unit.id === role)!
    expect(removed.passives?.some(passive => passive.source === 'set')).toBe(false)
  })

  it.each(harborArmorSets)('keeps %s active when replacing epic pieces one by one in the sandbox', setId => {
    let save = createSave('sandbox')
    for (const { id } of equipmentArmorSlots) {
      const templateId = `${setId}-${id}`
      const result = addEquipment(save, templateId, () => 0.4)
      expect(result.item?.rarity).toBe('epic')
      expect(result.item?.affixes).toHaveLength(3)
      expect(addEquipment(save, templateId, () => 0.4, { rarity: 'rare' }).item).toBeUndefined()
      save = equipItem(result.save, 'tank', result.item!.id)
    }
    const passives = getSetPassives(save, 'tank')
    expect(passives).toHaveLength(1)
    for (const [index, slot] of equipmentArmorSlots.entries()) {
      const result = addEquipment(save, `${setId}-${slot.id}`, () => 0.4, { rarity: 'legendary' })
      expect(result.item?.affixes).toHaveLength(4)
      save = migrateSave(equipItem(result.save, 'tank', result.item!.id))
      expect(getEquipped(save, 'tank').filter(item => item.rarity === 'legendary')).toHaveLength(index + 1)
      expect(getActiveSets(save, 'tank').map(entry => entry.pieces)).toEqual([2, 4])
      expect(getSetPassives(save, 'tank')).toEqual(passives)
    }
  })
})
