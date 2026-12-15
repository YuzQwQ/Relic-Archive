import { ArrowRight, Hammer, LockKeyhole, Shield, Sparkles, Star, UnlockKeyhole, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { DragEvent, ReactNode } from 'react'
import { characters, equipmentRarities, equipmentSlots, equipmentTemplates, sets as equipmentSets } from '../content'
import type { EquipmentRarity, EquipmentSlot } from '../content'
import { isWeaponRefinable, weaponTemplates, weaponTypes } from '../content/weapons'
import { assetUrl } from '../rendering'
import { canEquipWeapon, equipItem, equipWeapon, getEquipped, getEquippedWeapon, listEquipment, toggleLocked, toggleWeaponLocked, unequipItem, unequipWeapon } from '../systems'
import type { EquipmentInstance, SaveData, WeaponInstance } from '../systems'
import { EquipmentComparisonPanel, EquipmentItemDetails, EquipmentTooltip, getEquipmentComparison } from './EquipmentDetails'
import { EquipmentForge } from './EquipmentForge'
import { EquipmentQuality } from './EquipmentQuality'
import { defaultWeaponFilters, filterWeapons, WeaponFilterControls, WeaponIcon, WeaponItemDetails, WeaponMarks, WeaponTooltip } from './WeaponItems'
import { WeaponWorkshop } from './WeaponWorkshop'
import './equipment-loadout.css'

const dragType = 'application/x-relic-equipment'
type Sort = 'newest' | 'tier' | 'rarity' | 'slot' | 'set'
type Origin = 'inventory' | 'equipped'
type Change = (update: (save: SaveData) => SaveData) => void
type LoadoutSlot = EquipmentSlot | 'weapon'
type DraggedItem = { id: string; slot: LoadoutSlot; characterId: string; origin: Origin }
type Hover = { id: string; anchor: HTMLElement; origin: Origin }
type Selection = { id: string; origin: Origin }
type Transfer = { itemId: string; targetId: string; ownerId: string; weapon?: boolean }
type DropTarget = LoadoutSlot | 'warehouse'
export type LoadoutView = 'gear' | 'abilities' | 'promotion'

export function EquipmentLoadout({ save, active, change, identity, sets, attributes, view, setView, abilities, promotion }: {
  save: SaveData
  active: string
  change: Change
  identity: ReactNode
  sets: ReactNode
  attributes: ReactNode
  view: LoadoutView
  setView: (view: LoadoutView) => void
  abilities: ReactNode
  promotion?: ReactNode
}) {
  const [slotFilter, setSlotFilter] = useState<LoadoutSlot | ''>('')
  const [weaponFilters, setWeaponFilters] = useState(defaultWeaponFilters)
  const [notice, setNotice] = useState('')
  const [setFilter, setSetFilter] = useState('')
  const [rarityFilter, setRarityFilter] = useState<EquipmentRarity | ''>('')
  const [unwornOnly, setUnwornOnly] = useState(false)
  const [hideLocked, setHideLocked] = useState(false)
  const [sort, setSort] = useState<Sort>('newest')
  const [selected, setSelected] = useState<Selection>()
  const [hovered, setHovered] = useState<Hover>()
  const [dragged, setDragged] = useState<DraggedItem>()
  const [dropTarget, setDropTarget] = useState<DropTarget>()
  const [transfer, setTransfer] = useState<Transfer>()
  const [forgeTarget, setForgeTarget] = useState<string>()
  const [workshop, setWorkshop] = useState<{ id: string; mode: 'upgrade' | 'refine' }>()
  const tooltipId = useId()
  const dragRef = useRef<DraggedItem>(undefined)
  const book = useRef<HTMLDivElement>(null)
  const role = characters[active]
  const weaponLabel = weaponTypes[role.weaponType].name
  const worn = getEquipped(save, active)
  const wornBySlot = new Map(worn.map(item => [equipmentTemplates[item.templateId].slot, item]))
  const wornWeapon = getEquippedWeapon(save, active)
  const wornWeaponTemplate = wornWeapon && weaponTemplates[wornWeapon.templateId]
  const wornWeaponLabel = wornWeapon && wornWeaponTemplate
    ? `${wornWeaponTemplate.name}，强化 +${wornWeapon.upgradeLevel}${isWeaponRefinable(wornWeaponTemplate) ? `，精炼 R${wornWeapon.refinementLevel}` : ''}`
    : '空槽'
  const browsingWeapons = slotFilter === 'weapon'
  const weaponItems = browsingWeapons ? filterWeapons(save.weapons, weaponFilters).reverse() : []
  const items = listEquipment(save, {
    slot: slotFilter && slotFilter !== 'weapon' ? slotFilter : undefined,
    set: setFilter || undefined,
    rarity: rarityFilter || undefined,
    sort: sort === 'set' ? 'newest' : sort,
  }).filter(item => (!unwornOnly || !item.equippedTo) && (!hideLocked || !item.locked))
  if (sort === 'set') {
    const setName = (item: EquipmentInstance) => equipmentSets[equipmentTemplates[item.templateId].set ?? '']?.name ?? '散件'
    items.sort((left, right) => setName(left).localeCompare(setName(right), 'zh-CN'))
  }
  const selectedItem = selected && save.equipment.find(item => item.id === selected.id)
  const selectedWeapon = selected && save.weapons.find(item => item.id === selected.id)
  const selectedComparison = selectedItem && selected?.origin === 'inventory'
    ? getEquipmentComparison(save, active, selectedItem.id) : undefined
  const tooltipVisible = hovered && !dragged && !transfer && !forgeTarget && !workshop
  const hoveredItem = tooltipVisible && save.equipment.find(item => item.id === hovered.id)
  const hoveredWeapon = tooltipVisible && save.weapons.find(item => item.id === hovered.id)
  const pendingItem = transfer && (transfer.weapon ? save.weapons : save.equipment).find(item => item.id === transfer.itemId)
  const forgeItem = forgeTarget && save.equipment.find(item => item.id === forgeTarget)
  const workshopItem = workshop && save.weapons.find(item => item.id === workshop.id)
  const displayedCount = browsingWeapons ? weaponItems.length : items.length
  const storedCount = browsingWeapons ? save.weapons.length : save.equipment.length

  function finishDrag() {
    dragRef.current = undefined
    setDragged(undefined)
    setDropTarget(undefined)
  }

  useEffect(() => {
    function cancel(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (dragRef.current) finishDrag()
      setHovered(undefined)
    }
    window.addEventListener('keydown', cancel, true)
    return () => window.removeEventListener('keydown', cancel, true)
  }, [])

  function beginDrag(event: DragEvent<HTMLButtonElement>, id: string, slot: LoadoutSlot, origin: Origin) {
    if (origin === 'equipped') setView('gear')
    const drag = { id, slot, characterId: active, origin }
    event.dataTransfer.setData(dragType, id)
    event.dataTransfer.effectAllowed = 'move'
    const icon = event.currentTarget.querySelector<HTMLImageElement>('[data-item-icon]')
    if (icon) event.dataTransfer.setDragImage(icon, icon.width / 2, icon.height / 2)
    dragRef.current = drag
    setDragged(drag)
    setHovered(undefined)
    setDropTarget(undefined)
    setNotice('')
  }

  function requestEquip(item: EquipmentInstance) {
    setNotice('')
    if (item.equippedTo === active) return
    if (item.equippedTo) {
      setHovered(undefined)
      setTransfer({ itemId: item.id, targetId: active, ownerId: item.equippedTo })
      return
    }
    // A transfer always needs confirmation, even if ownership changed since this button rendered.
    change(current => current.equipment.find(entry => entry.id === item.id)?.equippedTo
      ? current : equipItem(current, active, item.id))
  }

  function requestWeapon(item: WeaponInstance) {
    if (item.equippedTo === active) return
    if (!canEquipWeapon(save, active, item.id)) {
      setNotice(`${role.name}只能装备${weaponLabel}。`)
      return
    }
    setNotice('')
    if (item.equippedTo) {
      setHovered(undefined)
      setTransfer({ itemId: item.id, targetId: active, ownerId: item.equippedTo, weapon: true })
      return
    }
    change(current => current.weapons.find(entry => entry.id === item.id)?.equippedTo
      ? current : equipWeapon(current, active, item.id))
  }

  function confirmTransfer() {
    if (!transfer) return
    const { itemId, targetId, ownerId, weapon } = transfer
    if (targetId === active) {
      change(current => {
        const items = weapon ? current.weapons : current.equipment
        if (items.find(item => item.id === itemId)?.equippedTo !== ownerId) return current
        return weapon ? equipWeapon(current, targetId, itemId) : equipItem(current, targetId, itemId)
      })
    }
    setTransfer(undefined)
  }

  function canDrop(drag: DraggedItem, target: DropTarget) {
    return drag.characterId === active && (target === 'warehouse'
      ? drag.origin === 'equipped'
      : drag.origin === 'inventory' && drag.slot === target
        && (target !== 'weapon' || canEquipWeapon(save, active, drag.id)))
  }

  function allowDrop(event: DragEvent<HTMLElement>, target: DropTarget) {
    const drag = dragRef.current
    if (!drag) return
    event.preventDefault()
    const legal = canDrop(drag, target)
    event.dataTransfer.dropEffect = legal ? 'move' : 'none'
    setDropTarget(legal ? target : undefined)
    if (target === 'weapon' && drag.slot === 'weapon' && drag.origin === 'inventory' && !legal) {
      setNotice(`${role.name}只能装备${weaponLabel}。`)
    }
  }

  function leaveDrop(event: DragEvent<HTMLElement>, target: DropTarget) {
    if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
      setDropTarget(current => current === target ? undefined : current)
    }
  }

  function drop(event: DragEvent<HTMLElement>, target: DropTarget) {
    const drag = dragRef.current
    if (!drag) return
    event.preventDefault()
    const received = event.dataTransfer.getData(dragType)
    finishDrag()
    if (received !== drag.id || !canDrop(drag, target)) return
    if (drag.slot === 'weapon') {
      const weapon = save.weapons.find(entry => entry.id === drag.id)
      if (!weapon) return
      if (target === 'warehouse') change(current => unequipWeapon(current, active, weapon.id))
      else requestWeapon(weapon)
      return
    }
    const item = save.equipment.find(entry => entry.id === drag.id)
    if (!item) return
    if (target === 'warehouse') change(current => unequipItem(current, active, item.id))
    else requestEquip(item)
  }

  function showDetails(item: EquipmentInstance | WeaponInstance, origin: Origin, anchor: HTMLElement) {
    if (!dragRef.current && !transfer && !forgeTarget && !workshop) setHovered({ id: item.id, anchor, origin })
  }

  function dismissDetails(anchor: HTMLElement) {
    setHovered(current => current?.anchor === anchor ? undefined : current)
  }

  function showView(next: LoadoutView) {
    setView(next)
    const panel = book.current
    if (panel && window.matchMedia('(max-width: 720px)').matches && panel.getBoundingClientRect().top > window.innerHeight / 3) {
      setHovered(undefined)
      requestAnimationFrame(() => panel.scrollIntoView({ block: 'start' }))
    }
  }

  function browse(slot: LoadoutSlot | '', selection?: Selection) {
    showView('gear')
    setSlotFilter(slot)
    setSelected(selection)
    setNotice('')
  }

  function openWorkshop(id: string, mode: 'upgrade' | 'refine') {
    setHovered(undefined)
    setWorkshop({ id, mode })
  }

  const toolbar = selected && selectedItem && <div className="loadout-selected" data-rarity={selectedItem.rarity}>
    <div className="loadout-selected-head">
      <div><strong className="equipment-name">{equipmentTemplates[selectedItem.templateId].name}</strong>
        <p><EquipmentQuality rarity={selectedItem.rarity} /> · {selectedItem.equippedTo ? `装备于 ${characters[selectedItem.equippedTo]?.name ?? selectedItem.equippedTo}` : '未穿戴'}</p>
      </div>
      <div className="loadout-selected-actions">
        {selectedItem.equippedTo === active
          ? <button type="button" className="btn btn-small" onClick={() => change(current => unequipItem(current, active, selectedItem.id))}>卸下装备</button>
          : <button type="button" className="btn btn-primary btn-small" onClick={() => requestEquip(selectedItem)}>穿戴装备</button>}
        <button type="button" className="btn btn-small" onClick={() => { setHovered(undefined); setForgeTarget(selectedItem.id) }}>
          <Hammer size={15} aria-hidden="true" />强化
        </button>
        <button type="button" className="btn btn-small" aria-label={selectedItem.locked ? '解锁装备' : '锁定装备'}
          title={selectedItem.locked ? '解锁装备' : '锁定装备'} aria-pressed={selectedItem.locked}
          onClick={() => change(current => toggleLocked(current, selectedItem.id))}>
          {selectedItem.locked ? <LockKeyhole size={15} /> : <UnlockKeyhole size={15} />}
        </button>
        <button type="button" className="btn btn-quiet btn-small" aria-label="关闭装备选择" onClick={() => setSelected(undefined)}><X size={15} /></button>
      </div>
    </div>
    <details>
      <summary>装备详情</summary>
      <EquipmentItemDetails item={selectedItem} save={save} characterId={active} origin={selected.origin} />
      {selectedComparison && <EquipmentComparisonPanel comparison={selectedComparison} />}
    </details>
  </div>
  const weaponTemplate = selectedWeapon && weaponTemplates[selectedWeapon.templateId]
  const weaponToolbar = selectedWeapon && weaponTemplate && <div className="loadout-selected" data-rarity={weaponTemplate.rarity}>
    <div className="loadout-selected-head">
      <div>
        <strong className="equipment-name">{weaponTemplate.name} +{selectedWeapon.upgradeLevel}</strong>
        <p><EquipmentQuality rarity={weaponTemplate.rarity} /> · {weaponTypes[weaponTemplate.weaponType].name}
          {selectedWeapon.equippedTo && ` · 装备于 ${characters[selectedWeapon.equippedTo]?.name ?? selectedWeapon.equippedTo}`}</p>
      </div>
      <div className="loadout-selected-actions">
        {selectedWeapon.equippedTo === active
          ? <button type="button" className="btn btn-small" onClick={() => change(current => unequipWeapon(current, active, selectedWeapon.id))}>卸下武器</button>
          : <button type="button" className="btn btn-primary btn-small" disabled={!canEquipWeapon(save, active, selectedWeapon.id)}
            onClick={() => requestWeapon(selectedWeapon)}>穿戴武器</button>}
        <button type="button" className="btn btn-small" onClick={() => openWorkshop(selectedWeapon.id, 'upgrade')}><Hammer size={15} aria-hidden="true" />强化</button>
        {isWeaponRefinable(weaponTemplate) && <button type="button" className="btn btn-small" onClick={() => openWorkshop(selectedWeapon.id, 'refine')}>精炼</button>}
        <button type="button" className="btn btn-small" aria-label={selectedWeapon.locked ? '解锁武器' : '锁定武器'}
          title={selectedWeapon.locked ? '解锁武器' : '锁定武器'} aria-pressed={selectedWeapon.locked}
          onClick={() => change(current => toggleWeaponLocked(current, selectedWeapon.id))}>
          {selectedWeapon.locked ? <LockKeyhole size={15} /> : <UnlockKeyhole size={15} />}
        </button>
        <button type="button" className="btn btn-quiet btn-small" aria-label="关闭武器选择" onClick={() => setSelected(undefined)}><X size={15} /></button>
      </div>
    </div>
    {weaponTemplate.weaponType !== role.weaponType && <p className="loadout-hint">{role.name}只能装备{weaponLabel}。</p>}
    <details>
      <summary>武器详情</summary>
      <WeaponItemDetails item={selectedWeapon} />
    </details>
  </div>

  return <div className="equipment-loadout" data-dragging={Boolean(dragged)}>
    <section className="loadout-profile" aria-label={`${role.name}配装`}>
      {identity}
      <div className="loadout-armory" aria-label="装备槽">
        <div className="loadout-portrait">
          <img className="character-sprite" src={assetUrl('characters', role.sprite)} alt={role.name} draggable={false} />
        </div>
        {equipmentSlots.map(slot => {
          const item = wornBySlot.get(slot.id)
          const template = item && equipmentTemplates[item.templateId]
          const legal = Boolean(dragged && canDrop(dragged, slot.id))
          return <button type="button" className="loadout-slot loadout-tile" key={slot.id}
            data-equip-slot={slot.id} data-equipped-item={item?.id} data-tier={template?.tier} data-rarity={item?.rarity}
            data-valid={legal} data-over={dropTarget === slot.id} data-source={dragged?.id === item?.id && Boolean(dragged) && dragged?.origin === 'equipped'}
            data-muted={Boolean(dragged && !legal)} aria-pressed={slotFilter === slot.id}
            aria-label={`${slot.name}装备槽，${template?.name ?? '空槽'}${item ? `，${equipmentRarities[item.rarity].name}` : ''}${item?.locked ? '，已锁定' : ''}`}
            aria-describedby={hoveredItem && hovered?.origin === 'equipped' && hoveredItem.id === item?.id ? tooltipId : undefined}
            draggable={Boolean(item)} onDragStart={event => { if (item) beginDrag(event, item.id, slot.id, 'equipped') }}
            onDragEnd={finishDrag} onDragOver={event => allowDrop(event, slot.id)}
            onDragLeave={event => leaveDrop(event, slot.id)} onDrop={event => drop(event, slot.id)}
            onClick={() => browse(slot.id, item && { id: item.id, origin: 'equipped' })}
            onContextMenu={event => {
              if (!item) return
              event.preventDefault()
              setHovered(undefined)
              change(current => unequipItem(current, active, item.id))
            }}
            onMouseEnter={event => { if (item) showDetails(item, 'equipped', event.currentTarget) }}
            onMouseLeave={event => dismissDetails(event.currentTarget)}
            onFocus={event => { if (item) showDetails(item, 'equipped', event.currentTarget) }}
            onBlur={event => dismissDetails(event.currentTarget)}>
            <img className="pixel" data-item-icon src={assetUrl('equipment', template?.icon ?? slot.icon)} alt="" draggable={false} />
            <span>{slot.name}</span>
            {item && <ItemMarks item={item} showOwner={false} />}
          </button>
        })}
        <button type="button" className="loadout-slot loadout-tile loadout-weapon-slot" data-weapon-slot={role.weaponType}
          data-equipped-item={wornWeapon?.id} data-rarity={wornWeaponTemplate?.rarity}
          data-valid={Boolean(dragged && canDrop(dragged, 'weapon'))} data-over={dropTarget === 'weapon'}
          data-source={dragged?.origin === 'equipped' && dragged.id === wornWeapon?.id}
          data-muted={Boolean(dragged && !canDrop(dragged, 'weapon'))}
          aria-label={`武器装备槽，${weaponLabel}，${wornWeaponLabel}`}
          aria-pressed={browsingWeapons} draggable={Boolean(wornWeapon)}
          aria-describedby={hoveredWeapon && hovered?.origin === 'equipped' && hoveredWeapon.id === wornWeapon?.id ? tooltipId : undefined}
          onClick={() => {
            setWeaponFilters({ ...defaultWeaponFilters, type: role.weaponType })
            browse('weapon', wornWeapon && { id: wornWeapon.id, origin: 'equipped' })
          }} onDragStart={event => { if (wornWeapon) beginDrag(event, wornWeapon.id, 'weapon', 'equipped') }}
          onDragEnd={finishDrag} onDragOver={event => allowDrop(event, 'weapon')}
          onDragLeave={event => leaveDrop(event, 'weapon')} onDrop={event => drop(event, 'weapon')}
          onContextMenu={event => {
            if (!wornWeapon) return
            event.preventDefault()
            setHovered(undefined)
            change(current => unequipWeapon(current, active, wornWeapon.id))
          }}
          onMouseEnter={event => { if (wornWeapon) showDetails(wornWeapon, 'equipped', event.currentTarget) }}
          onMouseLeave={event => dismissDetails(event.currentTarget)}
          onFocus={event => { if (wornWeapon) showDetails(wornWeapon, 'equipped', event.currentTarget) }}
          onBlur={event => dismissDetails(event.currentTarget)}>
          <WeaponIcon type={role.weaponType} icon={wornWeaponTemplate?.icon} size={26} />
          {!wornWeapon && <span>{weaponLabel}</span>}
          {wornWeapon && <WeaponMarks item={wornWeapon} />}
        </button>
        <p className="loadout-worn-count">装备 {worn.length + Number(Boolean(wornWeapon))} / {equipmentSlots.length + 1}</p>
      </div>
      <div className="character-biography">
        <p>{role.biography}</p>
        {role.lines && <p>「{role.lines.recruit}」</p>}
      </div>
      {attributes}
    </section>
    <div className="loadout-book" ref={book}>
      <div className="loadout-views" role="group" aria-label="角色养成">
        <button type="button" aria-pressed={view === 'gear'} onClick={() => showView('gear')}><Shield size={16} />装备</button>
        <button type="button" aria-pressed={view === 'abilities'} onClick={() => showView('abilities')}><Sparkles size={16} />技能</button>
        {promotion && <button type="button" aria-pressed={view === 'promotion'} onClick={() => showView('promotion')}><Star size={16} />升星</button>}
      </div>
      {view === 'abilities' && abilities}
      {view === 'promotion' && promotion}
      {view === 'gear' && <section className="loadout-warehouse" data-loadout-warehouse data-over={dropTarget === 'warehouse'}
        aria-label="装备仓库" onDragOver={event => allowDrop(event, 'warehouse')}
        onDragLeave={event => leaveDrop(event, 'warehouse')} onDrop={event => drop(event, 'warehouse')}>
        <header className="loadout-warehouse-head"><h2>装备仓库</h2><span>{displayedCount === storedCount ? displayedCount : `${displayedCount} / ${storedCount}`} 件</span></header>
        <div className="loadout-filters" role="group" aria-label="装备部位">
          <button type="button" aria-pressed={slotFilter === ''} onClick={() => browse('')}>防具与饰品</button>
          {equipmentSlots.map(slot => <button type="button" key={slot.id} aria-pressed={slotFilter === slot.id} onClick={() => browse(slot.id)}>{slot.name}</button>)}
          <button type="button" aria-pressed={browsingWeapons} onClick={() => { setWeaponFilters(defaultWeaponFilters); browse('weapon') }}>武器</button>
        </div>
        {browsingWeapons ? <WeaponFilterControls filters={weaponFilters} change={setWeaponFilters} compact /> : <div className="loadout-options">
          <label>套装<select aria-label="按套装筛选" value={setFilter} onChange={event => setSetFilter(event.target.value)}>
            <option value="">全部套装</option><option value="none">散件</option>
            {Object.values(equipmentSets).map(set => <option key={set.id} value={set.id}>{set.name}</option>)}
          </select></label>
          <label>品质<select aria-label="按品质筛选" value={rarityFilter} onChange={event => setRarityFilter(event.target.value as EquipmentRarity | '')}>
            <option value="">全部品质</option>
            {Object.entries(equipmentRarities).map(([id, rarity]) => <option key={id} value={id}>{rarity.name}</option>)}
          </select></label>
          <label>排序<select aria-label="装备排序" value={sort} onChange={event => setSort(event.target.value as Sort)}>
            <option value="newest">最近获得</option><option value="tier">装备阶段</option>
            <option value="rarity">装备品质</option><option value="slot">装备部位</option><option value="set">所属套装</option>
          </select></label>
          <label className="loadout-toggle"><input type="checkbox" checked={unwornOnly} onChange={event => setUnwornOnly(event.target.checked)} />仅显示未穿戴</label>
          <label className="loadout-toggle"><input type="checkbox" checked={hideLocked} onChange={event => setHideLocked(event.target.checked)} />隐藏锁定装备</label>
        </div>}
        <div className="loadout-grid-scroll" aria-label="装备格">
          {!displayedCount && <p className="loadout-empty">{storedCount ? '没有符合条件的装备' : browsingWeapons ? '暂无武器' : '仓库为空'}</p>}
          <div className="loadout-inventory-grid">
            {browsingWeapons ? weaponItems.map(item => {
              const template = weaponTemplates[item.templateId]
              const owner = item.equippedTo ? characters[item.equippedTo]?.name ?? item.equippedTo : undefined
              return <button type="button" className="loadout-tile loadout-item" key={item.id} data-inventory-weapon={item.id}
                data-rarity={template.rarity} data-source={dragged?.origin === 'inventory' && dragged.id === item.id}
                aria-pressed={selected?.id === item.id && selected.origin === 'inventory'}
                aria-label={`${template.name}，${weaponTypes[template.weaponType].name}，强化 +${item.upgradeLevel}${isWeaponRefinable(template) ? `，精炼 R${item.refinementLevel}` : ''}${owner ? `，装备于 ${owner}` : ''}${item.locked ? '，已锁定' : ''}`}
                aria-describedby={hoveredWeapon && hovered?.origin === 'inventory' && hoveredWeapon.id === item.id ? tooltipId : undefined}
                draggable onDragStart={event => beginDrag(event, item.id, 'weapon', 'inventory')} onDragEnd={finishDrag}
                onClick={() => { setSelected({ id: item.id, origin: 'inventory' }); setNotice('') }} onDoubleClick={() => requestWeapon(item)}
                onMouseEnter={event => showDetails(item, 'inventory', event.currentTarget)} onMouseLeave={event => dismissDetails(event.currentTarget)}
                onFocus={event => showDetails(item, 'inventory', event.currentTarget)} onBlur={event => dismissDetails(event.currentTarget)}>
                <WeaponIcon type={template.weaponType} icon={template.icon} size={31} />
                <WeaponMarks item={item} showOwner />
              </button>
            }) : items.map(item => {
              const template = equipmentTemplates[item.templateId]
              return <button type="button" className="loadout-tile loadout-item" key={item.id} data-inventory-item={item.id}
                data-tier={template.tier} data-rarity={item.rarity} data-source={dragged?.origin === 'inventory' && dragged.id === item.id}
                aria-pressed={selected?.id === item.id && selected.origin === 'inventory'}
                aria-label={`${template.name}，${item.equippedTo ? `装备于 ${characters[item.equippedTo]?.name ?? item.equippedTo}` : '未穿戴'}，${equipmentRarities[item.rarity].name}${item.locked ? '，已锁定' : ''}`}
                aria-describedby={hoveredItem && hovered?.origin === 'inventory' && hoveredItem.id === item.id ? tooltipId : undefined}
                draggable onDragStart={event => beginDrag(event, item.id, template.slot, 'inventory')} onDragEnd={finishDrag}
                onClick={() => setSelected({ id: item.id, origin: 'inventory' })} onDoubleClick={() => requestEquip(item)}
                onMouseEnter={event => showDetails(item, 'inventory', event.currentTarget)} onMouseLeave={event => dismissDetails(event.currentTarget)}
                onFocus={event => showDetails(item, 'inventory', event.currentTarget)} onBlur={event => dismissDetails(event.currentTarget)}>
                <img className="pixel" data-item-icon src={assetUrl('equipment', template.icon)} alt="" draggable={false} />
                <ItemMarks item={item} showOwner />
              </button>
            })}
            {Array.from({ length: Math.max(0, 12 - displayedCount) }, (_, index) =>
              <span key={index} className="loadout-grid-empty" aria-hidden="true" />)}
          </div>
        </div>
        {notice && <p className="loadout-hint" role="status">{notice}</p>}
        {(weaponToolbar || toolbar) || <p className="loadout-hint">{dropTarget === 'warehouse' ? '松开以卸下装备' : '点击查看详情，双击或拖到对应槽位穿戴'}</p>}
        {sets}
      </section>}
    </div>
    {hovered && hoveredItem && hovered.anchor.isConnected && <EquipmentTooltip id={tooltipId} item={hoveredItem} save={save} characterId={active} anchor={hovered.anchor} origin={hovered.origin} />}
    {hovered && hoveredWeapon && hovered.anchor.isConnected && <WeaponTooltip id={tooltipId} item={hoveredWeapon}
      current={hovered.origin === 'inventory' && wornWeapon?.id !== hoveredWeapon.id
        && weaponTemplates[hoveredWeapon.templateId].weaponType === role.weaponType ? wornWeapon : undefined} anchor={hovered.anchor} />}
    {transfer && pendingItem && pendingItem.equippedTo === transfer.ownerId && <TransferDialog
      name={(transfer.weapon ? weaponTemplates : equipmentTemplates)[pendingItem.templateId].name} ownerId={transfer.ownerId} targetId={transfer.targetId}
      cancel={() => setTransfer(undefined)} confirm={confirmTransfer} />}
    {forgeItem && <EquipmentForge key={forgeItem.id} target={forgeItem} save={save} change={change} close={() => setForgeTarget(undefined)} />}
    {workshop && workshopItem && <WeaponWorkshop key={workshopItem.id} mode={workshop.mode}
      target={workshopItem} save={save} change={change} close={() => setWorkshop(undefined)} />}
  </div>
}

function ItemMarks({ item, showOwner }: { item: EquipmentInstance; showOwner: boolean }) {
  const owner = item.equippedTo && characters[item.equippedTo]
  return <>
    {item.locked && <span className="loadout-item-lock" aria-hidden="true"><LockKeyhole size={11} /></span>}
    {item.upgradeLevel > 0 && <span className="loadout-item-upgrade" aria-hidden="true">+{item.upgradeLevel}</span>}
    {showOwner && <span className="loadout-item-stars" aria-hidden="true">{'★'.repeat(equipmentRarities[item.rarity].stars)}</span>}
    {showOwner && owner && <span className="loadout-item-owner" title={`装备于 ${owner.name}`}><img className="character-sprite" src={assetUrl('characters', owner.sprite)} alt="" draggable={false} /></span>}
  </>
}

function TransferDialog({ name, ownerId, targetId, cancel, confirm }: {
  name: string
  ownerId: string
  targetId: string
  cancel: () => void
  confirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const description = useId()
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    return () => { if (element?.open) element.close() }
  }, [])
  return <dialog className="loadout-transfer" ref={dialog} aria-labelledby={title} aria-describedby={description} onCancel={cancel}>
    <h2 id={title}>转移装备</h2>
    <p id={description}>将「{name}」从 <strong>{characters[ownerId]?.name ?? ownerId}</strong> 转移给 <strong>{characters[targetId].name}</strong>？</p>
    <div className="loadout-transfer-actions">
      <button type="button" className="btn" autoFocus onClick={cancel}>取消</button>
      <button type="button" className="btn btn-primary" onClick={confirm}>确认转移 <ArrowRight size={15} /></button>
    </div>
  </dialog>
}
