import { ArrowRight, Hammer, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { FORGE_MATERIAL_ID, resourceNames } from '../content'
import { getWeaponEffect, weaponMaxRefinement, weaponTemplates } from '../content/weapons'
import { canRefineWeapon, getWeaponUpgradeProgress, previewWeaponRefinement, refineWeapon } from '../systems'
import type { SaveData, WeaponInstance } from '../systems'
import { EquipmentForge } from './EquipmentForge'
import { EquipmentQuality } from './EquipmentQuality'
import { displayNumber } from './Stats'
import { WeaponIcon } from './WeaponItems'

type WorkshopProps = {
  save: SaveData
  target: WeaponInstance
  change: (update: (save: SaveData) => SaveData) => void
  close: () => void
}

const materialName = resourceNames[FORGE_MATERIAL_ID]

export function WeaponWorkshop({ mode, ...props }: WorkshopProps & { mode: 'upgrade' | 'refine' }) {
  return mode === 'upgrade' ? <EquipmentForge {...props} /> : <WeaponRefinementDialog {...props} />
}

function WeaponRefinementDialog({ save, target, change, close }: WorkshopProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    return () => { if (element?.open) element.close() }
  }, [])
  const template = weaponTemplates[target.templateId]
  const progress = getWeaponUpgradeProgress(target)

  return <dialog className="equipment-forge" ref={dialog} aria-labelledby={title} onCancel={event => {
    event.preventDefault()
    close()
  }}>
    <header className="forge-heading">
      <h2 id={title}><Hammer size={17} aria-hidden="true" />武器精炼</h2>
      <button type="button" className="btn btn-quiet btn-small" aria-label="关闭武器培养" autoFocus onClick={close}><X size={18} /></button>
    </header>
    <div className="forge-target" data-rarity={template.rarity}>
      <WeaponIcon type={template.weaponType} icon={template.icon} size={42} />
      <div className="forge-target-info">
        <strong className="equipment-name">{template.name} +{progress.level}</strong>
        <EquipmentQuality rarity={template.rarity} />
      </div>
      <div className="forge-current">
        <strong>R{target.refinementLevel} / R{weaponMaxRefinement}</strong>
      </div>
    </div>
    <WeaponRefinement save={save} target={target} change={change} close={close} />
  </dialog>
}

function WeaponRefinement({ save, target, change, close }: WorkshopProps) {
  const [materialId, setMaterialId] = useState('')
  const [notice, setNotice] = useState('')
  const template = weaponTemplates[target.templateId]
  const candidates = save.weapons.filter(item => canRefineWeapon(target, item))
  const material = candidates.find(item => item.id === materialId)
  const preview = material ? previewWeaponRefinement(save, target.id, material.id) : undefined
  const currentEffect = getWeaponEffect(template, target.refinementLevel)
  const nextEffect = preview && getWeaponEffect(template, preview.after)

  function apply() {
    if (!material || !preview) return
    let applied = false
    change(current => {
      if (current !== save) return current
      const updated = refineWeapon(current, target.id, material.id)
      applied = updated !== current
      return updated
    })
    if (applied) setMaterialId('')
    setNotice(applied ? `已精炼至 R${preview.after}。${preview.refundedMaterials ? `返还 ${preview.refundedMaterials} ${materialName}。` : ''}`
      : '仓库已更新，请重新确认材料。')
  }

  return <>
    <div className="weapon-workshop-material">
      <fieldset className="forge-material-box">
        <legend>同名武器材料</legend>
        {target.refinementLevel >= weaponMaxRefinement ? <p>已满精炼</p> : candidates.length ? <div className="forge-feed-list">
          {candidates.map((item, index) => <label className="forge-feed-item" key={item.id} data-rarity={template.rarity}>
            <input type="radio" name="weapon-refinement-material" checked={materialId === item.id} onChange={() => { setMaterialId(item.id); setNotice('') }} />
            <WeaponIcon type={template.weaponType} icon={template.icon} size={22} />
            <span><strong className="equipment-name">{template.name} +{item.upgradeLevel}</strong><small>库存 {index + 1} · R{item.refinementLevel} · {item.upgradeXp} 本级经验</small></span>
          </label>)}
        </div> : <p>暂无可用材料。请选择未穿戴、未锁定且精炼等级可以完整合入的同名武器。</p>}
      </fieldset>
    </div>
    {preview && material && <section className="forge-outcome weapon-refinement-preview" aria-label="武器精炼预览">
      <div className="forge-preview-level">
        <strong>R{preview.before} <ArrowRight size={13} aria-hidden="true" /> R{preview.after}</strong>
      </div>
      <div className="forge-preview-cost">
        <span>将消耗 {template.name} +{material.upgradeLevel} · R{material.refinementLevel} ×1</span>
        <span>返还 {displayNumber(preview.refundedMaterials)} {materialName}</span>
      </div>
      {currentEffect && nextEffect && <div className="forge-preview-bases">
        <p>{currentEffect.name}</p>
        <dl className="weapon-refinement-effects">
          <div><dt>当前 R{preview.before}</dt><dd>{currentEffect.description}</dd></div>
          <div><dt>精炼后 R{preview.after}</dt><dd>{nextEffect.description}</dd></div>
        </dl>
      </div>}
    </section>}
    <footer className="forge-footer">
      <p role="status">{notice}</p>
      <div>
        <button type="button" className="btn" onClick={close}>关闭</button>
        <button type="button" className="btn btn-primary" disabled={!preview} onClick={apply}>确认消耗并精炼</button>
      </div>
    </footer>
  </>
}
