import { ArrowLeft, Bell, ChartNoAxesColumnIncreasing, ChevronDown, ChevronRight, Clock3, Crosshair, Flag, Flame, Gift, Mountain, Pause, Play, RotateCcw, Shield, SkipForward, Sparkles, Swords, Trophy, X, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { characters, equipmentRarities, equipmentTemplates, getHuntStage, getTowerStage, hardChapters, huntingStages, huntSetRewards, resourceNames, sets, stages, towerStages, weaponTemplates } from '../content'
import type { HuntSetId, TowerStage } from '../content'
import { fragmentChoices } from '../content/recruitRewards'
import type { Battle } from '../core/battle'
import { getCells } from '../core/grid'
import { activeLowHpDirectDamage } from '../core/passiveRules'
import { meetsConditions } from '../core/targeting'
import type { BattleResult, BattleUnit, SkillDefinition } from '../core/types'
import { assetUrl, BattlePainter } from '../rendering'
import type { SaveData, VictoryRewards } from '../systems'
import { BattleInspector } from '../debug/Debug'
import { ItemStats } from './Management'
import { EquipmentQuality } from './EquipmentQuality'
import { WeaponIcon, WeaponItemDetails } from './WeaponItems'
import { BattleStats } from './BattleStats'
import { displayNumber, displayRatio } from './Stats'
import { duration, Empty, resourceIcons, SectionHeading } from './shared'
import './hunt-combat.css'
import './combat-scene.css'

export type Speed = SaveData['settings']['speed']
export type Reward = VictoryRewards
export interface Run {
  stageId: string
  battle: Battle
  debug: boolean
  huntSet?: HuntSetId
}

function permitsManualAim(skill?: SkillDefinition) {
  return skill && (skill.target === 'enemy' ? skill.allowManualAim !== false : skill.target === 'ally' && skill.allowManualAim === true)
    && skill.area?.center !== 'cell' && skill.area?.center !== 'caster'
    && skill.area?.shape !== 'all' && skill.area?.shape !== 'adjacentLanes'
}

function manualAimChoices(battle: Battle, caster: BattleUnit, skill: SkillDefinition) {
  const allies = battle.units.filter(unit => unit.team === caster.team && unit.alive)
  const targets = battle.units.filter(unit => skill.target === 'ally' ? unit.team === caster.team : unit.team !== caster.team)
  const choices = targets.map(unit => ({
    unit,
    cells: unit.alive && meetsConditions(skill.conditions, caster, allies, unit) ? getCells(unit.cell, unit.footprint) : [],
  }))
  const sameLane = skill.rule === 'sameLaneFront' || skill.rule === 'sameLaneBack'
  const hasSameLaneTarget = sameLane && choices.some(choice =>
    choice.cells.some(cell => cell.lane === caster.cell.lane))
  const rule = sameLane && !hasSameLaneTarget ? skill.fallback ?? (skill.rule === 'sameLaneBack' ? 'farthest' : 'nearest') : skill.rule
  const depth = rule === 'front' ? 0 : rule === 'middle' ? 1 : rule === 'back' ? 2 : undefined
  const lane = hasSameLaneTarget ? caster.cell.lane : undefined
  return choices.map(({ unit, cells }) => {
    const legal = cells.filter(cell => rule !== 'none' && (depth === undefined || cell.depth === depth)
      && (lane === undefined || cell.lane === lane))
    return { unit, cell: rule === 'sameLaneBack' ? legal.at(-1) : legal[0] }
  })
}

const formationLanes = ['上路', '中路', '下路'] as const
const formationDepths = ['前排', '中排', '后排'] as const

function returnBell(battle: Battle, unit: BattleUnit) {
  const passive = unit.passives?.find(entry => entry.id === 'liv-return')
  if (!passive) return
  const revival = battle.events.find(event => event.type === 'revive' && event.sourceId === unit.id && event.skillId === passive.id)
  const rescued = revival && battle.units.find(target => target.id === revival.targetId)
  const label = passive.name + (revival ? '已用' : unit.alive ? '可用' : '失效')
  return { label, available: !revival && unit.alive, detail: rescued ? `${label} · 已复活${rescued.name}` : label }
}

const flagStatuses = new Set(['oren-banner', 'oren-standard', 'oren-sunrise'])

function flagBonuses(battle: Battle, unit: BattleUnit) {
  if (!unit.alive) return []
  return unit.statuses.flatMap(status => {
    if (!flagStatuses.has(status.id)) return []
    const definition = battle.statuses[status.id]
    const bonus = definition.modifiers?.find(entry => entry.stat === 'damageBonus' || entry.stat === 'skillDamageBonus')
    if (!bonus) return []
    const type = bonus.stat === 'skillDamageBonus' ? '技能' : '全'
    const value = displayRatio(bonus.value)
    const seconds = Math.ceil(status.expiresAt - battle.elapsed)
    return [{ id: status.id, type, value, seconds, detail: `${definition.name} · ${type}伤害 +${value} · 剩余 ${seconds} 秒` }]
  })
}

type EncounterWarning = NonNullable<TowerStage['warning']> | 'grove' | 'cooling' | 'harbor'
const huntWarnings: Partial<Record<string, EncounterWarning>> = {
  'hunt-grove': 'grove',
  'hunt-archive': 'seal',
  'hunt-cooling': 'cooling',
  'hunt-backflow': 'mark',
}

const huntResponses: Record<string, string> = {
  'hunt-grove-bloom': '用主动技能造成伤害，打断回春',
  'hunt-physical-seal': '改用魔法攻击',
  'hunt-magic-seal': '改用物理攻击',
}

function countdown(battle: Battle, deadline: number) {
  return (Math.ceil(Math.max(0, deadline - battle.elapsed) * 10) / 10).toFixed(1)
}

function EncounterMechanics({ warning, battle, cast }: { warning: EncounterWarning; battle: Battle; cast: (unit: BattleUnit) => void }) {
  if (warning === 'railway' || warning === 'harbor') return <div className="combat-warnings">
    <TelegraphMechanics battle={battle} harbor={warning === 'harbor'} />
  </div>
  if (warning === 'bridge') {
    const enemies = battle.units.filter(unit => unit.team === 'enemy' && unit.alive)
    const core = enemies.find(unit => unit.statuses.some(status => status.id === 'tower-bridge-link'))
    const share = battle.statuses['tower-bridge-link']?.share
    if (!core || !share) return null
    const guards = enemies.length - 1
    return <div className="hunt-mechanics" aria-label="悬桥护卫">
      <div className="hunt-mechanic" data-active={guards > 0}>
        <Shield size={15} aria-hidden="true" />
        <strong role="status">{guards ? `剩余护卫 · ${guards} 名` : '护卫已击破'}</strong>
        <span>{guards ? `最近的护卫为${core.name}分担 ${displayRatio(share.fraction)} 伤害` : `集中攻击${core.name}`}</span>
      </div>
    </div>
  }
  if (warning === 'grove' || warning === 'seal') {
    const grove = warning === 'grove'
    const boss = battle.units.find(unit => unit.team === 'enemy' && unit.alive && unit.sprite.startsWith('bosses/'))
    if (!boss) return null
    const effect = boss.statuses.find(status => Object.hasOwn(huntResponses, status.id))
    const title = effect ? battle.statuses[effect.id].name : grove ? '等待回春' : '封印解除'
    const hint = effect ? huntResponses[effect.id] : grove ? '预留一次伤害技能' : `集中攻击${boss.name}`
    return <div className="hunt-mechanics" aria-label={`${boss.name}预警`}>
      <div className="hunt-mechanic hunt-mechanic-warning" data-active={Boolean(effect)}>
        <Shield size={15} aria-hidden="true" />
        <strong role="status">{title}</strong>
        {effect && <span className="hunt-countdown">{countdown(battle, effect.expiresAt)} 秒</span>}
        <span>{hint}</span>
      </div>
    </div>
  }
  if (warning === 'cooling') {
    const shieldNode = battle.units.find(unit => unit.team === 'enemy' && unit.id.endsWith('-hunt-shield-node'))
    const attackNode = battle.units.find(unit => unit.team === 'enemy' && unit.id.endsWith('-hunt-attack-node'))
    if (!shieldNode && !attackNode) return null
    return <div className="hunt-mechanics" aria-label="冷却回路节点">
      <div className="hunt-mechanic" data-active={shieldNode?.alive ?? false}>
        <Shield size={15} aria-hidden="true" /><strong>护盾节点</strong>
        <span role="status">{shieldNode?.alive ? '正在保护炉心' : '已断开护盾'}</span>
      </div>
      <div className="hunt-mechanic" data-active={attackNode?.alive ?? false}>
        <Zap size={15} aria-hidden="true" /><strong>过载节点</strong>
        <span role="status">{attackNode?.alive ? '仍能发动范围攻击' : '范围攻击已停用'}</span>
      </div>
    </div>
  }

  if (warning !== 'mark') return null
  const caster = battle.units.find(unit => unit.team === 'enemy' && unit.alive
    && unit.triggers?.some(trigger => trigger.skill === 'hunt-backflow-mark' || trigger.skill === 'tower-chime'))
  if (!caster) return null
  const target = battle.units.find(unit => unit.team === 'ally' && unit.alive
    && unit.statuses.some(status => status.id === 'hunt-energy-mark'))
  const mark = target?.statuses.find(status => status.id === 'hunt-energy-mark')
  return <div className="hunt-mechanics" aria-label="逆流预警">
    <div className="hunt-mechanic hunt-mechanic-warning" data-active={Boolean(mark)}>
      <Zap size={15} aria-hidden="true" />
      <strong role="status">{target ? `逆流点名 · ${target.name}` : '等待逆流点名'}</strong>
      {mark && <span className="hunt-countdown">距抽能 {countdown(battle, mark.nextTick ?? mark.expiresAt)} 秒</span>}
      <span>{target ? '倒计时内施法可解除点名' : caster.triggers?.some(trigger => trigger.skill === 'tower-chime')
        ? '后排队员预留能量' : '能量最高的队员会被点名'}</span>
      {target && <button type="button" className="btn btn-small hunt-mark-cast"
        aria-label={`立即施放 ${target.name} 的技能`} disabled={!battle.canCast(target.id)}
        onClick={() => cast(target)}>立即施放</button>}
    </div>
  </div>
}

function TideWindow({ battle, keeper }: { battle: Battle; keeper: BattleUnit }) {
  const flood = keeper.triggers?.find(trigger => trigger.skill === 'harbor-flood' || trigger.skill === 'hunt-harbor-reflection')
  if (!flood || !('at' in flood.when) || !flood.when.every) return null
  const { at, every } = flood.when
  const phase = keeper.statuses.find(status => status.id === 'harbor-ebb' || status.id === flood.skill)
  const deadline = phase?.expiresAt ?? at + Math.max(0, Math.ceil((battle.elapsed - at) / every)) * every
  const ebb = phase?.id === 'harbor-ebb'
  const hint = !phase ? '涨潮前留好技能'
    : ebb ? '守灯人易伤 30%，集中输出'
    : phase.id === 'hunt-harbor-reflection' ? '技能打伤守灯人会让他恢复 850 生命'
    : '守灯人减伤 40%，等待退潮'
  return <div className={ebb ? 'hunt-mechanic tide-opening' : 'hunt-mechanic hunt-mechanic-warning'} data-active={!!phase}>
    <Shield size={15} aria-hidden="true" />
    <strong role="status">{phase ? battle.statuses[phase.id].name : '距涨潮'}</strong>
    <span className="hunt-countdown">{countdown(battle, deadline)} 秒</span>
    <span>{hint}</span>
  </div>
}

function TelegraphMechanics({ battle, harbor }: { battle: Battle; harbor: boolean }) {
  const warnings = battle.getTelegraphs().filter(warning => warning.area.team === 'ally')
  const keeper = harbor && battle.units.find(unit => unit.alive && unit.team === 'enemy'
    && unit.triggers?.some(trigger => trigger.skill === 'harbor-ebb'))
  const defenses = battle.units.filter(unit => unit.team === 'enemy' && unit.alive).flatMap(unit => {
    const lock = battle.getShieldWindow(unit.id, 'railway-lock-shield')
    const brake = battle.getShieldWindow(unit.id, 'railway-emergency-brake')
    const shield = lock ?? brake
    const opening = unit.statuses.find(status => ['railway-lock-stalled', 'railway-unloading', 'hunt-railway-stalled'].includes(status.id))
    return shield || opening ? [{ unit, shield, brake: Boolean(brake), opening }] : []
  })
  if (!warnings.length && !defenses.length && !keeper) return null
  return <div className="hunt-mechanics" aria-label={harbor ? '潮汐灯港战斗预警' : '转运站战斗预警'}>
    {keeper && <TideWindow battle={battle} keeper={keeper} />}
    {warnings.map(warning => {
      const skill = battle.skills[warning.skillId]
      const lanes = [...new Set(warning.area.cells.map(cell => cell.lane))]
      const namedTarget = !skill?.area || skill.area.shape === 'single' || skill.area.shape === 'lane'
      const target = namedTarget && battle.units.find(unit => unit.id === warning.targetId && unit.alive)
      const focus = skill?.area?.shape === 'lane' && skill.area.maxTargets !== 1
        ? '预计承受重击' : '瞄准'
      return <div key={`${warning.sourceId}-${warning.skillId}`} className="hunt-mechanic hunt-mechanic-warning" data-active="true">
        <Zap size={15} aria-hidden="true" />
        <strong>{skill?.name}{lanes.length === 1 && ` · ${formationLanes[lanes[0]]}`}
          {skill?.area?.shape === 'depth' && ` · ${formationDepths[warning.area.cells[0].depth]}`}</strong>
        {skill?.interceptable && <span className="chip gold">可截击</span>}
        <span className="hunt-countdown">{warning.paused ? '计时暂停' : `${countdown(battle, warning.dueAt)} 秒`}</span>
        {target && <span>{focus} · {target.name}</span>}
      </div>
    })}
    {defenses.map(({ unit, shield, brake, opening }) => <div key={unit.id} className="hunt-mechanic" data-active="true">
      <Shield size={15} aria-hidden="true" />
      <strong>{shield ? brake ? '紧急制动护盾' : '锁闸护盾' : battle.statuses[opening!.id].name}</strong>
      {shield && <span>剩余 {Math.ceil(shield.amount)} 护盾</span>}
      <span className="hunt-countdown">{countdown(battle, shield?.expiresAt ?? opening!.expiresAt)} 秒</span>
    </div>)}
  </div>
}

export function Combat({ run, speed, onSpeed, onAuto, onFinish, back }: {
  run: Run
  speed: Speed
  onSpeed: (speed: Speed) => void
  onAuto: (enabled: boolean) => void
  onFinish: (run: Run, result: BattleResult) => void
  back: () => void
}) {
  const stage = stages[run.stageId]
  const { battle } = run
  const canvas = useRef<HTMLCanvasElement>(null)
  const skillStrip = useRef<HTMLDivElement>(null)
  const speedRef = useRef<Speed>(speed)
  const [, refresh] = useState(0)
  const [pause, setPause] = useState(battle.paused)
  const [auto, setAuto] = useState(battle.autoSkills)
  const [manualCasterId, setManualCasterId] = useState<string>()
  const allies = battle.units.filter(unit => unit.team === 'ally')
  const focusMarks = battle.getFocusMarks()
  const hunting = getHuntStage(run.stageId)
  const tower = getTowerStage(run.stageId)
  const manualAim = Boolean(hunting || tower)
  const warning = tower?.warning ?? huntWarnings[stage.id] ??
    (stage.number.startsWith('5-') || hunting?.chapterId === 'harbor' ? 'harbor'
      : stage.number.startsWith('4-') || hunting?.chapterId === 'railway' ? 'railway' : undefined)
  const manualCaster = manualAim && !auto ? allies.find(unit => unit.alive && unit.id === manualCasterId) : undefined
  const selectedSkill = manualCaster?.skill ? battle.skills[manualCaster.skill] : undefined
  const friendlyAim = selectedSkill?.target === 'ally'
  const aimChoices = manualCaster && selectedSkill ? manualAimChoices(battle, manualCaster, selectedSkill) : []
  const remaining = Math.max(0, battle.timeLimit - battle.elapsed)

  const cast = (unit: BattleUnit, cell?: BattleUnit['cell']) => {
    if (battle.cast(unit.id, cell)) setManualCasterId(undefined)
    refresh(value => value + 1)
  }

  // Use the same buttons for hotkeys so readiness checks and manual targeting stay in sync.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
        (event.target instanceof HTMLElement && event.target.closest('input:not([type="checkbox"]), select, textarea, [contenteditable], [popover]'))) return
      if (event.key === 'Escape') setManualCasterId(undefined)
      if (/^[1-5]$/.test(event.key)) skillStrip.current?.querySelectorAll('button')[Number(event.key) - 1]?.click()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => { speedRef.current = speed }, [speed])
  useEffect(() => {
    const painter = new BattlePainter(canvas.current!)
    let last = 0
    let nextUiUpdate = 0
    let finishAt = 0
    let raf = 0
    const animate = (now: number) => {
      if (last && !document.hidden) battle.advance(Math.min((now - last) / 1000, 0.12), speedRef.current)
      last = now
      painter.draw(battle, stage.background, now)
      if (now >= nextUiUpdate) {
        refresh(count => count + 1)
        nextUiUpdate = now + 95
      }
      if (battle.result) {
        if (!finishAt) finishAt = now + 420
        if (now >= finishAt) {
          onFinish(run, battle.result)
          return
        }
      }
      raf = requestAnimationFrame(animate)
    }
    raf = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(raf)
  }, [battle, stage.background, run, onFinish])

  const togglePause = () => { battle.setPaused(!pause); setPause(!pause) }
  return <div className="combat-scene">
    <img className="combat-backdrop pixel" alt="" src={assetUrl('backgrounds', stage.background)} />
    <div className="combat-stage" data-manual-aim={manualAim}>
      <header className="combat-hud">
        <div className="combat-title">
          <button className="combat-control" aria-label="退出战斗" title="退出战斗" onClick={back}><ArrowLeft size={19} /></button>
          <div>
            <h1>{!hunting && !tower && <span>{stage.number}</span>} {stage.name}</h1>
            {tower && <small>回响之塔 · 第 {tower.floor} 层</small>}
            {run.debug ? <small>开发者测试战斗</small> : run.huntSet && <small>深层狩猎 · 定向 {sets[run.huntSet].name}</small>}
          </div>
        </div>
        <div className="combat-time" aria-label="战斗剩余时间" data-urgent={remaining <= 10}>
          <Clock3 size={18} /> {duration(remaining * 1000)}
          <span style={{ width: `${remaining / battle.timeLimit * 100}%` }} />
        </div>
        <div className="combat-controls">
          <button className="combat-control" onClick={togglePause} aria-label={pause ? '继续' : '暂停'} title={pause ? '继续' : '暂停'}>
            {pause ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
          </button>
          <div className="combat-speeds" role="group" aria-label="战斗倍速">
            {[1, 2, 4].map(value => <button className="combat-control" key={value} aria-pressed={speed === value}
              onClick={() => onSpeed(value as Speed)}>{value}×</button>)}
          </div>
          <label className="combat-control combat-auto"><input type="checkbox" checked={auto} onChange={event => {
            const enabled = event.target.checked
            battle.setAutoSkills(enabled)
            setAuto(enabled)
            setManualCasterId(undefined)
            onAuto(enabled)
          }} />自动技能</label>
          <button className="combat-control" popoverTarget="combat-report" aria-label="战斗统计" title="战斗统计">
            <ChartNoAxesColumnIncreasing size={18} />
          </button>
          {run.debug && <button className="combat-control" aria-label="跳过动画" title="跳过动画" onClick={() => {
            battle.setPaused(false); const result = battle.run(); if (result) onFinish(run, result)
          }}><SkipForward size={16} /></button>}
        </div>
      </header>
      <div className="battle-field">
        <div className="game-view">
          <canvas ref={canvas} aria-label="双方九宫格实时战斗画面" />
          {pause && <button className="combat-resume" onClick={togglePause}><Play size={18} fill="currentColor" />继续战斗</button>}
        </div>
        {warning && <EncounterMechanics warning={warning} battle={battle} cast={cast} />}
        <div className="skill-strip" aria-label="手动技能" ref={skillStrip}>
          {allies.map((unit, index) => {
            const skill = unit.skill ? battle.skills[unit.skill] : undefined
            const momentumId = unit.passives?.find(passive => passive.rules?.hitMomentum)?.rules?.hitMomentum?.status
            const momentum = momentumId ? battle.statuses[momentumId] : undefined
            const layers = unit.statuses.find(status => status.id === momentumId)?.layers ?? 0
            const momentumLabel = momentum && unit.alive ? `${momentum.name} ${layers} / ${momentum.maxStacks ?? 1}` : undefined
            const arcaneCharges = unit.passives?.find(passive => passive.rules?.arcaneCharges)?.rules?.arcaneCharges
            const arcaneStatus = arcaneCharges && battle.statuses[arcaneCharges.status]
            const arcaneLayers = unit.statuses.find(status => status.id === arcaneCharges?.status)?.layers ?? 0
            const arcaneLabel = arcaneStatus && unit.alive ? `${arcaneStatus.name} ${arcaneLayers} / ${arcaneStatus.maxStacks ?? 1}` : undefined
            const bridge = unit.passives?.find(passive => passive.rules?.bridgeGuard)?.rules?.bridgeGuard
            const posture = bridge && battle.statuses[bridge.posture]
            const postureLayers = unit.statuses.find(status => status.id === bridge?.posture)?.layers ?? 0
            const postureLabel = posture && unit.alive ? `${posture.name} ${postureLayers} / ${posture.maxStacks ?? 1}` : undefined
            const stanceLabel = bridge && unit.statuses.some(status => status.id === bridge.stance) ? battle.statuses[bridge.stance]?.name : undefined
            const lowHpBoost = activeLowHpDirectDamage(unit)
            const lowHpLabel = lowHpBoost ? `${lowHpBoost.name}已激活` : undefined
            const focusMark = focusMarks.find(mark => mark.sourceId === unit.id)
            const markedTarget = focusMark && battle.units.find(target => target.id === focusMark.targetId)
            const focusLabel = focusMark && markedTarget ? `哨标 ${markedTarget.name} ${focusMark.responders.length}/${focusMark.requiredAllies}` : undefined
            const bell = returnBell(battle, unit)
            const bonuses = flagBonuses(battle, unit)
            const bonusLabels = bonuses.map(bonus => bonus.detail)
            const statusList = unit.statuses.filter(status => status.id !== momentumId && status.id !== arcaneCharges?.status && status.id !== bridge?.posture
              && !flagStatuses.has(status.id))
              .map(status => battle.statuses[status.id]?.name ?? status.id)
            const marked = warning === 'mark' && unit.alive && unit.statuses.some(status => status.id === 'hunt-energy-mark')
            const ready = !pause && battle.canCast(unit.id)
            const locksMarkTarget = skill && unit.passives?.some(passive => passive.rules?.focusMark?.skills.includes(skill.id))
            const chooseTarget = manualAim && !auto && permitsManualAim(skill) && !locksMarkTarget
            return <button key={unit.id} className="skill-card" disabled={!ready}
              aria-keyshortcuts={String(index + 1)}
              data-defeated={!unit.alive}
              data-hunt-marked={marked || undefined}
              aria-expanded={chooseTarget ? manualCasterId === unit.id : undefined}
              aria-controls={chooseTarget && manualCasterId === unit.id ? 'hunt-aim' : undefined}
              onClick={() => {
                if (chooseTarget) setManualCasterId(current => current === unit.id ? undefined : unit.id)
                else cast(unit)
              }}
              title={[skill?.description, momentumLabel, arcaneLabel, postureLabel,
                arcaneLabel && arcaneCharges ? `敲瓶进度 ${battle.getArcaneAttackProgress(unit.id)} / ${arcaneCharges.attacksPerCharge}` : undefined,
                lowHpLabel, focusLabel, bell?.detail, ...bonusLabels, ...statusList].filter(Boolean).join(' · ')}
              aria-label={[`${unit.name}：${skill?.name ?? '无主动技能'}`, momentumLabel, arcaneLabel, postureLabel, stanceLabel, lowHpLabel, focusLabel, bell?.detail, ...bonusLabels].filter(Boolean).join(' · ')}>
              <span className="skill-owner">
                <img className="character-sprite" src={assetUrl('characters', unit.sprite)} alt="" />
                <span><strong>{unit.name}</strong>
                  <span className="skill-name">
                    {skill && unit.alive && <img className="pixel" src={assetUrl('skills', skill.icon)} alt="" />}
                    {unit.alive ? skill?.name ?? '无主动技能' : '阵亡'}
                  </span>
                </span>
              </span>
              <kbd>{index + 1}</kbd>
              <span className="skill-gauges">
                <progress className="skill-hp" value={unit.hp} max={unit.attributes.maxHp} aria-label={`${unit.name}生命`} />
                <progress value={unit.energy} max={unit.energyCap || 1} aria-label={`${unit.name}技能能量`} />
                <span><Zap size={11} aria-hidden="true" />{Math.floor(unit.energy)} / {unit.energyCap}</span>
              </span>
              <span className="skill-effects">
                {bell && <span className="skill-bell" data-ready={bell.available} role="status">
                  <Bell size={12} aria-hidden="true" />{bell.label}
                </span>}
                {bonuses.map(bonus => <span className="skill-flag" key={bonus.id}>
                  <Flag size={12} aria-hidden="true" />
                  <span>{bonus.type}伤害</span><span className="flag-abbr">{bonus.type[0]}</span>+{bonus.value} <time>{bonus.seconds}s</time>
                </span>)}
                {momentumLabel && <span className="inline muted"><Mountain size={13} aria-hidden="true" />{momentumLabel}</span>}
                {arcaneLabel && <span className={`inline ${arcaneLayers === (arcaneStatus?.maxStacks ?? 1) ? 'gold' : 'muted'}`}><Zap size={13} aria-hidden="true" />{arcaneLabel}</span>}
                {postureLabel && <span className="inline muted"><Shield size={13} aria-hidden="true" />{postureLabel}</span>}
                {lowHpLabel && <span className="inline gold"><Flame size={13} aria-hidden="true" />{lowHpLabel}</span>}
                {focusLabel && <span className="inline muted" role="status"><Crosshair size={13} aria-hidden="true" />{focusLabel}</span>}
                {statusList.length > 0 && <span className="muted">{statusList.join('、')}</span>}
              </span>
            </button>
          })}
        </div>
        {manualCaster && selectedSkill ? <section id="hunt-aim" className="hunt-aim" aria-label={friendlyAim ? '选择友方目标' : '选择技能目标'}>
          <div className="inline spread">
            <h2><Crosshair size={16} aria-hidden="true" />{friendlyAim ? '选友方' : manualCaster.name} · {selectedSkill.name}</h2>
            <button type="button" className="btn btn-quiet btn-small" onClick={() => setManualCasterId(undefined)}>{friendlyAim ? '取消选择' : '取消选敌'}</button>
          </div>
          <div className="hunt-aim-targets" data-friendly={friendlyAim}>
            {aimChoices.map(({ unit, cell }) => <button key={unit.id} type="button" className="btn hunt-aim-target"
              aria-label={`${friendlyAim ? '友方' : '目标'} ${unit.name}${aimChoices.some(choice => choice.unit !== unit && choice.unit.name === unit.name)
                ? ` ${formationLanes[unit.cell.lane]} · ${formationDepths[unit.cell.depth]}` : ''}`}
              disabled={pause || !unit.alive || !cell || !battle.canCast(manualCaster.id, cell)}
              onClick={() => { if (cell && unit.alive) cast(manualCaster, cell) }}>
              <strong>{unit.name}</strong>
              <span>{friendlyAim ? unit.alive ? `${Math.ceil(100 * unit.hp / unit.attributes.maxHp)}%` : '阵亡'
                : unit.alive ? cell ? `${formationLanes[cell.lane]} · ${formationDepths[cell.depth]}` : '不在技能范围' : '已击破'}</span>
            </button>)}
          </div>
          <button type="button" className="btn btn-small" disabled={pause || !battle.canCast(manualCaster.id)}
            onClick={() => cast(manualCaster)}>按技能规则施放</button>
        </section> : manualAim && <p className="hunt-aim-hint">
          {auto ? '关闭自动技能，可以手动选择目标。' : '选择技能后可指定敌人或友方，固定目标技能直接施放。'}
        </p>}
      </div>
      <div className="combat-report" id="combat-report" popover="auto">
        <button className="combat-control" aria-label="关闭统计" popoverTarget="combat-report" popoverTargetAction="hide"><X size={16} /></button>
        <BattleStats allies={allies} />
        {!run.debug && <BattleDetails battle={battle} />}
      </div>
      {run.debug && <BattleInspector battle={battle} />}
    </div>
  </div>
}

function BattleDetails({ battle }: { battle: Battle }) {
  return <details className="battle-details">
    <summary><Sparkles size={14} /> 战场状态</summary>
    <div className="stat-scroll"><table className="stats-table">
      <thead><tr><th>单位</th><th>生命</th><th>护盾</th><th>能量</th><th>状态</th></tr></thead>
      <tbody>{battle.units.map(unit => <tr key={unit.id}>
        <td>{unit.name} <span className="muted">· {unit.team === 'ally' ? '我方' : '敌方'}</span></td>
        <td>{Math.ceil(unit.hp)} / {Math.ceil(unit.attributes.maxHp)}</td>
        <td>{Math.ceil(unit.shield)}</td><td>{Math.floor(unit.energy)} / {unit.energyCap}</td>
        <td>{unit.alive ? [returnBell(battle, unit)?.detail, ...unit.statuses.map(status => flagStatuses.has(status.id)
          ? `${battle.statuses[status.id].name} · ${countdown(battle, status.expiresAt)} 秒`
          : `${battle.statuses[status.id]?.name ?? status.id} × ${status.layers}`)].filter(Boolean).join('、') || '—' : '阵亡'}</td>
      </tr>)}</tbody>
    </table></div>
  </details>
}

function VictoryLoot({ reward }: { reward: Reward }) {
  const loot = [
    ...reward.weapons.map(item => {
      const template = weaponTemplates[item.templateId]
      return {
        name: template.name, rarity: template.rarity,
        icon: <WeaponIcon type={template.weaponType} icon={template.icon} size={52} />,
        detail: <WeaponItemDetails item={item} />,
      }
    }),
    ...reward.equipment.map(item => {
      const template = equipmentTemplates[item.templateId]
      const icon = <img className="pixel" src={assetUrl('equipment', template.icon)} alt="" />
      return {
        name: template.name, rarity: item.rarity, icon,
        detail: <>
          <div className="equip-title">{icon}
            <div className="equip-title-details"><strong className="equipment-name">{template.name}</strong><EquipmentQuality rarity={item.rarity} /></div>
          </div>
          <ItemStats item={item} />
        </>,
      }
    }),
  ]
  return <>
    <div className="victory-resources">
      {reward.adventureXpGained > 0 && <span><Sparkles size={16} />冒险团经验 +{reward.adventureXpGained}</span>}
      {reward.save.level > reward.previousAdventureLevel && <span role="status">冒险团升至 Lv. {reward.save.level}</span>}
      {Object.entries(reward.resources).map(([id, amount]) => <span key={id}>
        {resourceIcons[id] && <img className="pixel" src={assetUrl('hud', resourceIcons[id])} width="24" height="24" alt="" />}
        {resourceNames[id] ?? id} × {amount}
      </span>)}
    </div>
    {fragmentChoices.some(({ id }) => reward.resources[id] > 0) &&
      <p className="muted compact">自选包已保存，可在「招募 → 自选奖励」中选择角色碎片。</p>}
    {loot.length > 0 && <div className="victory-loot">
      {loot.map(({ name, icon, rarity, detail }, index) => <div data-rarity={rarity} key={index}>
        <button className="loot-piece" popoverTarget={`loot-${index}`} title={`查看${name}详情`}>
          {icon}<strong>{name}</strong><EquipmentQuality rarity={rarity} />
        </button>
        <article id={`loot-${index}`} popover="auto" className="loot-detail" aria-label={name}>
          <button className="combat-control" aria-label="关闭详情" popoverTarget={`loot-${index}`} popoverTargetAction="hide"><X size={16} /></button>
          {detail}
        </article>
      </div>)}
    </div>}
  </>
}

export function Results({ run, result, reward, retry, back, retryDisabled, next, claimHunt, retrySave }: {
  run: Run
  result: BattleResult
  reward?: Reward
  retry: () => void
  back: () => void
  retryDisabled: boolean
  next?: { number: string; open: () => void }
  claimHunt?: (setId: HuntSetId) => void
  retrySave?: () => void
}) {
  const victory = result.outcome === 'victory'
  const stage = stages[run.stageId]
  const hunting = getHuntStage(run.stageId)
  const tower = getTowerStage(run.stageId)
  const summit = tower && tower.id === towerStages.at(-1)?.id
  const towerUnlocked = reward?.firstClear && towerStages[0]?.requires?.includes(stage.id)
  const hardUnlocked = reward?.firstClear && hardChapters.find(chapter => chapter.gate.id === stage.id)
  const newlyUnlocked = reward?.firstClear ? huntingStages.filter(hunt => hunt.requires?.includes(stage.id)) : []
  const [rewardSet, setRewardSet] = useState<HuntSetId | undefined>(run.huntSet)
  const pendingClaim = victory && hunting && !reward && claimHunt && rewardSet
  const targetSet = pendingClaim ? rewardSet : run.huntSet
  const allies = run.battle.units.filter(unit => unit.team === 'ally')
  const survivors = allies.filter(unit => unit.alive).length
  const interceptions = run.battle.events.filter(event => event.interception)
  const revivals = run.battle.events.filter(event => event.type === 'revive')
  const name = (id?: string) => run.battle.units.find(unit => unit.id === id)?.name
  return <div className="combat-scene combat-outcome" data-victory={victory} data-tower={Boolean(tower)}>
    <img className="combat-backdrop pixel" alt="" src={assetUrl('backgrounds', stage.background)} />
    <div className="combat-tally">
      <header className="result-title">
        <div aria-hidden="true">{victory ? <Trophy size={28} /> : <Swords size={28} />}</div>
        <h1>{victory ? summit && !run.debug ? '成功登顶' : '战斗胜利' : result.outcome === 'timeout' ? '时间耗尽' : '战斗失败'}</h1>
        <p>{tower ? `回响之塔 · 第 ${tower.floor} 层` : hunting ? '深层狩猎' : stage.number} {stage.name} · 耗时 {result.elapsed.toFixed(1)} 秒{run.debug && ` · 随机种子 ${result.seed}`}</p>
        {reward?.firstClear && stage.victoryStory && <p>{stage.victoryStory}</p>}
        {newlyUnlocked.length > 0 && <p className="gold">解锁狩猎 · {newlyUnlocked.map(hunt => hunt.name).join('、')}</p>}
        {towerUnlocked && <p className="gold">已解锁回响之塔 · 共 {towerStages.length} 层</p>}
        {hardUnlocked && <p className="gold">已解锁困难主线 · {hardUnlocked.title}，在冒险地图切换难度</p>}
        {!victory && stage.recommendation && <p>{stage.recommendation}</p>}
        <div className="result-party">
          {allies.map((unit, index) => <img key={unit.id} className="character-sprite" data-defeated={!unit.alive}
            style={{ animationDelay: `${index * 70}ms` }} src={assetUrl('characters', unit.sprite)} alt={unit.name} />)}
        </div>
      </header>
      <section className="result-treasure">
        <SectionHeading action={targetSet ? <span className="chip gold">定向 · {sets[targetSet].name}</span>
          : reward?.firstClear ? <span className="chip gold">首次通关</span> : undefined}><Gift size={16} /> {tower ? '本层奖励' : hunting ? '狩猎奖励' : '战斗奖励'}</SectionHeading>
        {retrySave ? <div className="stack">
          <p>本场进度和奖励尚未保存，离开结算页将放弃本次奖励。</p>
          <button type="button" className="btn btn-primary" onClick={retrySave}>重试保存本场奖励</button>
        </div> : pendingClaim ? <form className="hunt-claim" onSubmit={event => {
          event.preventDefault()
          claimHunt(pendingClaim)
        }}>
          <label className="field">
            定向套装
            <select value={pendingClaim} onChange={event => setRewardSet(event.target.value as HuntSetId)}>
              {hunting.rewardSets.map(id =>
                <option value={id} key={id}>{sets[id].name} · {equipmentRarities[huntSetRewards[id]].name}</option>)}
            </select>
          </label>
          <p className="muted compact">必得一件所选套装防具，优先补齐同品质缺少的部位。</p>
          <button type="submit" className="btn btn-primary"><Gift size={15} /> 领取定向装备</button>
        </form> : tower && reward && !reward.firstClear ?
          <p className="muted compact">本层首通奖励已领取，重复挑战不再发放。</p> :
          reward ? <VictoryLoot reward={reward} /> :
          <Empty>{run.debug ? '测试战斗奖励未计入冒险存档。' : tower ? '本次挑战未获奖励，可再次挑战。' : '胜利后可获得关卡掉落。'}</Empty>}
      </section>
      <details className="result-report">
        <summary><ChartNoAxesColumnIncreasing size={16} />队伍表现<span>存活 {survivors} / {allies.length}</span><ChevronDown size={16} /></summary>
        <div className="stat-scroll">
          <table className="stats-table">
            <thead><tr><th>角色</th><th>伤害</th><th>承伤</th><th>治疗</th><th>溢出治疗</th></tr></thead>
            <tbody>{result.units.filter(unit => unit.team === 'ally').map(unit => {
              const role = characters[unit.id]
              return <tr key={unit.id}>
                <td><span className="inline result-character">
                  {role && <img className="character-sprite" src={assetUrl('characters', role.sprite)} alt="" width="32" height="32" />}
                  {role?.name ?? unit.name}
                </span></td>
                <td>{Math.round(unit.metrics.damage)}</td><td>{Math.round(unit.metrics.taken)}</td>
                <td>{Math.round(unit.metrics.healing)}</td><td>{Math.round(unit.metrics.overhealing)}</td>
              </tr>
            })}</tbody>
          </table>
        </div>
        {revivals.length > 0 && <section className="party-section" aria-label="复活战报">
          <SectionHeading><Bell size={16} /> 复活战报</SectionHeading>
          <div className="log">{revivals.map(event => <div key={event.seq}>
            <time>{event.time.toFixed(2)}s</time>
            {name(event.sourceId)}复活了{name(event.targetId)}，恢复 {displayNumber(event.amount ?? 0)} 点生命
          </div>)}</div>
        </section>}
        {interceptions.length > 0 && <section className="party-section" aria-label="截击战报">
          <SectionHeading><Shield size={16} /> 截击战报</SectionHeading>
          <div className="log">{interceptions.map(event => <div key={event.seq}>
            <time>{event.time.toFixed(2)}s</time>
            {name(event.sourceId)}替{name(event.targetId)}承受了「{event.skillId && run.battle.skills[event.skillId]?.name}」的首击
          </div>)}</div>
        </section>}
      </details>
      <div className="inline results-actions">
        <button className={summit && victory && reward ? 'btn btn-primary' : 'btn'} onClick={back}>
          <ArrowLeft size={16} />{run.debug ? '返回测试场' : tower ? '返回回响之塔' : hunting ? '返回狩猎' : '返回冒险'}
        </button>
        <button className={next || pendingClaim || (summit && victory) ? 'btn' : 'btn btn-primary'} onClick={retry} disabled={retryDisabled || Boolean(pendingClaim)}><RotateCcw size={16} /> 再次挑战</button>
        {next && <button className="btn btn-primary" onClick={next.open}>{tower ? '查看下一层' : `查看下一关 ${next.number}`} <ChevronRight size={16} /></button>}
      </div>
      {run.debug && <BattleInspector battle={run.battle} />}
    </div>
  </div>
}
