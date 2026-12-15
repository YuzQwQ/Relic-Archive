import { characters } from '../content/characters'
import { skills, statuses } from '../content/skills'
import { enemies, stages } from '../content/stages'
import type { EnemyDefinition, StageEnemy } from '../content/stages'
import { getCells, isCell } from '../core/grid'
import type { BaseStats, BattleConfig, BattleUnitConfig } from '../core/types'
import type { SaveData } from './model'
import { carriedSkill, getAccessoryPassive, getLoadoutModifiers, getSetPassives, getWeaponPassive } from './party'

export interface BattleOptions {
  seed?: number
  autoSkills?: boolean
  enemies?: StageEnemy[]
  allyStats?: Record<string, Partial<BaseStats>>
}

export function isStageUnlocked(save: SaveData, stageId: string): boolean {
  const checking = new Set<string>()
  const check = (id: string): boolean => {
    if (!Object.hasOwn(stages, id) || checking.has(id)) return false
    checking.add(id)
    const unlocked = (stages[id].requires ?? []).every(required => (save.clears[required] ?? 0) > 0 && check(required))
    checking.delete(id)
    return unlocked
  }
  return check(stageId)
}

export function getStageEnemyStats(enemy: EnemyDefinition, placement: StageEnemy): BaseStats {
  const scale = placement.statScale ?? 1
  if (!Number.isFinite(scale) || scale <= 0) throw new Error('敌方属性倍率必须为正数。')
  return {
    ...enemy.stats,
    maxHp: enemy.stats.maxHp * scale, attack: enemy.stats.attack * scale,
    defense: enemy.stats.defense * scale, resistance: (enemy.stats.resistance ?? 0) * scale,
    ...placement.stats,
  }
}

export function buildBattle(save: SaveData, stageId: string, options: BattleOptions = {}): BattleConfig {
  const stage = stages[stageId]
  if (!stage) throw new Error(`未知关卡 ${stageId}`)
  if (!save.formation.length) throw new Error('请先部署至少一名角色。')

  const allies: BattleUnitConfig[] = save.formation.map(({ characterId, lane, depth }) => {
    const character = characters[characterId]
    const accessory = getAccessoryPassive(save, characterId)
    const weapon = getWeaponPassive(save, characterId)
    const setPassives = getSetPassives(save, characterId)
    return {
      id: characterId, name: character.name, sprite: character.sprite, team: 'ally', cell: { lane, depth },
      stats: { ...character.stats, ...options.allyStats?.[characterId] },
      modifiers: getLoadoutModifiers(save, characterId),
      attack: character.attack, skill: carriedSkill(save, characterId),
      passives: [...character.passives, ...(accessory ? [accessory] : []), ...(weapon ? [weapon] : []), ...setPassives],
      damageImmunities: character.damageImmunities, statusImmunities: character.statusImmunities, ignoreStatCaps: character.ignoreStatCaps,
    }
  })

  const placements = options.enemies ?? stage.enemies
  if (!placements.length) throw new Error('至少部署一名敌方单位。')
  const occupied = new Set<string>()
  const opponents: BattleUnitConfig[] = placements.map((placement, index) => {
    const enemy = enemies[placement.enemyId]
    if (!enemy) throw new Error(`未知敌人 ${placement.enemyId}`)
    const cell = { lane: placement.lane, depth: placement.depth }
    const cells = getCells(cell, enemy.footprint)
    const required = enemy.footprint ? enemy.footprint.lanes * enemy.footprint.depths : 1
    if (!isCell(cell.lane, cell.depth) || cells.length !== required) throw new Error(`${enemy.name}超出了可部署区域。`)
    for (const { lane, depth } of cells) {
      const key = `${lane}:${depth}`
      if (occupied.has(key)) throw new Error('敌方站位有重叠。')
      occupied.add(key)
    }
    return { ...enemy, id: `enemy-${index + 1}-${enemy.id}`, stats: getStageEnemyStats(enemy, placement), cell, team: 'enemy' }
  })
  return {
    units: [...allies, ...opponents], skills, statuses, timeLimit: stage.timeLimit,
    seed: options.seed, autoSkills: options.autoSkills ?? save.settings.autoSkills, energyRules: stage.energyRules,
  }
}
