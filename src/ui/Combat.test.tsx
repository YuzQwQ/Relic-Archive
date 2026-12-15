import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { campaignStages, towerStages } from '../content'
import { Battle } from '../core/battle'
import { buildBattle, createSave, rewardVictory } from '../systems'
import { Combat, Results, type Run } from './Combat'

const noop = () => {}

function screenFor(run: Run) {
  return () => renderToStaticMarkup(<Combat run={run} speed={1}
    onSpeed={noop} onAuto={noop} onFinish={noop} back={noop} />)
}

function hunt(orenSkill = 'oren-point') {
  const save = createSave('sandbox')
  save.formation = [
    { characterId: 'tank', lane: 0, depth: 0 },
    { characterId: 'mage', lane: 1, depth: 1 },
    { characterId: 'liv', lane: 0, depth: 2 },
    { characterId: 'oren', lane: 2, depth: 2 },
  ]
  save.skills.liv = 'liv-shelter'
  save.skills.oren = orenSkill
  const stageId = 'hunt-archive'
  const battle = new Battle(buildBattle(save, stageId, {
    seed: 1, autoSkills: false, allyStats: { mage: { initialEnergy: 60 }, oren: { initialEnergy: 60 } },
  }))
  const run = { stageId, battle, debug: false }
  return { run, battle, screen: screenFor(run) }
}

describe('combat support skills', () => {
  it('shows the unused bell and names the rescued ally in combat and in the final report', () => {
    const { run, battle, screen } = hunt()
    expect(screen()).toContain('归铃可用')
    battle.units.find(unit => unit.id === 'tank')!.hp = 1
    for (let i = 0; i < 200 && !battle.events.some(event => event.type === 'revive'); i++) battle.step()
    expect(screen()).toContain('归铃已用 · 已复活格兰特')
    const result = battle.run()
    const report = renderToStaticMarkup(<Results run={run} result={result} retry={noop} back={noop} retryDisabled />)
    expect(report).toContain('莉芙复活了格兰特，恢复')
  })

  it('tracks the two independent bonus windows on a selected ally', () => {
    const { battle, screen } = hunt()
    const mage = battle.units.find(unit => unit.id === 'mage')!
    expect(battle.cast('oren', mage.cell)).toBe(true)
    expect(battle.cast('mage')).toBe(true)
    expect(screen()).toContain('旗尖所向 · 全伤害 +45% · 剩余 7 秒')
    expect(screen()).toContain('第一缕光 · 技能伤害 +20% · 剩余 5 秒')
    battle.advance(5)
    expect(screen()).not.toContain('技能伤害 +20%')
    expect(screen()).toContain('全伤害 +45% · 剩余 2 秒')
    battle.advance(2)
    expect(screen()).not.toContain('全伤害 +45%')
  })

  it('gives each ally one visible flag when the whole party is buffed', () => {
    const { battle, screen } = hunt('oren-raise')
    expect(battle.cast('oren')).toBe(true)
    const html = screen()
    expect(html).toContain('扬旗 · 全伤害 +22% · 剩余 6 秒')
    expect(html.match(/class="skill-flag"/g)).toHaveLength(4)
  })
})

function towerBattle(stageId: string, win = false) {
  const save = createSave()
  const route = [...campaignStages.slice(0, 30), ...towerStages]
  for (const stage of route) {
    if (stage.id === stageId) break
    save.clears[stage.id] = 1
  }
  const allyStats = Object.fromEntries(save.formation.map(({ characterId }) =>
    [characterId, { maxHp: 99000, attack: win ? 99000 : 1, initialEnergy: 100 }]))
  const battle = new Battle(buildBattle(save, stageId, { seed: 19, autoSkills: false, allyStats }))
  const run = { stageId, battle, debug: false }
  return { save, run, battle, screen: screenFor(run) }
}

describe('潮汐灯港 · battle hints', () => {
  it('warns before flood, shows the hunt reflection and announces the ebb damage window', () => {
    const { battle, screen } = towerBattle('hunt-harbor')
    expect(screen()).toContain('距涨潮')
    battle.advance(6.1)
    const flood = screen()
    expect(flood).toContain('涨潮 · 回光')
    expect(flood).toContain('3.9 秒')
    expect(flood).toContain('恢复 850 生命')
    expect(flood).toContain('旋灯 ·')
    battle.advance(4)
    expect(screen()).toContain('守灯人易伤 30%')
    expect(screen()).not.toContain('恢复 850 生命')
  })

  it('shows the guard window without the extra hunt penalty in the campaign', () => {
    const { battle, screen } = towerBattle('harbor-5-10')
    battle.advance(5)
    expect(screen()).toContain('守灯人减伤 40%')
    expect(screen()).not.toContain('恢复 850 生命')
  })
})

describe('回响之塔 · battle and results', () => {
  it('shows the floor and enables manual targeting in the tower without changing campaign controls', () => {
    const html = towerBattle('tower-1').screen()
    expect(html).toContain('回响之塔 · 第 1 层')
    expect(html).toContain('aria-expanded="false"')
    expect(towerBattle('crystal-3-10').screen()).not.toContain('aria-expanded="false"')
  })

  it('warns of changing immunity and counts surviving bridge guards', () => {
    const seal = towerBattle('tower-10')
    seal.battle.advance(0.1)
    expect(seal.screen()).toContain('改用魔法攻击')
    seal.battle.advance(6)
    expect(seal.screen()).toContain('改用物理攻击')
    const bridge = towerBattle('tower-15')
    bridge.battle.step()
    expect(bridge.screen()).toContain('分担 50% 伤害')
    const guards = bridge.battle.units.filter(unit => unit.team === 'enemy' && unit.cell.lane !== 1)
    guards[0].alive = false
    expect(bridge.screen()).toContain('剩余护卫 · 1 名')
    guards[1].alive = false
    expect(bridge.screen()).toContain('护卫已击破')
  })

  it.each([20, 25])('offers a quick cast for the marked party member on floor %i', floor => {
    const { battle, screen } = towerBattle(`tower-${floor}`)
    battle.advance(6.1)
    const marked = battle.units.find(unit => unit.statuses.some(active => active.id === 'hunt-energy-mark'))!
    expect(screen()).toContain(`立即施放 ${marked.name} 的技能`)
    expect(screen()).toContain('data-hunt-marked="true"')
  })

  it('shows the summit shield and its countdown', () => {
    const { battle, screen } = towerBattle('tower-30')
    battle.advance(9.1)
    expect(screen()).toContain('紧急制动护盾')
    expect(screen()).toContain('5.9 秒')
  })

  it('announces opening the tower on the first 3-10 victory only', () => {
    const { battle, run, save } = towerBattle('crystal-3-10', true)
    const result = battle.run()
    const reward = rewardVictory(save, run.stageId, result.seed)
    const props = { run, result, retry: noop, back: noop, retryDisabled: false }
    expect(renderToStaticMarkup(<Results {...props} reward={reward} />)).toContain('已解锁回响之塔')
    const repeat = rewardVictory(reward.save, run.stageId, result.seed)
    expect(renderToStaticMarkup(<Results {...props} reward={repeat} />)).not.toContain('已解锁回响之塔')
  })

  it.each([5, 30])('shows tickets on first clear only and the correct action on floor %i', floor => {
    const { battle, run, save } = towerBattle(`tower-${floor}`, true)
    const result = battle.run()
    expect(result.outcome).toBe('victory')
    const next = towerStages[floor] && { number: towerStages[floor].number, open: noop }
    const props = { run, result, retry: noop, back: noop, retryDisabled: false, next }
    const reward = rewardVictory(save, run.stageId, result.seed)
    const first = renderToStaticMarkup(<Results {...props} reward={reward} />)
    expect(first).toContain(`招募券 × ${floor === 5 ? 3 : 5}`)
    expect(first).toContain('返回回响之塔')
    expect(first.includes('查看下一层')).toBe(floor === 5)
    expect(first.includes('成功登顶')).toBe(floor === 30)
    const repeat = rewardVictory(reward.save, run.stageId, result.seed)
    const replay = renderToStaticMarkup(<Results {...props} reward={repeat} />)
    expect(replay).toContain('本层首通奖励已领取')
    expect(replay).not.toContain('招募券 ×')
  })
})
