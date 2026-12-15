import { characterRarities } from '../content/characters'
import type { CharacterDefinition } from '../content/characters'

export function CharacterRarityBadge({ rarity }: { rarity: CharacterDefinition['rarity'] }) {
  const label = characterRarities[rarity].name
  return <span className="character-rarity" data-character-rarity={rarity} role="img" aria-label={`稀有度 ${label}`}>{label}</span>
}
