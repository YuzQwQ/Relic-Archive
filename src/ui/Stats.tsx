import { useState } from 'react'
import { BASE_STAT_KEYS, STAT_DEFINITIONS, STAT_KEYS } from '../core/attributes'
import type { StatBreakdown } from '../core/attributes'
import type { DamageSource, DamageType, Modifier, Stats } from '../core/types'

export const damageTypeNames: Record<DamageType, string> = { physical: '物理', magic: '魔法', true: '真实' }
export const damageSourceNames: Record<DamageSource, string> = {
  normal: '普攻', skill: '主动技能', passive: '被动', accessory: '饰品', weapon: '武器', set: '套装', periodic: '持续效果', reflect: '反伤', special: '特殊',
}
const sourceNames = { growth: '等级', equipment: '装备', set: '套装', passive: '被动', status: '状态', weapon: '武器' } as const
const modeNames = { flat: '固定', percent: '百分比', multiply: '独立倍率' } as const
const formatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })

export const displayNumber = (value: number) => formatter.format(value)
export const displayRatio = (value: number) => `${displayNumber(value * 100)}%`
export const statValue = (stat: keyof Stats, value: number) => {
  const unit = STAT_DEFINITIONS[stat].unit
  if (unit === 'percent') return displayRatio(value)
  return unit === 'rate' ? `${displayNumber(value)}/秒` : displayNumber(value)
}

export function modifierValue(modifier: Modifier) {
  if (modifier.mode === 'multiply') return `×${displayNumber(modifier.value)}`
  const sign = modifier.value >= 0 ? '+' : ''
  return sign + (modifier.mode === 'percent' ? displayRatio(modifier.value) : statValue(modifier.stat, modifier.value))
}

export function StatsGrid({ stats, all = false }: { stats: Partial<Stats>; all?: boolean }) {
  const keys = all ? STAT_KEYS : BASE_STAT_KEYS
  return <dl className="stat-grid">
    {keys.map(stat => stats[stat] !== undefined &&
      <div key={stat}><dt>{STAT_DEFINITIONS[stat].label}</dt><dd>{statValue(stat, stats[stat])}</dd></div>)}
  </dl>
}

export function StatDetails({ read }: { read: (stat: keyof Stats) => StatBreakdown | undefined }) {
  const [open, setOpen] = useState(false)
  const [stat, setStat] = useState<keyof Stats>('attack')
  const detail = open ? read(stat) : undefined
  return <details className="battle-details stat-details" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>属性组成</summary>
    {detail && <div className="stack">
      <label className="field">查看属性<select value={stat} onChange={event => setStat(event.target.value as keyof Stats)}>
        {STAT_KEYS.map(key => <option value={key} key={key}>{STAT_DEFINITIONS[key].label}</option>)}
      </select></label>
      <dl className="stat-grid">
        <div><dt>基础值</dt><dd>{statValue(stat, detail.base)}</dd></div>
        <div><dt>固定加成</dt><dd>{statValue(stat, detail.flat)}</dd></div>
        <div><dt>百分比加成</dt><dd>{displayRatio(detail.percent)}</dd></div>
        <div><dt>独立倍率</dt><dd>×{displayNumber(detail.multiplier)}</dd></div>
        <div><dt>最终值</dt><dd>{statValue(stat, detail.value)}</dd></div>
      </dl>
      {detail.modifiers.length > 0 && <ul className="stat-sources">
        {detail.modifiers.map((modifier, index) => <li key={index}>
          <span>{modifier.source ? `${sourceNames[modifier.source.type]} · ${modifier.source.label}` : '属性修正'}<small>{modeNames[modifier.mode]}</small></span>
          <strong>{modifierValue(modifier)}</strong>
        </li>)}
      </ul>}
    </div>}
  </details>
}
