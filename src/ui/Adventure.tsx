import { Check, ChevronLeft, ChevronRight, Clock3, Flame, Hammer, LockKeyhole, Map as MapIcon, Plus, ShieldAlert, ShieldCheck, Skull, Swords, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { campaignChapters, characters, enemies, equipmentRarities, equipmentSlots, equipmentTemplates, FORGE_MATERIAL_ID, getGearDropCandidates, getHardChapter, hardChapters, huntingStages, lootTables, resourceNames, sets, skills, stages, weaponTemplates } from '../content'
import type { EquipmentRarity, HuntingStage, LootItem, RarityWeights, StageDefinition } from '../content'
import { STAT_DEFINITIONS } from '../core/attributes'
import { allCells, getCells, sameCell } from '../core/grid'
import { assetUrl } from '../rendering'
import { ADVENTURE_FIRST_CLEAR_XP, getStageEnemyStats, isStageUnlocked, MAX_DEPLOYED } from '../systems'
import type { SaveData } from '../systems'
import { duration, resourceIcons } from './shared'
import { displayNumber, displayRatio } from './Stats'
import { EquipmentQuality } from './EquipmentQuality'
import { HardAtlas, HardRewardBrief, HardRewardDetails } from './HardRewards'
import { SetDropPreview } from './SetDropPreview'
import { WeaponIcon } from './WeaponItems'
import { chapterRoutes, routeSegment } from './chapterRoutes'
import './adventure.css'

type CampaignChapter = (typeof campaignChapters)[number]

const laneLabels = ['上路', '中路', '下路']
const depthLabels = ['前排', '中排', '后排']
const stageTypes = {
  normal: { name: '普通', icon: Swords },
  elite: { name: '精英', icon: ShieldAlert },
  boss: { name: '首领', icon: Skull },
  challenge: { name: '高难', icon: Flame },
} satisfies Record<StageDefinition['kind'], { name: string; icon: typeof Swords }>

function stageTypeName(stage: StageDefinition, chapter: CampaignChapter) {
  if (stage.kind === 'boss') return stage.id === chapter.stages.at(-1)?.id ? '章节首领' : '小首领'
  if (stage.kind === 'normal' && getHardChapter(stage.id)) return '遭遇战'
  return stageTypes[stage.kind].name
}

type ChapterProps = { chapter: CampaignChapter; save: SaveData; selectStage: (id: string) => void; normalStageId?: string }
function ChapterSelector({ chapter, save, selectStage, normalStageId }: ChapterProps) {
  const picker = useRef<HTMLDialogElement>(null)
  const hard = 'counterpart' in chapter
  const chapters: readonly CampaignChapter[] = hard ? hardChapters : campaignChapters
  const current = chapters.indexOf(chapter)
  const count = chapter.stages.filter(stage => save.clears[stage.id]).length
  const open = hardChapters.filter(entry => isStageUnlocked(save, entry.stages[0].id))
  const destination = open.find(entry => entry.counterpart === chapter || entry.id === chapter.id)
    ?? open.find(entry => entry.stages.some(stage => !save.clears[stage.id])) ?? open.at(-1) ?? hardChapters[0]

  function travel(entry: CampaignChapter) {
    picker.current?.close()
    if (entry === chapter) return
    const available = entry.stages.filter(stage => isStageUnlocked(save, stage.id))
    const destination = available.find(stage => !save.clears[stage.id]) ?? available.at(-1) ?? entry.stages[0]
    selectStage(destination.id)
  }

  return <header className="chapter-title">
    <button className="chapter-turn" aria-label="上一章" disabled={!current}
      onClick={() => travel(chapters[current - 1])}><ChevronLeft /></button>
    <div className="chapter-heading">
      <div className="difficulty" role="group" aria-label="主线难度">
        <button type="button" aria-pressed={!hard} onClick={() => hard && selectStage(normalStageId ?? campaignChapters[0].stages[0].id)}>
          <MapIcon />普通
        </button>
        <button type="button" aria-pressed={hard} onClick={() => !hard && travel(destination)}
          title={open.length ? '进入困难主线' : `通关普通 ${destination.gate.number} 解锁，可预览奖励`}>
          {open.length ? <Flame /> : <LockKeyhole />}困难
        </button>
      </div>
      <h1>
        <button className="chapter-name" aria-label={`${hard ? '困难 · ' : ''}${chapter.title} · 切换章节`} onClick={() => picker.current?.showModal()}>
          {chapter.name}
          <span className="chapter-count">{chapter.title.split(' · ')[0]} · <b>{count} / {chapter.stages.length}</b></span>
        </button>
      </h1>
    </div>
    <button className="chapter-turn" aria-label="下一章" disabled={current === chapters.length - 1}
      onClick={() => travel(chapters[current + 1])}><ChevronRight /></button>
    <dialog className="quest-dialog chapter-picker" ref={picker} aria-label="主线章节"
      onClick={event => { if (event.target === event.currentTarget) picker.current?.close() }}>
      <div>
        <header><h2>{hard ? '困难主线' : '普通主线'}</h2><button aria-label="关闭" onClick={() => picker.current?.close()}><X /></button></header>
        {hard && <p>开启普通第四章后开放困难第一章。此后每开启一章普通主线，同步开放下一章困难主线。</p>}
        {chapters.map(entry => {
          const unlocked = isStageUnlocked(save, entry.stages[0].id)
          const route = getHardChapter(entry.stages[0].id)
          return <button key={entry.id} className="chapter-choice" aria-pressed={entry === chapter} onClick={() => travel(entry)}>
            <img loading="lazy" src={assetUrl('maps', entry.id)} alt="" />
            <span>{entry.title}
              {route && <small>{unlocked ? `难度相当于普通${route.counterpart.title}` : `通关普通 ${route.gate.number} 解锁`}</small>}
            </span>
            {unlocked ? <span>{entry.stages.filter(stage => save.clears[stage.id]).length} / {entry.stages.length}</span>
              : <LockKeyhole aria-label="未解锁" size={18} />}
          </button>
        })}
      </div>
    </dialog>
  </header>
}

// The map scales with the viewport while the buttons and their captions have
// minimum sizes. Try the painted route's preferred position, then nearby gaps.
function MapLeader({ sprite, side }: { sprite: string; side: 'above' | 'left' | 'right' }) {
  const portrait = useRef<HTMLImageElement>(null)
  useLayoutEffect(() => {
    const image = portrait.current!
    const pin = image.closest('.chapter-node')!
    const map = image.closest('.chapter-stages')!
    function position() {
      const area = map.getBoundingClientRect()
      const base = pin.getBoundingClientRect()
      const { width, height } = image.getBoundingClientRect()
      const obstacles = Array.from(map.querySelectorAll('.chapter-node, .waypoint-number, .chapter-title, .chapter-hunt'),
        item => item.getBoundingClientRect())
      const center = (base.width - width) / 2
      const left = -width - 6
      const right = base.width + 6
      const level = base.height / 2 - height * .68
      const above = -height - 7
      const below = pin.querySelector('.waypoint-number')!.getBoundingClientRect().bottom - base.top + 5
      const candidates = { above: [center, above], left: [left, level], right: [right, level] }
      const places = [candidates[side], candidates.above, candidates.left, candidates.right,
        [left, above], [right, above], [left, base.height / 2], [right, base.height / 2],
        [center, below], [left + 3, level], [right - 3, level]]
      const place = places.find(([dx, dy]) => {
        const x = base.x + dx
        const y = base.y + dy
        return x >= area.left && x + width < area.right && y >= area.top && y + height < area.bottom &&
          obstacles.every(rect => x + width + 2 <= rect.left || x >= rect.right + 2 || y + height + 2 <= rect.top || y >= rect.bottom + 2)
      })
      image.style.visibility = place ? 'visible' : 'hidden'
      if (place) image.style.transform = `translate(${place[0]}px, ${place[1]}px)`
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(map)
    observer.observe(image)
    return () => observer.disconnect()
  }, [side])
  return <img ref={portrait} className="character-sprite map-leader" src={assetUrl('characters', sprite)} alt="" />
}

function ChapterRoute({ chapter, save, stageId, selectStage, openHunt, normalStageId }: ChapterProps & { stageId: string; openHunt: (hunt: HuntingStage) => void }) {
  const hard = getHardChapter(stageId)
  const waypoints = chapterRoutes[chapter.id]
  const leader = save.formation[0] && characters[save.formation[0].characterId]
  const hunts = huntingStages.filter(entry => entry.chapterId === chapter.id)
  const hunt = hunts.find(entry => isStageUnlocked(save, entry.id) && !save.clears[entry.id]) ?? hunts[0]
  const gate = hunt?.requires?.find(id => !save.clears[id] || !isStageUnlocked(save, id))
  return <div className="chapter-stages" role="group" aria-label={`${chapter.name}关卡`}>
    <img key={chapter.id} className="chapter-map" src={assetUrl('maps', chapter.id)} alt="" draggable={false} />
    <ChapterSelector chapter={chapter} save={save} selectStage={selectStage} normalStageId={normalStageId} />
    <div className="will-o-wisps" aria-hidden="true">
      {Array.from({ length: 20 }, (_, i) =>
        <i key={i} style={{ left: `${(i * 47) % 100}%`, top: `${(i * 31) % 94}%`, animationDelay: `-${i * .7}s` }} />)}
    </div>
    <svg className="chapter-trail" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
      {chapter.stages.slice(1).map((stage, index) => {
        const path = routeSegment(waypoints[index], waypoints[index + 1])
        return <g key={stage.id} data-open={isStageUnlocked(save, stage.id)}>
          <path d={path} /><path d={path} />
        </g>
      })}
    </svg>
    {chapter.stages.map((stage, index) => {
      const unlocked = isStageUnlocked(save, stage.id)
      const cleared = unlocked && !!save.clears[stage.id]
      const chosen = stage.id === stageId
      const Icon = cleared ? Check : stage.kind === 'normal' ? (unlocked ? Swords : LockKeyhole) : stageTypes[stage.kind].icon
      const status = cleared ? '已通关' : unlocked ? '可挑战' : '未解锁'
      const label = `${stage.number} ${stage.name} · ${stageTypeName(stage, chapter)} · ${status}`
      const [x, y, side = 'above'] = waypoints[index]
      return <button key={stage.id} type="button" className="chapter-node" aria-pressed={chosen}
        aria-label={label} title={label} data-stop={index + 1} data-stage-id={stage.id} data-kind={stage.kind}
        style={{ left: `${x}%`, top: `${y}%` }}
        data-state={cleared ? 'cleared' : unlocked ? 'open' : 'locked'} onClick={() => selectStage(stage.id)}>
        {chosen && (unlocked && leader ? <MapLeader sprite={leader.sprite} side={side} /> : <span className="map-cursor" />)}
        <span className="waypoint-seal"><Icon strokeWidth={2.6} /></span>
        <span className="waypoint-number">{hard ? `${chapter.number}-${index + 1}` : stage.number}</span>
      </button>
    })}
    {hard ? <HardAtlas chapter={hard} save={save} selectStage={selectStage} /> : hunt && <button type="button" className="chapter-hunt" onClick={() => openHunt(hunt)}>
      <img className="pixel" src={assetUrl('hud', 'hunting')} alt="" />
      <span>本章狩猎<small>{save.pendingHuntReward ? '有奖励待领取' : gate ? `通关 ${stages[gate].number} 解锁` : hunt.name}</small></span>
      {gate && !save.pendingHuntReward ? <LockKeyhole size={14} /> : <ChevronRight size={16} />}
    </button>}
  </div>
}

export function EnemyFormationPreview({ stage }: { stage: StageDefinition }) {
  const [selected, select] = useState(0)
  const formation = stage.enemies.map(placement => {
    const enemy = enemies[placement.enemyId]
    const cells = getCells(placement, enemy.footprint)
    const lanes = [...new Set(cells.map(cell => laneLabels[cell.lane]))].join('、')
    const depths = [...new Set(cells.map(cell => depthLabels[cell.depth]))].join('、')
    return { placement, enemy, cells, coverage: `${lanes} · ${depths} · 占 ${cells.length} 格` }
  })
  const focused = formation[selected]
  const focusedStats = focused && getStageEnemyStats(focused.enemy, focused.placement)
  const interceptableSkills = focused && [...new Set([
    ...(focused.enemy.skills ?? []), ...(focused.enemy.triggers?.map(trigger => trigger.skill) ?? []),
  ])].map(id => skills[id]).filter(skill => skill?.interceptable)

  return <section className="stage-enemy-preview" aria-label="敌方阵容">
    <h3>敌方阵容</h3>
    <div className="enemy-preview-board" role="group" aria-label="敌方站位，前排在左">
      {depthLabels.map((depth, index) =>
        <span key={depth} className="enemy-preview-axis" style={{ gridColumn: index + 2, gridRow: 1 }}>{depth}</span>)}
      {laneLabels.map((lane, index) =>
        <span key={lane} className="enemy-preview-axis" style={{ gridColumn: 1, gridRow: index + 2 }}>{lane}</span>)}
      {allCells().map(cell => {
        const occupied = formation.some(({ cells }) => cells.some(position => sameCell(cell, position)))
        return <span key={`${cell.lane}-${cell.depth}`} className="enemy-preview-cell" aria-hidden="true"
          style={{ gridColumn: cell.depth + 2, gridRow: cell.lane + 2 }}>{occupied ? '' : '–'}</span>
      })}
      {formation.map(({ placement, enemy, cells, coverage }, index) => {
        const sprite = enemy.sprite.startsWith('bosses/')
          ? assetUrl('bosses', enemy.sprite.slice(7))
          : assetUrl('enemies', enemy.sprite)
        return <button key={`${placement.lane}-${placement.depth}`} type="button" className="enemy-preview-pawn"
          aria-label={`${enemy.name} · ${coverage}`} aria-pressed={selected === index} title={`${enemy.name} · ${coverage}`}
          data-large={cells.length > 1} onClick={() => select(index)}
          style={{ gridColumn: `${placement.depth + 2} / span ${enemy.footprint?.depths ?? 1}`, gridRow: `${placement.lane + 2} / span ${enemy.footprint?.lanes ?? 1}` }}>
          <img src={sprite} alt="" className="pixel" />
          <span>{enemy.name}</span>
        </button>
      })}
    </div>
    {focused && focusedStats && <div className="enemy-preview-detail" aria-live="polite">
      <p><strong>{focused.enemy.name}</strong> · {focused.coverage}</p>
      <dl className="enemy-preview-stats">
        <div><dt>生命</dt><dd>{displayNumber(focusedStats.maxHp)}</dd></div>
        <div><dt>攻击</dt><dd>{displayNumber(focusedStats.attack)}</dd></div>
        <div><dt>物防</dt><dd>{displayNumber(focusedStats.defense)}</dd></div>
        <div><dt>魔抗</dt><dd>{displayNumber(focusedStats.resistance ?? 0)}</dd></div>
      </dl>
      {focused.enemy.description && <p className="enemy-preview-behavior">{focused.enemy.description}</p>}
      {interceptableSkills?.map(skill => <p key={skill.id} className="inline enemy-preview-behavior">
        <span>{skill.name}</span><span className="chip gold">可截击</span>
      </p>)}
    </div>}
  </section>
}

function lootLabel(item: LootItem, showDetails = true) {
  const count = item.count ?? 1
  if (item.type === 'resource') return count > 1 ? `${resourceNames[item.resource]} × ${count}` : resourceNames[item.resource]
  const name = item.type === 'equipment' ? equipmentTemplates[item.template].name
    : `${count} 件${item.slot ? '' : '随机'}${sets[item.set].name}${equipmentSlots.find(slot => slot.id === item.slot)?.name ?? '装备'}`
  const quantity = item.type === 'equipment' && count > 1 ? ` × ${count}` : ''
  return [name + quantity,
    showDetails && item.rarity && equipmentRarities[item.rarity].name,
    showDetails && item.mainStat && STAT_DEFINITIONS[item.mainStat].label,
    showDetails && item.type === 'set' && item.preferMissing && '优先未持有部位',
  ].filter(Boolean).join(' · ')
}

function gearFromDrops(drops: LootItem[], weights?: RarityWeights) {
  return drops.flatMap(drop => drop.type === 'resource' ? [] : getGearDropCandidates(drop, weights))
}

function FirstClearRewards({ stage, cleared }: { stage: StageDefinition; cleared: boolean }) {
  const rewards = stage.firstClear.filter(item => item.type !== 'resource' || item.resource !== FORGE_MATERIAL_ID)
  if (!rewards.length) return null
  return <>
    <div className="stage-reward-header">
      <h4>首次通关</h4>
      {cleared && <span className="muted">已通关</span>}
    </div>
    <ul className="stage-first-clear">
      {rewards.map((item, index) => <li key={index} data-rarity={item.type !== 'resource' ? item.rarity : undefined}>
        {item.type === 'equipment' && <img src={assetUrl('equipment', equipmentTemplates[item.template].icon)} className="pixel" alt="" />}
        <div>
          <span className="equipment-name">{lootLabel(item, false)}</span>
          {item.type !== 'resource' && (item.rarity || item.mainStat) && <div className="stage-first-clear-details">
            {item.rarity && <EquipmentQuality rarity={item.rarity} />}
            {item.mainStat && <small>{STAT_DEFINITIONS[item.mainStat].label}</small>}
          </div>}
        </div>
      </li>)}
    </ul>
  </>
}

function BonusDropPreview({ stage, save }: { stage: StageDefinition; save: SaveData }) {
  const [preview, setPreview] = useState<string>()
  const pool = lootTables[stage.lootTable].bonusWeighted
  if (!pool) return null
  const totalWeight = pool.entries.reduce((sum, entry) => sum + entry.weight, 0)
  const when = pool.repeatOnly || stage.repeatLootOnly ? '每次回刷' : '每次通关'
  const choices = pool.entries.flatMap(({ item, weight }) => {
    if (item.type !== 'set' || !item.rarity || item.slot || !item.preferMissing) return []
    const head = getGearDropCandidates(item).find(({ template }) => template.slot === 'head')
    return [{ id: item.set, rarity: item.rarity, icon: head?.template.icon ?? 'head', weight }]
  })
  if (!choices.length || choices.length !== pool.entries.length) {
    return <ul className="stage-repeat-drops" aria-label="额外装备掉落">
      <li><strong>{when}额外必得 {pool.draws} 件</strong></li>
      {pool.entries.map(({ item, weight }, index) => <li key={index}>{lootLabel(item)} · {displayRatio(weight / totalWeight)}</li>)}
    </ul>
  }
  const selected = choices.find(choice => choice.id === preview) ?? choices.reduce((a, b) => a.weight >= b.weight ? a : b)
  return <section className="armor-pool" aria-label="额外装备掉落">
    <div className="stage-reward-header">
      <h4>{when}额外必得 {pool.draws} 件</h4>
      <span>单件概率 · 点选预览</span>
    </div>
    <div className="armor-choices" role="group" aria-label="预览套装效果">
      {choices.map(({ id, weight, icon, rarity }) =>
        <button type="button" key={id} aria-pressed={selected.id === id} data-rarity={rarity} onClick={() => setPreview(id)}>
          <img className="pixel" src={assetUrl('equipment', icon)} alt="" width="32" height="32" />
          <span>{sets[id].name}</span>
          <b>{displayRatio(weight / totalWeight)}</b>
        </button>)}
    </div>
    <SetDropPreview setId={selected.id} rarity={selected.rarity} save={save} />
  </section>
}

function StageRewards({ stage, cleared, save }: { stage: StageDefinition; cleared: boolean; save: SaveData }) {
  const table = lootTables[stage.lootTable]
  const chances = (table.chances ?? []).filter(drop => drop.chance > 0)
  const weighted = (table.weighted?.entries ?? []).filter(drop => drop.weight > 0).map(drop => drop.item)
  const bonus = table.bonusWeighted
  const repeatGuaranteed = table.fixed ?? []
  const repeat = [...repeatGuaranteed, ...chances.map(drop => drop.item), ...weighted, ...(bonus?.entries.map(drop => drop.item) ?? [])]
  const bonusDropLine = bonus && <BonusDropPreview key={stage.id} stage={stage} save={save} />
  const repeatGear = gearFromDrops(repeat, table.rarityWeights)
  const rarityIds = new Set(repeatGear.flatMap(choice => choice.rarities.map(option => option.rarity)))
  const repeatRarities = (Object.keys(equipmentRarities) as EquipmentRarity[]).filter(id => rarityIds.has(id))
  const qualityLine = repeatRarities.length > 0 && <div className="stage-drop-qualities" aria-label="常规掉落品质">
    <span>常规品质</span>
    {repeatRarities.map(rarity => <EquipmentQuality key={rarity} rarity={rarity} />)}
  </div>
  const firstClearDust = cleared ? 0 : stage.firstClear.reduce((total, item) =>
    item.type === 'resource' && item.resource === FORGE_MATERIAL_ID ? total + item.count : total, 0)
  const forgeDust = stage.forgeDust > 0 && <p className="stage-reward-line">
    <Hammer size={13} aria-hidden="true" />
    <span>每次胜利获得{resourceNames[FORGE_MATERIAL_ID]} × {stage.forgeDust}
      {firstClearDust > 0 && <span className="gold"> · 首通额外 +{firstClearDust}</span>}
    </span>
  </p>
  const firstClearExperience = !cleared && <p className="stage-reward-line">
    <ShieldCheck size={13} aria-hidden="true" /><span>首通获得冒险团经验 +{ADVENTURE_FIRST_CLEAR_XP}</span>
  </p>
  const weaponDrops = stage.weaponDrops?.length ? <>
    <div className="stage-reward-header"><h4>每次胜利获得武器</h4></div>
    <ul className="stage-first-clear" aria-label="每次胜利必得武器">
      {stage.weaponDrops.map((templateId, index) => {
        const weapon = weaponTemplates[templateId]
        return <li key={index} data-rarity={weapon.rarity}>
          <WeaponIcon type={weapon.weaponType} icon={weapon.icon} size={26} />
          <div><span className="equipment-name">{weapon.name}</span>
            <div className="stage-first-clear-details"><EquipmentQuality rarity={weapon.rarity} /></div>
          </div>
        </li>
      })}
    </ul>
  </> : null

  if (getHardChapter(stage.id)) {
    return <section className="stage-drops" aria-label="困难关卡奖励">
      {forgeDust}
      <FirstClearRewards stage={stage} cleared={cleared} />
      <HardRewardDetails stage={stage} save={save} />
    </section>
  }

  if (stage.repeatLootOnly) {
    const repeatEquipment = [...new Map(repeatGear.map(({ template }) => [template.id, template])).values()]
    return <section className="stage-drops" aria-label="关卡奖励">
      <h3>关卡奖励</h3>
      {forgeDust}
      {firstClearExperience}
      {weaponDrops}
      <FirstClearRewards stage={stage} cleared={cleared} />
      <div className="stage-reward-header"><h4>重复通关</h4></div>
      <ul className="stage-repeat-drops">
        {repeatGuaranteed.length > 0 && <li><strong>必得</strong> {repeatGuaranteed.map(item => lootLabel(item)).join('、')}</li>}
        {chances.map(({ chance, item }, index) => <li key={index}>
          <strong>{displayRatio(chance)}</strong> 概率额外掉落 {lootLabel(item)}
        </li>)}
        {table.weighted && weighted.length > 0 && <li><strong>随机抽取 {table.weighted.draws} 次</strong> {weighted.map(item => lootLabel(item)).join('、')}</li>}
      </ul>
      {bonusDropLine}
      {qualityLine}
      <div className="drop-row stage-repeat-pool" aria-label="重复通关装备池">
        {repeatEquipment.map(template => <span key={template.id} className="drop-icon" title={template.name}>
          <img src={assetUrl('equipment', template.icon)} className="pixel" alt={template.name} />
        </span>)}
      </div>
    </section>
  }

  const possibleGear = cleared ? repeatGear : [...repeatGear, ...gearFromDrops(stage.firstClear, table.rarityWeights)]
  const dropSlots = equipmentSlots.filter(slot => possibleGear.some(({ template }) => template.slot === slot.id))

  return <section className="stage-drops" aria-label="可能掉落">
    <h3>可能掉落</h3>
    {forgeDust}
    {firstClearExperience}
    {weaponDrops}
    {qualityLine}
    <ul className="stage-repeat-drops">
      {repeatGuaranteed.length > 0 && <li><strong>每次必得</strong> {repeatGuaranteed.map(item => lootLabel(item)).join('、')}</li>}
      {table.weighted && weighted.length > 0 && <li><strong>随机抽取 {table.weighted.draws} 次</strong> {weighted.map(item => lootLabel(item, false)).join('、')}</li>}
      {chances.map(({ chance, item }, index) => <li key={index}>
        <strong>{displayRatio(chance)}</strong> 概率额外掉落 {lootLabel(item)}
      </li>)}
    </ul>
    {bonusDropLine}
    {(stage.kind === 'boss' || !cleared) && <FirstClearRewards stage={stage} cleared={cleared} />}
    <div className="drop-row">
      {dropSlots.map(slot => <span key={slot.id} className="drop-icon" title={slot.name} aria-label={slot.name}>
        <img src={assetUrl('equipment', slot.icon)} className="pixel" alt={slot.name} />
      </span>)}
    </div>
  </section>
}

function RewardPreview({ stage, cleared }: { stage: StageDefinition; cleared: boolean }) {
  const table = lootTables[stage.lootTable]
  const items: LootItem[] = cleared ? [
    { type: 'resource', resource: FORGE_MATERIAL_ID, count: stage.forgeDust },
    ...(table.fixed ?? []),
  ] : [...stage.firstClear]
  const preview = items.map(item => {
    const icon = item.type === 'resource' ? assetUrl('hud', resourceIcons[item.resource] ?? 'recruitment')
      : item.type === 'set' ? assetUrl('hud', 'inventory') : assetUrl('equipment', equipmentTemplates[item.template].icon)
    return { icon, name: lootLabel(item), count: item.count, rarity: item.type === 'resource' ? undefined : item.rarity }
  })
  if (cleared) {
    // One icon per guaranteed draw pool. The entries are alternatives, not individual rewards.
    for (const pool of [table.weighted, table.bonusWeighted]) {
      if (!pool?.draws) continue
      const choices = pool.entries.filter(entry => entry.weight > 0).map(entry => entry.item)
      const possible = new Set(gearFromDrops(choices, table.rarityWeights).flatMap(drop => drop.rarities.map(item => item.rarity)))
      preview.push({
        icon: assetUrl('hud', 'inventory'), count: pool.draws,
        name: `随机抽取 ${pool.draws} 次 · ${choices.map(item => lootLabel(item, false)).join('、')}`,
        rarity: possible.size === 1 ? [...possible][0] : undefined,
      })
    }
    for (const id of stage.weaponDrops ?? []) {
      const weapon = weaponTemplates[id]
      preview.push({ icon: assetUrl('equipment', weapon.icon), name: weapon.name, count: 1, rarity: weapon.rarity })
    }
  }
  return <span className="brief-items">
    {preview.slice(0, 5).map(({ icon, name, count, rarity }, index) =>
      <span className="loot-slot" key={index} title={name} data-rarity={rarity}>
        <img src={icon} className="pixel" alt={name} />
        {count && count > 1 ? <b>×{count}</b> : null}
      </span>)}
    {preview.length > 5 && <small>+{preview.length - 5}</small>}
  </span>
}

export function EnemyPreview({ stage }: { stage: StageDefinition }) {
  const ids = stage.enemies.map(entry => entry.enemyId)
  return <span className="brief-items">
    {[...new Set(ids)].map(id => {
      const { name, sprite } = enemies[id]
      const count = ids.filter(entry => entry === id).length
      const image = sprite.startsWith('bosses/') ? assetUrl('bosses', sprite.slice(7)) : assetUrl('enemies', sprite)
      return <span className="enemy-slot" key={id} title={name}>
        <img src={image} alt={name} className="pixel" />
        {count > 1 && <b>×{count}</b>}
      </span>
    })}
  </span>
}

export function ExpeditionSquad({ save, edit, viewRole }: {
  save: SaveData
  edit: () => void
  viewRole: (id: string) => void
}) {
  return <section className="brief-section squad">
    <button className="brief-title" onClick={edit}>
      出战队伍 <span>{save.formation.length}/{MAX_DEPLOYED}</span><small>编辑编队<ChevronRight /></small>
    </button>
    <div className="squad-line">
      {save.formation.map(({ characterId }) => {
        const role = characters[characterId]
        const label = `${role.name} · ${role.rarity} · ${role.role}`
        return <button key={role.id} title={label} aria-label={label} data-rank={role.rarity} onClick={() => viewRole(role.id)}>
          <img className="character-sprite" src={assetUrl('characters', role.sprite)} alt="" />
        </button>
      })}
      {Array.from({ length: MAX_DEPLOYED - save.formation.length }, (_, i) =>
        <button key={i} className="empty-slot" onClick={edit} aria-label="部署角色"><Plus /></button>)}
    </div>
  </section>
}

export function Adventure({ save, stageId, normalStageId, selectStage, start, edit, viewRole, openHunt }: {
  save: SaveData
  stageId: string
  normalStageId?: string
  selectStage: (id: string) => void
  start: () => void
  edit: () => void
  viewRole: (id: string) => void
  openHunt: (hunt: HuntingStage) => void
}) {
  const stage = stages[stageId]
  const hard = getHardChapter(stageId)
  const chapter = hard ?? campaignChapters.find(entry => entry.stages.some(entryStage => entryStage.id === stage.id)) ?? campaignChapters[0]
  const unlocked = isStageUnlocked(save, stage.id)
  const StageIcon = stageTypes[stage.kind].icon
  const previous = stage.requires?.length ? stages[stage.requires[0]] : undefined
  const first = chapter.stages[0]
  const chapterPredecessor = first.requires?.[0]
  const chapterGate = chapterPredecessor && chapterPredecessor !== previous?.id && !isStageUnlocked(save, first.id)
    ? stages[chapterPredecessor] : undefined

  const cleared = !!save.clears[stageId]
  const info = useRef<HTMLDialogElement>(null)
  const [detail, setDetail] = useState<'enemies' | 'rewards'>('enemies')
  function inspect(section: typeof detail) {
    setDetail(section)
    info.current?.showModal()
  }

  return <div className="expedition" data-difficulty={hard ? 'hard' : 'normal'}>
    <section className="world" aria-label="主线冒险" data-chapter={chapter.id}>
      <img className="chapter-backdrop" src={assetUrl('maps', chapter.id)} alt="" draggable={false} />
      <ChapterRoute chapter={chapter} save={save} stageId={stageId} normalStageId={normalStageId} selectStage={selectStage} openHunt={openHunt} />
    </section>
    <article className="quest" aria-label={`${stage.number} ${stage.name}`}>
      <i className="filigree" aria-hidden="true" /><i className="filigree" aria-hidden="true" />
      <div key={stage.id} className="quest-brief">
        <header className="quest-heading" aria-live="polite">
          <span className="gilded-label">{stage.number}</span>
          <h2>{stage.name}</h2>
          <div className="quest-facts">
            <span><StageIcon />{stageTypeName(stage, chapter)}</span>
            <span><Clock3 />限时 {duration(stage.timeLimit * 1000)}</span>
            {cleared && <span className="quest-cleared"><Check />已通关</span>}
          </div>
          <p>{stage.description}</p>
        </header>
        <button className="brief-section" onClick={() => inspect('enemies')} aria-label="查看敌方阵容与站位">
          <span className="brief-title">敌方阵容<small>站位详情<ChevronRight /></small></span>
          <EnemyPreview stage={stage} />
        </button>
        <button className="brief-section" onClick={() => inspect('rewards')} aria-label="查看关卡奖励">
          <span className="brief-title">{hard ? '史诗掉落' : cleared ? '通关必得' : '首通奖励'}<small>全部掉落<ChevronRight /></small></span>
          {hard ? <HardRewardBrief stage={stage} cleared={cleared} /> : <RewardPreview stage={stage} cleared={cleared} />}
        </button>
      </div>
      <ExpeditionSquad save={save} edit={edit} viewRole={viewRole} />
      <footer className="quest-action">
        {!unlocked && previous && <p>{hard && !isStageUnlocked(save, first.id)
          ? `通关普通 ${hard.gate.number} 后解锁本章`
          : `通关 ${chapterGate ? `${chapterGate.number} 和 ${previous.number}` : `${previous.number} ${previous.name}`} 后解锁`}</p>}
        <button className="challenge" onClick={save.formation.length ? start : edit} disabled={!unlocked}>
          {unlocked ? <Swords /> : <LockKeyhole />}
          {!unlocked ? '尚未解锁' : save.formation.length ? '开始挑战' : '前往编队'}
        </button>
      </footer>
    </article>
    <dialog ref={info} className="quest-dialog" aria-label={`${stage.name} · 关卡详情`}
      onClick={event => { if (event.target === event.currentTarget) info.current?.close() }}>
      <div>
        <header><h2>{stage.number} · {stage.name}</h2><button aria-label="关闭" onClick={() => info.current?.close()}><X /></button></header>
        <div className="quest-tabs">
          <button aria-pressed={detail === 'enemies'} onClick={() => setDetail('enemies')}>敌方阵容</button>
          <button aria-pressed={detail === 'rewards'} onClick={() => setDetail('rewards')}>关卡奖励</button>
        </div>
        {detail === 'enemies' ? <>
          {stage.id === first.id && chapter.intro && <p>{chapter.intro}</p>}
          <p>{stage.description}</p>
          {stage.recommendation && <p className="gold">{stage.recommendation}</p>}
          <EnemyFormationPreview key={stage.id} stage={stage} />
        </> : <StageRewards stage={stage} cleared={cleared} save={save} />}
      </div>
    </dialog>
  </div>
}
