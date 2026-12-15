import { Crosshair, LockKeyhole, MoveUpRight, Sword, Swords, WandSparkles } from 'lucide-react'
import { characters, equipmentRarities } from '../content'
import { getWeaponAttributes, getWeaponEffect, isWeaponRefinable, weaponMaxRefinement, weaponTemplates, weaponTypes } from '../content/weapons'
import type { WeaponType } from '../content/weapons'
import { STAT_DEFINITIONS } from '../core/attributes'
import { assetUrl } from '../rendering'
import { getWeaponUpgradeProgress } from '../systems'
import type { WeaponInstance } from '../systems'
import { EquipmentTooltipSurface } from './EquipmentDetails'
import { EquipmentQuality } from './EquipmentQuality'
import { modifierValue } from './Stats'
import './weapon-items.css'

const weaponIcons = { sword: Sword, greatsword: Swords, polearm: MoveUpRight, ranged: Crosshair, catalyst: WandSparkles }

export function WeaponIcon({ type, size = 28, icon }: { type: WeaponType; size?: number; icon?: string }) {
  if (icon && icon !== type) return <img className="pixel weapon-icon" src={assetUrl('equipment', icon)} width={size} height={size} alt="" draggable={false} />
  const Icon = weaponIcons[type]
  return <Icon className="weapon-icon" size={size} strokeWidth={1.6} aria-hidden="true" />
}

export function WeaponMarks({ item, showOwner = false }: { item: WeaponInstance; showOwner?: boolean }) {
  const template = weaponTemplates[item.templateId]
  const owner = item.equippedTo ? characters[item.equippedTo] : undefined
  return <>
    {item.locked && <span className="loadout-item-lock" aria-hidden="true"><LockKeyhole size={11} /></span>}
    <span className="loadout-item-upgrade" aria-hidden="true">+{item.upgradeLevel}</span>
    {isWeaponRefinable(template) && <span className="loadout-item-stars" aria-hidden="true">R{item.refinementLevel}</span>}
    {showOwner && owner && <span className="loadout-item-owner" title={`装备于 ${owner.name}`}><img className="character-sprite" src={assetUrl('characters', owner.sprite)} alt="" draggable={false} /></span>}
  </>
}

export function WeaponItemDetails({ item, label }: { item: WeaponInstance; label?: string }) {
  const template = weaponTemplates[item.templateId]
  const progress = getWeaponUpgradeProgress(item)
  const { base, secondary } = getWeaponAttributes(template, progress.level)
  const effect = getWeaponEffect(template, item.refinementLevel)
  const owner = item.equippedTo ? characters[item.equippedTo]?.name : undefined
  return <div className="equipment-detail-card weapon-detail-card" data-rarity={template.rarity} data-template-id={template.id}>
    {label && <p className="equipment-detail-label">{label}</p>}
    <div className="equipment-detail-header">
      <WeaponIcon type={template.weaponType} icon={template.icon} size={36} />
      <div>
        <strong className="equipment-name">{template.name} +{progress.level}</strong>
        <span className="equipment-detail-quality"><EquipmentQuality rarity={template.rarity} /> · {weaponTypes[template.weaponType].name}</span>
        <span>强化 +{progress.level} / +{progress.maxLevel}{isWeaponRefinable(template) && ` · 精炼 R${item.refinementLevel}`}</span>
        {progress.nextLevelXp !== null && <span>经验 {progress.xp} / {progress.nextLevelXp}</span>}
      </div>
    </div>
    <div className="equipment-detail-section">
      <p className="equipment-detail-label">基础攻击力</p>
      <p className="equipment-detail-main">{modifierValue(base)}</p>
    </div>
    {secondary && <div className="equipment-detail-section">
      <p className="equipment-detail-label">固定副属性</p>
      <p>{STAT_DEFINITIONS[secondary.stat].label} {modifierValue(secondary)}</p>
    </div>}
    {effect && <section className="equipment-detail-section equipment-accessory-effect" aria-label="武器效果">
      <p className="equipment-detail-label">武器效果</p>
      <strong>{effect.name}</strong>
      <p>{effect.description}</p>
    </section>}
    {template.description && <p className="equipment-detail-flavor">{template.description}</p>}
    <div className="equipment-detail-section equipment-detail-meta">
      <p>{owner ? `当前归属 · ${owner}` : '未穿戴'}</p>
      {item.locked ? <p className="equipment-detail-lock"><LockKeyhole size={12} aria-hidden="true" />已锁定</p> : <p>未锁定</p>}
    </div>
  </div>
}

export function WeaponTooltip({ item, current, anchor, id }: { item: WeaponInstance; current?: WeaponInstance; anchor: HTMLElement; id: string }) {
  return <EquipmentTooltipSurface anchor={anchor} id={id} pair={Boolean(current)}>
    <div className="equipment-tooltip-cards">
      <WeaponItemDetails item={item} label={current ? '拟穿戴' : undefined} />
      {current && <WeaponItemDetails item={current} label="当前武器" />}
    </div>
  </EquipmentTooltipSurface>
}

export const defaultWeaponFilters = { type: '', rarity: '', level: '', refinement: '', equipped: '', locked: '' }
export type WeaponFilters = typeof defaultWeaponFilters

export function filterWeapons(weapons: readonly WeaponInstance[], filters: WeaponFilters) {
  return weapons.filter(item => {
    const template = weaponTemplates[item.templateId]
    return (!filters.type || template.weaponType === filters.type)
      && (!filters.rarity || template.rarity === filters.rarity)
      && (!filters.level || item.upgradeLevel === Number(filters.level))
      && (!filters.refinement || (filters.refinement === 'none'
        ? !isWeaponRefinable(template)
        : isWeaponRefinable(template) && item.refinementLevel === Number(filters.refinement)))
      && (!filters.equipped || Boolean(item.equippedTo) === (filters.equipped === 'yes'))
      && (!filters.locked || item.locked === (filters.locked === 'yes'))
  })
}

const upgradeLevels = Array.from({ length: Math.max(...Object.values(equipmentRarities).map(entry => entry.maxLevel)) + 1 }, (_, index) => index)
const refinementLevels = Array.from({ length: weaponMaxRefinement }, (_, index) => index + 1)

export function WeaponFilterControls({ filters, change, compact = false }: {
  filters: WeaponFilters
  change: (filters: WeaponFilters) => void
  compact?: boolean
}) {
  const field = compact ? undefined : 'field'
  return <div className={compact ? 'loadout-options' : 'controls'}>
    <label className={field}>类别<select value={filters.type} onChange={event => change({ ...filters, type: event.target.value })}>
      <option value="">全部类别</option>
      {Object.entries(weaponTypes).map(([id, type]) => <option key={id} value={id}>{type.name}</option>)}
    </select></label>
    <label className={field}>品质<select value={filters.rarity} onChange={event => change({ ...filters, rarity: event.target.value })}>
      <option value="">全部品质</option>
      {Object.entries(equipmentRarities).map(([id, rarity]) => <option key={id} value={id}>{rarity.name}</option>)}
    </select></label>
    <label className={field}>强化<select value={filters.level} onChange={event => change({ ...filters, level: event.target.value })}>
      <option value="">全部等级</option>
      {upgradeLevels.map(level => <option key={level} value={level}>+{level}</option>)}
    </select></label>
    <label className={field}>精炼<select value={filters.refinement} onChange={event => change({ ...filters, refinement: event.target.value })}>
      <option value="">全部精炼</option>
      <option value="none">无精炼</option>
      {refinementLevels.map(level => <option key={level} value={level}>R{level}</option>)}
    </select></label>
    <label className={field}>穿戴<select value={filters.equipped} onChange={event => change({ ...filters, equipped: event.target.value })}>
      <option value="">全部状态</option><option value="yes">已穿戴</option><option value="no">未穿戴</option>
    </select></label>
    <label className={field}>锁定<select value={filters.locked} onChange={event => change({ ...filters, locked: event.target.value })}>
      <option value="">全部状态</option><option value="yes">已锁定</option><option value="no">未锁定</option>
    </select></label>
  </div>
}
