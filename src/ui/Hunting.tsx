import { Check, ChevronDown, Clock3, Crosshair, Gift, Grid2X2, Hammer, LockKeyhole, ShieldAlert, Swords, UsersRound } from 'lucide-react'
import { useState } from 'react'
import {
  campaignChapters, enemies, equipmentRarities, FORGE_MATERIAL_ID,
  getHuntStage, huntingStages, huntSetRewards, resourceNames, sets, stages,
} from '../content'
import type { HuntingStage, HuntSetId, StageDefinition } from '../content'
import { getCells } from '../core/grid'
import { assetUrl } from '../rendering'
import { isStageUnlocked, MAX_DEPLOYED } from '../systems'
import type { SaveData } from '../systems'
import { SetDropPreview } from './SetDropPreview'
import { duration, PageHeading, SectionHeading } from './shared'
import './hunting.css'

export type HuntSelection = { stageId: string; setId: HuntSetId }

const laneNames = ['上路', '中路', '下路']
const depthNames = ['前排', '中排', '后排']
const chapterTitles = new Map(campaignChapters.map(chapter => [chapter.id, chapter.title]))

export function selectHuntStage(stage: HuntingStage, preferred?: HuntSetId): HuntSelection {
  return { stageId: stage.id, setId: preferred && stage.rewardSets.includes(preferred) ? preferred : stage.rewardSets[0] }
}

function defaultHunt(save: SaveData) {
  const unlocked = huntingStages.filter(hunt => isStageUnlocked(save, hunt.id))
  return unlocked.find(hunt => hunt.chapterId === unlocked.at(-1)?.chapterId) ?? huntingStages[0]
}

function huntBoss(stage: HuntingStage) {
  return stage.enemies.map(entry => enemies[entry.enemyId]).find(enemy => enemy.sprite.startsWith('bosses/'))
}

function enemyPortrait(sprite: string) {
  return sprite.startsWith('bosses/') ? assetUrl('bosses', sprite.slice(7)) : assetUrl('enemies', sprite)
}

function HuntTactics({ stage }: { stage: HuntingStage }) {
  const [expanded, setExpanded] = useState(false)
  return <>
    <button type="button" className="hunt-tactics-toggle" aria-expanded={expanded} aria-controls="hunt-tactics"
      onClick={() => setExpanded(!expanded)}>
      <ShieldAlert size={16} aria-hidden="true" />{stage.tactic}
      <span>敌情</span><ChevronDown size={15} aria-hidden="true" />
    </button>
    <div id="hunt-tactics">
      {stage.recommendation && <p className="hunt-strategy">
        <ShieldAlert size={16} aria-hidden="true" /><span><strong>{stage.tactic}</strong>{stage.recommendation}</span>
      </p>}
      <HuntEnemies stage={stage} />
    </div>
  </>
}

function HuntEnemies({ stage }: { stage: StageDefinition }) {
  return <section className="hunt-enemies" aria-label="敌方阵容">
    <h3>敌方阵容</h3>
    <ul>
      {stage.enemies.map(placement => {
        const enemy = enemies[placement.enemyId]
        const footprint = getCells(placement, enemy.footprint)
        const lanes = [...new Set(footprint.map(cell => laneNames[cell.lane]))].join('、')
        const depths = [...new Set(footprint.map(cell => depthNames[cell.depth]))].join('、')
        return <li key={`${placement.lane}-${placement.depth}`}>
          <img className="pixel" src={enemyPortrait(enemy.sprite)} alt="" width="34" height="34" />
          <div>
            <p><strong>{enemy.name}</strong> <small>{lanes} · {depths}</small></p>
            {enemy.description && <p className="hunt-enemy-note">{enemy.description}</p>}
          </div>
        </li>
      })}
    </ul>
  </section>
}

export function Hunting({ save, selection: chosen, onSelect, start, edit, claim }: {
  save: SaveData
  selection?: HuntSelection
  onSelect: (selection: HuntSelection) => void
  start: (stageId: string, setId: HuntSetId) => void
  edit: () => void
  claim?: (setId: HuntSetId) => void
}) {
  const pending = save.pendingHuntReward
  const stageId = pending?.stageId ?? chosen?.stageId
  const stage = (stageId && getHuntStage(stageId)) || defaultHunt(save)
  const selection = selectHuntStage(stage, chosen?.stageId === stage.id ? chosen.setId : pending?.setId)
  const unlocked = isStageUnlocked(save, stage.id)
  const requirement = stage.requires?.map(id => stages[id]).find(entry => !save.clears[entry.id] || !isStageUnlocked(save, entry.id))
  const hasTeam = save.formation.length > 0
  const rarity = huntSetRewards[selection.setId]
  const clears = save.clears[stage.id] ?? 0
  const quarry = huntBoss(stage)

  return <div className="hunt-board" data-chapter={stage.chapterId}>
    <PageHeading title="深层狩猎"
      action={<button className="btn" type="button" onClick={edit}><Grid2X2 size={16} /> 编辑编队</button>} />

    <div className="hunt-options" role="group" aria-label="选择狩猎关卡">
      {huntingStages.map(entry => {
        const open = isStageUnlocked(save, entry.id)
        const boss = huntBoss(entry)
        const cleared = Boolean(save.clears[entry.id])
        return <button key={entry.id} type="button" className="hunt-option" aria-pressed={entry.id === stage.id} disabled={Boolean(pending)}
          title={entry.tactic} data-locked={!open}
          onClick={() => onSelect(selectHuntStage(entry, selection.setId))}>
          <img className="hunt-option-map" src={assetUrl('maps', entry.chapterId)} alt="" />
          <span className="hunt-option-icon" aria-hidden="true">
            {boss ? <img className="pixel" src={enemyPortrait(boss.sprite)} alt="" /> : <Crosshair size={22} />}
          </span>
          <span className="hunt-option-label"><small>{chapterTitles.get(entry.chapterId)}</small><strong>{entry.name}</strong></span>
          {!open ? <LockKeyhole size={14} aria-label="未解锁" /> : cleared ? <Check size={16} aria-label="已通关" /> : null}
        </button>
      })}
    </div>

    <div className="hunt-layout">
      <article className="panel hero hunt-encounter">
        <div className="hero-landscape hunt-landscape">
          <img className="hero-art" src={assetUrl('maps', stage.chapterId)} alt="" />
          {quarry && <img className="hunt-boss pixel" src={enemyPortrait(quarry.sprite)} alt={quarry.name} />}
          <div className="hero-lettering hunt-lettering" aria-live="polite">
            <span className="gilded-label">{chapterTitles.get(stage.chapterId)}</span>
            <h2>{stage.name}</h2>
            <p>{stage.description}</p>
          </div>
        </div>
        <div className="hunt-brief">
          <div className="facts">
            <span><Clock3 size={15} aria-hidden="true" /> 限时 {duration(stage.timeLimit * 1000)}</span>
            <span><UsersRound size={15} aria-hidden="true" /> 出战 {save.formation.length} / {MAX_DEPLOYED}</span>
            {clears > 0 && <span>已通关 {clears} 次</span>}
          </div>
          <HuntTactics key={stage.id} stage={stage} />
        </div>
      </article>

      <section className="panel hunt-rewards" aria-label="定向奖励">
        <SectionHeading><Crosshair size={17} aria-hidden="true" /> 定向奖励</SectionHeading>
        {pending && <p className="hunt-pending" role="status">
          <Gift size={17} aria-hidden="true" /><span><strong>{stage.name} 已通关</strong> · 奖励待领</span>
        </p>}
        <label className="field">
          <span>选择目标套装</span>
          <select aria-label="选择目标套装" value={selection.setId} onChange={event => onSelect({ ...selection, setId: event.target.value as HuntSetId })}>
            {stage.rewardSets.map(id => <option key={id} value={id}>{sets[id].name} · {equipmentRarities[huntSetRewards[id]].name}</option>)}
          </select>
        </label>
        <SetDropPreview setId={selection.setId} rarity={rarity} save={save} hunt />

        <footer className="hunt-reward-footer">
          {stage.forgeDust > 0 && <p className="hunt-earnings"><Hammer size={15} aria-hidden="true" /> {resourceNames[FORGE_MATERIAL_ID]} × {stage.forgeDust}</p>}
          {!pending && !unlocked && requirement && <p className="hunt-lock"><LockKeyhole size={14} aria-hidden="true" />
            <span>通关 {requirement.number} {requirement.name} 后解锁</span>
          </p>}
          {pending ? <button className="btn btn-primary hunt-start" type="button" disabled={!claim} onClick={() => claim?.(selection.setId)}>
            <Gift size={17} aria-hidden="true" /> 领取待领奖励
          </button> : <button className="btn btn-primary hunt-start" type="button" disabled={!unlocked || !hasTeam} onClick={() => start(stage.id, selection.setId)}>
            {unlocked ? <Swords size={17} aria-hidden="true" /> : <LockKeyhole size={17} aria-hidden="true" />}
            {!unlocked ? '尚未解锁' : hasTeam ? '开始狩猎' : '请先编队'}
          </button>}
        </footer>
      </section>
    </div>
  </div>
}
