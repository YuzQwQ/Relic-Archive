import { describe, expect, it } from 'vitest'
import { Battle } from '../core/battle'
import { SeededRng } from '../core/random'
import { addEquipment, addWeapon, buildBattle, createSave, equipItem, equipWeapon, getAdventureProgress } from '../systems'
import type { SaveData } from '../systems'
import { characters } from './characters'
import { equipmentArmorSlots, equipmentTemplates } from './equipment'
import { campaignStages, hardChapters } from './stages'

// Ordinary starter builds, without star upgrades, SSR units or hard-mode gear.
function starterParty(index: number) {
  const level = index === 0 ? 6 : 10
  const armor = index === 0
    ? ['railsteel', 'ember', 'ember', 'starweave', 'echo']
    : ['bulwark', 'furnacebreak', 'furnacebreak', 'prismfire', 'dawnprayer']
  const accessories = index === 0
    ? armor.map(set => `${set}-accessory`)
    : ['railway-shock-charm', 'railway-wedge', 'railway-wedge', 'railway-flow-charm', 'railway-silver-bell']
  const { next } = new SeededRng(139)
  let save = createSave()
  const gate = campaignStages.indexOf(hardChapters[index].gate)
  save.clears = Object.fromEntries(campaignStages.slice(0, gate + 1).map(stage => [stage.id, 1]))
  save.level = getAdventureProgress(save).level
  for (const [i, { characterId }] of save.formation.entries()) {
    const weapon = addWeapon(save, `weapon-standard-${characters[characterId].weaponType}`)
    weapon.item!.upgradeLevel = level
    save = equipWeapon(weapon.save, characterId, weapon.item!.id)
    const templates = equipmentArmorSlots.map(slot => `${armor[i]}-${slot.id}`)
    for (const id of [...templates, accessories[i]]) {
      const piece = addEquipment(save, id, next, {
        rarity: index === 0 ? 'rare' : 'epic', mainStat: equipmentTemplates[id].defaultMainStat,
      })
      piece.item!.upgradeLevel = level
      save = equipItem(piece.save, characterId, piece.item!.id)
    }
  }
  return save
}

function challenge(save: SaveData, stageId: string) {
  const result = new Battle(buildBattle(save, stageId, { seed: 1, autoSkills: true })).run()
  expect(result.outcome, stageId).toBe('victory')
  return result.elapsed
}

describe('困难主线战斗', () => {
  it.each([0, 1])('keeps both entrances and bosses within reach of the same party (route %i)', index => {
    const party = starterParty(index)
    const { stages, counterpart, gate } = hardChapters[index]
    challenge(party, gate.id)
    for (const step of [0, 4, 9]) {
      const benchmark = challenge(party, counterpart.stages[step].id)
      const elapsed = challenge(party, stages[step].id)
      expect(elapsed).toBeGreaterThan(benchmark * 0.7)
      expect(elapsed).toBeLessThan(benchmark * 1.3)
    }
  })

  it('lets the starter party clear the twin crossbows by following the 2-9 briefing', () => {
    const party = starterParty(1)
    party.formation = [
      { characterId: 'tank', lane: 0, depth: 2 },
      { characterId: 'melee', lane: 1, depth: 0 },
      { characterId: 'healer', lane: 1, depth: 2 },
      { characterId: 'pierce', lane: 2, depth: 1 },
      { characterId: 'mage', lane: 2, depth: 2 },
    ]
    challenge(party, 'hard-2-9')
  })
})
