import { Check, Gift, ScrollText, Store, Ticket, UsersRound, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { characters, resourceNames, weaponTemplates, weaponTypes } from '../content'
import { fragmentChoices } from '../content/recruitRewards'
import { assetUrl } from '../rendering'
import {
  buyFragments, chooseSsr, claimFragments, fragmentPrice, fragmentTierStarts, getStarProgress, recruit, recruitmentError,
  recruitPool, recruitRates, SSR_CHOICE_AT,
} from '../systems'
import type { RecruitResult, SaveData } from '../systems'
import { CharacterRarityBadge } from './CharacterRarityBadge'
import { Empty, PageHeading, SectionHeading } from './shared'
import './recruitment.css'

type RecruitmentProps = {
  save: SaveData
  shopCharacter?: string
  commit: (next: SaveData) => Promise<boolean>
  viewCharacter: (id: string) => void
}

type Receipt = { title: string; results: RecruitResult[] } | { title: string; id: string; quantity: number; cost: number }
type Transaction = (next: SaveData, receipt: Receipt) => void
type FragmentChoice = typeof fragmentChoices[number]
const tabs = [
  { id: 'pool', name: '常驻招募', Icon: UsersRound },
  { id: 'rewards', name: '自选奖励', Icon: Gift },
  { id: 'shop', name: '残页商店', Icon: Store },
] as const
const rarities = ['SSR', 'SR', 'R'] as const
const availableWeapons = new Set(Object.values(weaponTemplates).map(template => template.weaponType))

export function Recruitment({ save, shopCharacter, commit, viewCharacter }: RecruitmentProps) {
  const [tab, setTab] = useState<typeof tabs[number]['id']>(shopCharacter ? 'shop' : 'pool')
  const [receipt, setReceipt] = useState<Receipt>()
  const [error, setError] = useState('')
  const locked = useRef(false)
  const [pending, setPending] = useState(false)
  const ssrAvailable = save.recruitment.draws >= SSR_CHOICE_AT && !save.recruitment.ssrClaimed
  const packs = fragmentChoices.filter(choice => save.resources[choice.id] > 0)
  const rewards = packs.reduce((total, choice) => total + save.resources[choice.id], Number(ssrAvailable))

  async function transact(next: SaveData, result: Receipt) {
    if (locked.current || receipt || next === save) return
    locked.current = true
    setPending(true)
    setError('')
    try {
      if (await commit(next)) setReceipt(result)
      else setError('本次操作未完成，请检查存档状态后重试。')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '保存失败，请重试。')
    } finally {
      locked.current = false
      setPending(false)
    }
  }

  return <div className="recruit">
    <PageHeading title="招募" action={<div className="recruit-balance">
      <span><Ticket size={16} /> 招募券 <strong>{save.resources.tickets ?? 0}</strong></span>
      <span><ScrollText size={16} /> 遗典残页 <strong>{save.resources.records ?? 0}</strong></span>
    </div>} />
    <fieldset className="recruit-content" disabled={pending} aria-busy={pending}>
      <div className="recruit-tabs" role="group" aria-label="招募与兑换">
        {tabs.map(({ id, name, Icon }) => <button key={id} aria-pressed={tab === id} onClick={() => { setTab(id); setError('') }}>
          <Icon size={16} />{name}{id === 'rewards' && rewards > 0 && <strong>{rewards}</strong>}
        </button>)}
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
      {tab === 'pool' && <Pool save={save} transact={transact} openRewards={() => setTab('rewards')} />}
      {tab === 'rewards' && <Rewards save={save} ssrAvailable={ssrAvailable} packs={packs} transact={transact} />}
      {tab === 'shop' && <Shop save={save} initial={shopCharacter} transact={transact} viewCharacter={viewCharacter} />}
    </fieldset>
    {receipt && <ReceiptDialog receipt={receipt} save={save} close={() => setReceipt(undefined)} viewCharacter={viewCharacter} />}
  </div>
}

function Sprite({ id }: { id: string }) {
  return <img className="character-sprite" src={assetUrl('characters', characters[id].sprite)} alt="" draggable={false} />
}

function Spotlight({ id, owned }: { id: string; owned: boolean }) {
  const role = characters[id]
  return <div className="recruit-spotlight">
    <img className="hero-art" src={assetUrl('maps', 'archive')} alt="" />
    <Sprite id={id} />
    <div>
      <p className="inline"><CharacterRarityBadge rarity={role.rarity} />{owned ? '已拥有' : '未获得'}</p>
      <h2>{role.name}</h2>
      <strong>{role.title}</strong>
      <p>{role.role} · {weaponTypes[role.weaponType].name}</p>
    </div>
  </div>
}

function Pool({ save, transact, openRewards }: { save: SaveData; transact: Transaction; openRewards: () => void }) {
  const pool = rarities.flatMap(rarity => recruitPool[rarity])
  const [preview, setPreview] = useState(() => pool.find(id => !save.characters.includes(id)) ?? pool[0])
  const { draws, ssrClaimed } = save.recruitment
  const tickets = save.resources.tickets ?? 0
  const error = recruitmentError()
  const owned = pool.filter(id => save.characters.includes(id)).length

  function draw(count: 1 | 10) {
    const outcome = recruit(save, count)
    if (outcome) transact(outcome.save, { title: '招募结果', results: outcome.results })
  }

  if (error) return <p className="notice" role="alert">{error}</p>
  return <div className="recruit-columns">
    <section className="panel recruit-banner" aria-label="常驻招募">
      <Spotlight id={preview} owned={save.characters.includes(preview)} />
      <div className="recruit-actions">
        <p className="recruit-description">{characters[preview].description}</p>
        <div className="recruit-draw">
          <button className="btn" disabled={tickets < 1} onClick={() => draw(1)}>招募一次 <img className="pixel" width="24" src={assetUrl('hud', 'ticket')} alt="招募券" /> 1</button>
          <button className="btn btn-primary" disabled={tickets < 10} onClick={() => draw(10)}>十连招募 <img className="pixel" width="24" src={assetUrl('hud', 'ticket')} alt="招募券" /> 10</button>
        </div>
        <p className="compact muted">普通和困难主线首通、回响之塔指定层首通可获得招募券。十连独立抽取 10 次。</p>
        <div className="recruit-milestone">
          <div className="inline spread">
            <strong><Gift size={16} /> 常驻 SSR 自选</strong>
            <span className="gold">{ssrClaimed ? '已领取' : `${Math.min(draws, SSR_CHOICE_AT)} / ${SSR_CHOICE_AT}`}</span>
          </div>
          <progress value={draws} max={SSR_CHOICE_AT} aria-label="常驻 SSR 自选进度" />
          <div className="inline spread">
            <p>累计 {draws} 抽 · 满 {SSR_CHOICE_AT} 抽自选一次，抽到 SSR 仍累计。</p>
            {!ssrClaimed && draws >= SSR_CHOICE_AT && <button className="btn btn-small btn-primary" onClick={openRewards}>选择 SSR</button>}
          </div>
        </div>
      </div>
    </section>
    <section className="panel recruit-list">
      <SectionHeading action={<span className="muted compact">已拥有 {owned} / {pool.length}</span>}>常驻名单</SectionHeading>
      {rarities.map(rarity => {
        const rate = recruitRates[rarity]
        return <div className="recruit-group" key={rarity}>
          <div className="inline spread">
            <strong className="inline"><CharacterRarityBadge rarity={rarity} />{Math.round(rate.probability * 100)}%</strong>
            <span>初始 ★{rate.stars} · 重复返 {rate.duplicate} 张残页</span>
          </div>
          <div className="recruit-tiles">
            {recruitPool[rarity].map(id => {
              const hasRole = save.characters.includes(id)
              return <button key={id} aria-pressed={preview === id} onClick={() => setPreview(id)}
                aria-label={`预览${characters[id].name}，${hasRole ? '已拥有' : '未获得'}`}>
                {hasRole && <Check size={12} aria-hidden="true" />}<Sprite id={id} />{characters[id].name}
              </button>
            })}
          </div>
        </div>
      })}
      <p className="muted compact">同稀有度内等概率，打勾表示已拥有。</p>
      {!availableWeapons.has('greatsword') && <p className="muted compact">布兰与玛尔塔可上阵、升星，双手剑暂未开放。</p>}
    </section>
  </div>
}

function Rewards({ save, ssrAvailable, packs, transact }: {
  save: SaveData; ssrAvailable: boolean; packs: FragmentChoice[]; transact: Transaction
}) {
  const rewards = [...(ssrAvailable ? ['ssr'] : []), ...packs.map(pack => pack.id)]
  const [selected, setSelected] = useState<string>()
  const reward = selected && rewards.includes(selected) ? selected : rewards[0]
  const pack = packs.find(item => item.id === reward)
  if (!reward) return <Empty>暂无待选奖励。主线 1-5 和 1-10 首通可选 R 角色碎片，累计 {SSR_CHOICE_AT} 抽可自选一名 SSR。</Empty>
  return <div className="recruit-columns recruit-exchange">
    <section className="panel">
      <SectionHeading>待选奖励</SectionHeading>
      <div className="recruit-gifts">
        {rewards.map(key => <button key={key} aria-pressed={key === reward} onClick={() => setSelected(key)}>
          <Gift size={18} />
          {key === 'ssr' ? '常驻 SSR 自选' : resourceNames[key]}
          <span>× {key === 'ssr' ? 1 : save.resources[key]}</span>
        </button>)}
      </div>
      <p className="compact muted">可留待以后再选。赠送的碎片不占用商店低价额度。</p>
    </section>
    <RewardTarget key={`${reward}-${save.resources[reward] ?? 1}`} save={save} pack={pack} transact={transact} />
  </div>
}

function RewardTarget({ save, pack, transact }: { save: SaveData; pack?: FragmentChoice; transact: Transaction }) {
  const ids = pack ? save.characters.filter(id => !pack.rOnly || characters[id].rarity === 'R') : recruitPool.SSR
  const [id, setId] = useState<string>()
  const progress = pack && id ? getStarProgress(save, id, pack.amount) : undefined
  const overflow = Boolean(pack && progress && pack.amount > progress.remaining)

  function confirm() {
    if (!id) return
    if (pack) {
      const next = claimFragments(save, pack.id, id)
      transact(next, { title: '已领取碎片', id, quantity: pack.amount, cost: 0 })
    } else {
      const outcome = chooseSsr(save, id)
      if (outcome) transact(outcome.save, { title: '已领取 SSR 自选', results: outcome.results })
    }
  }

  return <section className="panel stack">
    <h2>{pack ? resourceNames[pack.id] : '选择一名 SSR'}</h2>
    {!ids.length ? <Empty>{pack ? '获得符合条件的角色后再来选择。' : recruitmentError()}</Empty> : <>
      <TargetList save={save} ids={ids} active={id} select={setId} />
      <div className="recruit-order" aria-live="polite">
        {!id && <p>{pack ? '选择一名已拥有的角色，预览升星进度。' : `选择一名角色。已拥有的角色将转为 ${recruitRates.SSR.duplicate} 张遗典残页。`}</p>}
        {id && !pack && <SsrPreview id={id} owned={save.characters.includes(id)} />}
        {id && pack && progress && <>
          <p>{characters[id].name} ★{progress.stars} · 持有 {progress.fragments} 片</p>
          {overflow ? <p className="recruit-shortage">最多还需 {progress.remaining} 片，请改选或留到以后。</p>
            : <p className="gold">领取后共 {progress.fragments + pack.amount} 片
              {progress.projectedStars > progress.stars && `，可升至 ★${progress.projectedStars}`}
              {progress.projectedRequired > 0 && ` · 下一星 ${progress.projectedFragments} / ${progress.projectedRequired}`}
            </p>}
        </>}
      </div>
      <button className="btn btn-primary" disabled={!id || overflow} onClick={confirm}>
        确认领取{id && ` · ${characters[id].name}`}{id && pack && `碎片 × ${pack.amount}`}
      </button>
    </>}
  </section>
}

function SsrPreview({ id, owned }: { id: string; owned: boolean }) {
  const role = characters[id]
  if (owned) return <p className="gold">已拥有{role.name}，自选将获得 {recruitRates.SSR.duplicate} 张遗典残页。</p>
  return <>
    <p className="gold">★{recruitRates.SSR.stars} {role.name} 将加入冒险团。</p>
    <p>{role.description}</p>
    {!availableWeapons.has(role.weaponType) && <p>可上阵、升星，{weaponTypes[role.weaponType].name}暂未开放。</p>}
  </>
}

function TargetList({ save, ids, active, select }: {
  save: SaveData; ids: string[]; active?: string; select: (id: string) => void
}) {
  const selected = useRef<HTMLButtonElement>(null)
  useEffect(() => { selected.current?.scrollIntoView({ block: 'nearest' }) }, [active])
  return <div className="recruit-targets" role="group" aria-label="选择角色">
    {ids.map(id => {
      const role = characters[id]
      const progress = save.characters.includes(id) && getStarProgress(save, id)
      return <button key={id} ref={id === active ? selected : undefined} aria-pressed={id === active} onClick={() => select(id)}>
        <Sprite id={id} />
        <span>
          <strong><CharacterRarityBadge rarity={role.rarity} />{role.name}</strong>
          <small>{progress ? `★${progress.stars} · ${progress.fragments} 片` : role.role}</small>
        </span>
      </button>
    })}
  </div>
}

function Shop({ save, initial, transact, viewCharacter }: {
  save: SaveData; initial?: string; transact: Transaction; viewCharacter: RecruitmentProps['viewCharacter']
}) {
  const [id, setId] = useState(initial && save.characters.includes(initial) ? initial : save.characters[0])
  if (!id) return <Empty>获得角色后可在这里兑换本人的碎片。</Empty>
  return <div className="recruit-columns">
    <section className="panel">
      <SectionHeading>已拥有角色</SectionHeading>
      <TargetList ids={save.characters} save={save} active={id} select={setId} />
    </section>
    <FragmentOrder key={`${id}-${save.characterProgress[id].purchased}`} save={save} id={id} transact={transact} viewCharacter={viewCharacter} />
  </div>
}

function FragmentOrder({ save, id, transact, viewCharacter }: {
  save: SaveData; id: string; transact: Transaction; viewCharacter: RecruitmentProps['viewCharacter']
}) {
  const [mode, setMode] = useState<'one' | 'next' | 'custom'>('one')
  const [custom, setCustom] = useState('1')
  const { stars, purchased, fragments, required, remaining, missing } = getStarProgress(save, id)
  const quantity = mode === 'one' ? 1 : mode === 'next' ? missing : Number(custom)
  const valid = Number.isSafeInteger(quantity) && quantity > 0 && quantity <= remaining
  const cost = valid ? fragmentPrice(purchased, quantity) : 0
  const balance = save.resources.records ?? 0
  const name = characters[id].name

  return <section className="panel stack">
    <div className="inline spread">
      <h2>{name} ★{stars}</h2>
      <button className="btn btn-small" onClick={() => viewCharacter(id)}>查看升星</button>
    </div>
    {required ? <p>碎片 {fragments} / {required} · {missing ? `下一星还差 ${missing} 片` : '可升星'}</p>
      : <p>已达五星，六星暂未开放。</p>}
    <div className="recruit-tiers">
      <p>已为{name}兑换 {purchased} 片 · 每片所需残页</p>
      <dl>{fragmentTierStarts.map((start, index) => {
        const end = fragmentTierStarts[index + 1]
        return <div key={start} data-current={purchased >= start && (!end || purchased < end)}>
          <dt>{end ? `${start + 1}–${end}` : `${start + 1} 起`}</dt>
          <dd>{fragmentPrice(start, 1)}</dd>
        </div>
      })}</dl>
      <p>每名角色单独累计，升星后沿用原价位。</p>
    </div>
    {remaining > 0 ? <>
      <div role="group" aria-label="兑换数量" className="inline">
        <button className="btn btn-small" aria-pressed={mode === 'one'} onClick={() => setMode('one')}>换 1 片</button>
        <button className="btn btn-small" aria-pressed={mode === 'next'} disabled={!missing} onClick={() => setMode('next')}>换到下一星{missing > 0 && ` · ${missing} 片`}</button>
        <button className="btn btn-small" aria-pressed={mode === 'custom'} onClick={() => setMode('custom')}>自定义数量</button>
      </div>
      {mode === 'custom' && <label className="field">兑换片数 · 最多 {remaining} 片
        <input type="number" min={1} max={remaining} step={1} value={custom} onChange={event => setCustom(event.target.value)} />
      </label>}
      <div className="recruit-order" aria-live="polite">
        {valid ? <>
          <p className="inline spread">{name}碎片 × {quantity}<strong className="gold">共 {cost} 张残页</strong></p>
          {balance >= cost ? <p>兑换后剩余 {balance - cost} 张残页，持有 {fragments + quantity} 片。</p>
            : <p className="recruit-shortage">还差 {cost - balance} 张残页。</p>}
        </> : <p>请输入 1 至 {remaining} 的整数。</p>}
      </div>
      <button className="btn btn-primary" disabled={!valid || cost > balance} onClick={() => {
        transact(buyFragments(save, id, quantity), { title: '兑换成功', id, quantity, cost })
      }}>确认兑换</button>
    </> : <p className="gold">已备齐当前升星所需的全部碎片。</p>}
  </section>
}

function ReceiptDialog({ save, receipt, close, viewCharacter }: {
  save: SaveData; receipt: Receipt; close: () => void; viewCharacter: RecruitmentProps['viewCharacter']
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return <dialog ref={dialog} className="panel recruit-receipt" aria-label={receipt.title} onCancel={close}>
    <SectionHeading action={<button className="btn btn-quiet btn-small" autoFocus aria-label="关闭" onClick={close}><X size={18} /></button>}>
      {receipt.title}
    </SectionHeading>
    {'results' in receipt ? <>
      <div className="recruit-results">
        {receipt.results.map(({ id, records }, index) => <button key={index} onClick={() => viewCharacter(id)} data-new={!records}>
          <CharacterRarityBadge rarity={characters[id].rarity} />
          <Sprite id={id} />
          <strong>{characters[id].name}</strong>
          <span>{records ? `重复 · 残页 +${records}` : '新伙伴'}</span>
        </button>)}
      </div>
      <p className="gold">新伙伴 {receipt.results.filter(result => !result.records).length} 名 · 共返还 {receipt.results.reduce((sum, result) => sum + result.records, 0)} 张遗典残页</p>
    </> : <>
      <div className="inline">
        <Sprite id={receipt.id} />
        <strong>{characters[receipt.id].name}碎片 +{receipt.quantity} · 现有 {getStarProgress(save, receipt.id).fragments} 片</strong>
      </div>
      {receipt.cost > 0 && <p>已使用 {receipt.cost} 张遗典残页，剩余 {save.resources.records ?? 0} 张。</p>}
    </>}
    <footer className="inline">
      {'id' in receipt && <button className="btn" onClick={() => viewCharacter(receipt.id)}>查看升星</button>}
      <button className="btn btn-primary" onClick={close}>完成</button>
    </footer>
  </dialog>
}
