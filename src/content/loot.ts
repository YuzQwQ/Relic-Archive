import type { Stats } from '../core/types'
import { equipmentTemplates, isEquipmentMainStatAllowed } from './equipment'
import type { EquipmentRarity, EquipmentSlot } from './equipment'
import { fragmentChoices } from './recruitRewards'

type GearOptions = { rarity?: EquipmentRarity; mainStat?: keyof Stats; count?: number }

export type GearLoot = GearOptions & (
  | { type: 'equipment'; template: string }
  | { type: 'set'; set: string; slot?: EquipmentSlot; preferMissing?: boolean }
)
export type RarityWeights = Partial<Record<EquipmentRarity, number>>

export type LootItem =
  | GearLoot
  | { type: 'resource'; resource: string; count: number }

type WeightedLootPool<Item extends LootItem = LootItem> = {
  draws: number
  entries: { weight: number; item: Item }[]
}

export interface LootTable {
  id: string
  fixed?: LootItem[]
  chances?: { chance: number; item: LootItem }[]
  weighted?: WeightedLootPool
  bonusWeighted?: WeightedLootPool<GearLoot> & { repeatOnly: boolean }
  rarityWeights?: RarityWeights
}

export const FORGE_MATERIAL_ID = 'forge-dust'
export const huntSetRewards = {
  vanguard: 'fine', ember: 'rare', fogroot: 'rare', mosswalker: 'fine', morningdew: 'fine',
  railsteel: 'rare', starweave: 'rare', echo: 'rare',
  bulwark: 'epic', dawnprayer: 'epic', prismfire: 'epic', furnacebreak: 'epic',
  deepanchor: 'epic', windrunner: 'epic', tidechant: 'epic', beacon: 'epic',
} as const satisfies Record<string, EquipmentRarity>
export type HuntSetId = keyof typeof huntSetRewards

export const resourceNames: Record<string, string> = {
  tickets: '招募券',
  ...Object.fromEntries(fragmentChoices.map(({ id, amount, rOnly }) =>
    [id, `${rOnly ? 'R ' : ''}角色碎片自选包（${amount} 片）`],
  )),
  records: '遗典残页', [FORGE_MATERIAL_ID]: '锻造砂', 'sealed-catalogue': '封存目录',
  'crystal-fragment': '炉心残片', 'dispatch-plate': '调度铭牌', 'harbor-lens': '航灯透镜',
}

export function getGearDropCandidates(drop: GearLoot, weights?: RarityWeights) {
  const templates = drop.type === 'equipment'
    ? [equipmentTemplates[drop.template]]
    : Object.values(equipmentTemplates).filter(template => template.set === drop.set && (!drop.slot || template.slot === drop.slot))
  return templates.flatMap(template => {
    if (!template || (drop.mainStat && !isEquipmentMainStatAllowed(template, drop.mainStat))) return []
    const rarities = template.rarities.flatMap(rarity => {
      const weight = drop.rarity ? Number(rarity === drop.rarity)
        : weights ? weights[rarity] ?? 0 : Number(rarity === template.defaultRarity)
      return weight > 0 ? [{ rarity, weight }] : []
    })
    return rarities.length ? [{ template, rarities }] : []
  })
}

const chapterEliteCache: LootTable = {
  id: 'chapter-elite-cache',
  rarityWeights: { fine: 1 },
  fixed: [{ type: 'set', set: 'vanguard' }],
  chances: [{ chance: 0.20, item: { type: 'equipment', template: 'vanguard-accessory', rarity: 'fine' } }],
  weighted: {
    draws: 1,
    entries: [
      { weight: 2, item: { type: 'set', set: 'vanguard' } },
      { weight: 3, item: { type: 'set', set: 'ember' } },
    ],
  },
}

const archiveEliteCache: LootTable = {
  id: 'archive-elite-cache',
  rarityWeights: { fine: 2, rare: 3 },
  fixed: [{ type: 'set', set: 'ember' }],
  weighted: {
    draws: 1,
    entries: [
      { weight: 1, item: { type: 'set', set: 'vanguard' } },
      { weight: 3, item: { type: 'set', set: 'ember' } },
    ],
  },
}

const railwayCache: LootTable = {
  id: 'railway-cache',
  rarityWeights: { rare: 1 },
  weighted: {
    draws: 1,
    entries: [
      { weight: 3, item: { type: 'set', set: 'railsteel' } },
      { weight: 3, item: { type: 'set', set: 'fogroot' } },
      { weight: 3, item: { type: 'set', set: 'ember' } },
      { weight: 2, item: { type: 'set', set: 'echo' } },
      { weight: 2, item: { type: 'set', set: 'starweave' } },
    ],
  },
}

function railwayAccessoryCache(id: string, template: string): LootTable {
  return {
    ...railwayCache,
    id,
    fixed: [{ type: 'equipment', template, rarity: 'epic' }],
  }
}

function withGuaranteedSet(table: LootTable, id: string, set: string, rarity: EquipmentRarity): LootTable {
  return { ...table, id, fixed: [...(table.fixed ?? []), { type: 'set', set, rarity }] }
}

const railwayArmorSets = ['bulwark', 'dawnprayer', 'prismfire', 'furnacebreak'] as const
export const harborArmorSets = ['deepanchor', 'windrunner', 'tidechant', 'beacon'] as const

// Hard routes offer two ways to farm the same four sets: by slot, then by set.
const hardLoot = [
  { sets: railwayArmorSets, midBoss: 'hard-dew', boss: 'hard-root', baseDust: 210 },
  { sets: harborArmorSets, midBoss: 'hard-quill', boss: 'hard-orrery', baseDust: 310 },
].map(({ sets, midBoss, boss, baseDust }, index) => {
  const slots = ['head', 'chest', 'wrists', 'feet'] as const
  const accessory = (template: string): Omit<LootTable, 'id'> => ({
    fixed: [{ type: 'equipment', template, rarity: 'epic' }],
  })
  const pools = [
    ...slots.map((slot): Omit<LootTable, 'id'> => ({
      weighted: {
        draws: 1,
        entries: sets.map(set => ({ weight: 1, item: { type: 'set', set, slot, rarity: 'epic' } })),
      },
    })),
    accessory(midBoss),
    ...sets.map((set): Omit<LootTable, 'id'> => ({
      fixed: [{ type: 'set', set, rarity: 'epic', preferMissing: true }],
    })),
    accessory(boss),
  ]
  return {
    baseDust,
    tables: pools.map((pool, step) => ({ id: `hard-${index + 1}-${step + 1}-cache`, ...pool })),
  }
})

export function hardRewards(chapter: number, step: number) {
  const route = hardLoot[chapter - 1]
  const table = route?.tables[step - 1]
  if (!table) throw new Error(`困难 ${chapter}-${step} 缺少掉落配置`)
  const tickets = step === 10 ? 4 : step === 5 ? 3 : 1
  const firstClear: LootItem[] = [{ type: 'resource', resource: 'tickets', count: tickets }]
  return { lootTable: table.id, firstClear, forgeDust: route.baseDust + (step - 1) * 10 }
}

function withEpicArmor(table: LootTable, id: string, { draws = 1, featured, pool = railwayArmorSets, repeatOnly = false }: {
  draws?: number
  featured?: typeof railwayArmorSets[number] | typeof harborArmorSets[number]
  pool?: readonly HuntSetId[]
  repeatOnly?: boolean
} = {}): LootTable {
  return {
    ...table, id,
    bonusWeighted: {
      draws, repeatOnly,
      entries: pool.map(set => ({
        weight: set === featured ? 7 : 1,
        item: { type: 'set', set, rarity: 'epic', preferMissing: true },
      })),
    },
  }
}

function withAccessoryDrop(table: LootTable, template: string, rarity: EquipmentRarity): LootTable {
  return { ...table, chances: [...(table.chances ?? []), { chance: 0.30, item: { type: 'equipment', template, rarity } }] }
}

const railwayEliteCache = withGuaranteedSet(railwayCache, 'railway-elite-cache', 'railsteel', 'rare')
const railwayFinalCache = withGuaranteedSet(railwayCache, 'railway-final-cache', 'echo', 'rare')
const harborAccessories: LootTable = {
  id: 'harbor-elite-cache',
  weighted: {
    draws: 1,
    entries: ['railway-shock-charm', 'railway-wedge', 'railway-flow-charm', 'railway-silver-bell'].map(template => ({
      weight: 1, item: { type: 'equipment', template, rarity: 'epic' },
    })),
  },
}

export const lootTables: Record<string, LootTable> = {
  ...Object.fromEntries(hardLoot.flatMap(route => route.tables.map(table => [table.id, table]))),
  'hunt-cache': { id: 'hunt-cache' },
  'tower-empty': { id: 'tower-empty' },
  'railway-cache': railwayCache,
  'railway-final-cache': withEpicArmor(railwayFinalCache, 'railway-final-cache', { draws: 2 }),
  'railway-shock-cache': railwayAccessoryCache('railway-shock-cache', 'railway-shock-charm'),
  'railway-wedge-cache': railwayAccessoryCache('railway-wedge-cache', 'railway-wedge'),
  'railway-flow-cache': railwayAccessoryCache('railway-flow-cache', 'railway-flow-charm'),
  'railway-bulwark-cache': withEpicArmor(railwayCache, 'railway-bulwark-cache', { featured: 'bulwark', repeatOnly: true }),
  'railway-silver-cache': withEpicArmor(
    railwayAccessoryCache('railway-silver-cache', 'railway-silver-bell'), 'railway-silver-cache', { featured: 'dawnprayer', repeatOnly: true },
  ),
  'railway-prismfire-cache': withEpicArmor(railwayEliteCache, 'railway-prismfire-cache', { featured: 'prismfire', repeatOnly: true }),
  'railway-furnacebreak-cache': withEpicArmor(railwayEliteCache, 'railway-furnacebreak-cache', { featured: 'furnacebreak', repeatOnly: true }),
  'harbor-cache': withEpicArmor(railwayCache, 'harbor-cache'),
  'harbor-elite-cache': withEpicArmor(harborAccessories, 'harbor-elite-cache'),
  'harbor-deepanchor-cache': withEpicArmor(railwayCache, 'harbor-deepanchor-cache', { pool: harborArmorSets, featured: 'deepanchor' }),
  'harbor-windrunner-cache': withEpicArmor(harborAccessories, 'harbor-windrunner-cache', { pool: harborArmorSets, featured: 'windrunner' }),
  'harbor-tidechant-cache': withEpicArmor(harborAccessories, 'harbor-tidechant-cache', { pool: harborArmorSets, featured: 'tidechant' }),
  'harbor-beacon-cache': withEpicArmor(harborAccessories, 'harbor-beacon-cache', { pool: harborArmorSets, featured: 'beacon' }),
  'harbor-final-cache': withEpicArmor(harborAccessories, 'harbor-final-cache', { pool: harborArmorSets, draws: 2 }),
  'forest-cache': {
    id: 'forest-cache',
    rarityWeights: { common: 1 },
    chances: [{ chance: 0.18, item: { type: 'equipment', template: 'archive-seal' } }],
    weighted: {
      draws: 1,
      entries: [
        { weight: 1, item: { type: 'set', set: 'vanguard' } },
      ],
    },
  },
  'chapter-elite-cache': chapterEliteCache,
  'mosswalker-cache': withAccessoryDrop(withGuaranteedSet(chapterEliteCache, 'mosswalker-cache', 'mosswalker', 'fine'), 'mosswalker-accessory', 'fine'),
  'morningdew-cache': withAccessoryDrop(withGuaranteedSet(chapterEliteCache, 'morningdew-cache', 'morningdew', 'fine'), 'morningdew-accessory', 'fine'),
  'fogroot-cache': {
    id: 'fogroot-cache',
    rarityWeights: { fine: 1 },
    fixed: [{ type: 'set', set: 'fogroot' }],
    chances: [
      { chance: 0.20, item: { type: 'set', set: 'fogroot' } },
      { chance: 0.30, item: { type: 'equipment', template: 'fogroot-accessory', rarity: 'fine' } },
    ],
  },
  'guardian-cache': {
    id: 'guardian-cache',
    rarityWeights: { fine: 4, rare: 1 },
    fixed: [{ type: 'set', set: 'ember' }],
    chances: [{ chance: 0.35, item: { type: 'equipment', template: 'ember-accessory' } }],
    weighted: {
      draws: 1,
      entries: [
        { weight: 1, item: { type: 'set', set: 'vanguard' } },
        { weight: 4, item: { type: 'set', set: 'ember' } },
      ],
    },
  },
  'archive-cache': {
    id: 'archive-cache',
    rarityWeights: { fine: 3, rare: 2 },
    weighted: {
      draws: 1,
      entries: [
        { weight: 1, item: { type: 'set', set: 'vanguard' } },
        { weight: 2, item: { type: 'set', set: 'ember' } },
      ],
    },
  },
  'archive-elite-cache': archiveEliteCache,
  'starweave-cache': withAccessoryDrop(withGuaranteedSet(archiveEliteCache, 'starweave-cache', 'starweave', 'rare'), 'starweave-accessory', 'rare'),
  'archive-inspector-cache': {
    id: 'archive-inspector-cache',
    rarityWeights: { fine: 2, rare: 3 },
    fixed: [
      { type: 'set', set: 'ember' },
      { type: 'set', set: 'railsteel', rarity: 'rare' },
    ],
    chances: [{ chance: 0.30, item: { type: 'equipment', template: 'calibration-charm', rarity: 'rare', mainStat: 'effectResistance' } }],
  },
  'archive-core-cache': {
    id: 'archive-core-cache',
    rarityWeights: { fine: 1, rare: 3 },
    fixed: [
      { type: 'set', set: 'ember' },
      { type: 'set', set: 'echo', rarity: 'rare' },
    ],
    chances: [{ chance: 0.30, item: { type: 'equipment', template: 'echo-accessory', rarity: 'rare' } }],
    weighted: {
      draws: 1,
      entries: [
        { weight: 1, item: { type: 'set', set: 'vanguard' } },
        { weight: 4, item: { type: 'set', set: 'ember' } },
      ],
    },
  },
  'crystal-cache': {
    id: 'crystal-cache',
    rarityWeights: { fine: 1, rare: 2 },
    weighted: {
      draws: 1,
      entries: [
        { weight: 3, item: { type: 'set', set: 'ember' } },
        { weight: 2, item: { type: 'set', set: 'fogroot' } },
        { weight: 2, item: { type: 'set', set: 'morningdew' } },
        { weight: 2, item: { type: 'set', set: 'railsteel' } },
        { weight: 2, item: { type: 'set', set: 'starweave' } },
        { weight: 1, item: { type: 'set', set: 'echo' } },
      ],
    },
  },
  'crystal-elite-cache': {
    id: 'crystal-elite-cache',
    rarityWeights: { fine: 1, rare: 3 },
    fixed: [
      { type: 'set', set: 'fogroot', rarity: 'rare' },
    ],
    chances: [{ chance: 0.30, item: { type: 'equipment', template: 'fogroot-accessory', rarity: 'rare' } }],
    weighted: {
      draws: 1,
      entries: [
        { weight: 2, item: { type: 'set', set: 'ember' } },
        { weight: 3, item: { type: 'set', set: 'railsteel' } },
        { weight: 2, item: { type: 'set', set: 'starweave' } },
        { weight: 2, item: { type: 'set', set: 'echo' } },
      ],
    },
  },
  'crystal-overseer-cache': {
    id: 'crystal-overseer-cache',
    rarityWeights: { rare: 1 },
    fixed: [
      { type: 'set', set: 'railsteel', rarity: 'rare' },
    ],
    chances: [{ chance: 0.30, item: { type: 'equipment', template: 'railsteel-accessory', rarity: 'rare' } }],
    weighted: {
      draws: 1,
      entries: [
        { weight: 2, item: { type: 'set', set: 'ember' } },
        { weight: 1, item: { type: 'set', set: 'echo' } },
      ],
    },
  },
  'crystal-furnace-cache': {
    id: 'crystal-furnace-cache',
    rarityWeights: { rare: 1 },
    fixed: [
      { type: 'set', set: 'starweave', rarity: 'rare' },
    ],
    weighted: {
      draws: 1,
      entries: [
        { weight: 1, item: { type: 'set', set: 'fogroot' } },
        { weight: 2, item: { type: 'set', set: 'echo' } },
      ],
    },
  },
}
