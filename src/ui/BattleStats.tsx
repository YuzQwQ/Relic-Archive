import { ChartNoAxesColumnIncreasing } from 'lucide-react'
import { useState } from 'react'
import type { BattleUnit } from '../core/types'
import { assetUrl } from '../rendering'
import './battle-stats.css'

const metrics = [
  { key: 'damage', label: '伤害' },
  { key: 'taken', label: '承伤' },
  { key: 'healing', label: '治疗' },
] as const
type Metric = typeof metrics[number]['key']

const formatAmount = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 }).format

export function BattleStats({ allies }: { allies: readonly BattleUnit[] }) {
  const [metric, setMetric] = useState<Metric>('damage')
  // Combat renders at its existing UI cadence, while the engine updates these values in place.
  const entries = allies.map(unit => ({ unit, amount: Math.round(unit.metrics[metric]) }))
  const highest = Math.max(0, ...entries.map(entry => entry.amount)) || 1
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0)

  return (
    <aside className="battle-stats" data-metric={metric} aria-label="我方战斗统计">
      <div className="battle-stats-header">
        <h2><ChartNoAxesColumnIncreasing size={16} aria-hidden="true" />战斗统计</h2>
        <span>本场累计</span>
      </div>
      <div className="battle-stats-switcher" role="group" aria-label="统计类型">
        {metrics.map(({ key, label }) => (
          <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)}>{label}</button>
        ))}
      </div>
      <ul className="battle-stats-rows" aria-label="我方角色统计">
        {entries.map(({ unit, amount }) => (
          <li key={unit.id} className="battle-stats-row" data-defeated={!unit.alive}>
            <img className="battle-stats-avatar character-sprite" src={assetUrl('characters', unit.sprite)} alt="" />
            <span className="battle-stats-name">
              {unit.name}
              {!unit.alive && <span className="battle-stats-defeated">阵亡</span>}
            </span>
            <strong className="battle-stats-amount">{formatAmount(amount)}</strong>
            <span className="battle-stats-meter" aria-hidden="true">
              <span style={{ width: `${(amount / highest) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <div className="battle-stats-total">
        <span>我方合计</span>
        <strong>{formatAmount(total)}</strong>
      </div>
    </aside>
  )
}
