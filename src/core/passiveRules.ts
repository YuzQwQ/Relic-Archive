import type { BattleUnit, PassiveRules } from './types'

export function activeLowHpDirectDamage(unit: BattleUnit) {
  if (!unit.alive) return undefined
  return unit.passives?.find(passive => {
    const rule = passive.rules?.lowHpDirectDamage
    return rule && unit.hp / unit.attributes.maxHp <= rule.hpAtMost
  })
}

export interface SkillAction {
  rulesUsed: Set<string>
  clearLaneDamageBonus?: number
  arcaneHitCounted?: boolean
  volleyCounted?: boolean
  bridgePostureChecked?: Set<BattleUnit>
  cleansedAllies: Set<BattleUnit>
  pendingDamageHits: number
  momentumChecked?: Set<BattleUnit>
  fractureFocus?: { target: BattleUnit; bonus: number }
  magicTargets?: Set<BattleUnit>
  triageTargets?: Map<BattleUnit, number>
}

type RuleName = keyof PassiveRules

export class PassiveRuleCooldowns {
  private readonly readyAt = new WeakMap<BattleUnit, Map<RuleName, number>>()

  available<K extends RuleName>(unit: BattleUnit, name: K, now: number, action?: SkillAction) {
    if (action?.rulesUsed.has(`${unit.id}:${name}`) || now + 1e-8 < (this.readyAt.get(unit)?.get(name) ?? 0)) return
    const passive = unit.passives?.find(candidate => candidate.rules?.[name])
    const rule = passive?.rules?.[name]
    if (passive && rule) return { passive, rule }
  }

  use(unit: BattleUnit, name: RuleName, now: number, cooldown: number, action?: SkillAction) {
    const unitTimers = this.readyAt.get(unit) ?? new Map<RuleName, number>()
    unitTimers.set(name, now + cooldown)
    this.readyAt.set(unit, unitTimers)
    action?.rulesUsed.add(`${unit.id}:${name}`)
  }
}
