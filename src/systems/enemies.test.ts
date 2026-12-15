import { describe, expect, it } from 'vitest'
import type { StageEnemy } from '../content'
import { Battle } from '../core/battle'
import { buildBattle, createSave } from './index'
import type { SaveData } from './index'

const frontLine: SaveData['formation'] = [{ characterId: 'tank', lane: 1, depth: 0 }]

function skirmish(enemies: StageEnemy[], formation = frontLine) {
  const save = { ...createSave(), formation }
  const allyStats = Object.fromEntries(formation.map(({ characterId }) => [characterId, { attack: 0 }]))
  return new Battle(buildBattle(save, 'forest', { seed: 17, autoSkills: false, enemies, allyStats }))
}

describe('first-chapter enemies', () => {
  it('gives the moss guard a temporary self shield and a weaker magic defense', () => {
    const battle = skirmish([
      { enemyId: 'moss-guard', lane: 1, depth: 0, stats: { initialEnergy: 100, energyRecharge: 0 } },
    ])
    const guard = battle.units[1]
    battle.step(1)

    const ward = battle.events.find(event => event.type === 'shield' && event.skillId === 'moss-ward')
    expect(ward).toMatchObject({ sourceId: guard.id, targetId: guard.id })
    expect(guard.shield).toBeGreaterThan(0)
    expect(guard.attributes.defense).toBeGreaterThan(guard.attributes.resistance)

    battle.step(180)
    expect(guard.shield).toBe(0)
    expect(battle.events.some(event => event.type === 'shieldExpired' && event.targetId === guard.id)).toBe(true)
  })

  it('pressures the farthest ally with physical normal attacks and the thorn archer skill', () => {
    const battle = skirmish([
      { enemyId: 'thorn-archer', lane: 1, depth: 2, stats: { initialEnergy: 100 } },
    ], [...frontLine, { characterId: 'mage', lane: 0, depth: 2 }])
    battle.step(40)

    const hits = battle.events.filter(event => event.type === 'damage' && event.sourceId === battle.units[2].id)
    expect(hits.map(event => event.skillId)).toEqual(expect.arrayContaining(['ranged-strike', 'thorn-piercer']))
    for (const hit of hits) {
      expect(hit.targetId).toBe('mage')
      expect(hit.calculation?.damageType).toBe('physical')
    }
  })

  it('holds the spore tender heal until an ally falls below 80% and then selects by life ratio', () => {
    const battle = skirmish([
      { enemyId: 'moss-guard', lane: 1, depth: 0, stats: { maxHp: 1000, initialEnergy: 0 } },
      { enemyId: 'spore-tender', lane: 1, depth: 2, stats: { maxHp: 350, initialEnergy: 100 } },
    ])
    const [guard, tender] = battle.units.slice(1)
    battle.step(1)
    expect(battle.events.some(event => event.skillId === 'spore-mend')).toBe(false)

    guard.hp = 800
    battle.step(1)
    expect(battle.events.some(event => event.skillId === 'spore-mend')).toBe(false)

    guard.hp = 500
    battle.step(1)
    expect(battle.events.find(event => event.type === 'heal' && event.skillId === 'spore-mend'))
      .toMatchObject({ sourceId: tender.id, targetId: guard.id })
    expect(guard.hp).toBeGreaterThan(500)
  })

  it('applies mist caster magic damage and falloff only to occupied cells in its lane', () => {
    const battle = skirmish([
      { enemyId: 'mist-caster', lane: 1, depth: 2, stats: { initialEnergy: 100 } },
    ], [
      { characterId: 'healer', lane: 1, depth: 2 },
      { characterId: 'melee', lane: 0, depth: 0 },
      ...frontLine,
    ])
    battle.step(1)

    const hits = battle.events.filter(event => event.type === 'damage' && event.skillId === 'mist-rake')
    expect(hits.map(event => [event.targetId, event.calculation?.damageType, event.calculation?.falloff])).toEqual([
      ['tank', 'magic', 1],
      ['healer', 'magic', 0.65],
    ])
    expect(hits[0].calculation?.defense).toBe(battle.unitStats('tank')?.resistance)
  })
})
