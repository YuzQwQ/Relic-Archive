import { describe, expect, it } from 'vitest'
import { characters, skills } from '../content'
import { Battle } from './battle'
import { selectTargets } from './targeting'
import type { BattleUnitConfig, Cell } from './types'

const foe = (id: string, cell: Cell, footprint?: BattleUnitConfig['footprint']): BattleUnitConfig => ({
  id, name: id, team: 'enemy', cell, footprint, sprite: 'slime', attack: 'strike',
  stats: { maxHp: 1000, attack: 0, defense: 0, attackSpeed: 1 },
})

function target(skill: string, enemies: BattleUnitConfig[], cell: Cell = { lane: 1, depth: 2 }) {
  const nora: BattleUnitConfig = { ...characters.nora, team: 'ally', cell }
  const battle = new Battle({ units: [nora, ...enemies], skills, timeLimit: 20 })
  const result = selectTargets(battle.units[0], skills[skill], battle.units, () => 0)
  return { ids: result?.units.map(unit => unit.id), cells: result?.cells }
}

describe('Nora’s same-lane targeting', () => {
  it.each([0, 1, 2] as const)('keeps the opposite same-lane priorities from ally depth %s', depth => {
    const enemies = [
      foe('off-lane-far', { lane: 0, depth: 2 }), foe('same-lane-front', { lane: 1, depth: 0 }),
      foe('same-lane-far', { lane: 1, depth: 1 }),
    ]
    expect(target('nora-far-call', enemies, { lane: 1, depth })).toEqual({
      ids: ['same-lane-far'], cells: [{ lane: 1, depth: 1 }],
    })
    expect(target('nora-bridge-shot', enemies, { lane: 1, depth })).toEqual({
      ids: ['same-lane-front'], cells: [{ lane: 1, depth: 0 }],
    })
  })

  it('selects the backmost same-lane cell of one large enemy once', () => {
    const enemies = [foe('front', { lane: 1, depth: 0 }), foe('boss', { lane: 0, depth: 1 }, { lanes: 2, depths: 2 })]
    expect(target('nora-far-call', enemies)).toEqual({ ids: ['boss'], cells: [{ lane: 1, depth: 2 }] })
    expect(target('nora-bridge-shot', enemies)).toEqual({ ids: ['front'], cells: [{ lane: 1, depth: 0 }] })
  })

  it('uses the regular farthest and nearest fallback, with deployment order breaking distance ties', () => {
    const enemies = [foe('lower-back', { lane: 2, depth: 2 }), foe('upper-back', { lane: 0, depth: 2 }),
      foe('upper-front', { lane: 0, depth: 0 })]
    expect(target('nora-far-call', enemies)).toEqual({ ids: ['lower-back'], cells: [{ lane: 2, depth: 2 }] })
    expect(target('nora-far-call', [...enemies].reverse())).toEqual({ ids: ['upper-back'], cells: [{ lane: 0, depth: 2 }] })
    expect(target('nora-bridge-shot', enemies)).toEqual({ ids: ['upper-front'], cells: [{ lane: 0, depth: 0 }] })
  })
})
