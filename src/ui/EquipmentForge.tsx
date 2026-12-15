import { ArrowRight, Hammer, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { equipmentTemplates, FORGE_MATERIAL_ID, resourceNames, weaponTemplates, weaponTypes } from '../content'
import { STAT_DEFINITIONS } from '../core/attributes'
import type { Modifier } from '../core/types'
import { assetUrl } from '../rendering'
import {
  getEquipmentAttributes, getEquipmentUpgradeProgress, getUpgradeFodder, getWeaponUpgradeProgress,
  previewEquipmentUpgrade, previewWeaponUpgrade, upgradeEquipment, upgradeWeapon,
} from '../systems'
import type { EquipmentInstance, SaveData, UpgradeFodder, WeaponInstance } from '../systems'
import { EquipmentQuality } from './EquipmentQuality'
import { displayNumber, modifierValue } from './Stats'
import { WeaponIcon } from './WeaponItems'
import './equipment-forge.css'

function FodderDescription({ item }: { item: UpgradeFodder }) {
  if (item.weapon) {
    const { type, refinable, refinementLevel } = item.weapon
    return <small>
      {weaponTypes[type].name}
      {refinable && ` · 精炼 R${refinementLevel}`}
      {refinementLevel > 1 && ` · 含 ${refinementLevel} 把同名武器`}
    </small>
  }
  if (item.equipment) {
    const { main } = getEquipmentAttributes(item.equipment)
    const affixes = item.equipment.affixes.map(entry => `${STAT_DEFINITIONS[entry.stat].label} ${modifierValue(entry)}`)
    return <small>
      {STAT_DEFINITIONS[main.stat].label} {modifierValue(main)}
      {affixes.length > 0 && <span>{affixes.join(' · ')}</span>}
    </small>
  }
}

function ForgeStatChange({ before, after, label }: { before: Modifier; after: Modifier; label?: string }) {
  return <div className="forge-preview-stat">
    <span>{label ?? STAT_DEFINITIONS[after.stat].label}</span>
    <strong>{modifierValue(before)} <ArrowRight size={13} aria-hidden="true" /> {modifierValue(after)}</strong>
  </div>
}

export function EquipmentForge({ target, save, change, close }: {
  target: EquipmentInstance | WeaponInstance
  save: SaveData
  change: (update: (save: SaveData) => SaveData) => void
  close: () => void
}) {
  const [amount, setAmount] = useState('0')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [reviewSave, setReviewSave] = useState<SaveData>()
  const [notice, setNotice] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const title = useId()
  const reviewTitle = useId()
  const isWeapon = 'refinementLevel' in target
  const weapon = isWeapon ? weaponTemplates[target.templateId] : undefined
  const template = weapon ?? equipmentTemplates[target.templateId]
  const rarity = isWeapon ? weaponTemplates[target.templateId].rarity : target.rarity
  const materialName = resourceNames[FORGE_MATERIAL_ID]
  const progress = isWeapon ? getWeaponUpgradeProgress(target) : getEquipmentUpgradeProgress(target)
  const main = isWeapon ? undefined : getEquipmentAttributes(target).main
  const inStock = save.resources[FORGE_MATERIAL_ID] ?? 0
  const materialCount = amount.trim() === '' ? 0 : Number(amount)
  const validAmount = Number.isSafeInteger(materialCount) && materialCount >= 0 && materialCount <= inStock
  const candidates = getUpgradeFodder(save, target.id)
  const selectedItems = candidates.filter(item => selectedIds.includes(item.id))
  const recipe = { materialCount, fodderIds: selectedItems.map(item => item.id) }
  const readPreview = isWeapon ? previewWeaponUpgrade : previewEquipmentUpgrade
  const preview = validAmount ? readPreview(save, target.id, recipe) : undefined
  const missingXp = progress.nextLevelXp === null ? 0 : progress.nextLevelXp - progress.xp
  const fodderXp = selectedItems.reduce((total, item) => total + item.xp, 0)
  const suggested = Math.min(inStock, Math.max(0, missingXp - fodderXp))
  const reviewing = reviewSave === save && Boolean(preview)

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    return () => { if (element?.open) element.close() }
  }, [])

  function toggleFodder(itemId: string, checked: boolean) {
    setSelectedIds(ids => checked ? [...ids, itemId] : ids.filter(id => id !== itemId))
    setNotice('')
  }

  function updateAmount(value: string) {
    setAmount(value)
    setNotice('')
  }

  function apply() {
    if (!preview) return
    let applied = false
    change(current => {
      if (current !== save) return current
      const upgrade = isWeapon ? upgradeWeapon : upgradeEquipment
      const updated = upgrade(current, target.id, recipe)
      applied = updated !== current
      return updated
    })
    setReviewSave(undefined)
    if (applied) {
      setAmount('0')
      setSelectedIds([])
      const result = preview.after.level > preview.before.level ? `已强化至 +${preview.after.level}，吸收` : '已吸收'
      const refund = preview.refundedMaterials ? `，返还 ${displayNumber(preview.refundedMaterials)} ${materialName}` : ''
      setNotice(`${result} ${displayNumber(preview.gainedXp)} 经验${refund}。`)
    } else setNotice('仓库内容已更新，请重新确认材料。')
    closeButton.current?.focus()
  }

  return <dialog className="equipment-forge" ref={dialog} aria-labelledby={title} onCancel={event => {
    event.preventDefault()
    if (reviewing) setReviewSave(undefined)
    else close()
  }}>
    <header className="forge-heading">
      <h2 id={title}><Hammer size={17} aria-hidden="true" />{isWeapon ? '武器强化' : '装备强化'}</h2>
      <button ref={closeButton} type="button" className="btn btn-quiet btn-small" aria-label={isWeapon ? '关闭武器培养' : '关闭强化'} autoFocus onClick={close}>
        <X size={18} />
      </button>
    </header>
    <div className="forge-target" data-rarity={rarity}>
      {weapon ? <WeaponIcon type={weapon.weaponType} icon={weapon.icon} size={42} />
        : <img className="pixel" width={48} height={48} src={assetUrl('equipment', template.icon)} alt="" />}
      <div className="forge-target-info">
        <strong className="equipment-name">{template.name}{isWeapon && ` +${progress.level}`}</strong>
        <EquipmentQuality rarity={rarity} />
        {main && <span>{STAT_DEFINITIONS[main.stat].label} {modifierValue(main)}</span>}
      </div>
      <div className="forge-current">
        <strong>+{progress.level} / +{progress.maxLevel}</strong>
        {progress.nextLevelXp === null ? <span>已满级</span> : <>
          <progress aria-label="当前强化经验" value={progress.xp} max={progress.nextLevelXp} />
          <span>{displayNumber(progress.xp)} / {displayNumber(progress.nextLevelXp)} 经验</span>
        </>}
      </div>
    </div>
    {progress.nextLevelXp !== null && (reviewing ? <section aria-labelledby={reviewTitle} className="forge-review">
      <h3 id={reviewTitle}>确认消耗 {selectedItems.length} 件装备</h3>
      <p>以下装备会永久从仓库移除。</p>
      {selectedItems.some(item => item.weapon?.refinable) && <p>所选武器也可用于同名武器精炼，请确认用途。</p>}
      <ul className="forge-review-items">
        {selectedItems.map(item => <li key={item.id} data-rarity={item.rarity}>
          <span className="equipment-name">{item.name} +{item.upgradeLevel}</span>
          <FodderDescription item={item} />
          <strong>{displayNumber(item.xp)} 经验</strong>
        </li>)}
      </ul>
    </section> : <div className="forge-materials">
      <fieldset className="forge-material-box">
        <legend>{materialName}</legend>
        <p>持有 {displayNumber(inStock)} · 每份 1 经验</p>
        <div className="forge-amount-row">
          <input type="number" min={0} max={inStock} step={1} inputMode="numeric" value={amount}
            aria-label={`${materialName}投入数量`} aria-invalid={!validAmount} onChange={event => updateAmount(event.currentTarget.value)} />
          <button type="button" className="btn btn-small" disabled={suggested === 0} onClick={() => updateAmount(String(suggested))}>补足一级</button>
        </div>
        {!validAmount && <p className="forge-error">请输入 0～{displayNumber(inStock)} 的整数。</p>}
      </fieldset>
      <fieldset className="forge-material-box">
        <legend>装备材料</legend>
        {candidates.length ? <>
          <p>已选 {selectedItems.length} 件</p>
          <div className="forge-feed-list">
            {candidates.map(item => <label className="forge-feed-item" key={item.id} data-rarity={item.rarity}>
              <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={event => toggleFodder(item.id, event.currentTarget.checked)} />
              {item.weapon ? <WeaponIcon type={item.weapon.type} icon={item.weapon.icon} size={24} />
                : <img className="pixel" width={27} height={27} src={assetUrl('equipment', item.icon)} alt="" />}
              <span>
                <strong className="equipment-name">{item.name}{item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}</strong>
                <FodderDescription item={item} />
              </span>
              <span className="forge-feed-xp">+{displayNumber(item.xp)} 经验</span>
            </label>)}
          </div>
        </> : <p>暂无可用装备。已锁定、已穿戴的装备会自动排除。</p>}
      </fieldset>
    </div>)}
    {preview && <section className="forge-outcome" aria-label={isWeapon ? '武器强化预览' : '强化预览'}>
      <div className="forge-preview-level">
        <strong>+{preview.before.level} <ArrowRight size={13} aria-hidden="true" /> +{preview.after.level}</strong>
        <span>{preview.after.nextLevelXp === null ? '已满级' : `${displayNumber(preview.after.xp)} / ${displayNumber(preview.after.nextLevelXp)} 经验`}</span>
      </div>
      {'mainAfter' in preview ? <>
        <div className="forge-preview-main" data-rarity={rarity}>
          <p>主属性</p>
          <ForgeStatChange before={preview.mainBefore} after={preview.mainAfter} />
        </div>
        {preview.baseAfter.length > 0 && <div className="forge-preview-bases">
          <p>固定基础属性</p>
          <div>{preview.baseAfter.map((modifier, index) => <ForgeStatChange key={modifier.stat} before={preview.baseBefore[index]} after={modifier} />)}</div>
        </div>}
      </> : <>
        <ForgeStatChange label="基础攻击力" before={preview.baseBefore} after={preview.baseAfter} />
        {preview.secondaryBefore && preview.secondaryAfter && <div className="forge-preview-bases">
          <p>固定副属性</p>
          <ForgeStatChange before={preview.secondaryBefore} after={preview.secondaryAfter} />
        </div>}
      </>}
      <div className="forge-preview-cost">
        <span>吸收 {displayNumber(preview.gainedXp)} 经验</span>
        {preview.spentMaterials > 0 && <span>投入 {displayNumber(preview.spentMaterials)} {materialName}</span>}
        {preview.fodderXp > 0 && <span>装备提供 {displayNumber(preview.fodderXp)} 经验</span>}
        {preview.refundedMaterials > 0 && <span className="gold">溢出返还 {displayNumber(preview.refundedMaterials)} {materialName}</span>}
      </div>
    </section>}
    <footer className="forge-footer">
      <p role="status">{reviewSave && reviewSave !== save ? '仓库内容已更新，请重新确认材料。' : notice}</p>
      <div>
        {reviewing ? <>
          <button type="button" className="btn" autoFocus onClick={() => setReviewSave(undefined)}>返回修改</button>
          <button type="button" className="btn btn-primary" onClick={apply}>确认消耗并强化</button>
        </> : <>
          <button type="button" className="btn" onClick={close}>关闭</button>
          {progress.nextLevelXp !== null && <button type="button" className="btn btn-primary" disabled={!preview} onClick={() => {
            if (selectedItems.length) setReviewSave(save)
            else apply()
          }}>{selectedItems.length ? '检查待消耗装备' : '确认强化'}</button>}
        </>}
      </div>
    </footer>
  </dialog>
}
