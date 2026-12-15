import type { AreaShape, BattleUnit, Cell, Footprint, GridIndex } from './types'

const indices: GridIndex[] = [0, 1, 2]

export function adjacentLaneIndices(lane: GridIndex): GridIndex[] {
  return indices.filter(index => Math.abs(index - lane) === 1)
}

export function hasClearLaneAhead(source: Cell, allies: readonly Cell[]) {
  return source.depth > 0 && !allies.some(cell => cell.lane === source.lane && cell.depth < source.depth)
}

export function isCell(lane: number, depth: number): boolean {
  return Number.isInteger(lane) && Number.isInteger(depth) && lane >= 0 && lane <= 2 && depth >= 0 && depth <= 2
}

export function allCells(): Cell[] {
  return indices.flatMap(lane => indices.map(depth => ({ lane, depth })))
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.lane === b.lane && a.depth === b.depth
}

export function getCells(cell: Cell, footprint: Footprint = { lanes: 1, depths: 1 }): Cell[] {
  return allCells().filter(({ lane, depth }) => (
    lane >= cell.lane && lane < cell.lane + footprint.lanes && depth >= cell.depth && depth < cell.depth + footprint.depths
  ))
}

export function getArea(center: Cell, shape: AreaShape): Cell[] {
  return allCells().filter(({ lane, depth }) => {
    const row = lane - center.lane
    const column = depth - center.depth
    const distance = Math.abs(row) + Math.abs(column)
    switch (shape) {
      case 'single': return distance === 0
      case 'lane': return row === 0
      case 'depth': return column === 0
      case 'adjacentLanes': return column === 0 && Math.abs(row) <= 1
      case 'laneBehind': return row === 0 && column >= 0
      case 'cross': return distance <= 1
      case 'x': return Math.abs(row) === Math.abs(column) && Math.abs(row) <= 1
      case 'square2': return row >= 0 && row <= 1 && column >= 0 && column <= 1
      case 'adjacent': return distance === 1
      case 'surrounding': return distance > 0 && Math.abs(row) <= 1 && Math.abs(column) <= 1
      case 'all': return true
    }
  })
}

function cellDistance(from: Cell, to: Cell, sameTeam: boolean): number {
  const columnDistance = sameTeam ? Math.abs(from.depth - to.depth) : 1 + from.depth + to.depth
  return Math.abs(from.lane - to.lane) + columnDistance
}

export function distanceToCell(source: BattleUnit, target: Cell, sameTeam: boolean): number {
  return Math.min(...getCells(source.cell, source.footprint).map(from => cellDistance(from, target, sameTeam)))
}

export function distance(source: BattleUnit, target: BattleUnit): number {
  return Math.min(...getCells(target.cell, target.footprint).map(cell => distanceToCell(source, cell, source.team === target.team)))
}
