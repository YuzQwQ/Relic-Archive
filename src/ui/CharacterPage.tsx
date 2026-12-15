import { Activity, ChevronDown, ChevronUp, Layers3, Swords } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { characters, equipmentTemplates, sets, skills } from '../content'
import type { CharacterDefinition } from '../content'
import { weaponTypes } from '../content/weapons'
import { BASE_STAT_KEYS, STAT_DEFINITIONS, STAT_KEYS } from '../core/attributes'
import type { Stats } from '../core/types'
import { assetUrl } from '../rendering'
import {
  getActiveSets, getCharacterStatBreakdown, getCharacterStats, getEquipped, getStarProgress, MAX_STARS,
  selectSkill, skillStarRequirement, skillUnlocked, starGain, starStats, upgradeStar,
} from '../systems'
import type { SaveData } from '../systems'
import { CharacterAbilities } from './CharacterAbilities'
import { CharacterRarityBadge } from './CharacterRarityBadge'
import { EquipmentLoadout, type LoadoutView } from './EquipmentLoadout'
import { modifierValue, StatDetails, statValue } from './Stats'
import './character-page.css'

const headlineStats = [...BASE_STAT_KEYS, 'critRate', 'critDamage', 'energyRecharge'] as const
const outputStats = [
  'critRate', 'critDamage', 'physicalPenetration', 'magicPenetration', 'normalDamageBonus',
  'skillDamageBonus', 'physicalDamageBonus', 'magicDamageBonus', 'damageBonus', 'lifeSteal',
] as const
const survivalStats = ['damageReduction', 'dodgeRate', 'blockRate', 'blockStrength', 'critResistance', 'hpRegen', 'healingReceivedBonus'] as const
const assignedStats = new Set<keyof Stats>([...BASE_STAT_KEYS, ...outputStats, ...survivalStats])
const attributeGroups = [
  { name: '基础属性', keys: BASE_STAT_KEYS },
  { name: '输出属性', keys: outputStats },
  { name: '生存属性', keys: survivalStats },
  { name: '技能与辅助属性', keys: STAT_KEYS.filter(stat => !assignedStats.has(stat)) },
]

type ChangeSave = (change: (save: SaveData) => SaveData) => void
type StatChanges = Partial<Record<keyof Stats, 'up' | 'down'>>

type StarActions = {
  commit?: (next: SaveData) => Promise<boolean>
  openShop?: () => void
}

export function CharacterPage({ save, change, active, select, commit, openShop }: StarActions & {
  save: SaveData
  change: ChangeSave
  active: string
  select: (id: string) => void
}) {
  const role = characters[active]
  const [view, setView] = useState<LoadoutView>('gear')
  return <div className="character-page">
    <CharacterRoster save={save} active={active} select={select} />
    <EquipmentLoadout key={`loadout-${active}`} save={save} active={active} change={change}
      view={view} setView={setView}
      identity={<CharacterIdentity role={role} stars={save.slot === 'campaign' ? save.characterProgress[active].stars : undefined} />}
      promotion={commit && openShop && <StarPanel save={save} role={role} commit={commit} openShop={openShop} />}
      abilities={<CharacterAbilities role={role} selectedSkill={save.skills[active]}
        lockedSkill={role.skills.find(id => !skillUnlocked(save, active, id))}
        onEquip={skillId => change(current => selectSkill(current, active, skillId))} />}
      sets={<SetBonusPanel save={save} characterId={active} />}
      attributes={<CharacterAttributes save={save} characterId={active} />} />
  </div>
}

function StarPanel({ save, role, commit, openShop }: Required<StarActions> & { save: SaveData; role: CharacterDefinition }) {
  const [pending, setPending] = useState(false)
  const [promoted, setPromoted] = useState(false)
  const { stars, fragments, required, missing } = getStarProgress(save, role.id)
  const alternate = role.skills[1]
  const locked = alternate && !skillUnlocked(save, role.id, alternate)
  const unlockAt = alternate && skillStarRequirement(role.id, alternate)
  const ready = required > 0 && !missing
  async function promote() {
    if (!ready || pending) return
    setPending(true)
    setPromoted(await commit(upgradeStar(save, role.id)))
    setPending(false)
  }
  return <section className="star-panel" aria-label={`${role.name}升星`}>
    <div className="star-rank" aria-live="polite">
      <span aria-hidden="true">{'★'.repeat(stars)}<i>{'☆'.repeat(MAX_STARS - stars)}</i></span>
      <strong>{role.name} · {promoted ? '已升至 ' : ''}{stars} 星{!required && ' · 已满星'}</strong>
    </div>
    {required > 0 && <>
      <div className="inline spread"><span>角色碎片</span><strong className="gold">{fragments} / {required}</strong></div>
      <progress aria-label="下一星碎片进度" value={fragments} max={required} />
      <p className="muted">{missing ? `还差 ${missing} 片` : `升星消耗 ${required} 片`} · 碎片来自首通自选包和残页商店</p>
      <div className="star-gains">
        <h3>下一星基础属性</h3>
        {starStats.map(stat => <span key={stat}>{STAT_DEFINITIONS[stat].label} <b>+{statValue(stat, starGain(role.id, stat))}</b></span>)}
      </div>
      {locked && <p className="gold">★{unlockAt} 解锁备选主动「{skills[alternate].name}」</p>}
      {promoted && unlockAt === stars && !save.characterProgress[role.id].legacySkill &&
        <p className="gold">已解锁「{skills[alternate].name}」，可在角色能力中切换。</p>}
      <div className="inline">
        <button className="btn" onClick={openShop}>残页商店</button>
        <button className="btn btn-primary" disabled={!ready || pending} onClick={promote}>
          {pending ? '保存中' : `升至 ★${stars + 1}`}
        </button>
      </div>
    </>}
  </section>
}

function CharacterRoster({ save, active, select }: { save: SaveData; active: string; select: (id: string) => void }) {
  const deployed = new Set(save.formation.map(entry => entry.characterId))
  const roster = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = roster.current
    const selected = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!strip || !selected) return
    const bounds = strip.getBoundingClientRect()
    const card = selected.getBoundingClientRect()
    if (card.left < bounds.left || card.right > bounds.right) strip.scrollLeft += card.left - bounds.left
  }, [active])
  return <div className="character-roster" role="group" aria-label="选择角色" ref={roster}>
    {save.characters.map(id => {
      const role = characters[id]
      const inParty = deployed.has(id)
      return <button key={id} type="button" className="character-roster-card" aria-pressed={active === id}
        aria-label={`${role.name}，${role.role}，稀有度 ${role.rarity}，${inParty ? '已出战' : '未出战'}`} onClick={() => select(id)}>
        {save.slot === 'campaign' && <span className="character-roster-star">★{save.characterProgress[id].stars}</span>}
        {inParty && <span className="character-roster-status" title="已出战"><Swords size={13} aria-hidden="true" /></span>}
        <img className="character-sprite" src={assetUrl('characters', role.sprite)} width="64" height="64" alt="" draggable={false} />
        <strong>{role.name}</strong>
        <span className="character-roster-meta"><CharacterRarityBadge rarity={role.rarity} /><small>{role.role}</small></span>
      </button>
    })}
  </div>
}

function CharacterIdentity({ role, stars }: { role: CharacterDefinition; stars?: number }) {
  return <header className="character-identity">
    <div className="character-identity-heading">
      <h1>{role.name} <span lang="en">{role.englishName}</span></h1>
      <CharacterRarityBadge rarity={role.rarity} />
      {stars && <span className="character-stars" aria-label={`${stars} 星`}>{'★'.repeat(stars)}</span>}
    </div>
    <p className="character-identity-meta">
      <strong>{role.title}</strong>
      <span>{[role.gender, role.species, role.role, weaponTypes[role.weaponType].name].filter(Boolean).join(' · ')}</span>
    </p>
  </header>
}

function StatValues({ keys, stats, changes }: { keys: readonly (keyof Stats)[]; stats: Stats; changes: StatChanges }) {
  return <dl className="character-stat-values">
    {keys.map(stat => <div data-stat={stat} data-change={changes[stat]} key={stat}>
      <dt>{STAT_DEFINITIONS[stat].label}</dt><dd>{statValue(stat, stats[stat])}</dd>
    </div>)}
  </dl>
}

function CharacterAttributes({ save, characterId }: { save: SaveData; characterId: string }) {
  const [expanded, setExpanded] = useState(false)
  const stats = useMemo(() => getCharacterStats(save, characterId), [save, characterId])
  const previous = useRef(stats)
  const [changes, setChanges] = useState<StatChanges>({})

  useEffect(() => {
    const before = previous.current
    previous.current = stats
    const changed: StatChanges = {}
    for (const stat of STAT_KEYS) {
      if (Math.abs(stats[stat] - before[stat]) > 1e-8) changed[stat] = stats[stat] > before[stat] ? 'up' : 'down'
    }
    setChanges(changed)
    if (Object.keys(changed).length) {
      const timer = window.setTimeout(() => setChanges({}), 900)
      return () => window.clearTimeout(timer)
    }
  }, [stats])

  return <section className="character-attributes" aria-label="当前属性">
    <header className="character-panel-heading">
      <h3><Activity size={15} aria-hidden="true" />当前属性</h3>
      <button type="button" className="character-attributes-toggle" onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded} aria-controls={expanded ? 'character-full-attributes' : undefined}>
        {expanded ? <>收起全部属性 <ChevronUp size={13} /></> : <>展开全部属性 <ChevronDown size={13} /></>}
      </button>
    </header>
    {expanded ? <div id="character-full-attributes" className="character-attribute-groups">
      {attributeGroups.map(group => <section key={group.name}>
        <h4>{group.name}</h4><StatValues keys={group.keys} stats={stats} changes={changes} />
      </section>)}
      <StatDetails read={stat => getCharacterStatBreakdown(save, characterId)[stat]} />
    </div> : <StatValues keys={headlineStats} stats={stats} changes={changes} />}
  </section>
}

function SetBonusPanel({ save, characterId }: { save: SaveData; characterId: string }) {
  const counts = new Map<string, number>()
  for (const item of getEquipped(save, characterId)) {
    const set = equipmentTemplates[item.templateId]?.set
    if (set && sets[set]) counts.set(set, (counts.get(set) ?? 0) + 1)
  }
  const active = getActiveSets(save, characterId)
  return <section className="character-sets" aria-label="套装效果">
    <header className="character-panel-heading">
      <h3><Layers3 size={15} aria-hidden="true" />套装效果</h3>
      {!counts.size && <span className="muted compact">暂无套装装备</span>}
    </header>
    {[...counts].map(([setId, count]) => {
      const set = sets[setId]
      const total = new Set(Object.values(equipmentTemplates).filter(template => template.set === setId).map(template => template.slot)).size
      return <div className="character-set" key={setId}>
        <div className="character-set-count">
          <strong>{set.name}</strong>
          <span className="character-set-pips" aria-hidden="true">
            {Array.from({ length: total }, (_, index) => <span key={index} data-filled={index < count} />)}
          </span>
          <span className="gold">{count} / {total}</span>
        </div>
        <ul className="character-set-bonuses">
          {set.bonuses.map(bonus => {
            const enabled = active.some(entry => entry.setId === setId && entry.pieces === bonus.pieces)
            return <li key={bonus.pieces} data-active={enabled}>
              <span>{bonus.pieces} 件 · {bonus.name && `${bonus.name} · `}{bonus.description || bonus.modifiers.map(modifier =>
                `${STAT_DEFINITIONS[modifier.stat].label} ${modifierValue(modifier)}`).join('、')}</span>
              <small>{enabled ? '已激活' : `还需 ${bonus.pieces - count} 件`}</small>
            </li>
          })}
        </ul>
      </div>
    })}
  </section>
}
