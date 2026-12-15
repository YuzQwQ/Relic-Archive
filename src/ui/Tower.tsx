import { Check, ChevronRight, Clock3, Crown, LocateFixed, LockKeyhole, Swords, X } from 'lucide-react'
import { useRef } from 'react'
import { campaignStages, getTowerStage, resourceNames, towerStages } from '../content'
import type { TowerStage } from '../content'
import { assetUrl } from '../rendering'
import { isStageUnlocked } from '../systems'
import type { SaveData } from '../systems'
import { EnemyFormationPreview, EnemyPreview, ExpeditionSquad } from './Adventure'
import { duration, resourceIcons } from './shared'
import './tower.css'

const tierSize = 5
const tiers = towerStages.filter(stage => stage.floor % tierSize === 0)
const entrance = campaignStages.find(stage => towerStages[0].requires?.includes(stage.id))!
const ticketCount = (stage: TowerStage) => stage.firstClear.reduce((total, item) =>
  item.type === 'resource' && item.resource === 'tickets' ? total + item.count : total, 0)
const totalTickets = tiers.reduce((sum, stage) => sum + ticketCount(stage), 0)

function FloorRewards({ stage }: { stage: TowerStage }) {
  return <span className="tower-loot">
    {stage.firstClear.map(item => item.type === 'resource' && <span key={item.resource}>
      <img className="pixel" src={assetUrl('hud', resourceIcons[item.resource])} alt="" />
      {resourceNames[item.resource]} × {item.count}
    </span>)}
  </span>
}

export function Tower({ save, selection, select, start, edit, viewRole, adventure }: {
  save: SaveData
  selection?: string
  select: (stageId: string) => void
  start: (stageId: string) => void
  edit: () => void
  viewRole: (id: string) => void
  adventure: (stageId: string) => void
}) {
  const intel = useRef<HTMLDialogElement>(null)
  const rewards = useRef<HTMLDialogElement>(null)
  const frontier = towerStages.find(entry => !save.clears[entry.id])
  const current = frontier ?? towerStages[towerStages.length - 1]
  const stage = (selection && getTowerStage(selection)) || current
  const startIndex = Math.floor((stage.floor - 1) / tierSize) * tierSize
  const steps = towerStages.slice(startIndex, startIndex + tierSize)
  const cleared = !!save.clears[stage.id]
  const opened = isStageUnlocked(save, towerStages[0].id)
  const unlocked = isStageUnlocked(save, stage.id)
  const height = frontier ? frontier.floor - 1 : towerStages.length
  const claimed = tiers.reduce((sum, entry) => sum + (save.clears[entry.id] ? ticketCount(entry) : 0), 0)
  const activeTier = Math.floor(startIndex / tierSize)
  const headToStory = () => adventure(campaignStages.find(entry => !save.clears[entry.id])?.id ?? entrance.id)

  return <div className="tower-page">
    <section className="tower-world" aria-label="回响之塔楼层">
      <img className="tower-panorama pixel" alt="" src={assetUrl('maps', 'tower')} />
      <div className="tower-heading">
        <h1>回响之塔</h1>
        <button type="button" onClick={() => select(current.id)} aria-label={frontier ? `定位第 ${current.floor} 层` : '定位塔顶'}>
          {frontier ? <LocateFixed size={15} /> : <Crown size={16} />}
          {frontier ? `已登 ${height} / ${towerStages.length} 层` : '已登顶'}
        </button>
      </div>
      <div className="tower-tiers" role="group" aria-label="选择塔区">
        {tiers.map((end, index) => {
          const low = end.floor - tierSize + 1
          const done = !!save.clears[end.id]
          const active = opened && !done && current.floor >= low
          const label = `${low}–${end.floor} 层`
          return <button type="button" key={end.id} className="tower-tier" data-active={active} data-cleared={done}
            aria-pressed={activeTier === index} aria-label={`${label} · ${end.name} · ${done ? '已通关' : active ? '挑战中' : '未解锁'}`}
            onClick={() => select(active || index === 0 && !opened ? current.id : end.id)}>
            {done ? <Check size={16} /> : active ? <Swords size={16} /> : <LockKeyhole size={14} />}
            <b>{label}</b><span>{end.name}</span>
          </button>
        })}
      </div>
      <button className="tower-bounty" type="button" aria-label="查看登塔奖励" onClick={() => rewards.current?.showModal()}>
        <img className="pixel" src={assetUrl('hud', 'ticket')} alt="" />
        <span>招募券 <b>{claimed} / {totalTickets}</b></span><ChevronRight size={15} />
      </button>
    </section>

    <article className="quest tower-brief" aria-label="楼层简报">
      <span className="filigree" /><span className="filigree" />
      <div className="tower-steps" role="group" aria-label="选择楼层">
        {steps.map(entry => {
          const done = !!save.clears[entry.id]
          const available = opened && entry.floor <= current.floor
          return <button key={entry.id} type="button" aria-pressed={entry.id === stage.id}
            data-cleared={done} data-locked={!available}
            aria-label={`第 ${entry.floor} 层 · ${entry.name} · ${done ? '已通关' : available ? '可挑战' : '未解锁'}`}
            onClick={() => select(entry.id)}>
            {entry.floor}
            {done ? <Check /> : !available ? <LockKeyhole /> : <Swords />}
          </button>
        })}
      </div>
      <header className="quest-heading" aria-live="polite">
        <h2><span>第 {stage.floor} 层</span>{stage.name}</h2>
        <div className="quest-facts">
          <span>{stage.kind === 'boss' ? '首领' : stage.kind === 'elite' ? '精英' : '普通'}</span>
          <span><Clock3 />限时 {duration(stage.timeLimit * 1000)}</span>
          {cleared && <span className="quest-cleared"><Check />已通关</span>}
        </div>
        <p>{stage.description}</p>
      </header>
      <button className="brief-section" type="button" onClick={() => intel.current?.showModal()} aria-label="查看敌方阵容与站位">
        <span className="brief-title">敌方阵容<small>站位与对策<ChevronRight /></small></span>
        <EnemyPreview stage={stage} />
      </button>
      <button className="brief-section" type="button" onClick={() => rewards.current?.showModal()}>
        <span className="brief-title">首通奖励<small>{cleared ? '已领取' : '奖励一览'}<ChevronRight /></small></span>
        <FloorRewards stage={stage} />
      </button>
      <ExpeditionSquad save={save} edit={edit} viewRole={viewRole} />
      <footer className="quest-action">
        {!unlocked ? <>
          <p><LockKeyhole size={13} />{!opened ? `通关主线 ${entrance.number} 后开启回响之塔` : `通关第 ${stage.floor - 1} 层后解锁`}</p>
          <button type="button" className="challenge" onClick={opened ? () => select(current.id) : headToStory}>
            {opened ? `前往第 ${current.floor} 层` : '前往主线'} <ChevronRight />
          </button>
        </> : <>
          {cleared && <p>再次挑战不再获得奖励</p>}
          <button type="button" className="challenge" onClick={save.formation.length ? () => start(stage.id) : edit}>
            <Swords />{save.formation.length ? cleared ? '再次挑战' : '开始挑战' : '前往编队'}
          </button>
        </>}
      </footer>
    </article>

    <dialog className="quest-dialog" ref={intel} aria-label="楼层敌情"
      onClick={e => { if (e.target === e.currentTarget) intel.current?.close() }}>
      <div>
        <header><h2>第 {stage.floor} 层 · {stage.name}</h2><button aria-label="关闭" onClick={() => intel.current?.close()}><X /></button></header>
        <p>{stage.description}</p>
        <p className="gold">{stage.recommendation}</p>
        <EnemyFormationPreview key={stage.id} stage={stage} />
      </div>
    </dialog>
    <dialog className="quest-dialog" ref={rewards} aria-label="登塔奖励"
      onClick={e => { if (e.target === e.currentTarget) rewards.current?.close() }}>
      <div>
        <header><h2>登塔奖励</h2><button aria-label="关闭" onClick={() => rewards.current?.close()}><X /></button></header>
        <p>每层首通自动发奖，进度永久保留。普通层奖励遗典残页和锻造砂，精英与首领层奖励招募券。</p>
        <p className="gold">已获得招募券 {claimed} / {totalTickets}</p>
        {tiers.map(end => <button type="button" key={end.id} className="tower-reward-row"
          onClick={() => { rewards.current?.close(); select(end.id) }}>
          <span>第 {end.floor} 层 · {end.name}</span>
          <FloorRewards stage={end} />
          {save.clears[end.id] ? <Check size={15} aria-label="已领取" /> : <ChevronRight size={15} />}
        </button>)}
      </div>
    </dialog>
  </div>
}
