import { characters } from '../content/characters'
import type { CharacterRarity } from '../content/characters'
import { fragmentChoices } from '../content/recruitRewards'
import type { CharacterProgress, SaveData } from './model'

export const recruitRates = {
  R: { probability: 0.79, stars: 1, duplicate: 1 },
  SR: { probability: 0.18, stars: 2, duplicate: 10 },
  SSR: { probability: 0.03, stars: 3, duplicate: 50 },
} as const
export const SSR_CHOICE_AT = 60
export const STAR_GROWTH = 0.04
// Indexed by current star. Only tiers with an implemented promotion are purchasable.
const starCosts = [0, 30, 60, 100, 150] as const
export const MAX_STARS = starCosts.length
export const recruitPool: Record<CharacterRarity, string[]> = { R: [], SR: [], SSR: [] }
for (const character of Object.values(characters)) {
  if (character.acquisition !== 'sandbox') recruitPool[character.rarity].push(character.id)
}

export function recruitmentError() {
  const missing = Object.entries(recruitPool).filter(([, ids]) => !ids.length).map(([name]) => name)
  return missing.length ? `常驻池缺少 ${missing.join('、')} 角色，招募暂停。` : ''
}

export function initialProgress(id: string): CharacterProgress {
  return { stars: recruitRates[characters[id].rarity].stars, fragments: 0, purchased: 0 }
}

export function skillStarRequirement(id: string, skillId: string) {
  const role = characters[id]
  return role.skillUnlockStars?.[skillId] ?? (role.rarity === 'R' && role.skills[1] === skillId ? 3 : 1)
}

export function skillUnlocked(save: SaveData, id: string, skillId: string) {
  if (!save.characters.includes(id) || !characters[id]?.skills.includes(skillId)) return false
  const progress = save.characterProgress[id]
  return save.slot === 'sandbox' || progress?.legacySkill === true || progress?.stars >= skillStarRequirement(id, skillId)
}

export interface RecruitResult {
  id: string
  /** Zero for a newly acquired character. */
  records: number
}

function grantCharacters(save: SaveData, ids: string[]) {
  const owned = new Set(save.characters)
  const characterProgress = { ...save.characterProgress }
  const skills = { ...save.skills }
  let records = save.resources.records ?? 0
  const results: RecruitResult[] = []
  for (const id of ids) {
    const role = characters[id]
    if (owned.has(id)) {
      const refund = recruitRates[role.rarity].duplicate
      records += refund
      results.push({ id, records: refund })
    } else {
      owned.add(id)
      characterProgress[id] = initialProgress(id)
      skills[id] = role.skills[0]
      results.push({ id, records: 0 })
    }
  }
  if (!Number.isSafeInteger(records)) return
  const resources = records > 0 ? { ...save.resources, records } : save.resources
  return { save: { ...save, resources, characters: [...owned], characterProgress, skills }, results }
}

export function recruit(save: SaveData, count: 1 | 10, random = Math.random) {
  const tickets = save.resources.tickets ?? 0
  const draws = save.recruitment.draws + count
  if (save.slot !== 'campaign' || (count !== 1 && count !== 10) || tickets < count ||
    !Number.isSafeInteger(tickets) || !Number.isSafeInteger(draws) || recruitmentError()) return
  const ids: string[] = []
  for (let i = 0; i < count; i++) {
    const roll = random()
    const rarity = roll < recruitRates.R.probability ? 'R'
      : roll < recruitRates.R.probability + recruitRates.SR.probability ? 'SR' : 'SSR'
    const pool = recruitPool[rarity]
    const id = pool[Math.floor(random() * pool.length)]
    if (!id || !(roll >= 0 && roll < 1)) return
    ids.push(id)
  }
  return grantCharacters({
    ...save, resources: { ...save.resources, tickets: tickets - count },
    recruitment: { ...save.recruitment, draws },
  }, ids)
}

export function chooseSsr(save: SaveData, id: string) {
  const { draws, ssrClaimed } = save.recruitment
  if (save.slot !== 'campaign' || draws < SSR_CHOICE_AT || ssrClaimed || !recruitPool.SSR.includes(id)) return
  return grantCharacters({ ...save, recruitment: { draws, ssrClaimed: true } }, [id])
}

export function getStarProgress(save: SaveData, id: string, extraFragments = 0) {
  const { stars, fragments, purchased } = save.characterProgress[id] ?? initialProgress(id)
  const required = starCosts[stars] ?? 0
  const total = starCosts.slice(stars).reduce<number>((sum, amount) => sum + amount, 0)
  let projectedStars = stars
  let projectedFragments = fragments + extraFragments
  while (projectedStars < MAX_STARS && projectedFragments >= starCosts[projectedStars]) {
    projectedFragments -= starCosts[projectedStars]
    projectedStars++
  }
  return {
    stars, fragments, purchased, required, missing: Math.max(0, required - fragments),
    remaining: Math.max(0, total - fragments),
    projectedStars, projectedFragments, projectedRequired: starCosts[projectedStars] ?? 0,
  }
}

export const fragmentTierStarts = [0, 20, 40, 60, 80] as const

export function fragmentPrice(purchased: number, quantity: number) {
  if (!Number.isSafeInteger(purchased) || purchased < 0 || !Number.isSafeInteger(quantity) || quantity < 0) return Infinity
  let cost = 0
  let remaining = quantity
  for (let price = 1; price < fragmentTierStarts.length && remaining > 0; price++) {
    const units = Math.min(remaining, Math.max(0, fragmentTierStarts[price] - purchased))
    cost += units * price
    remaining -= units
    purchased += units
  }
  return cost + remaining * fragmentTierStarts.length
}

function updateProgress(save: SaveData, id: string, changes: Partial<CharacterProgress>): SaveData {
  return {
    ...save,
    characterProgress: { ...save.characterProgress, [id]: { ...save.characterProgress[id], ...changes } },
  }
}

export function buyFragments(save: SaveData, id: string, quantity: number): SaveData {
  if (save.slot !== 'campaign' || !save.characters.includes(id) || !Number.isSafeInteger(quantity) || quantity <= 0) return save
  const { purchased, fragments, remaining } = getStarProgress(save, id)
  const cost = fragmentPrice(purchased, quantity)
  const records = save.resources.records ?? 0
  if (quantity > remaining || cost > records || !Number.isSafeInteger(purchased + quantity)) return save
  return {
    ...updateProgress(save, id, { purchased: purchased + quantity, fragments: fragments + quantity }),
    resources: { ...save.resources, records: records - cost },
  }
}

export function claimFragments(save: SaveData, choiceId: string, id: string): SaveData {
  const choice = fragmentChoices.find(entry => entry.id === choiceId)
  if (!choice || save.slot !== 'campaign' || !save.characters.includes(id) || !(save.resources[choiceId] > 0) ||
    (choice.rOnly && characters[id].rarity !== 'R')) return save
  const { fragments, remaining } = getStarProgress(save, id)
  if (remaining < choice.amount) return save
  return {
    ...updateProgress(save, id, { fragments: fragments + choice.amount }),
    resources: { ...save.resources, [choiceId]: save.resources[choiceId] - 1 },
  }
}

export function upgradeStar(save: SaveData, id: string): SaveData {
  if (save.slot !== 'campaign' || !save.characters.includes(id)) return save
  const { stars, required, fragments } = getStarProgress(save, id)
  if (!required || fragments < required) return save
  return updateProgress(save, id, { stars: stars + 1, fragments: fragments - required })
}
