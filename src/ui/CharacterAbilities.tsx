import { useId, useState } from 'react'
import { ChevronUp, Sparkles } from 'lucide-react'
import { skills, statuses } from '../content'
import type { CharacterDefinition } from '../content'
import { COMBAT_RULES, falloffMultiplier, STAT_DEFINITIONS } from '../core/attributes'
import { adjacentLaneIndices, allCells, getArea, sameCell } from '../core/grid'
import type { AreaShape, Cell, Condition, Effect, EventType, GridIndex, PassiveDefinition, ScaledAmount, SkillDefinition, TargetRule } from '../core/types'
import { assetUrl } from '../rendering'
import { skillStarRequirement } from '../systems/recruitment'
import { damageTypeNames, displayNumber, displayRatio, modifierValue } from './Stats'
import './character-abilities.css'

const targetLabels: Record<SkillDefinition['target'], string> = { enemy: '敌方', ally: '友方', self: '自身' }
const depthLabels = ['前排', '中排', '后排'] as const
const laneLabels = ['上路', '中路', '下路'] as const
const areaLabels: Record<AreaShape, string> = {
  single: '单格', lane: '整条路线', depth: '同深度整排', cross: '十字', x: 'X 形',
  square2: '2×2 区域', adjacent: '正交相邻四格', surrounding: '周围八格', all: '全阵营九宫格',
  adjacentLanes: '同深度相邻路线', laneBehind: '自身及同路身后',
}
const ruleLabels: Record<TargetRule, string> = {
  sameLaneFront: '同路最靠前', sameLaneBack: '同路最远', nearest: '最近目标', farthest: '最远目标', front: '前排最近目标',
  middle: '中排最近目标', back: '后排最近目标', lowestHp: '生命值最低',
  lowestHpRatio: '生命比例最低', highestAttack: '攻击力最高', highestEnergy: '当前能量最高', random: '随机有效目标',
  self: '以施法者为中心', mostTargets: '选择覆盖有效目标最多的区域', mostPopulatedLane: '选择存活目标最多的一路',
  adjacentLaneFronts: '相邻路线各选最前一名',
}
const triggerLabels: Record<EventType, string> = {
  arcaneChargeOverflow: '瓶雷满层',
  start: '战斗开始', attackBefore: '普攻前', attackAfter: '普攻后', skillBefore: '施法前', skillAfter: '施法后',
  damage: '造成伤害', damaged: '受到伤害', crit: '暴击', heal: '治疗', overheal: '溢出治疗', hpRegen: '自然恢复',
  shield: '获得护盾', kill: '击杀', death: '阵亡', revive: '复活', damageAvoided: '规避伤害', shieldExpired: '护盾结束',
  statusAdded: '获得状态', statusRemoved: '移除状态', statusResisted: '抵抗状态', hpChanged: '生命变化',
  hpCost: '消耗生命', energy: '能量变化', intercept: '截击贯穿首击', finish: '战斗结束', debug: '调试事件',
  focusMarkApplied: '施加哨标', focusMarkRefreshed: '刷新哨标', focusMarkResponded: '回应哨标',
  focusMarkRemoved: '移除哨标', focusFollowUp: '哨标补射',
}
const tagLabels: Record<string, string> = { harmful: '负面', debuff: '减益', control: '控制' }

function statusName(id: string) {
  return statuses[id]?.name ?? id
}

function describeCondition(condition: Condition): string {
  if (condition.type === 'targetDepth') return `目标位于${depthLabels[condition.depth]}`
  if (condition.type === 'targetInSameLane') return condition.excludeCaster ? '目标为同路的其他友方' : '目标位于施法者所在路线'
  if ('ratio' in condition) {
    const subject = condition.type === 'sameLaneAllyHpBelow' ? '同路至少一名友方（含自身）'
      : condition.type === 'allyHpBelow' ? '至少一名友方' : condition.type === 'casterHpBelow' ? '自身' : '目标'
    const threshold = condition.inclusive ? '不高于' : '低于'
    return `${subject}生命比例${threshold} ${displayRatio(condition.ratio)}`
  }
  return `${condition.type === 'casterStatus' ? '自身' : '目标'}持有至少 ${condition.layers ?? 1} 层${statusName(condition.status)}`
}

function describeAmount(effect: ScaledAmount, defaultScale = 0, spentStatus?: string) {
  const terms: NonNullable<ScaledAmount['terms']> = effect.terms ?? [{ stat: 'attack', scale: effect.scale ?? defaultScale }]
  const formula = terms.filter(term => term.scale !== 0)
    .map(term => `${STAT_DEFINITIONS[term.stat].label} × ${displayRatio(term.scale)}`).join(' + ')
  const flat = effect.flat ?? 0
  const base = !formula ? displayNumber(flat) : flat === 0 ? formula : `${formula} ${flat > 0 ? '+' : '−'} ${displayNumber(Math.abs(flat))}`
  const perStack = terms.flatMap(({ stat, perStack }) => perStack
    ? [`${STAT_DEFINITIONS[stat].label} × ${displayRatio(perStack)}`] : []).join(' + ')
  return spentStatus && perStack ? `${base}，每层${statusName(spentStatus)}额外计入 ${perStack}` : base
}

function describeEffect(effect: Effect, includeStatus = true, spentStatus?: string): string {
  switch (effect.type) {
    case 'revive': return `原位复活该队友，恢复生命上限的 ${displayRatio(effect.hpRatio)}`
    case 'damage': {
      const hits = effect.hits ?? 1
      const damage = `${damageTypeNames[effect.damageType ?? 'physical']}伤害 ${describeAmount(effect, 1, spentStatus)}`
      const multi = hits > 1 ? `${hits} 段，每段${damage}${effect.interval ? `，配置间隔 ${displayNumber(effect.interval)} 秒` : ''}` : damage
      const notes = [
        effect.falloff ? describeFalloff(effect.falloff) : '',
        effect.specialMultiplier !== undefined ? `独立倍率 ×${displayNumber(effect.specialMultiplier)}` : '',
        effect.canDodge !== undefined ? (effect.canDodge ? '可闪避' : '不可闪避') : '',
        effect.canCrit !== undefined ? (effect.canCrit ? '可暴击' : '不可暴击') : '',
        effect.canBlock !== undefined ? (effect.canBlock ? '可格挡' : '不可格挡') : '',
        effect.canLifeSteal !== undefined ? (effect.canLifeSteal ? '可触发吸血' : '不触发吸血') : '',
        effect.healFromDamage !== undefined ? `按本段实际扣除目标生命的 ${displayRatio(effect.healFromDamage)} 恢复自身，结算时计入受治疗增幅与减疗，独立于治疗增幅和面板吸血` : '',
        effect.ignoreImmunity ? '无视伤害免疫' : '',
      ].filter(Boolean)
      return [multi, ...notes].join(' · ')
    }
    case 'heal':
      return [
        `治疗量 ${describeAmount(effect, 0, spentStatus)}`,
        effect.canCrit ? '可暴击' : '',
        effect.applyHealingBonus === false ? '独立于治疗增幅' : '',
        effect.applyReceivedHealingBonus === false ? '独立于受治疗增幅' : '',
      ].filter(Boolean).join(' · ')
    case 'shield':
      return [
        `护盾量 ${describeAmount(effect, 0, spentStatus)}`,
        effect.duration === undefined ? '持续至护盾耗尽' : `持续 ${displayNumber(effect.duration)} 秒`,
        effect.stacking === 'strongest' ? '同组保留较强护盾' : effect.stacking === 'replace' ? '替换同组护盾' : '可叠加',
      ].join(' · ')
    case 'status': {
      const definition = statuses[effect.status]
      const chance = effect.guaranteed ? '必定施加' : effect.chance !== undefined ? `基础成功率 ${displayRatio(effect.chance)}` : ''
      const text = `施加 ${effect.layers ?? 1} 层${statusName(effect.status)}`
      if (!definition || !includeStatus) return [text, chance].filter(Boolean).join(' · ')
      return [
        text,
        definition.duration === null ? '战斗内持续' : `持续 ${displayNumber(definition.duration)} 秒`,
        chance,
        effect.ignoreResistance ? '无视效果抵抗' : '',
        (definition.maxStacks ?? 1) > 1 ? `最多 ${definition.maxStacks} 层` : '',
        ...(definition.modifiers ?? []).map(modifier => `${STAT_DEFINITIONS[modifier.stat].label} ${modifierValue(modifier)}`),
        definition.period ? `每层每 ${displayNumber(definition.period.every)} 秒结算${definition.period.effects.map(entry => describeEffect(entry, false)).join('、')}` : '',
        definition.share ? `分担 ${displayRatio(definition.share.fraction)} 伤害，承伤者为${definition.share.recipient === 'source' ? '施法者' : '最近友方'}` : '',
        definition.stun ? '眩晕暂停普攻计时与技能施放' : '',
        definition.damageImmunities?.length ? `免疫${definition.damageImmunities.map(type => damageTypeNames[type]).join('、')}伤害` : '',
        definition.endsWhen === 'fullHp' ? '生命回满时结束' : definition.endsWhen === 'sourceDies' ? '施法者阵亡时结束' : '',
      ].filter(Boolean).join(' · ')
    }
    case 'cleanse': {
      const targets = effect.tags?.map(tag => tagLabels[tag] ?? tag).join('、') ?? '可净化'
      return `净化${effect.count === undefined ? '全部' : ` ${effect.count} 个`}${targets}状态`
    }
    case 'energy':
      return effect.amount < 0 ? `减少 ${displayNumber(-effect.amount)} 点能量`
        : `恢复 ${displayNumber(effect.amount)} 点${effect.useRecharge === false ? '固定' : ''}能量`
    case 'consume':
      return `消耗 ${effect.layers ?? 1} 层${statusName(effect.status)}`
    case 'custom':
      return '按技能描述结算特殊效果'
  }
}

function describeFalloff(falloff: NonNullable<Extract<Effect, { type: 'damage' }>['falloff']>) {
  if (falloff.mode === 'list') return `命中倍率 ${falloff.values.map(displayRatio).join(' → ')}`
  if (falloff.mode === 'fixed') return `每个后续目标少承受 ${displayRatio(falloff.step)} 基础伤害`
  return `后续目标承受上一目标 ${displayRatio(falloff.factor)} 的伤害倍率`
}

function describeRule(skill: SkillDefinition) {
  const fallbackRule = skill.fallback ?? (skill.rule === 'sameLaneBack' ? 'farthest' : 'nearest')
  const fallback = skill.rule === 'sameLaneFront' || skill.rule === 'sameLaneBack'
    ? fallbackRule === 'none' ? '，同路无目标时无法施放'
      : `，同路无目标时选${fallbackRule === 'farthest' ? '全场最远目标' : ruleLabels[fallbackRule]}`
    : skill.rule === 'adjacentLaneFronts' ? '，相邻路线全无目标时选同路最前' : ''
  const priority = skill.preferTargetStatus ? `优先带有${statusName(skill.preferTargetStatus)}的目标 · ` : ''
  return `${priority}${ruleLabels[skill.rule]}${fallback}`
}

function describeRange(skill: SkillDefinition) {
  if (skill.autoNeedsInterception) return '相邻路线'
  return skill.rule === 'adjacentLaneFronts' ? '相邻路各一格' : areaLabels[skill.area?.shape ?? 'single']
}

function rangeType(skill: SkillDefinition) {
  if (skill.target !== 'enemy') {
    return skill.effects.some(effect => effect.type === 'heal') ? { color: 'heal', label: '治疗范围' } : { color: 'support', label: '护盾或增益范围' }
  }
  return skill.effects.some(effect => effect.type === 'damage')
    ? { color: 'damage', label: '伤害范围' }
    : { color: 'debuff', label: '减益范围' }
}

function defaultCenter(skill: SkillDefinition): Cell {
  if (skill.rule === 'sameLaneFront' || skill.rule === 'front' || skill.area?.shape === 'laneBehind') return { lane: 1, depth: 0 }
  if (skill.rule === 'farthest' || skill.rule === 'back' || skill.rule === 'sameLaneBack') return { lane: 1, depth: 2 }
  if (skill.conditions?.some(condition => condition.type === 'targetInSameLane' && condition.excludeCaster)) return { lane: 1, depth: 0 }
  return { lane: 1, depth: skill.target !== 'enemy' ? (skill.positions?.[0] ?? 1) : 1 }
}

export function SkillRangePreview({ skill, exampleCenter }: { skill: SkillDefinition; exampleCenter?: Cell }) {
  const [exampleOverride, setExampleOverride] = useState<GridIndex>()
  const previewsAdjacentFronts = skill.rule === 'adjacentLaneFronts'
  const previewsInterception = skill.autoNeedsInterception === true
  const showsLanePicker = previewsAdjacentFronts || previewsInterception
  const shape = skill.area?.shape ?? 'single'
  const previewsTargetDepth = shape === 'depth' && skill.area?.center === 'target' && skill.target === 'enemy'
  const fixedCenter = skill.area?.center === 'cell' ? skill.area.cell : undefined
  const casterCentered = skill.area?.center === 'caster' || (!fixedCenter && skill.rule === 'self')
  const origin = fixedCenter ?? exampleCenter ?? defaultCenter(skill)
  const exampleLane = showsLanePicker ? exampleOverride ?? origin.lane : origin.lane
  const center = { lane: exampleLane, depth: previewsTargetDepth ? exampleOverride ?? origin.depth : origin.depth }
  const adjacentLanes = adjacentLaneIndices(exampleLane)
  const affected: Cell[] = previewsAdjacentFronts
    ? adjacentLanes.map(lane => ({ lane, depth: 0 }))
    : previewsInterception ? allCells().filter(cell => adjacentLanes.includes(cell.lane)) : getArea(center, shape)
  const falloff = skill.effects.find((effect): effect is Extract<Effect, { type: 'damage' | 'shield' }> =>
    (effect.type === 'damage' || effect.type === 'shield') && !!effect.falloff)?.falloff
  const relativeFalloff = shape === 'adjacentLanes' || shape === 'laneBehind'
  const showGridMultipliers = (shape === 'lane' && skill.target === 'enemy') || relativeFalloff
  const type = rangeType(skill)
  const withDebuff = type.color === 'damage' && skill.effects.some(effect => effect.type === 'status')
  const sameLane = skill.conditions?.find(condition => condition.type === 'targetInSameLane')
  const centerLabel = casterCentered ? '施法者' : fixedCenter ? '固定中心'
    : shape === 'adjacentLanes' || previewsTargetDepth ? '主目标落点' : '示例中心'
  const targetingNote = shape === 'single' && sameLane
    ? `同路单体。${describeCondition(sameLane)}，优先选择${ruleLabels[skill.rule]}的目标`
    : (shape === 'single' && skill.target === 'enemy') || previewsTargetDepth
    ? `落点按索敌规则决定。${describeRule(skill)}` : '实际中心按索敌规则决定'
  const rangeNotes = [
    skill.rule === 'mostTargets' ? '实际中心由有效目标的分布决定' : '',
    casterCentered && (shape === 'adjacent' || shape === 'surrounding') ? '中心为施法者，不纳入作用范围' : '',
    casterCentered && shape === 'lane' && skill.target === 'ally' ? '覆盖施法者所在路线的前、中、后排，包含施法者，空格不阻断' : '',
    !previewsAdjacentFronts && !fixedCenter && skill.rule !== 'mostTargets' && !casterCentered ? targetingNote : '',
    previewsAdjacentFronts ? '示例假定相邻路线前排有敌。实战每条相邻路各选最前的存活敌人。' : '',
    previewsAdjacentFronts ? '相邻路线全无目标时，回退到同路最前。跨路的多格敌人只受一次伤害。' : '',
    previewsInterception ? '前排架枪时可保护相邻路任一深度的友军。每次架枪只截下可截击贯穿技能的首击。' : '',
    previewsTargetDepth ? '按主目标所在深度覆盖上、中、下三路。多格敌人只受一次伤害。' : '',
    skill.effects.some(effect => effect.type === 'damage' && effect.healFromDamage !== undefined) ? '命中后的恢复仅作用于施法者' : '',
    shape === 'adjacentLanes' ? '只扫同深度的相邻路线。边路只扫一侧，多格目标只受一次伤害' : '',
    shape === 'laneBehind' ? '从施法者向身后覆盖同路，空格不截断。中排可护到后排，后排只护自身' : '',
    falloff && !relativeFalloff ? '按实际命中单位的顺序结算，空格不占衰减档位' : '',
    skill.area?.hitPerCell ? '多格单位按被覆盖的格数结算' : '',
  ].filter(Boolean)

  const rangeLabel = describeRange(skill)
  const previewTarget = previewsInterception ? targetLabels.ally : targetLabels[skill.target]
  const previewShape = previewsAdjacentFronts ? skill.rule : previewsInterception ? 'interception' : shape
  const effectLabel = previewsAdjacentFronts ? '示例落点' : previewsInterception ? '可保护路线' : type.label
  return <figure className="ability-range" data-range-type={type.color} data-area-shape={previewShape}>
    <figcaption><strong>{rangeLabel}</strong><span>{previewTarget}{fixedCenter ? ' · 固定格位' : ' · 范围示意'}</span></figcaption>
    {showsLanePicker && <div className="inline" role="group" aria-label="示例施法路线">
      {([0, 1, 2] as const).map(lane => <button type="button" className="btn btn-small" key={lane}
        aria-label={`施法者在${laneLabels[lane]}`} aria-pressed={lane === exampleLane}
        onClick={() => setExampleOverride(lane)}>{laneLabels[lane]}</button>)}
    </div>}
    {previewsTargetDepth && <div className="inline" role="group" aria-label="示例主目标深度">
      {([0, 1, 2] as const).map(depth => <button type="button" className="btn btn-small" key={depth}
        aria-label={`主目标在${depthLabels[depth]}`} aria-pressed={depth === center.depth}
        onClick={() => setExampleOverride(depth)}>{depthLabels[depth]}</button>)}
    </div>}
    <div className="ability-range-grid" aria-label={`${previewTarget}${rangeLabel}`} role="group">
      <span aria-hidden="true" />
      {depthLabels.map(depth => <span className="ability-range-axis" key={depth}>{depth}</span>)}
      {laneLabels.map((lane, index) => <div className="ability-range-row" key={lane}>
        <span className="ability-range-axis">{lane}</span>
        {allCells().filter(cell => cell.lane === index).map(cell => {
          const hit = affected.some(target => sameCell(target, cell))
          const anchor = !previewsAdjacentFronts && sameCell(center, cell)
          const falloffIndex = relativeFalloff ? Number(!anchor) : cell.depth
          const multiplier = hit && showGridMultipliers && falloff ? displayRatio(falloffMultiplier(falloff, falloffIndex)) : ''
          return <span key={cell.depth} className="ability-range-cell" role="img"
            data-lane={cell.lane} data-depth={cell.depth} data-hit={hit} data-anchor={anchor} data-debuff={hit && withDebuff}
            aria-label={`${lane}${depthLabels[cell.depth]}${anchor ? `，${centerLabel}` : ''}${hit ? `，有效${multiplier ? `，示例倍率 ${multiplier}` : ''}` : '，范围外'}`}>
            {multiplier || (anchor ? <span aria-hidden="true" className="ability-range-marker" /> : null)}
          </span>
        })}
      </div>)}
    </div>
    <div className="ability-range-key">{!previewsAdjacentFronts && <span data-key="anchor">{centerLabel}</span>}<span data-key="effect">{effectLabel}</span>
      {withDebuff && <span data-key="debuff">附加减益</span>}</div>
    {rangeNotes.length > 0 && <ul className="ability-range-notes">{rangeNotes.map(note => <li key={note}>{note}</li>)}</ul>}
  </figure>
}

export function CharacterAbilities({ role, selectedSkill, lockedSkill, onEquip }: {
  role: CharacterDefinition
  selectedSkill?: string
  lockedSkill?: string
  onEquip: (id: string) => void
}) {
  const [inspecting, setInspecting] = useState(selectedSkill)
  const detailsId = useId()
  const abilities = [
    ...role.passives.map(passive => ({ kind: 'passive' as const, id: passive.id, name: passive.name, icon: 'buff', passive })),
    ...[role.attack, ...role.skills].map(id => {
      const skill = skills[id]
      return { kind: skill.type, id, name: skill.name, icon: skill.icon, skill }
    }),
  ]
  const current = abilities.find(ability => ability.id === inspecting)
  return <section className="character-abilities" aria-label="角色能力">
    <h2>角色能力</h2>
    <div className="ability-card-grid">
      {abilities.map(ability => {
        const isCarried = ability.kind === 'active' && selectedSkill === ability.id
        const inspected = inspecting === ability.id
        const sublabel = lockedSkill === ability.id ? `★${skillStarRequirement(role.id, ability.id)} 解锁`
          : ability.kind === 'passive' ? '固有被动' : ability.kind === 'attack' ? '普攻'
          : `${isCarried ? '已携带' : '可选'} · ${'skill' in ability ? ability.skill.energy ?? COMBAT_RULES.maxEnergy : 0} 能量`
        return <button type="button" key={ability.id} className="ability-pick" data-ability-id={ability.id} data-carried={isCarried}
          aria-label={`${ability.name}，${sublabel}`} aria-expanded={inspected} aria-controls={inspected ? detailsId : undefined}
          onClick={() => setInspecting(inspected ? undefined : ability.id)}>
          <span className="ability-pick-icon"><img className="pixel" width="32" height="32" alt="" src={assetUrl('skills', ability.icon)} /></span>
          <span className="ability-pick-text"><strong>{ability.name}</strong><small>{sublabel}</small></span>
          {inspected && <ChevronUp size={13} className="ability-pick-chevron" aria-hidden="true" />}
        </button>
      })}
    </div>
    {current && <section className="ability-detail" id={detailsId} aria-label={`${current.name}详情`}>
      <div className="ability-detail-text">
        <div className="ability-detail-title">
          <h3>{current.name}</h3>
          {current.kind === 'active' && ('skill' in current) && (
            lockedSkill === current.id
              ? <span className="chip">★{skillStarRequirement(role.id, current.id)} 解锁</span>
              : selectedSkill === current.id
              ? <span className="chip gold">已携带</span>
              : <button className="btn btn-primary btn-small" type="button" onClick={() => onEquip(current.id)}><Sparkles size={14} /> 携带技能</button>
          )}
        </div>
        {'passive' in current ? <PassiveDetail passive={current.passive} skillLines={role.lines?.skills} /> :
          <SkillDetail skill={current.skill} line={role.lines?.skills[current.id]} />}
      </div>
      {'skill' in current && <SkillRangePreview key={current.skill.id} skill={current.skill} />}
    </section>}
  </section>
}

function SkillDetail({ skill, line }: { skill: SkillDefinition; line?: string }) {
  const legalPositions = skill.positions?.map(position => depthLabels[position]).join('、') ?? '不限站位'
  const hpCost = skill.hpCost
  return <>
    <p className="ability-detail-description">{skill.description}</p>
    {line && <p className="muted compact">「{line}」</p>}
    <dl className="ability-facts">
      <div><dt>能量</dt><dd>{skill.type === 'active' ? `${skill.energy ?? COMBAT_RULES.maxEnergy} 点` : '不消耗'}</dd></div>
      <div><dt>目标</dt><dd>{targetLabels[skill.target]}</dd></div>
      <div><dt>站位</dt><dd>{legalPositions}</dd></div>
      <div><dt>范围</dt><dd>{describeRange(skill)}</dd></div>
      <div className="ability-fact-wide"><dt>索敌</dt><dd>{describeRule(skill)}</dd></div>
      {hpCost && <div className="ability-fact-wide"><dt>生命消耗</dt><dd>
        施放时扣除当前生命的 {displayRatio(hpCost.fraction)}，最低扣至 {displayNumber(hpCost.minHp)} 点。消耗绕过护盾，命中前结算。
      </dd></div>}
      {skill.autoNeedsInterception && <div className="ability-fact-wide"><dt>自动施放</dt><dd>相邻路有存活友军，且存活敌人拥有可截击技能时，能量足够就架枪。</dd></div>}
      {skill.spendStatus && <div className="ability-fact-wide"><dt>{statusName(skill.spendStatus)}</dt><dd>成功施放时消耗全部层数，零层也可施放</dd></div>}
      {skill.conditions?.length ? <div className="ability-fact-wide"><dt>施放条件</dt><dd>{skill.conditions.map(describeCondition).join('、')}</dd></div> : null}
    </dl>
    <ul className="ability-effect-list">
      {skill.effects.map((effect, index) => <li key={index}>{describeEffect(effect, true, skill.spendStatus)}</li>)}
      {skill.selfEffects?.map((effect, index) => <li key={`self-${index}`}>自身{describeEffect(effect, true, skill.spendStatus)}</li>)}
    </ul>
  </>
}

function PassiveDetail({ passive, skillLines }: { passive: PassiveDefinition; skillLines?: Record<string, string> }) {
  const lowHp = passive.rules?.lowHpDirectDamage
  const lowHpSupport = passive.rules?.lowHpSupport
  const clearLane = passive.rules?.clearLaneDamage
  const focusMark = passive.rules?.focusMark
  const arcaneCharges = passive.rules?.arcaneCharges
  const bridgeGuard = passive.rules?.bridgeGuard
  const chargeStatus = arcaneCharges && statuses[arcaneCharges.status]
  const followUp = focusMark ? skills[focusMark.followUp] : undefined
  const followUpLine = followUp && skillLines?.[followUp.id]
  return <>
    <p className="ability-detail-description">{passive.description}</p>
    {(passive.modifiers || passive.reactions || lowHp || lowHpSupport || clearLane || focusMark || arcaneCharges || bridgeGuard) && <ul className="ability-effect-list">
      {lowHp && <li>自身生命不高于 {displayRatio(lowHp.hpAtMost)} 时，普攻和主动技能的直接伤害增幅提高 {displayNumber(lowHp.bonus * 100)} 个百分点。</li>}
      {lowHpSupport && <li>生命不高于 {displayRatio(lowHpSupport.hpAtMost)} 的目标获得{lowHpSupport.skills.map(id => `「${skills[id]?.name ?? id}」`).join('或')}提供的治疗或护盾时，效果量提高 {displayRatio(lowHpSupport.bonus)}。</li>}
      {clearLane && <li>位于中后排且同路前方没有存活友军时，普攻与主动技能的直接伤害增幅提高 {displayNumber(clearLane.bonus * 100)} 个百分点。</li>}
      {arcaneCharges && chargeStatus && <>
        <li>自身普攻每累计 {arcaneCharges.attacksPerCharge} 次有效命中，积攒 1 层{chargeStatus.name}。每次普攻动作最多计一次。</li>
        <li>其他上阵队友的主动技能首次以直接魔法伤害有效命中时，再积攒 1 层。命中护盾或击杀目标也计入。</li>
        <li>最多积攒 {chargeStatus.maxStacks ?? 1} 层，满层时新增层数舍弃。</li>
      </>}
      {bridgeGuard && <>
        <li>前排每次首次承受敌方主动技能有效直接伤害时获得 1 层{statusName(bridgeGuard.posture)}，最多 {statuses[bridgeGuard.posture]?.maxStacks ?? 1} 层。</li>
        <li>架枪截下首击时，若已有{statusName(bridgeGuard.posture)}则先消耗 1 层，使该段伤害额外降低 {displayRatio(bridgeGuard.reduction)}。</li>
      </>}
      {focusMark && followUp && <li>哨标持续 {displayNumber(focusMark.duration)} 秒。{focusMark.requiredAllies} 名不同队友回应后，消耗哨标并立即补射「{followUp.name}」。{followUp.effects.map(effect => describeEffect(effect)).join('、')}{followUpLine && ` · 「${followUpLine}」`}</li>}
      {passive.modifiers?.map((modifier, index) =>
        <li key={`modifier-${index}`}>{STAT_DEFINITIONS[modifier.stat].label} {modifierValue(modifier)}</li>)}
      {passive.reactions?.map((reaction, index) => {
        const subject = reaction.effects[0]?.type === 'revive' ? ''
          : reaction.target === 'eventTarget' ? '对目标' : reaction.target === 'eventSource' ? '对施法者' : '对自身'
        const trigger = reaction.event === 'death' && reaction.match?.targetTeam === 'ally' ? '队友阵亡'
          : reaction.event === 'skillBefore' && reaction.match?.sourceTeam === 'ally' && reaction.match.targetTeam === 'enemy'
            ? '友方对敌施法前' : triggerLabels[reaction.event]
        return <li key={`reaction-${index}`}>
          {trigger} · {subject}{reaction.effects.map(effect => describeEffect(effect)).join('、')}
          {reaction.limit && ` · 每场限 ${reaction.limit} 次`}
          {reaction.conditions?.length ? ` · 需满足${reaction.conditions.map(describeCondition).join('、')}` : ''}
          {reaction.cooldown ? ` · 触发间隔 ${displayNumber(reaction.cooldown)} 秒` : ''}
        </li>
      })}
    </ul>}
  </>
}
