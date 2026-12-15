import { Check } from 'lucide-react'
import { equipmentArmorSlots, getGearDropCandidates, sets } from '../content'
import type { EquipmentRarity } from '../content'
import { assetUrl } from '../rendering'
import type { SaveData } from '../systems'
import { EquipmentQuality } from './EquipmentQuality'
import './set-drop-preview.css'

export function SetDropPreview({ setId, rarity, save, hunt = false }: {
  setId: string
  rarity: EquipmentRarity
  save: SaveData
  hunt?: boolean
}) {
  const set = sets[setId]
  const drops = getGearDropCandidates({ type: 'set', set: setId, rarity })
  const owned = new Set(save.equipment.filter(item => item.rarity === rarity).map(item => item.templateId))
  const collected = drops.filter(({ template }) => owned.has(template.id)).length
  const note = hunt
    ? collected === drops.length ? '胜利随机获得一件' : '胜利补齐一个缺失部位'
    : collected === drops.length ? '随机掉落一个部位' : '抽中后优先补齐缺失部位'

  return <div className="set-drop-preview" data-rarity={rarity} aria-live="polite">
    <div className="set-drop-heading">
      <h4>{set.name}</h4>
      <EquipmentQuality rarity={rarity} />
    </div>
    <p>已收集 {collected} / {drops.length} 部位 · {note}</p>
    <ul className="set-drop-gear" aria-label="可能掉落的部位">
      {equipmentArmorSlots.map(slot => {
        const drop = drops.find(({ template }) => template.slot === slot.id)
        if (!drop) return null
        const collectedSlot = owned.has(drop.template.id)
        return <li key={slot.id} title={drop.template.name} data-owned={collectedSlot}>
          {collectedSlot && <Check size={13} aria-label="已持有" />}
          <img className="pixel" src={assetUrl('equipment', drop.template.icon)} alt={drop.template.name} width="28" height="28" />
          <span>{slot.name}</span>
        </li>
      })}
    </ul>
    <dl className="set-drop-bonuses">
      {set.bonuses.map(bonus => <div key={bonus.pieces}>
        <dt>{bonus.pieces} 件</dt><dd>{bonus.name && <strong>{bonus.name} · </strong>}{bonus.description}</dd>
      </div>)}
    </dl>
  </div>
}
