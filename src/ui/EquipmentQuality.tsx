import { equipmentRarities } from '../content'
import type { EquipmentRarity } from '../content'
import './equipment-quality.css'

export function EquipmentQuality({ rarity }: { rarity: EquipmentRarity }) {
  const quality = equipmentRarities[rarity]
  return <span className="equipment-quality" data-rarity={rarity}>
    {quality.name}<span className="equipment-stars" role="img" aria-label={`${quality.stars} 星`}>{'★'.repeat(quality.stars)}</span>
  </span>
}
