import { LockKeyhole } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { characters, equipmentSlots, equipmentTemplates, getAccessoryEffect, sets } from '../content'
import { STAT_DEFINITIONS, STAT_KEYS } from '../core/attributes'
import type { Stats } from '../core/types'
import { assetUrl } from '../rendering'
import { equipItem, getActiveSets, getCharacterStats, getEquipmentAttributes, getEquipmentUpgradeProgress, getEquipped } from '../systems'
import type { EquipmentInstance, SaveData } from '../systems'
import { modifierValue, statValue } from './Stats'
import { EquipmentQuality } from './EquipmentQuality'
import './equipment-details.css'

type EquipmentOrigin = 'inventory' | 'equipped' | 'warehouse'

type EquipmentDetailsProps = {
  item: EquipmentInstance
  save: SaveData
  characterId?: string
  origin?: EquipmentOrigin
}

interface StatChange {
  stat: keyof Stats
  before: number
  after: number
  delta: number
}

export interface EquipmentComparison {
  current?: EquipmentInstance
  stats: StatChange[]
  setChanges: { setId: string; pieces: number; active: boolean }[]
}

export function getEquipmentComparison(save: SaveData, characterId: string, itemId: string): EquipmentComparison | undefined {
  const preview = equipItem(save, characterId, itemId)
  if (preview === save) return

  const item = save.equipment.find(entry => entry.id === itemId)!
  const slot = equipmentTemplates[item.templateId].slot
  const current = getEquipped(save, characterId).find(entry => equipmentTemplates[entry.templateId].slot === slot)
  const before = getCharacterStats(save, characterId)
  const after = getCharacterStats(preview, characterId)
  const previousSets = getActiveSets(save, characterId)
  const nextSets = getActiveSets(preview, characterId)
  const bonusKey = ({ setId, pieces }: { setId: string; pieces: number }) => `${setId}:${pieces}`
  const previousKeys = new Set(previousSets.map(bonusKey))
  const nextKeys = new Set(nextSets.map(bonusKey))

  return {
    current,
    stats: STAT_KEYS.flatMap(stat => {
      const delta = after[stat] - before[stat]
      return Math.abs(delta) > 1e-8 ? [{ stat, before: before[stat], after: after[stat], delta }] : []
    }),
    setChanges: [
      ...nextSets.filter(bonus => !previousKeys.has(bonusKey(bonus))).map(({ setId, pieces }) => ({ setId, pieces, active: true })),
      ...previousSets.filter(bonus => !nextKeys.has(bonusKey(bonus))).map(({ setId, pieces }) => ({ setId, pieces, active: false })),
    ],
  }
}

const operationHints: Record<EquipmentOrigin, string> = {
  inventory: '双击穿戴 · 拖入对应装备槽',
  equipped: '右键卸下 · 拖回装备仓库',
  warehouse: '在角色页穿戴和比较装备',
}

export function EquipmentItemDetails({ item, save, characterId, origin = 'inventory', label }: EquipmentDetailsProps & { label?: string }) {
  const template = equipmentTemplates[item.templateId]
  const upgrade = getEquipmentUpgradeProgress(item)
  const { base, main } = getEquipmentAttributes(item)
  const slot = equipmentSlots.find(entry => entry.id === template.slot)
  const set = template.set ? sets[template.set] : undefined
  const effect = getAccessoryEffect(item.templateId, item.rarity)
  const roleId = characterId ?? item.equippedTo
  const pieces = set && roleId ? getEquipped(save, roleId).filter(entry => equipmentTemplates[entry.templateId].set === set.id).length : 0
  const setSize = set ? new Set(Object.values(equipmentTemplates).filter(entry => entry.set === set.id).map(entry => entry.slot)).size : 0
  const owner = item.equippedTo ? characters[item.equippedTo]?.name : undefined

  return <div className="equipment-detail-card" data-rarity={item.rarity} data-template-id={item.templateId}>
    {label && <p className="equipment-detail-label">{label}</p>}
    <div className="equipment-detail-header">
      <img className="pixel" src={assetUrl('equipment', template.icon)} width={64} height={64} alt="" draggable={false} />
      <div>
        <strong className="equipment-name">{template.name}{upgrade.level > 0 ? ` +${upgrade.level}` : ''}</strong>
        <span className="equipment-detail-quality"><EquipmentQuality rarity={item.rarity} /> · {slot?.name}</span>
        <span>{upgrade.nextLevelXp === null ? `强化已满 +${upgrade.maxLevel}`
          : `强化上限 +${upgrade.maxLevel} · 经验 ${upgrade.xp} / ${upgrade.nextLevelXp}`}</span>
      </div>
    </div>
    <div className="equipment-detail-section">
      <p className="equipment-detail-label">主属性</p>
      <p className="equipment-detail-main">{STAT_DEFINITIONS[main.stat].label} {modifierValue(main)}</p>
    </div>
    {base.length > 0 && <div className="equipment-detail-section">
      <p className="equipment-detail-label">固定基础属性</p>
      <ul className="equipment-detail-foundation">
        {base.map(modifier => <li key={modifier.stat}>{STAT_DEFINITIONS[modifier.stat].label} {modifierValue(modifier)}</li>)}
      </ul>
    </div>}
    {item.affixes.length > 0 && <div className="equipment-detail-section">
      <p className="equipment-detail-label">随机副词条</p>
      <ul className="equipment-detail-affixes">
        {item.affixes.map((affix, index) =>
          <li key={index}>{STAT_DEFINITIONS[affix.stat].label} {modifierValue(affix)}</li>)}
      </ul>
    </div>}
    {effect && <section className="equipment-detail-section equipment-accessory-effect" aria-label="饰品效果">
      <p className="equipment-detail-label">饰品效果</p>
      <strong>{effect.name}</strong>
      <p>{effect.description}</p>
    </section>}
    {set && <div className="equipment-detail-section">
      <p className="equipment-detail-set">{set.name}{roleId && <span> · {pieces} / {setSize}</span>}</p>
      <ul className="equipment-detail-bonuses">
        {set.bonuses.map(bonus => <li key={bonus.pieces} className={roleId && pieces >= bonus.pieces ? 'active' : undefined}>
          <strong>{bonus.pieces} 件{bonus.name && ` · ${bonus.name}`}</strong>
          <span>{bonus.rules ? bonus.description : bonus.modifiers.map(modifier => `${STAT_DEFINITIONS[modifier.stat].label} ${modifierValue(modifier)}`).join(' · ')}</span>
          {roleId && pieces >= bonus.pieces && <span className="equipment-detail-active">已激活</span>}
        </li>)}
      </ul>
      {set.flavorText && <p className="equipment-detail-flavor">{set.flavorText}</p>}
    </div>}
    {template.description && <p className="equipment-detail-flavor">{template.description}</p>}
    <div className="equipment-detail-section equipment-detail-meta">
      <p>{owner ? `当前归属 · ${owner}` : '未穿戴'}</p>
      {item.locked ? <p className="equipment-detail-lock"><LockKeyhole size={12} aria-hidden="true" />已锁定</p> : <p>未锁定</p>}
    </div>
    <p className="equipment-detail-hint">{operationHints[origin]}</p>
  </div>
}

export function EquipmentComparisonPanel({ comparison }: { comparison: EquipmentComparison }) {
  return <div className="equipment-comparison">
    <p className="equipment-detail-label">更换后属性变化</p>
    {comparison.stats.length ? <dl className="equipment-stat-deltas">
      {comparison.stats.map(({ stat, delta }) => <div key={stat}>
        <dt>{STAT_DEFINITIONS[stat].label}</dt>
        <dd data-direction={delta > 0 ? 'up' : 'down'}>{delta > 0 ? '+' : ''}{statValue(stat, delta)}</dd>
      </div>)}
    </dl> : <p className="equipment-comparison-unchanged">最终属性无变化</p>}
    {comparison.setChanges.length > 0 && <ul className="equipment-comparison-sets">
      {comparison.setChanges.map(({ setId, pieces, active }) =>
        <li key={`${setId}-${pieces}`} data-direction={active ? 'up' : 'down'}>{active ? '激活' : '失去'} {sets[setId].name} · {pieces} 件</li>)}
    </ul>}
  </div>
}

type TooltipPosition = { top: number; left: number; height: number }

/** Place the tooltip beside the trigger where possible, or entirely above or below it on narrow screens. */
function locateTooltip(anchor: HTMLElement, tooltip: HTMLDivElement): TooltipPosition | undefined {
  const bounds = anchor.getBoundingClientRect()
  const { innerWidth: width, innerHeight: height } = window
  const gap = 10
  const widthUsed = tooltip.offsetWidth
  const heightUsed = tooltip.scrollHeight + tooltip.offsetHeight - tooltip.clientHeight
  const limit = Math.max(0, Math.min(height - 2 * gap, height * .84, 710))
  if (!anchor.isConnected || bounds.right <= 0 || bounds.left >= width || bounds.bottom <= 0 || bounds.top >= height) return

  const leftSpace = bounds.left - 2 * gap
  const rightSpace = width - bounds.right - 2 * gap
  if (Math.max(leftSpace, rightSpace) >= widthUsed) {
    return {
      left: rightSpace >= widthUsed ? bounds.right + gap : bounds.left - gap - widthUsed,
      top: Math.max(gap, Math.min(bounds.top, height - gap - Math.min(heightUsed, limit))),
      height: limit,
    }
  }

  const above = bounds.top - 2 * gap
  const below = height - bounds.bottom - 2 * gap
  const useBelow = below >= above
  const available = Math.min(useBelow ? below : above, limit)
  if (available < 60) return
  return {
    left: Math.max(gap, Math.min(bounds.left, width - widthUsed - gap)),
    top: useBelow ? bounds.bottom + gap : bounds.top - gap - Math.min(heightUsed, available),
    height: available,
  }
}

export function EquipmentTooltip({ anchor, id, ...props }: EquipmentDetailsProps & { anchor: HTMLElement; id?: string }) {
  const comparison = props.characterId && (props.origin ?? 'inventory') === 'inventory'
    ? getEquipmentComparison(props.save, props.characterId, props.item.id)
    : undefined

  return <EquipmentTooltipSurface anchor={anchor} id={id} pair={Boolean(comparison?.current)}>
    <div className="equipment-tooltip-cards">
      <EquipmentItemDetails {...props} label={comparison?.current ? '拟穿戴' : undefined} />
      {comparison?.current && <EquipmentItemDetails {...props} item={comparison.current} origin="equipped" label="当前装备" />}
    </div>
    {comparison && <EquipmentComparisonPanel comparison={comparison} />}
  </EquipmentTooltipSurface>
}

export function EquipmentTooltipSurface({ anchor, id, pair = false, children }: {
  anchor: HTMLElement
  id?: string
  pair?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<TooltipPosition>()
  const [visible, setVisible] = useState(true)

  useLayoutEffect(() => {
    const measure = () => {
      if (!ref.current) return
      const next = locateTooltip(anchor, ref.current)
      setPosition(previous => previous?.top === next?.top && previous?.left === next?.left && previous?.height === next?.height ? previous : next)
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(anchor)
    if (ref.current) resize.observe(ref.current)
    const intersection = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    intersection.observe(anchor)
    document.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    return () => {
      resize.disconnect()
      intersection.disconnect()
      document.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
    }
  }, [anchor])

  return createPortal(
    <div className={`equipment-tooltip${pair ? ' equipment-tooltip-pair' : ''}`}
      id={id} role="tooltip" ref={ref}
      style={position && visible ? { top: position.top, left: position.left, maxHeight: position.height } : { visibility: 'hidden' }}>
      {children}
    </div>,
    document.body,
  )
}
