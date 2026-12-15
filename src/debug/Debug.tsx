import { ArrowLeft, Beaker, FastForward, FlaskConical, Grid2X2, Play, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { campaignChapters, characters, enemies, equipmentMainStatPools, equipmentRarities, equipmentTemplates, FORGE_MATERIAL_ID, hardChapters, huntingStages, isEquipmentMainStatAllowed, stages, towerStages, weaponTemplates, weaponTypes } from '../content'
import type { EquipmentRarity, StageEnemy } from '../content'
import { BASE_STAT_KEYS, STAT_DEFINITIONS, STAT_KEYS } from '../core/attributes'
import type { Battle } from '../core/battle'
import type { BaseStats, BattleEvent, EnergySource, GridIndex, Stats } from '../core/types'
import { addWeapon, equipItem, generateDebugEquipment } from '../systems'
import type { SaveData } from '../systems'
import { Empty, PageHeading, SectionHeading } from '../ui/shared'
import { damageSourceNames, damageTypeNames, displayNumber, displayRatio, StatDetails, StatsGrid } from '../ui/Stats'
import { basicEnemyDrill } from './encounters'

export interface DebugPlan {
  stageId: string
  seed: number
  enemies: StageEnemy[]
  allyStats: Record<string, Partial<BaseStats>>
}

export const createPlan = (stageId = 'forest', seed = 42): DebugPlan => ({
  stageId, seed, enemies: stages[stageId].enemies.map(enemy => ({ ...enemy })), allyStats: {},
})

export function Debug({ plan, setPlan, save, update, reset, launch, back, configure, editFormation }: {
  plan: DebugPlan
  setPlan: (plan: DebugPlan) => void
  save: SaveData
  update: (save: SaveData) => void
  reset: () => void
  launch: (fast: boolean) => void
  back: () => void
  configure: () => void
  editFormation: () => void
}) {
  const [characterId, selectCharacter] = useState(save.formation[0]?.characterId ?? 'tank')
  const [template, setTemplate] = useState(Object.keys(equipmentTemplates)[0])
  const [rarity, setRarity] = useState<EquipmentRarity | ''>('')
  const [main, setMain] = useState<keyof Stats | ''>('')
  const [equipTo, setEquipTo] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [weaponId, setWeaponId] = useState(Object.keys(weaponTemplates)[0])
  const gear = equipmentTemplates[template]
  const legalMains = equipmentMainStatPools[gear.slot].filter(stat => isEquipmentMainStatAllowed(gear, stat))
  const edit = (index: number, values: Partial<StageEnemy>) => setPlan({
    ...plan, enemies: plan.enemies.map((entry, i) => i === index ? { ...entry, ...values } : entry),
  })
  const role = characters[characterId]
  const statInput = (stat: keyof Stats) => {
    const definition = STAT_DEFINITIONS[stat]
    const percent = definition.unit === 'percent'
    const scale = percent ? 100 : 1
    const value = plan.allyStats[characterId]?.[stat]
    return <label className="field" key={stat}>{definition.label}{percent ? ' (%)' : ''}
      <input type="number" step="any" placeholder={String(Number(((role.stats[stat] ?? definition.default) * scale).toPrecision(12)))}
        value={value === undefined ? '' : Number((value * scale).toPrecision(12))} onChange={event => {
          const next = { ...plan.allyStats[characterId] }
          if (event.target.value === '') delete next[stat]
          else if (Number.isFinite(event.target.valueAsNumber)) next[stat] = event.target.valueAsNumber / scale
          setPlan({ ...plan, allyStats: { ...plan.allyStats, [characterId]: next } })
        }} />
    </label>
  }
  return <>
    <PageHeading title="开发者测试场" detail="编辑测试阵容、固定随机种子并查看战斗过程。测试场使用独立存档。" action={<button className="btn" onClick={back}><ArrowLeft size={15} /> 返回设置</button>} />
    <div className="two-cols">
      <div className="stack">
        <section className="panel stack">
          <SectionHeading>模拟参数</SectionHeading>
          <label className="field">关卡<select value={plan.stageId} onChange={event => setPlan({ ...createPlan(event.target.value, plan.seed), allyStats: plan.allyStats })}>
            {campaignChapters.map(chapter => <optgroup key={chapter.id} label={chapter.title}>
              {chapter.stages.map(stage => <option key={stage.id} value={stage.id}>{stage.number} · {stage.name}</option>)}
            </optgroup>)}
            {hardChapters.map(chapter => <optgroup key={`hard-${chapter.id}`} label={`困难 · ${chapter.title}`}>
              {chapter.stages.map(stage => <option key={stage.id} value={stage.id}>{stage.number} · {stage.name}</option>)}
            </optgroup>)}
            <optgroup label="深层狩猎">
              {huntingStages.map(stage => <option key={stage.id} value={stage.id}>{stage.number} · {stage.name}</option>)}
            </optgroup>
            <optgroup label="回响之塔">
              {towerStages.map(stage => <option key={stage.id} value={stage.id}>第 {stage.floor} 层 · {stage.name}</option>)}
            </optgroup>
          </select></label>
          <label className="field">随机种子<input type="number" step="1" value={plan.seed} onChange={event => setPlan({ ...plan, seed: Math.trunc(Number(event.target.value)) })} /></label>
          <div className="inline"><button className="btn btn-primary" onClick={() => launch(false)}><Play size={15} />开始测试</button>
            <button className="btn" onClick={() => launch(true)}><FastForward size={15} />快速模拟</button>
            <button className="btn" onClick={editFormation}><Grid2X2 size={15} />测试编队</button></div>
        </section>
        <section className="panel stack">
          <SectionHeading><FlaskConical size={16} /> 生成测试装备</SectionHeading>
          <label className="field">装备模板<select value={template} onChange={event => { setTemplate(event.target.value); setRarity(''); setMain('') }}>{Object.values(equipmentTemplates).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <div className="inline">
            <label className="field">品质<select value={rarity} onChange={event => setRarity(event.target.value as EquipmentRarity | '')}>
              <option value="">默认 · {equipmentRarities[gear.defaultRarity].name}</option>{gear.rarities.map(id => <option key={id} value={id}>{equipmentRarities[id].name}</option>)}
            </select></label>
            <label className="field">主属性<select value={main} onChange={event => setMain(event.target.value as keyof Stats | '')}>
              <option value="">按模板生成</option>{legalMains.map(stat => <option key={stat} value={stat}>{STAT_DEFINITIONS[stat].label}</option>)}
            </select></label>
          </div>
          <label className="field">生成后穿戴<select value={equipTo} onChange={event => setEquipTo(event.target.value)}>
            <option value="">放入测试仓库</option>{save.characters.map(id => <option key={id} value={id}>{characters[id].name}</option>)}
          </select></label>
          <div className="inline spread"><span className="muted compact">测试仓库 {save.equipment.length} 件</span>
            <button className="btn btn-small" onClick={() => {
              const next = generateDebugEquipment(save, template, plan.seed + save.nextEquipmentId, { rarity: rarity || undefined, mainStat: main || undefined })
              const added = next === save ? undefined : next.equipment.at(-1)
              update(equipTo && added ? equipItem(next, equipTo, added.id) : next)
            }}><Plus size={14} />生成</button></div>
          {save.equipment.length > 0 && <details>
            <summary className="muted compact">查看测试仓库</summary>
            <div className="log board-tools">{save.equipment.map(item => <div key={item.id}>{equipmentTemplates[item.templateId].name} · {equipmentRarities[item.rarity].name} · {STAT_DEFINITIONS[item.mainStat].label} · {item.equippedTo ? characters[item.equippedTo].name : '未穿戴'}</div>)}</div>
          </details>}
        </section>
        <section className="panel stack">
          <SectionHeading><FlaskConical size={16} /> 武器测试</SectionHeading>
          <label className="field">武器模板
            <select value={weaponId} onChange={event => setWeaponId(event.target.value)}>
              {Object.values(weaponTemplates).map(weapon => <option key={weapon.id} value={weapon.id}>
                {weapon.name} · {equipmentRarities[weapon.rarity].name} · {weaponTypes[weapon.weaponType].name}
              </option>)}
            </select>
          </label>
          <div className="inline">
            <button className="btn btn-small" onClick={() => update(addWeapon(save, weaponId).save)}><Plus size={14} />生成武器</button>
            <button className="btn btn-small" onClick={() => {
              const dust = (save.resources[FORGE_MATERIAL_ID] ?? 0) + 720
              if (Number.isSafeInteger(dust)) update({ ...save, resources: { ...save.resources, [FORGE_MATERIAL_ID]: dust } })
            }}>补充 720 测试锻造砂</button>
            <button className="btn btn-small" onClick={configure}>测试配装</button>
          </div>
          <small className="muted">测试仓库 {save.weapons.length} 把武器</small>
        </section>
        <section className="panel">
          {confirm ? <div className="stack"><p className="compact">清除测试场装备并恢复默认配置？</p>
            <div className="inline"><button className="btn btn-danger" onClick={() => { reset(); setConfirm(false) }}>确认重置</button><button className="btn" onClick={() => setConfirm(false)}>取消</button></div></div>
            : <button className="btn btn-danger" onClick={() => setConfirm(true)}><RotateCcw size={14} /> 重置测试存档</button>}
        </section>
      </div>
      <div className="stack">
        <section className="panel">
          <SectionHeading action={<button className="btn btn-quiet btn-small" onClick={() => setPlan({ ...plan, enemies: createPlan(plan.stageId).enemies })}>还原关卡阵容</button>}>敌方阵容</SectionHeading>
          <div className="controls">
            <button className="btn btn-small" onClick={() => setPlan({ ...plan, stageId: 'forest', enemies: basicEnemyDrill.map(entry => ({ ...entry })) })}>载入基础怪物演练</button>
          </div>
          {plan.enemies.map((entry, index) => <div className="controls debug-enemy" key={index}>
            <label className="field">单位<select value={entry.enemyId} onChange={event => edit(index, { enemyId: event.target.value })}>{Object.values(enemies).map(enemy =>
              <option key={enemy.id} value={enemy.id}>{enemy.name}{enemy.footprint ? ` · ${enemy.footprint.lanes}×${enemy.footprint.depths}` : ''}</option>)}</select></label>
            <label className="field">路线<select value={entry.lane} onChange={event => edit(index, { lane: Number(event.target.value) as GridIndex })}><option value={0}>上路</option><option value={1}>中路</option><option value={2}>下路</option></select></label>
            <label className="field">深度<select value={entry.depth} onChange={event => edit(index, { depth: Number(event.target.value) as GridIndex })}><option value={0}>前排</option><option value={1}>中排</option><option value={2}>后排</option></select></label>
            <button className="btn btn-small" aria-label={`移除敌人 ${index + 1}`} onClick={() => setPlan({ ...plan, enemies: plan.enemies.filter((_, i) => i !== index) })}><Trash2 size={15} /></button>
            {enemies[entry.enemyId].description && <p className="debug-enemy-description muted compact">{enemies[entry.enemyId].description}</p>}
          </div>)}
          <button className="btn btn-small" disabled={plan.enemies.length >= 9} onClick={() => setPlan({ ...plan, enemies: [...plan.enemies, { enemyId: 'slime', lane: 0, depth: 0 }] })}><Plus size={14} />添加敌人</button>
        </section>
        <section className="panel">
          <SectionHeading>我方属性覆盖</SectionHeading>
          <label className="field">出战角色<select value={characterId} onChange={event => selectCharacter(event.target.value)}>
            {save.formation.map(entry => <option key={entry.characterId} value={entry.characterId}>{characters[entry.characterId].name}</option>)}</select></label>
          <div className="debug-stat-inputs board-tools">{BASE_STAT_KEYS.map(statInput)}</div>
          <details className="battle-details"><summary>扩展属性</summary>
            <div className="debug-stat-inputs">{STAT_KEYS.filter(stat => !BASE_STAT_KEYS.some(key => key === stat)).map(statInput)}</div>
          </details>
        </section>
      </div>
    </div>
  </>
}

const eventLabels: Partial<Record<BattleEvent['type'], string>> = {
  start: '战斗开始', skillBefore: '施放技能', damage: '伤害', heal: '治疗', shield: '护盾', death: '阵亡', revive: '复活',
  statusAdded: '获得状态', statusRemoved: '移除状态', finish: '战斗结束', debug: '调试',
  damageAvoided: '伤害规避', hpRegen: '自然恢复', shieldExpired: '护盾结束', energy: '能量变化', statusResisted: '状态抵抗',
  overheal: '溢出治疗', hpCost: '生命代价',
  focusMarkApplied: '施加哨标', focusMarkRefreshed: '刷新哨标', focusMarkResponded: '回应哨标',
  focusMarkRemoved: '移除哨标', focusFollowUp: '补射',
  arcaneChargeOverflow: '瓶雷溢出',
  intercept: '截击',
}
const energyNames: Record<EnergySource, string> = { attack: '普攻', hit: '受击', natural: '自然', effect: '技能或被动' }
const focusEndLabels: Record<string, string> = {
  expired: '到期', replaced: '换目标', consumed: '补射消耗', 'source-death': '来源阵亡', 'target-death': '目标阵亡', finish: '战斗结束',
}

function calculationDetails(event: BattleEvent) {
  const cost = event.hpCostCalculation
  if (cost) return `生命 ${displayNumber(cost.before)} → ${displayNumber(cost.after)} / ${displayNumber(cost.maxHp)}`
  const d = event.calculation
  if (d) {
    const classification = `${damageTypeNames[d.damageType]} · ${damageSourceNames[d.damageSource]}${d.conditionalDamageBonus ? ` · 条件增伤 +${displayRatio(d.conditionalDamageBonus)}` : ''}`
    if (d.outcome === 'immune') return `${classification} · 免疫`
    if (d.outcome === 'dodged') return `${classification} · 闪避率 ${displayRatio(d.dodgeChance)} · 已闪避`
    return `${classification} · 原始量 ${displayNumber(d.base)} · 贯穿 ×${displayNumber(d.falloff)} · 增伤 ×${displayNumber(d.damageMultiplier)} · 暴击率 ${displayRatio(d.critChance)} / 倍率 ×${displayNumber(d.criticalMultiplier)} · 有效防御 ${displayNumber(d.defense)} / 保留 ${displayRatio(d.defenseMultiplier)} · 格挡率 ${displayRatio(d.blockChance)}${d.blocked ? ` / 已格挡，保留 ${displayRatio(d.blockMultiplier)}` : ''} · 通用减免 ${displayRatio(1 - d.reductionMultiplier)} · 特殊修正 ×${displayNumber(d.specialMultiplier)} · 护盾吸收 ${displayNumber(d.absorbed)}${d.extraShieldDamage ? ` · 额外破盾 ${displayNumber(d.extraShieldDamage)}` : ''}${d.shared ? ` · 分担 ${displayNumber(d.shared)}` : ''}`
  }
  const h = event.healingCalculation
  if (h) return `基础量 ${displayNumber(h.base)}${h.conditionalMultiplier ? ` · 低血救援 ×${displayNumber(h.conditionalMultiplier)}` : ''} · 治疗 ×${displayNumber(h.healingMultiplier)} · 受治疗 ×${displayNumber(h.receivedMultiplier)} · 暴击 ×${displayNumber(h.criticalMultiplier)} · 总量 ${displayNumber(h.total)} · 溢出 ${displayNumber(h.overhealing)}`
  const s = event.shieldCalculation
  if (s) return `基础量 ${displayNumber(s.base)}${s.conditionalMultiplier ? ` · 低血救援 ×${displayNumber(s.conditionalMultiplier)}` : ''} · 护盾强度 ×${displayNumber(s.shieldMultiplier)} · 暴击 ×${displayNumber(s.criticalMultiplier)} · 计算量 ${displayNumber(s.total)}`
  const e = event.energyCalculation
  if (e) return `${energyNames[e.source]} · 基础量 ${displayNumber(e.base)} · 效率 ×${displayNumber(e.rechargeMultiplier)} · 上限 ${displayNumber(e.capacity)}`
  const status = event.statusCalculation
  if (status) return status.outcome === 'immune' ? '免疫该状态'
    : `基础概率 ${displayRatio(status.base)} · 效果命中 ${displayRatio(status.hitBonus)} · 效果抵抗 ${displayRatio(status.resistance)} · 实际概率 ${displayRatio(status.chance)} · ${status.outcome === 'applied' ? '已施加' : '未命中'}`
}

export function BattleInspector({ battle }: { battle: Battle }) {
  const [chosen, setChosen] = useState(battle.units[0]?.id)
  const [detailed, setDetailed] = useState(true)
  const [resources, setResources] = useState(false)
  const unit = battle.units.find(unit => unit.id === chosen)
  const events = battle.events.filter(event => eventLabels[event.type] && (resources || (event.type !== 'energy' && event.type !== 'hpRegen'))).slice(-110).reverse()
  const unitName = (id: string | undefined) => battle.units.find(unit => unit.id === id)?.name
  return <section className="panel party-section">
    <SectionHeading><Beaker size={16} /> 实时战斗调试</SectionHeading>
    <div className="two-cols">
      <div className="stack">
        <label className="field">单位<select value={chosen} onChange={event => setChosen(event.target.value)}>
          {battle.units.map(unit => <option value={unit.id} key={unit.id}>{unit.name} · {unit.team === 'ally' ? '我方' : '敌方'}</option>)}</select></label>
        {unit && <><p className="muted compact">生命 {displayNumber(unit.hp)} / {displayNumber(unit.attributes.maxHp)} · 护盾 {displayNumber(unit.shield)} · 能量 {displayNumber(unit.energy)} / {unit.energyCap}</p>
          <StatsGrid stats={unit.attributes} all />
          <StatDetails read={stat => battle.unitStatBreakdown(unit.id)?.[stat]} />
          <div className="inline">{unit.statuses.map((status, i) => <span className="chip" key={i}>{battle.statuses?.[status.id]?.name ?? status.id} × {status.layers}</span>)}</div></>}
      </div>
      <div className="stack">
        <div className="inline debug-event-filters">
          <label className="inline muted compact"><input type="checkbox" checked={detailed} onChange={event => setDetailed(event.target.checked)} /> 结算细节</label>
          <label className="inline muted compact"><input type="checkbox" checked={resources} onChange={event => setResources(event.target.checked)} /> 能量与自然恢复</label>
        </div>
        {events.length ? <div className="log">{events.map(event => {
          const calculation = detailed ? calculationDetails(event) : undefined
          const passive = event.effectSource === 'accessory' || event.effectSource === 'passive' || event.type === 'revive'
            ? battle.units.find(unit => unit.id === event.sourceId)?.passives?.find(entry => entry.id === event.skillId)
            : undefined
          const skillName = event.skillId && (battle.skills[event.skillId]?.name ?? battle.statuses[event.skillId]?.name ?? passive?.name)
          const origin = event.recoveryKind === 'damageConversion' ? ' · 伤害转化'
            : event.effectSource === 'accessory' && !event.calculation ? ' · 饰品' : ''
          const focus = event.focusMark
          if (event.type === 'revive') return <div key={event.seq}><time>{event.time.toFixed(2)}s</time>
            {unitName(event.sourceId)}用「{skillName}」复活了{unitName(event.targetId)}，恢复 {displayNumber(event.amount ?? 0)} 点生命
          </div>
          if (event.interception) return <div key={event.seq}><time>{event.time.toFixed(2)}s</time>
            {unitName(event.sourceId)}替{unitName(event.targetId)}承受了「{skillName}」的首击
            {event.interception.spentPosture > 0 && ' · 消耗 1 层架势'}
          </div>
          const spentStatus = event.type === 'skillBefore' && event.skillId ? battle.skills[event.skillId]?.spendStatus : undefined
          const detail = event.type === 'focusMarkRemoved' && event.detail ? focusEndLabels[event.detail] ?? event.detail : event.detail
          return <div key={event.seq}><time>{event.time.toFixed(2)}s</time>{eventLabels[event.type]} {unitName(event.sourceId)} {event.targetId ? `→ ${unitName(event.targetId)}` : ''} {skillName}{origin} {event.statusId && battle.statuses?.[event.statusId]?.name} {event.amount !== undefined && displayNumber(event.amount)} {detail}
            {event.responderId && ` · ${unitName(event.responderId)}`}
            {focus && ` · ${focus.responders.length}/${focus.requiredAllies}`}
            {spentStatus && ` · 消耗${battle.statuses[spentStatus]?.name ?? spentStatus} ${event.spentStatusLayers ?? 0} 层`}
            {calculation && <p className="muted">{calculation}</p>}</div>
        })}</div> : <Empty>等待战斗事件。</Empty>}
      </div>
    </div>
  </section>
}
