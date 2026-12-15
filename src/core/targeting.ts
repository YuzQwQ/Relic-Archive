import { adjacentLaneIndices, allCells, distance, distanceToCell, getArea, getCells, isCell, sameCell } from './grid'
import type { AreaShape, BattleUnit, Cell, Condition, GridIndex, SkillDefinition, TargetRule, Team } from './types'

export interface TargetSelection {
  team: Team
  cells: Cell[]
  units: BattleUnit[]
}

export function meetsConditions(
  conditions: Condition[] = [], source: BattleUnit, allies: BattleUnit[], target?: BattleUnit,
) {
  const below = (unit: BattleUnit, ratio: number, inclusive = false) => {
    const current = unit.hp / unit.attributes.maxHp
    return inclusive ? current <= ratio : current < ratio
  }
  const sharesLane = (unit: BattleUnit) => getCells(unit.cell, unit.footprint).some(cell => cell.lane === source.cell.lane)
  const hasStatus = (unit: BattleUnit, id: string, layers: number) => (
    unit.statuses.filter(status => status.id === id).reduce((sum, status) => sum + status.layers, 0) >= layers
  )
  return conditions.every(condition => {
    switch (condition.type) {
      case 'casterHpBelow': return below(source, condition.ratio, condition.inclusive)
      case 'allyHpBelow': return allies.some(ally => below(ally, condition.ratio, condition.inclusive))
      case 'sameLaneAllyHpBelow': return allies.some(ally => sharesLane(ally) && below(ally, condition.ratio, condition.inclusive))
      case 'targetHpBelow': return Boolean(target && below(target, condition.ratio, condition.inclusive))
      case 'targetInSameLane': return Boolean(target && (!condition.excludeCaster || target !== source) && sharesLane(target))
      case 'casterStatus': return hasStatus(source, condition.status, condition.layers ?? 1)
      case 'targetStatus': return Boolean(target && hasStatus(target, condition.status, condition.layers ?? 1))
      case 'targetDepth': return Boolean(target && getCells(target.cell, target.footprint).some(cell => cell.depth === condition.depth))
    }
  })
}

function orderedTargets(rule: Exclude<TargetRule, 'adjacentLaneFronts'>, source: BattleUnit, candidates: BattleUnit[], fallback: SkillDefinition['fallback']): BattleUnit[] {
  switch (rule) {
    case 'sameLaneFront':
    case 'sameLaneBack': {
      const inLane = candidates.filter(unit => getCells(unit.cell, unit.footprint).some(cell => cell.lane === source.cell.lane))
      if (inLane.length) {
        if (rule === 'sameLaneFront') return inLane.sort((a, b) => a.cell.depth - b.cell.depth)
        const backEdge = (unit: BattleUnit) => unit.cell.depth + (unit.footprint?.depths ?? 1) - 1
        return inLane.sort((a, b) => backEdge(b) - backEdge(a))
      }
      return fallback === 'none' ? [] : orderedTargets(fallback ?? (rule === 'sameLaneBack' ? 'farthest' : 'nearest'), source, candidates, 'none')
    }
    case 'nearest': return [...candidates].sort((a, b) => distance(source, a) - distance(source, b))
    case 'farthest': return [...candidates].sort((a, b) => distance(source, b) - distance(source, a))
    case 'front':
    case 'middle':
    case 'back': {
      const depth = rule === 'front' ? 0 : rule === 'middle' ? 1 : 2
      return orderedTargets('nearest', source, candidates.filter(unit => getCells(unit.cell, unit.footprint).some(cell => cell.depth === depth)), 'none')
    }
    case 'lowestHp': return [...candidates].sort((a, b) => a.hp - b.hp)
    case 'lowestHpRatio': return [...candidates].sort((a, b) => a.hp / a.attributes.maxHp - b.hp / b.attributes.maxHp)
    case 'highestAttack': return [...candidates].sort((a, b) => b.attributes.attack - a.attributes.attack)
    case 'highestEnergy': return [...candidates].sort((a, b) => b.energy - a.energy)
    case 'self': return candidates.filter(unit => unit.id === source.id)
    case 'mostPopulatedLane':
    case 'mostTargets':
    case 'random': return candidates
  }
}

function anchorFor(unit: BattleUnit, source: BattleUnit, shape: AreaShape, rule: TargetRule) {
  const cells = getCells(unit.cell, unit.footprint)
  if (rule === 'sameLaneBack') {
    // Occupied cells are ordered by depth within each lane.
    const sameLaneBack = cells.filter(cell => cell.lane === source.cell.lane).at(-1)
    if (sameLaneBack) return sameLaneBack
  }
  const targetDepth = rule === 'front' ? 0 : rule === 'middle' ? 1 : rule === 'back' ? 2 : undefined
  const preferred = cells.filter(cell => (
    (targetDepth === undefined || cell.depth === targetDepth) &&
    (!(shape === 'lane' || shape === 'adjacentLanes' && rule === 'sameLaneFront') || cell.lane === source.cell.lane)
  ))
  return (preferred.length ? preferred : cells).sort((a, b) => (
    distanceToCell(source, a, source.team === unit.team) - distanceToCell(source, b, source.team === unit.team)
  ))[0]
}

function affectedUnits(source: BattleUnit, available: BattleUnit[], cells: Cell[], shape: AreaShape, hitPerCell: boolean) {
  const matches = available.flatMap(unit => {
    const occupied = getCells(unit.cell, unit.footprint)
    const hits = cells.filter(cell => occupied.some(spot => sameCell(spot, cell)))
    const sameTeam = unit.team === source.team
    return (hitPerCell ? hits : hits.slice(0, 1)).map(cell => ({
      unit,
      order: shape === 'lane' && !sameTeam ? cell.depth : distanceToCell(source, cell, sameTeam),
    }))
  })
  // The stable sort preserves deployment order when two units have the same distance.
  return matches.sort((a, b) => a.order - b.order).map(entry => entry.unit)
}

function unitsInScope(source: BattleUnit, skill: SkillDefinition, available: BattleUnit[], cells: Cell[]) {
  const shape = skill.area?.shape ?? 'single'
  const units = affectedUnits(source, available, cells, shape, skill.area?.hitPerCell ?? false)
  return skill.area?.maxTargets === undefined ? units : units.slice(0, skill.area.maxTargets)
}

export function selectLockedTargets(
  source: BattleUnit, skill: SkillDefinition, units: BattleUnit[], area: { team: Team; cells: Cell[] },
): TargetSelection {
  const available = units.filter(unit => unit.alive && unit.team === area.team)
  return { ...area, units: unitsInScope(source, skill, available, area.cells) }
}

export function selectTargets(
  source: BattleUnit, skill: SkillDefinition, units: BattleUnit[], random: () => number, cell?: Cell,
): TargetSelection | undefined {
  const team = skill.target === 'enemy' ? (source.team === 'ally' ? 'enemy' : 'ally') : source.team
  const allies = units.filter(unit => unit.alive && unit.team === source.team)
  const available = units.filter(unit => unit.alive && unit.team === team && (skill.target !== 'self' || unit.id === source.id))
  const candidates = available.filter(unit => meetsConditions(skill.conditions, source, allies, unit))
  const aimedCell = skill.allowManualAim === false ? undefined : cell
  if (skill.preferTargetStatus) {
    const preferred = candidates.filter(unit => unit.statuses.some(status => status.id === skill.preferTargetStatus))
    const selection = selectFromCandidates(source, skill, team, available, preferred, random, aimedCell)
    if (selection) return selection
  }
  return selectFromCandidates(source, skill, team, available, candidates, random, aimedCell)
}

function selectFromCandidates(
  source: BattleUnit, skill: SkillDefinition, team: Team, available: BattleUnit[],
  candidates: BattleUnit[], random: () => number, cell?: Cell,
): TargetSelection | undefined {
  if (skill.rule === 'adjacentLaneFronts') {
    const positions = candidates.flatMap(unit => getCells(unit.cell, unit.footprint).map(cell => ({ unit, cell })))
      .sort((left, right) => left.cell.depth - right.cell.depth)
    const frontOf = (lane: GridIndex) => positions.find(position => position.cell.lane === lane)
    const adjacent = adjacentLaneIndices(source.cell.lane).flatMap(lane => frontOf(lane) ?? [])
    const fronts = adjacent.length ? adjacent : [frontOf(source.cell.lane)]
    const units: BattleUnit[] = []
    const cells: Cell[] = []
    for (const front of fronts) {
      if (!front || units.includes(front.unit)) continue
      units.push(front.unit)
      cells.push(front.cell)
    }
    return units.length ? { team, cells, units } : undefined
  }
  const sorted = orderedTargets(skill.rule, source, candidates, skill.fallback)
  if (!sorted.length) return undefined

  const shape = skill.area?.shape ?? 'single'
  if (shape === 'adjacentLanes' || shape === 'laneBehind') {
    const primary = sorted[0]
    const center = shape === 'laneBehind' ? source.cell : anchorFor(primary, source, shape, skill.rule)
    const cells = getArea(center, shape)
    const secondary = affectedUnits(source, available.filter(unit => unit !== primary), cells, shape, false)
    return { team, cells, units: [primary, ...secondary].slice(0, skill.area?.maxTargets) }
  }
  const selectionAt = (center: Cell): TargetSelection | undefined => {
    if (!isCell(center.lane, center.depth)) return undefined
    const cells = getArea(center, shape)
    const targets = unitsInScope(source, skill, shape === 'single' ? sorted : available, cells)
    return targets.length ? { team, cells, units: targets } : undefined
  }
  let center = cell
  if (skill.area?.center === 'caster') center = source.cell
  if (skill.area?.center === 'cell') center = skill.area.cell
  if (center) return selectionAt(center)

  if (skill.rule === 'mostPopulatedLane' && shape === 'lane') {
    const lanes: readonly GridIndex[] = [1, 0, 2]
    const ranked = lanes.map(lane => {
      const anchor: Cell = { lane, depth: 0 }
      return { anchor, count: affectedUnits(source, sorted, getArea(anchor, shape), shape, false).length }
    }).sort((a, b) => b.count - a.count)
    return ranked[0]?.count ? selectionAt(ranked[0].anchor) : undefined
  }
  if (skill.rule === 'mostTargets') {
    const anchors = shape === 'single' ? sorted.flatMap(unit => getCells(unit.cell, unit.footprint)) : allCells()
    const ranked = anchors.map(anchor => ({
      anchor,
      count: affectedUnits(source, sorted, getArea(anchor, shape), shape, false).length,
      distance: distanceToCell(source, anchor, source.team === team),
    })).sort((a, b) => b.count - a.count || a.distance - b.distance)
    return ranked[0]?.count ? selectionAt(ranked[0].anchor) : undefined
  }
  if (skill.rule === 'random') {
    const options = sorted.map(unit => selectionAt(anchorFor(unit, source, shape, skill.rule))).filter(option => option !== undefined)
    return options.length ? options[Math.floor(random() * options.length)] : undefined
  }
  return selectionAt(anchorFor(sorted[0], source, shape, skill.rule))
}
