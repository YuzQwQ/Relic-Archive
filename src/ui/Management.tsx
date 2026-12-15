import { Check, ChevronsRight, Flag, LockKeyhole, Plus, UnlockKeyhole, UserMinus, UsersRound } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import type { DragEvent } from 'react'
import { characters, equipmentRarities, equipmentSlots, equipmentTemplates, getAccessoryEffect, sets, skills } from '../content'
import type { EquipmentRarity, EquipmentSlot } from '../content'
import { isWeaponRefinable, weaponTemplates } from '../content/weapons'
import { STAT_DEFINITIONS } from '../core/attributes'
import { adjacentLaneIndices, hasClearLaneAhead, sameCell } from '../core/grid'
import type { Cell, GridIndex } from '../core/types'
import { assetUrl } from '../rendering'
import { carriedSkill, getCharacterStats, getEquipmentAttributes, listEquipment, MAX_DEPLOYED, placeCharacter, removeCharacter, toggleLocked, toggleWeaponLocked } from '../systems'
import type { EquipmentInstance, SaveData } from '../systems'
import { CharacterRarityBadge } from './CharacterRarityBadge'
import { EquipmentItemDetails, EquipmentTooltip } from './EquipmentDetails'
import { Empty, PageHeading } from './shared'
import { modifierValue, StatsGrid } from './Stats'
import { defaultWeaponFilters, filterWeapons, WeaponFilterControls, WeaponIcon, WeaponItemDetails, WeaponMarks, WeaponTooltip } from './WeaponItems'
import './inventory.css'
import { WeaponWorkshop } from './WeaponWorkshop'
import './formation.css'

type ChangeSave = (change: (save: SaveData) => SaveData) => void
type TooltipTarget = { itemId: string; anchor: HTMLElement }
const indices = [0, 1, 2] as const
const lanes = ['上路', '中路', '下路']
const depths = ['前排', '中排', '后排']

export function ItemStats({ item }: { item: EquipmentInstance }) {
  const { base, main } = getEquipmentAttributes(item)
  const effect = getAccessoryEffect(item.templateId, item.rarity)
  return <div className="item-stats">
    <div className="item-stat-primary"><span>主属性 · {STAT_DEFINITIONS[main.stat].label}</span><strong>{modifierValue(main)}</strong></div>
    {base.length > 0 && <>
      <p className="item-stat-label">固定基础属性</p>
      {base.map(modifier => <div key={modifier.stat}><span>{STAT_DEFINITIONS[modifier.stat].label}</span><strong>{modifierValue(modifier)}</strong></div>)}
    </>}
    {item.affixes.length > 0 && <>
      <p className="item-stat-label">随机副词条</p>
      {item.affixes.map((modifier, index) => <div key={index}><span>{STAT_DEFINITIONS[modifier.stat].label}</span><strong>{modifierValue(modifier)}</strong></div>)}
    </>}
    {effect && <p className="item-accessory-effect"><strong>{effect.name}</strong> · {effect.description}</p>}
  </div>
}

export function Formation({ save, change, back, title = '编队' }: { save: SaveData; change: ChangeSave; back: () => void; title?: string }) {
  const [selection, setSelection] = useState<string | Cell>()
  const [preview, setPreview] = useState<string>()
  const [message, setMessage] = useState('')
  const selected = typeof selection === 'string' ? selection : undefined
  const target = typeof selection === 'object' ? selection : undefined
  const character = selected ? characters[selected] : undefined
  const assigned = save.formation.find(entry => entry.characterId === selected)
  const selectedGuard = selected && skills[carriedSkill(save, selected)].autoNeedsInterception
  const coveredLanes = selectedGuard && assigned?.depth === 0 ? adjacentLaneIndices(assigned.lane) : []
  const previewId = selected ?? preview ?? save.formation[0]?.characterId ?? save.characters[0]
  const full = save.formation.length >= MAX_DEPLOYED

  const select = (value?: string | Cell) => {
    setSelection(value)
    setMessage('')
  }
  const drag = (event: DragEvent, id: string) => {
    event.dataTransfer.setData('text/plain', id)
    event.dataTransfer.effectAllowed = 'move'
    select(id)
  }
  const assign = (characterId: string, lane: GridIndex, depth: GridIndex) => {
    if (full &&
      !save.formation.some(entry => entry.characterId === characterId || (entry.lane === lane && entry.depth === depth))) {
      select(characterId)
      setMessage('队伍已满，请点选要替换的角色。')
      return
    }
    change(current => placeCharacter(current, characterId, lane, depth))
    setPreview(characterId)
    select()
  }
  const choose = (id: string) => target ? assign(id, target.lane, target.depth) : select(selected === id ? undefined : id)
  const hint = target ? `${lanes[target.lane]}${depths[target.depth]} · ${full ? '选择出战队员移到此处。' : '选择队员部署到此处。'}`
    : !character ? '选择队员后点选阵位，或直接拖动角色。'
    : assigned ? '点空位移动，点队友交换位置。'
      : full ? '队伍已满，点选要替换的角色。' : '点空位出战，点队友替换。'

  return <div className="formation-page" onKeyDown={event => { if (event.key === 'Escape') select() }}>
    <PageHeading title={title} action={<button className="btn btn-primary" onClick={back}><Check size={16} /> 保存并返回</button>} />
    <div className="formation-layout">
      <section className="formation-field" aria-label="部署九宫格">
        <header className="formation-heading">
          <h2><Flag size={17} /> 出战阵容</h2>
          <span className="formation-capacity" aria-hidden="true">
            {Array.from({ length: MAX_DEPLOYED }, (_, i) => <i key={i} data-filled={i < save.formation.length} />)}
          </span>
          <strong>{save.formation.length} / {MAX_DEPLOYED}</strong>
          <span className="formation-facing">敌方 <ChevronsRight size={18} /></span>
        </header>
        <div className="formation-stage">
          <img src={assetUrl('backgrounds', 'ruins')} alt="" className="pixel formation-backdrop" />
          <div className="formation-grid" data-replace={selected && full && !assigned ? true : undefined}>
            <span />
            {([2, 1, 0] as const).map(depth => <span className="formation-axis" key={depth}>{depths[depth]}</span>)}
            {indices.map(lane => <FormationLane key={lane} lane={lane} covered={coveredLanes.includes(lane)} save={save}
              selection={selection} select={select} choose={choose} assign={assign} drag={drag} />)}
          </div>
        </div>
        <div className="formation-orders">
          {message ? <p role="alert">{message}</p> : <p role="status">
            {character && <strong>{character.name} · </strong>}{hint}
          </p>}
          <button className="btn btn-small" disabled={!assigned} onClick={() => {
            if (selected) change(current => removeCharacter(current, selected))
            select()
          }}><UserMinus size={14} /> 移除所选</button>
        </div>
        {selectedGuard && <p role="status" className="formation-effect gold">
          {coveredLanes.length ? `借一步可截击 ${coveredLanes.map(lane => lanes[lane]).join('、')} 的贯穿首击` : '部署在前排后，借一步可保护相邻路线'}
        </p>}
        {save.formation.map(entry => {
          const role = characters[entry.characterId]
          const passive = role.passives.find(passive => passive.rules?.clearLaneDamage)
          if (!passive) return null
          const clear = hasClearLaneAhead(entry, save.formation)
          const status = clear ? `${passive.name}生效 · 同路前方无遮挡`
            : `${passive.name}未生效 · ${entry.depth === 0 ? '位于前排' : '同路前方有队友'}`
          return <p key={entry.characterId} role="status" className={`formation-effect ${clear ? 'gold' : 'muted'}`}>{role.name} · {status}</p>
        })}
      </section>
      <section className="formation-roster">
        <header className="formation-heading">
          <h2><UsersRound size={17} /> 队员名册</h2>
          <span>{save.characters.length} 名</span>
        </header>
        <div className="formation-cards">
          {save.characters.map(id => {
            const role = characters[id]
            const deployed = save.formation.some(entry => entry.characterId === id)
            return <button key={id} className="formation-card" data-grade={role.rarity} aria-pressed={selected === id}
              onPointerEnter={() => setPreview(id)} onFocus={() => setPreview(id)}
              draggable onDragStart={event => drag(event, id)} onClick={() => choose(id)}>
              <CharacterRarityBadge rarity={role.rarity} />
              {deployed && <span className="formation-pennant" title="已部署" role="img" aria-label="已部署"><Check size={14} strokeWidth={3} /></span>}
              <img className="character-sprite" src={assetUrl('characters', role.sprite)} alt="" draggable={false} />
              <strong>{role.name}</strong><small>{role.role}</small>
            </button>
          })}
        </div>
        {previewId && <FormationProfile save={save} id={previewId} />}
      </section>
    </div>
  </div>
}

function FormationProfile({ save, id }: { save: SaveData; id: string }) {
  const character = characters[id]
  const skill = skills[carriedSkill(save, id)]
  return <div className="formation-profile">
    <div className="inline spread">
      <h3>{character.name} <small>{character.role}</small></h3>
      <span className="inline gold" title={skill.description}>
        <img className="pixel" src={assetUrl('skills', skill.icon)} width="20" height="20" alt="" />{skill.name}
      </span>
    </div>
    <StatsGrid stats={getCharacterStats(save, id)} />
  </div>
}

function FormationLane({ lane, covered, save, selection, select, choose, assign, drag }: {
  lane: GridIndex
  covered: boolean
  save: SaveData
  selection?: string | Cell
  select: (cell?: Cell) => void
  choose: (id: string) => void
  assign: (id: string, lane: GridIndex, depth: GridIndex) => void
  drag: (event: DragEvent, id: string) => void
}) {
  return <>
    <span className="formation-axis">{lanes[lane]}</span>
    {([2, 1, 0] as const).map(depth => {
      const entry = save.formation.find(position => position.lane === lane && position.depth === depth)
      const role = entry && characters[entry.characterId]
      const cell = { lane, depth }
      const active = typeof selection === 'object' ? sameCell(cell, selection) : !!selection && selection === role?.id
      return <button key={depth} className="formation-slot" aria-label={`${lanes[lane]}${depths[depth]}，${role?.name ?? '空位'}`}
        aria-pressed={active} data-interception-covered={covered || undefined}
        draggable={!!role} onDragStart={event => { if (role) drag(event, role.id) }}
        onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const id = event.dataTransfer.getData('text/plain'); if (save.characters.includes(id)) assign(id, lane, depth) }}
        onClick={() => {
          if (typeof selection === 'string') assign(selection, lane, depth)
          else if (role) choose(role.id)
          else select(active ? undefined : cell)
        }}>
        {role ? <>
          <img key={role.id} className="character-sprite" src={assetUrl('characters', role.sprite)} alt="" draggable={false} />
          <span>{role.name}</span>
        </> : <Plus size={22} />}
      </button>
    })}
  </>
}

export function Inventory({ save, change }: { save: SaveData; change: ChangeSave }) {
  const [section, setSection] = useState<'equipment' | 'weapons'>('equipment')
  return <div className="inventory-page">
    <PageHeading title="仓库" action={<div className="inventory-switch" role="group" aria-label="仓库分类">
      <button aria-pressed={section === 'equipment'} onClick={() => setSection('equipment')}>防具与饰品 <b>{save.equipment.length}</b></button>
      <button aria-pressed={section === 'weapons'} onClick={() => setSection('weapons')}>武器 <b>{save.weapons.length}</b></button>
    </div>} />
    <InventoryContents key={section} save={save} change={change} weapons={section === 'weapons'} />
  </div>
}

function InventoryContents({ save, change, weapons }: { save: SaveData; change: ChangeSave; weapons: boolean }) {
  const [slot, setSlot] = useState<EquipmentSlot | ''>('')
  const [set, setSet] = useState('')
  const [rarity, setRarity] = useState<EquipmentRarity | ''>('')
  const [sort, setSort] = useState<'newest' | 'tier' | 'rarity' | 'slot'>('newest')
  const [filters, setFilters] = useState(defaultWeaponFilters)
  const [workshop, setWorkshop] = useState<{ id: string; mode: 'upgrade' | 'refine' }>()
  const workshopItem = workshop && save.weapons.find(item => item.id === workshop.id)
  const [selected, select] = useState<string>()
  const [target, preview] = useState<TooltipTarget>()
  const tooltipId = useId()
  const items = weapons ? filterWeapons(save.weapons, filters).reverse()
    : listEquipment(save, { slot: slot || undefined, set: set || undefined, rarity: rarity || undefined, sort })
  const active = items.find(item => item.id === selected) ?? items[0]
  const details = target && items.find(item => item.id === target.itemId)
  const total = weapons ? save.weapons.length : save.equipment.length
  const template = active && ('rarity' in active ? equipmentTemplates[active.templateId] : weaponTemplates[active.templateId])

  useEffect(() => {
    const dismiss = (event: KeyboardEvent) => { if (event.key === 'Escape') preview(undefined) }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [])

  return <div className="inventory-layout">
    <section className="panel inventory-bag">
      {weapons ? <WeaponFilterControls filters={filters} change={setFilters} /> :
      <div className="controls">
        <label className="field">部位<select value={slot} onChange={event => setSlot(event.target.value as EquipmentSlot | '')}><option value="">全部部位</option>{equipmentSlots.map(slot => <option key={slot.id} value={slot.id}>{slot.name}</option>)}</select></label>
        <label className="field">套装<select value={set} onChange={event => setSet(event.target.value)}><option value="">全部套装</option><option value="none">散件</option>{Object.values(sets).map(set => <option key={set.id} value={set.id}>{set.name}</option>)}</select></label>
        <label className="field">品质<select value={rarity} onChange={event => setRarity(event.target.value as EquipmentRarity | '')}><option value="">全部品质</option>{Object.entries(equipmentRarities).map(([id, quality]) => <option key={id} value={id}>{quality.name}</option>)}</select></label>
        <label className="field">排序<select value={sort} onChange={event => setSort(event.target.value as typeof sort)}><option value="newest">最近获得</option><option value="rarity">装备品质</option><option value="tier">装备阶段</option><option value="slot">装备部位</option></select></label>
      </div>}
      <div className="inventory-count"><span>随身行囊</span>{items.length} / {total}</div>
      {!items.length && <Empty>{total ? '没有符合筛选条件的装备。' : weapons ? '仓库暂无武器。' : '仓库为空。挑战关卡可获得装备。'}</Empty>}
      <div className="inventory-slots" onScroll={() => preview(undefined)}>
        {items.map(item => {
          const entry = 'rarity' in item ? equipmentTemplates[item.templateId] : weaponTemplates[item.templateId]
          const quality = 'rarity' in item ? item.rarity : weaponTemplates[item.templateId].rarity
          const owner = item.equippedTo && characters[item.equippedTo]
          return <button className="loadout-tile loadout-item" key={item.id} data-rarity={quality}
            aria-pressed={active.id === item.id} aria-label={`${entry.name}，${equipmentRarities[quality].name}，强化 +${item.upgradeLevel}${owner ? '，装备于 ' + owner.name : ''}${item.locked ? '，已锁定' : ''}`}
            aria-describedby={details?.id === item.id ? tooltipId : undefined}
            onClick={() => { select(item.id); preview(undefined) }}
            onPointerEnter={event => { if (event.pointerType !== 'touch') preview({ itemId: item.id, anchor: event.currentTarget }) }}
            onFocus={event => { if (event.currentTarget.matches(':focus-visible')) preview({ itemId: item.id, anchor: event.currentTarget }) }}
            onPointerLeave={() => preview(undefined)} onBlur={() => preview(undefined)}>
            {'rarity' in item ? <>
              <img className="pixel" src={assetUrl('equipment', equipmentTemplates[item.templateId].icon)} alt="" />
              {item.locked && <span className="loadout-item-lock"><LockKeyhole size={11} /></span>}
              {item.upgradeLevel > 0 && <span className="loadout-item-upgrade">+{item.upgradeLevel}</span>}
              <span className="loadout-item-stars">{'★'.repeat(equipmentRarities[item.rarity].stars)}</span>
              {owner && <span className="loadout-item-owner"><img className="character-sprite" src={assetUrl('characters', owner.sprite)} alt="" /></span>}
            </> : <><WeaponIcon type={weaponTemplates[item.templateId].weaponType} icon={entry.icon} /><WeaponMarks item={item} showOwner /></>}
          </button>
        })}
        {Array.from({ length: Math.max(0, 24 - items.length) }, (_, i) => <span className="loadout-grid-empty" aria-hidden="true" key={i} />)}
      </div>
    </section>
    {active && <aside className="panel inventory-inspect" aria-label={template.name}>
      <div className="inventory-item" key={active.id}>
        {'rarity' in active ? <EquipmentItemDetails item={active} save={save} origin="warehouse" /> : <WeaponItemDetails item={active} />}
      </div>
      <div className="inline">
        {'rarity' in active ? <span className="gold compact">阶段 {equipmentTemplates[active.templateId].tier}</span> : <>
          <button className="btn btn-primary" onClick={() => setWorkshop({ id: active.id, mode: 'upgrade' })}>强化</button>
          {isWeaponRefinable(weaponTemplates[active.templateId]) && <button className="btn" onClick={() => setWorkshop({ id: active.id, mode: 'refine' })}>精炼</button>}
        </>}
        <button className="btn" aria-pressed={active.locked} aria-label={`${active.locked ? '解锁' : '锁定'}${template.name}`}
          onClick={() => change(current => weapons ? toggleWeaponLocked(current, active.id) : toggleLocked(current, active.id))}>
          {active.locked ? <><LockKeyhole size={15} />解锁</> : <><UnlockKeyhole size={15} />锁定</>}
        </button>
      </div>
    </aside>}
    {target && details && ('rarity' in details
      ? <EquipmentTooltip key={details.id} item={details} save={save} anchor={target.anchor} origin="warehouse" id={tooltipId} />
      : <WeaponTooltip key={details.id} item={details} anchor={target.anchor} id={tooltipId} />)}
    {workshop && workshopItem && <WeaponWorkshop key={workshopItem.id} mode={workshop.mode} target={workshopItem}
      save={save} change={change} close={() => setWorkshop(undefined)} />}
  </div>
}
