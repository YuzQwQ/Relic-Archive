import { Maximize, Minimize, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { FORGE_MATERIAL_ID, resourceNames } from '../content'
import { assetUrl } from '../rendering'
import { getAdventureProgress } from '../systems'
import type { SaveData } from '../systems'

export type Page = 'adventure' | 'hunting' | 'tower' | 'formation' | 'characters' | 'recruitment' | 'inventory' | 'settings' | 'debug' | 'battle' | 'results'

const navigation = [
  { id: 'adventure', name: '冒险' },
  { id: 'hunting', name: '狩猎' },
  { id: 'tower', name: '高塔' },
  { id: 'formation', name: '编队' },
  { id: 'characters', name: '角色' },
  { id: 'recruitment', name: '招募' },
  { id: 'inventory', name: '仓库' },
] as const

export const resourceIcons: Record<string, string> = { records: 'records', tickets: 'ticket', [FORGE_MATERIAL_ID]: 'dust' }

function FullscreenButton() {
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  if (!document.fullscreenEnabled || failed) return null
  const title = fullscreen ? '退出全屏' : '全屏'
  return <button className="hud-tool fullscreen" title={title} aria-label={title} onClick={() => {
    const change = fullscreen ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    change.catch(() => setFailed(true))
  }}>{fullscreen ? <Minimize /> : <Maximize />}</button>
}

export function Shell({ page, navigate, saveStatus, profile, children }: {
  page: Page
  navigate: (page: Page) => void
  saveStatus: string
  profile?: SaveData
  children: ReactNode
}) {
  const inBattle = page === 'battle' || page === 'results'
  const progress = getAdventureProgress(profile ?? { clears: {} })
  const xp = progress.xpForNextLevel ? progress.xpIntoLevel / progress.xpForNextLevel : 1
  const progressLabel = progress.xpForNextLevel ? `经验 ${progress.xpIntoLevel} / ${progress.xpForNextLevel}` : '已满级'
  return <div className="app-shell" data-page={page}>
    {!inBattle && <header className="game-hud">
      <button className="game-title" onClick={() => navigate('adventure')} aria-label="万象遗典首页">
        <img className="pixel" src={assetUrl('hud', 'relic')} alt="" />
        <span><strong>万象遗典</strong><small>RELIC ARCHIVE</small></span>
      </button>
      <button className="guild" onClick={() => navigate('settings')} title={progressLabel}>
        <span>{page === 'debug' ? '测试场' : '冒险团'} <b>Lv. {progress.level}</b></span>
        <span className="guild-xp" aria-label={progressLabel}><i style={{ width: `${xp * 100}%` }} /></span>
      </button>
      <div className="currencies">
        {Object.entries(resourceIcons).map(([id, icon]) => {
          const amount = profile?.resources[id] ?? 0
          const label = `${resourceNames[id]} × ${amount}`
          return <span className="currency" key={id} title={label} aria-label={label}>
            <img src={assetUrl('hud', icon)} className="pixel" alt="" />
            <span>{resourceNames[id]}</span><b>{amount > 99999 ? `${Math.floor(amount / 10000)}万` : amount}</b>
          </span>
        })}
      </div>
      <FullscreenButton />
      <button className="hud-tool" aria-label="设置" aria-current={page === 'settings' || page === 'debug' ? 'page' : undefined}
        title={`设置 · ${saveStatus}`} onClick={() => navigate('settings')}><Settings /></button>
    </header>}
    <main className="content">{children}</main>
    {!inBattle && <nav className="game-dock" aria-label="主菜单">
      {navigation.map(({ id, name }) =>
        <button key={id} className="dock-item" aria-current={id === page ? 'page' : undefined} onClick={() => navigate(id)}>
          <img className="pixel" src={assetUrl('hud', id)} alt="" draggable={false} />
          <span>{name}</span>
        </button>)}
    </nav>}
  </div>
}

export function PageHeading({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return <header className="page-heading">
    <div><h1>{title}</h1>{detail && <p>{detail}</p>}</div>
    {action && <div className="heading-action">{action}</div>}
  </header>
}

export function SectionHeading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="section-heading"><h2>{children}</h2>{action}</div>
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}

export function duration(ms: number) {
  const time = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`
}
