import { describe, expect, it } from 'vitest'
import { createSave, equipItem, getCharacterStats } from '../systems'
import type { EquipmentInstance } from '../systems'
import { getEquipmentComparison } from './EquipmentDetails'

describe('equipment comparison preview', () => {
  it('previews a cross-character replacement with lost and gained sets while preserving the source save', () => {
    const equipment: EquipmentInstance[] = [
      { id: 'old', templateId: 'vanguard-head', rarity: 'common', mainStat: 'attack', affixes: [], upgradeLevel: 0, locked: false, equippedTo: 'tank' },
      { id: 'armor', templateId: 'vanguard-chest', rarity: 'fine', mainStat: 'maxHp', affixes: [], upgradeLevel: 0, locked: false, equippedTo: 'tank' },
      { id: 'wrists', templateId: 'ember-wrists', rarity: 'fine', mainStat: 'attack', affixes: [], upgradeLevel: 0, locked: false, equippedTo: 'tank' },
      { id: 'candidate', templateId: 'ember-head', rarity: 'rare', mainStat: 'attack', affixes: [{ stat: 'critRate', mode: 'flat', value: .02 }], upgradeLevel: 3, locked: true, equippedTo: 'melee' },
    ]
    const save = { ...createSave(), equipment }
    const source = structuredClone(save)
    const expected = getCharacterStats(equipItem(save, 'tank', 'candidate'), 'tank')
    const comparison = getEquipmentComparison(save, 'tank', 'candidate')

    expect(comparison?.current?.id).toBe('old')
    expect(comparison?.stats.find(change => change.stat === 'attack')?.after).toBe(expected.attack)
    expect(comparison?.stats.find(change => change.stat === 'defense')?.after).toBe(expected.defense)
    expect(comparison?.setChanges).toEqual([
      { setId: 'ember', pieces: 2, active: true },
      { setId: 'vanguard', pieces: 2, active: false },
    ])
    expect(getEquipmentComparison(save, 'tank', 'old')).toBeUndefined()
    expect(save).toEqual(source)
  })
})
