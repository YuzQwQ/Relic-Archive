import { describe, expect, it } from 'vitest'
import { sets } from '../content/equipment'
import { liv } from '../content/liv'
import { skills, statuses } from '../content/skills'
import { validateContent } from '../content/validate'
import { Battle } from './battle'
import type { BattleUnitConfig, GridIndex, PassiveDefinition, SkillDefinition, Team } from './types'

function fourPieces(id: string): PassiveDefinition {
  const bonus = sets[id].bonuses.find(entry => entry.pieces === 4)!
  return { id, name: bonus.name!, description: bonus.description, rules: bonus.rules, source: 'set' }
}

function unit(id: string, team: Team, lane: GridIndex, set?: string): BattleUnitConfig {
  return {
    id, name: id, team, cell: { lane, depth: 0 }, sprite: id, attack: 'strike',
    stats: { maxHp: 1000, attack: 100, defense: 0, critRate: 0, attackSpeed: 0.05, initialEnergy: 20 },
    passives: set ? [fourPieces(set)] : [],
  }
}

function fight(units: BattleUnitConfig[], extra: Partial<SkillDefinition> = {}) {
  const cast: SkillDefinition = {
    ...skills.strike, id: 'cast', type: 'active', energy: 20, effects: [{ type: 'damage', damageType: 'magic', scale: 0.1 }],
    ...extra,
  }
  return new Battle({
    units, timeLimit: 18, autoSkills: false, seed: 2, statuses, skills: { ...skills, [cast.id]: cast },
    energyRules: { natural: { amount: 0 }, attack: { amount: 0 } },
  })
}

describe('潮汐灯港四件套', () => {
  it('沉锚在恰好半血时立刻保护下一段，按受击时间计算护盾和冷却', () => {
    const attacker = unit('attacker', 'enemy', 0)
    attacker.triggers = [{ skill: 'cast', when: { at: 1, every: 6 } }]
    const battle = fight([unit('tank', 'ally', 0, 'deepanchor'), attacker], {
      effects: [{ type: 'damage', scale: 1, hits: 2 }],
    })
    const [tank] = battle.units
    tank.hp = 600
    battle.advance(1)
    expect(tank.hp).toBe(500)
    expect(battle.getShieldWindow('tank', 'set-low-hp-barrier')).toEqual({ amount: 20, expiresAt: 6 })
    battle.advance(6)
    expect(tank).toMatchObject({ hp: 300, shield: 0 })
    battle.advance(6)
    expect(battle.events.filter(e => e.type === 'shield')).toMatchObject([
      { time: 1, amount: 120, effectSource: 'set', sourceId: 'tank', targetId: 'tank' },
      { time: 13, amount: 120, effectSource: 'set' },
    ])
  })

  it('沉锚不因被动伤害、全额吸收或被归铃复活的致死一击触发', () => {
    const attacker = unit('attacker', 'enemy', 0)
    attacker.stats.attackSpeed = 1
    const tank = unit('tank', 'ally', 0, 'deepanchor')
    tank.passives!.push({
      id: 'ward', name: '', description: '', reactions: [
        { event: 'start', effects: [{ type: 'shield', flat: 100 }] },
      ],
    })
    attacker.triggers = [{ skill: 'cast', when: { at: 1.5 } }]
    const battle = fight([tank, { ...unit('liv', 'ally', 1), passives: liv.passives }, attacker], {
      effects: [{ type: 'damage', scale: 0.1, source: 'passive' }],
    })
    battle.units[0].hp = 110
    battle.advance(2)
    expect(battle.units[0]).toMatchObject({ hp: 350, alive: true, shield: 0 })
    battle.advance(2)
    expect(battle.events.filter(e => e.type === 'shield' && e.effectSource === 'set')).toMatchObject([{ time: 4, amount: 120 }])
  })

  it('逐帆只计实际造成伤害的普攻，群攻与延迟连击共用次数，追击不暴击', () => {
    const runner = unit('runner', 'ally', 0, 'windrunner')
    runner.stats.attackSpeed = 1
    runner.stats.critRate = 1
    runner.attack = 'flurry'
    const battle = fight([runner, unit('a', 'enemy', 0), unit('b', 'enemy', 1)], {
      id: 'flurry', type: 'attack', area: { shape: 'all' },
      effects: [{ type: 'damage', scale: 0.1, hits: 2, interval: 0.3 }],
    })
    for (const target of battle.units.slice(1)) target.attributes.dodgeRate = 1
    battle.advance(1.5)
    for (const target of battle.units.slice(1)) target.attributes.dodgeRate = 0
    battle.advance(8)
    expect(battle.events.filter(e => e.type === 'damage' && e.effectSource === 'set')).toMatchObject([
      { time: 5, targetId: 'a', amount: 80, critical: false, calculation: { damageSource: 'set', damageType: 'physical' } },
      { time: 9, targetId: 'a', amount: 80, critical: false },
    ])
  })

  it('逐帆的第四次普攻击杀目标后消耗计数，不会转向同次普攻中的其他敌人', () => {
    const runner = unit('runner', 'ally', 0, 'windrunner')
    runner.stats.attackSpeed = 1
    runner.attack = 'flurry'
    const battle = fight([runner, unit('a', 'enemy', 0), unit('b', 'enemy', 1)], {
      id: 'flurry', type: 'attack', area: { shape: 'all' }, effects: [{ type: 'damage', scale: 1 }],
    })
    battle.units[1].hp = 400
    battle.advance(8)
    expect(battle.events.filter(e => e.type === 'damage' && e.effectSource === 'set')).toMatchObject([
      { time: 8, targetId: 'b', amount: 80 },
    ])
  })

  it('逐帆阵亡时重置普攻次数，复活后由第四次有效普攻触发', () => {
    const runner = unit('runner', 'ally', 0, 'windrunner')
    runner.stats.attackSpeed = 1
    const enemy = unit('enemy', 'enemy', 0)
    enemy.triggers = [{ skill: 'cast', when: { at: 3.5 } }]
    const battle = fight([runner, { ...unit('liv', 'ally', 1), passives: liv.passives }, enemy], {
      effects: [{ type: 'damage', scale: 12 }],
    })
    battle.advance(7)
    expect(battle.events.filter(e => e.type === 'damage' && e.effectSource === 'set')).toMatchObject([
      { time: 7, targetId: 'enemy', amount: 80 },
    ])
  })

  it('潮咏一次群攻只回能一次，连击跨过冷却也不会再触发，回能量固定', () => {
    const caster = unit('caster', 'ally', 0, 'tidechant')
    caster.skill = 'cast'
    caster.stats.energyRecharge = 2
    const battle = fight([caster, unit('a', 'enemy', 0), unit('b', 'enemy', 1)], {
      area: { shape: 'all' }, effects: [{ type: 'damage', damageType: 'magic', scale: 0.1, hits: 2, interval: 8 }],
    })
    expect(battle.cast('caster')).toBe(true)
    expect(battle.units[0].energy).toBe(6)
    battle.advance(8)
    expect(battle.units[0].energy).toBe(6)
    battle.units[0].energy = 20
    expect(battle.cast('caster')).toBe(true)
    expect(battle.events.filter(e => e.type === 'energy' && e.effectSource === 'set')).toMatchObject([
      { time: 0, targetId: 'caster', amount: 6, energyCalculation: { rechargeMultiplier: 1 } },
      { time: 8, targetId: 'caster', amount: 6 },
    ])
  })

  it('潮咏忽略魔法普攻、定时触发、物理伤害和周期伤害', () => {
    const caster = unit('caster', 'ally', 0, 'tidechant')
    caster.skill = 'cast'
    caster.attack = 'magic-strike'
    caster.stats.attackSpeed = 1
    caster.triggers = [{ skill: 'magic-strike', when: { at: 0.5 } }]
    const battle = fight([caster, unit('a', 'enemy', 0)], {
      effects: [{ type: 'damage', scale: 0.1 }, { type: 'status', status: 'burn', guaranteed: true }],
    })
    expect(battle.cast('caster')).toBe(true)
    battle.advance(2)
    expect(battle.events.filter(e => e.type === 'damage').map(e => e.effectSource)).toContain('periodic')
    expect(battle.units[0].energy).toBe(0)
  })

  it('潮咏从首次扣除敌方生命的魔法段开始冷却，不计仅打中护盾的伤害', () => {
    const caster = unit('caster', 'ally', 0, 'tidechant')
    caster.skill = 'cast'
    const enemy = unit('enemy', 'enemy', 0)
    enemy.passives = [{
      id: 'ward', name: '', description: '', reactions: [{ event: 'start', effects: [{ type: 'shield', flat: 10 }] }],
    }]
    const battle = fight([caster, enemy], {
      effects: [{ type: 'damage', damageType: 'magic', scale: 0.1, hits: 2, interval: 1 }],
    })
    expect(battle.cast('caster')).toBe(true)
    battle.advance(1)
    battle.units[0].energy = 20
    expect(battle.cast('caster')).toBe(true)
    battle.advance(1)
    expect(battle.events.filter(e => e.type === 'energy' && e.effectSource === 'set')).toMatchObject([{ time: 1, amount: 6 }])
  })

  it('引航选择自身以外攻击最高的存活友军，不同穿戴者刷新同一增益，独立冷却', () => {
    const first = unit('first', 'ally', 0, 'beacon')
    first.skill = 'cast'
    const second = unit('second', 'ally', 1, 'beacon')
    second.skill = 'cast'
    const leader = unit('leader', 'ally', 2)
    leader.stats.attack = 200
    const battle = fight([first, second, leader, unit('enemy', 'enemy', 0)], { target: 'self', rule: 'self', effects: [] })
    const [a, b, main] = battle.units
    a.attributes.attack = 300
    expect(battle.cast(a.id)).toBe(true)
    expect(main.attributes.damageBonus).toBe(0.14)
    battle.advance(2)
    a.attributes.attack = 100
    expect(battle.cast(b.id)).toBe(true)
    expect(main.statuses).toMatchObject([{ sourceId: b.id, layers: 1, expiresAt: 7 }])
    expect(main.attributes.damageBonus).toBe(0.14)
    battle.advance(5)
    expect(main.attributes.damageBonus).toBe(0)
    a.energy = 20
    expect(battle.cast(a.id)).toBe(true)
    expect(main.attributes.damageBonus).toBe(0)
    battle.advance(3)
    main.alive = false
    a.energy = 20
    expect(battle.cast(a.id)).toBe(true)
    expect(battle.events.filter(e => e.type === 'statusAdded' && e.effectSource === 'set')).toMatchObject([
      { time: 0, targetId: main.id }, { time: 2, targetId: main.id }, { time: 10, targetId: b.id },
    ])
  })

  it('拒绝无效的普攻次数、生命门槛、返能量和指向错误的增伤状态', () => {
    sets.invalid = {
      ...sets.windrunner, id: 'invalid', bonuses: [{
        pieces: 4, description: 'invalid', modifiers: [], rules: {
          normalVolley: { attacks: 1.5, scale: 1 }, rallyAlly: { status: 'burn', cooldown: 10 },
          lowHpBarrier: { hpAtMost: 2, fraction: 0.1, duration: 5, cooldown: 8 }, magicRefund: { amount: 0, cooldown: 5 },
        },
      }],
    }
    try {
      expect(validateContent().filter(error => error.startsWith('invalid '))).toHaveLength(4)
    } finally {
      delete sets.invalid
    }
  })
})
