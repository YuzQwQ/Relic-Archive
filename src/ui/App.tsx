import { BookOpen, ChevronRight, FlaskConical, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { campaignStages, equipmentTemplates, FORGE_MATERIAL_ID, getHardChapter, getTowerStage, hardStages, isHuntReward, isHuntStage, resourceNames, towerStages } from '../content'
import type { HuntingStage, HuntSetId } from '../content'
import { Battle } from '../core/battle'
import type { BattleResult } from '../core/types'
import { createPlan, Debug } from '../debug/Debug'
import { ADVENTURE_FIRST_CLEAR_XP, buildBattle, claimHuntReward, createSave, getAdventureProgress, isStageUnlocked, loadSave, rewardVictory, writeSave } from '../systems'
import type { SaveData, SaveSlot } from '../systems'
import { Adventure } from './Adventure'
import { Tower } from './Tower'
import { Hunting, selectHuntStage } from './Hunting'
import type { HuntSelection } from './Hunting'
import { Combat, Results } from './Combat'
import type { Reward, Run, Speed } from './Combat'
import { CharacterPage } from './CharacterPage'
import { Recruitment } from './Recruitment'
import { Formation, Inventory } from './Management'
import { Empty, PageHeading, SectionHeading, Shell } from './shared'
import type { Page } from './shared'

const firstStage = campaignStages[0].id
const stored = '本地存档已同步'
const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error)

function useProfile(slot: SaveSlot) {
  const current = useRef<SaveData>(null)
  const confirmed = useRef<SaveData>(null)
  const committing = useRef(false)
  const writing = useRef(0)
  const canWrite = useRef(false)
  const [save, setSave] = useState<SaveData>()
  const [status, setStatus] = useState('正在读取存档')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const load = (profile: SaveData) => {
      if (!active) return
      current.current = profile
      setSave(profile)
    }
    loadSave(slot).then(profile => {
      if (!active) return
      canWrite.current = true
      confirmed.current = profile
      load(profile)
      setStatus(stored)
    }).catch(error => {
      if (!active) return
      setError(`${errorMessage(error)} 当前进度仅保留在本次会话中。`)
      setStatus('存档读取异常')
      load(createSave(slot))
    })
    return () => { active = false }
  }, [slot])

  const persist = useCallback(async (next: SaveData, transactional: boolean) => {
    const previous = current.current
    if (!previous || committing.current) return false
    if (transactional && !canWrite.current) return false
    const profile = { ...next, revision: crypto.getRandomValues(new Uint32Array(4)).join('-') }
    if (transactional) committing.current = true
    else {
      current.current = profile
      setSave(profile)
    }
    if (!canWrite.current) return false
    const version = ++writing.current
    setStatus('正在保存')
    try {
      await writeSave(profile, slot, previous.revision)
      confirmed.current = profile
      if (transactional) {
        current.current = profile
        setSave(profile)
      }
      if (version === writing.current) {
        setStatus(stored)
        setError('')
      }
      return true
    } catch (error) {
      if (version === writing.current && confirmed.current) {
        current.current = confirmed.current
        setSave(confirmed.current)
        setStatus('保存失败')
        setError(errorMessage(error))
      }
      return false
    } finally {
      if (transactional) committing.current = false
    }
  }, [slot])

  const update = useCallback((change: (profile: SaveData) => SaveData, force = false) => {
    if (!current.current || committing.current) return
    const profile = change(current.current)
    if (force || profile !== current.current) void persist(profile, false)
  }, [persist])

  const commit = useCallback(async (next: SaveData) => {
    const previous = current.current
    if (!previous || next === previous || next.revision !== previous.revision) return false
    return persist(next, true)
  }, [persist])
  return { save, status, error, update, current, commit, committing }
}

export function App() {
  const campaign = useProfile('campaign')
  const sandbox = useProfile('sandbox')
  const [page, setPage] = useState<Page>('adventure')
  const [normalSelection, selectNormal] = useState<string>()
  const [hardSelection, selectHard] = useState<string>()
  const selectStage = (id: string) => {
    if (getHardChapter(id)) selectHard(id)
    else { selectNormal(id); selectHard(undefined) }
  }
  const [huntSelection, selectHunt] = useState<HuntSelection>()
  const [towerSelection, selectTower] = useState<string>()
  const [formationBack, setFormationBack] = useState<'adventure' | 'hunting' | 'tower'>('adventure')
  const [characterId, setCharacter] = useState<string>()
  const [shopCharacter, setShopCharacter] = useState<string>()
  const [debugCharacterId, setDebugCharacter] = useState<string>()
  const [debugPanel, setDebugPanel] = useState<'main' | 'loadout' | 'formation'>('main')
  const [plan, setPlan] = useState(() => createPlan(firstStage))
  const [run, setRun] = useState<Run>()
  const [completed, setCompleted] = useState<{ run: Run; result: BattleResult; reward?: Reward; pendingSave?: boolean }>()
  const [notice, setNotice] = useState('')
  const [migrationDismissed, setMigrationDismissed] = useState({ campaign: false, sandbox: false })
  const activeRun = useRef<Run>(undefined)
  const { commit: commitCampaign, current: campaignData, committing } = campaign
  const save = campaign.save
  const unlockedStages = save ? campaignStages.filter(stage => isStageUnlocked(save, stage.id)) : []
  const normalStageId = normalSelection ?? unlockedStages.find(stage => !save?.clears[stage.id])?.id ?? unlockedStages.at(-1)?.id ?? firstStage
  const stageId = hardSelection ?? normalStageId
  const towerRun = completed && getTowerStage(completed.run.stageId)
  const route = towerRun ? towerStages : completed && getHardChapter(completed.run.stageId) ? hardStages : campaignStages
  const completedIndex = completed ? route.findIndex(stage => stage.id === completed.run.stageId) : -1
  const nextStage = completedIndex >= 0 && !completed?.run.debug && completed?.result.outcome === 'victory'
    ? route[completedIndex + 1] : undefined

  useEffect(() => { window.scrollTo(0, 0) }, [page])
  const navigate = (destination: Page) => {
    if (page === destination || campaign.committing.current) return
    if (page === 'recruitment') setShopCharacter(undefined)
    if (page === 'battle') { activeRun.current = undefined; setRun(undefined) }
    if (destination === 'formation') setFormationBack(page === 'hunting' || page === 'tower' ? page : 'adventure')
    if (page === 'debug') setDebugPanel('main')
    setNotice('')
    setPage(destination)
  }

  const openHunt = (hunt: HuntingStage) => {
    selectHunt(save?.pendingHuntReward ?? selectHuntStage(hunt, huntSelection?.setId))
    navigate('hunting')
  }

  const settle = useCallback(async (run: Run, result: BattleResult) => {
    if (committing.current) return
    let reward: Reward | undefined
    let pendingSave = false
    if (!run.debug && result.outcome === 'victory') {
      const profile = campaignData.current!
      try {
        if (run.huntSet) {
          const pendingHuntReward = { stageId: run.stageId, seed: result.seed, setId: run.huntSet }
          pendingSave = !profile.pendingHuntReward && !await commitCampaign({ ...profile, pendingHuntReward })
        } else {
          const grants = rewardVictory(profile, run.stageId, result.seed)
          if (await commitCampaign(grants.save)) reward = grants
          else pendingSave = true
        }
      } catch (error) {
        setNotice(errorMessage(error))
        pendingSave = true
      }
    }
    setCompleted({ run, result, reward, pendingSave })
    setRun(undefined)
    setPage('results')
  }, [campaignData, commitCampaign, committing])

  const finish = useCallback((run: Run, result: BattleResult) => {
    if (activeRun.current !== run) return
    activeRun.current = undefined
    void settle(run, result)
  }, [settle])

  const start = (debug: boolean, fast = false, requestedStage = stageId, huntSet?: HuntSetId) => {
    const profile = debug ? sandbox.current.current : campaign.current.current
    if (!profile?.formation.length) {
      setNotice('至少部署一名角色才能开始战斗。')
      return
    }
    if (!debug && !isStageUnlocked(profile, requestedStage)) return
    if (huntSet && profile.pendingHuntReward) {
      navigate('hunting')
      setNotice('请先领取上一场狩猎的奖励。')
      return
    }
    if (!debug && isHuntStage(requestedStage) && !isHuntReward(requestedStage, huntSet)) {
      setNotice('请选择狩猎目标套装。')
      return
    }
    if (debug && !plan.enemies.length) {
      setNotice('请至少部署一名敌人。')
      return
    }
    try {
      const selectedStage = debug ? plan.stageId : requestedStage
      const battle = new Battle(buildBattle(profile, selectedStage, debug ? {
        seed: plan.seed, enemies: plan.enemies, allyStats: plan.allyStats,
      } : { seed: crypto.getRandomValues(new Uint32Array(1))[0] }))
      const next: Run = { stageId: selectedStage, battle, debug, huntSet }
      activeRun.current = next
      setNotice('')
      if (!debug && !huntSet) {
        if (getTowerStage(selectedStage)) selectTower(selectedStage)
        else selectStage(selectedStage)
      }
      if (fast) finish(next, battle.run())
      else { setRun(next); setPage('battle') }
    } catch (error) {
      setNotice(`无法开始战斗：${errorMessage(error)}`)
    }
  }

  const claimHunt = async (setId: HuntSetId) => {
    const profile = campaign.current.current
    const pending = profile?.pendingHuntReward
    if (!profile || !pending) return
    try {
      const reward = claimHuntReward(profile, setId)
      if (!reward || !await commitCampaign(reward.save)) return
      selectHunt({ stageId: pending.stageId, setId })
      if (page === 'results' && completed?.run.stageId === pending.stageId && completed.result.seed === pending.seed) {
        setCompleted({ ...completed, run: { ...completed.run, huntSet: setId }, reward })
      } else {
        const item = equipmentTemplates[reward.equipment[0].templateId]
        setNotice(`已领取${item.name}和 ${reward.resources[FORGE_MATERIAL_ID]} 锻造砂。`)
      }
    } catch (error) {
      setNotice(`无法领奖：${errorMessage(error)}`)
    }
  }

  const editSettings = (settings: Partial<SaveData['settings']>, debug = false) => {
    const profile = debug ? sandbox : campaign
    profile.update(current => ({ ...current, settings: { ...current.settings, ...settings } }))
  }
  const activeCharacter = characterId && save?.characters.includes(characterId) ? characterId : save?.characters[0]
  const activeDebugCharacter = debugCharacterId && sandbox.save?.characters.includes(debugCharacterId)
    ? debugCharacterId : sandbox.save?.characters[0]
  const shownProfile = page === 'debug' || run?.debug || (page === 'results' && completed?.run.debug) ? sandbox : campaign
  const slot = shownProfile === sandbox ? 'sandbox' : 'campaign'
  const report = shownProfile.save?.equipmentMigration
  const restoredArmor = shownProfile.save?.accessoryArmorRestored
  const backFromRun = (match: Run) => navigate(match.debug ? 'debug'
    : match.huntSet ? 'hunting' : getTowerStage(match.stageId) ? 'tower' : 'adventure')
  return <Shell page={page} navigate={navigate} profile={shownProfile.save} saveStatus={shownProfile.status}>
    {(notice || shownProfile.error) && <p className="notice" role="alert">{notice || shownProfile.error}</p>}
    {(report || restoredArmor) && !migrationDismissed[slot] && (page === 'adventure' || page === 'debug') && <aside className="equipment-migration panel">
      <div>
        <strong>{restoredArmor ? '饰品已转为独立装备' : '装备已迁移至 V0.3'}</strong>
        {restoredArmor && <p className="muted compact">已为 {restoredArmor} 名角色补配同品质防具以维持原有套装效果，换下的装备可在仓库查看。</p>}
        {report && <EquipmentMigrationSummary report={report} />}
      </div>
      <button type="button" className="btn btn-small" onClick={() => setMigrationDismissed(current => ({ ...current, [slot]: true }))}>知道了</button>
    </aside>}
    {!save ? <Empty>正在读取本地存档…</Empty> : <>
      {page === 'adventure' && <Adventure save={save} stageId={stageId} normalStageId={normalStageId} selectStage={selectStage} start={() => start(false)} edit={() => navigate('formation')}
        openHunt={openHunt} viewRole={id => { setCharacter(id); navigate('characters') }} />}
      {page === 'hunting' && <Hunting save={save} selection={huntSelection} onSelect={selectHunt}
        start={(stage, set) => start(false, false, stage, set)} edit={() => navigate('formation')} claim={claimHunt} />}
      {page === 'tower' && <Tower save={save} selection={towerSelection} select={selectTower}
        start={id => start(false, false, id)} edit={() => navigate('formation')}
        viewRole={id => { setCharacter(id); navigate('characters') }}
        adventure={id => { selectStage(id); navigate('adventure') }} />}
      {page === 'formation' && <Formation save={save} change={campaign.update} back={() => { campaign.update(current => current, true); navigate(formationBack) }} />}
      {page === 'characters' && (activeCharacter ? <CharacterPage save={save} change={campaign.update} active={activeCharacter} select={setCharacter}
        commit={campaign.commit} openShop={() => { setShopCharacter(activeCharacter); navigate('recruitment') }} /> : <Empty>暂无已拥有角色。</Empty>)}
      {page === 'recruitment' && <Recruitment save={save} commit={campaign.commit} shopCharacter={shopCharacter}
        viewCharacter={id => { setCharacter(id); navigate('characters') }} />}
      {page === 'inventory' && <Inventory save={save} change={campaign.update} />}
      {page === 'settings' && <Settings save={save} saveStatus={campaign.status} edit={editSettings} debug={() => navigate('debug')} persist={() => campaign.update(current => current, true)} />}
      {page === 'debug' && (sandbox.save ? debugPanel === 'formation' ?
        <Formation save={sandbox.save} change={sandbox.update} back={() => setDebugPanel('main')} title="测试编队" /> :
        debugPanel === 'loadout' && activeDebugCharacter ? <>
        <div className="inline">
          <button className="btn btn-small" onClick={() => setDebugPanel('main')}>返回测试场</button>
          <span className="muted compact">测试配装 · 独立存档</span>
        </div>
        <CharacterPage save={sandbox.save} change={sandbox.update} active={activeDebugCharacter} select={setDebugCharacter} />
      </> : <Debug plan={plan} setPlan={setPlan} save={sandbox.save}
        update={updated => sandbox.update(() => updated)} reset={() => { sandbox.update(() => createSave('sandbox')); setPlan(createPlan(firstStage)); setNotice('') }}
        launch={fast => start(true, fast)} back={() => navigate('settings')} configure={() => setDebugPanel('loadout')}
        editFormation={() => setDebugPanel('formation')} />
        : <Empty>正在读取测试存档…</Empty>)}
      {page === 'battle' && run && <Combat key={run.battle.seed} run={run} speed={(run.debug ? sandbox.save : save)?.settings.speed ?? 1}
        onSpeed={speed => editSettings({ speed }, run.debug)} onAuto={autoSkills => editSettings({ autoSkills }, run.debug)} onFinish={finish}
        back={() => backFromRun(run)} />}
      {page === 'results' && completed && <Results {...completed}
        retrySave={completed.pendingSave ? () => { void settle(completed.run, completed.result) } : undefined}
        claimHunt={completed.run.huntSet && !completed.reward && save.pendingHuntReward?.seed === completed.result.seed ? claimHunt : undefined}
        retryDisabled={!!completed.pendingSave || !shownProfile.save?.formation.length || (!!completed.run.huntSet && !!save.pendingHuntReward)}
        retry={() => start(completed.run.debug, false, completed.run.stageId, completed.run.huntSet)} back={() => backFromRun(completed.run)}
        next={!completed.pendingSave && nextStage && isStageUnlocked(save, nextStage.id) ? {
          number: nextStage.number,
          open: () => {
            if (towerRun) { selectTower(nextStage.id); navigate('tower') }
            else { selectStage(nextStage.id); navigate('adventure') }
          },
        } : undefined} />}
    </>}
  </Shell>
}

function EquipmentMigrationSummary({ report }: { report: NonNullable<SaveData['equipmentMigration']> }) {
  return <p className="muted compact">
    已转换 {report.equipmentCount} 件装备
    {report.changedMains > 0 && ` · ${report.changedMains} 件调整主属性`}
    {report.refundedXp > 0 && ` · 强化返还 ${report.refundedXp} 锻造砂`}
    {report.compensatedAffixes > 0 && ` · ${report.compensatedAffixes} 条词条折为 ${report.compensationDust} 锻造砂`}
  </p>
}

function Settings({ save, saveStatus, edit, debug, persist }: {
  saveStatus: string
  save: SaveData
  edit: (settings: Partial<SaveData['settings']>) => void
  debug: () => void
  persist: () => void
}) {
  const progress = getAdventureProgress(save)
  return <>
    <PageHeading title="设置" detail="游戏进度自动保存在当前浏览器。" />
    <div className="settings-list stack">
      <section className="panel">
        <SectionHeading>战斗偏好</SectionHeading>
        <div className="settings-row"><label htmlFor="default-auto">默认自动技能</label><input id="default-auto" type="checkbox" checked={save.settings.autoSkills} onChange={event => edit({ autoSkills: event.target.checked })} /></div>
        <div className="settings-row"><label htmlFor="default-speed">默认倍速</label>
          <select id="default-speed" value={save.settings.speed} onChange={event => edit({ speed: Number(event.target.value) as Speed })}><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select>
        </div>
      </section>
      <section className="panel">
        <SectionHeading><BookOpen size={16} /> 冒险记录</SectionHeading>
        <div className="settings-row adventure-progress-row">
          <div>冒险团 <strong className="gold">Lv. {progress.level}</strong>
            <p>普通主线每关首通获得 {ADVENTURE_FIRST_CLEAR_XP} 经验。困难主线独立记录进度，首通奖励招募券。</p>
          </div>
          {progress.xpForNextLevel === null ? <span className="chip gold">已满级</span> : <div className="adventure-progress">
            <span>升级进度 {progress.xpIntoLevel} / {progress.xpForNextLevel}</span>
            <progress value={progress.xpIntoLevel} max={progress.xpForNextLevel} aria-label="冒险团升级进度" />
          </div>}
        </div>
        <div className="settings-row"><div>本地存档<p><span role="status">{saveStatus}</span> · 存档版本 {save.version}</p></div><button className="btn" onClick={persist}><RotateCcw size={15} />立即保存</button></div>
        {save.equipmentMigration && <div className="settings-row"><div>V0.3 装备迁移<EquipmentMigrationSummary report={save.equipmentMigration} /></div></div>}
        {Object.entries(save.resources).map(([id, amount]) => <div className="settings-row" key={id}><span>{resourceNames[id] ?? id}</span><strong className="gold">{amount}</strong></div>)}
      </section>
      <section className="panel">
        <div className="settings-row"><div>开发者工具<p>测试装备、调整敌阵、复现战斗种子。</p></div>
          <button className="btn" onClick={debug}><FlaskConical size={16} /> 测试场 <ChevronRight size={14} /></button></div>
      </section>
    </div>
  </>
}
