import { Check, ChevronRight, LockKeyhole, X } from 'lucide-react'
import { useRef } from 'react'
import { equipmentMainStatPools, equipmentSlots, getAccessoryEffect, getGearDropCandidates, lootTables, sets } from '../content'
import { STAT_DEFINITIONS } from '../core/attributes'
import type { HardChapter, StageDefinition } from '../content'
import { assetUrl } from '../rendering'
import { isStageUnlocked } from '../systems'
import type { SaveData } from '../systems'
import { EquipmentQuality } from './EquipmentQuality'
import { SetDropPreview } from './SetDropPreview'
import { displayRatio } from './Stats'
import { resourceIcons } from './shared'

function tickets(stage: StageDefinition) {
  return stage.firstClear.reduce((n, item) => n + (item.type === 'resource' && item.resource === 'tickets' ? item.count : 0), 0)
}

// Each hard stage drops one piece. Derive the atlas and the battle brief from
// the same candidates as the reward roll, including the fixed-slot weights.
function hardDrop(stage: StageDefinition) {
  const table = lootTables[stage.lootTable]
  const entries = table.weighted?.entries ?? table.fixed!.map(item => ({ item, weight: 1 }))
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0)
  const gear = entries.flatMap(({ item, weight }) => item.type === 'resource' ? [] :
    getGearDropCandidates(item, table.rarityWeights).map(({ template, rarities }) => ({
      template, rarity: rarities[0].rarity, chance: weight / total,
    })))
  const { template, rarity } = gear[0]
  const fixed = table.fixed?.[0]
  const slot = equipmentSlots.find(entry => entry.id === template.slot)!
  const setId = fixed?.type === 'set' ? fixed.set : undefined
  const label = setId ? `${sets[setId].name}套装` : fixed ? template.name : `随机${slot.name}`
  return { label, setId, gear, rarity, icon: setId || fixed ? template.icon : slot.icon }
}

export function HardAtlas({ chapter, save, selectStage }: {
  chapter: HardChapter; save: SaveData; selectStage: (id: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const total = chapter.stages.reduce((n, stage) => n + tickets(stage), 0)
  const claimed = chapter.stages.reduce((n, stage) => n + (save.clears[stage.id] ? tickets(stage) : 0), 0)
  return <>
    <button type="button" className="chapter-hunt hard-atlas-button" onClick={() => dialog.current?.showModal()}>
      <img className="pixel" src={assetUrl('hud', resourceIcons.tickets)} alt="" />
      <span>掉落一览<small>首通券 {claimed} / {total}</small></span><ChevronRight size={16} />
    </button>
    <dialog ref={dialog} className="quest-dialog hard-atlas" aria-label="困难掉落一览"
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
      <div>
        <header><h2>困难 · {chapter.name}</h2><button aria-label="关闭" onClick={() => dialog.current?.close()}><X /></button></header>
        <p>难度相当于普通{chapter.counterpart.title}。每次通关必得一件史诗装备，首通额外获得招募券。</p>
        <div className="stage-reward-header"><h4>点选装备前往关卡</h4><span>已领招募券 {claimed} / {total}</span></div>
        {chapter.stages.map(stage => {
          const drop = hardDrop(stage)
          const open = isStageUnlocked(save, stage.id)
          return <button key={stage.id} type="button" className="hard-atlas-row" data-rarity={drop.rarity}
            data-locked={!open} onClick={() => { dialog.current?.close(); selectStage(stage.id) }}>
            <span>{stage.number.split(' ')[1]}</span>
            <img className="pixel" src={assetUrl('equipment', drop.icon)} alt="" />
            <strong>{drop.label}</strong>
            {save.clears[stage.id] ? <span className="claimed"><Check size={13} />已领</span> :
              <span><img className="pixel" src={assetUrl('hud', resourceIcons.tickets)} alt="首通招募券" />×{tickets(stage)}</span>}
            {open ? <ChevronRight size={15} /> : <LockKeyhole size={13} aria-label="未解锁" />}
          </button>
        })}
      </div>
    </dialog>
  </>
}

export function HardRewardBrief({ stage, cleared }: { stage: StageDefinition; cleared: boolean }) {
  const { icon, label, rarity } = hardDrop(stage)
  return <span className="brief-items hard-reward-line" data-rarity={rarity}>
    <span className="loot-slot" title={label}><img className="pixel" src={assetUrl('equipment', icon)} alt="" /></span>
    <strong>{label}</strong>
    {!cleared && <span className="loot-slot" title={`首通招募券 × ${tickets(stage)}`}>
      <img className="pixel" src={assetUrl('hud', resourceIcons.tickets)} alt="首通招募券" /><b>×{tickets(stage)}</b>
    </span>}
  </span>
}

export function HardRewardDetails({ stage, save }: { stage: StageDefinition; save: SaveData }) {
  const { setId, gear, rarity } = hardDrop(stage)
  const mainStats = equipmentMainStatPools[gear[0].template.slot]
  const accessory = gear.length === 1 && getAccessoryEffect(gear[0].template.id, rarity)
  return <section className="hard-gear" data-rarity={rarity}>
    <div className="stage-reward-header"><h4>每次通关必得 1 件</h4>{!setId && <EquipmentQuality rarity={rarity} />}</div>
    {setId ? <SetDropPreview setId={setId} rarity={rarity} save={save} /> :
      gear.map(({ template, chance }) => <div key={template.id} className="hard-gear-item">
        <img className="pixel" src={assetUrl('equipment', template.icon)} alt="" width="40" height="40" />
        <div><strong>{template.name}</strong>
          {accessory ? <p>{accessory.name} · {accessory.description}</p> : template.set && <p>{sets[template.set].name}</p>}
        </div>
        {!accessory && <b>{displayRatio(chance)}</b>}
      </div>)}
    <p>{setId ? '主属性由掉落部位决定，副词条随机生成。'
      : mainStats.length === 1 ? `主属性固定为${STAT_DEFINITIONS[mainStats[0]].label}，副词条随机生成。`
        : '主属性与副词条随机生成。'}</p>
  </section>
}
