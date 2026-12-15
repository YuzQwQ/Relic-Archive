import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { campaignStages, getHuntStage, harborArmorSets, sets } from '../content'
import { createSave, rewardVictory } from '../systems'
import type { SaveData } from '../systems'
import { Hunting, selectHuntStage } from './Hunting'
import type { HuntSelection } from './Hunting'

function screen(save: SaveData, selection?: HuntSelection) {
  const noop = () => {}
  return renderToStaticMarkup(<Hunting save={save} selection={selection} start={noop} onSelect={noop} edit={noop} claim={noop} />)
}

describe('chapter hunts', () => {
  it.each([
    [0, 'forest', '雾林回春'], [15, 'archive', '双重封印'], [20, 'crystal', '冷却回路'], [40, 'railway', '末班冲闸'],
    [50, 'harbor', '回光潮'],
  ] as const)('opens the matching hunting grounds after %i campaign stages', (count, chapter, title) => {
    const save = createSave()
    for (const stage of campaignStages.slice(0, count)) save.clears[stage.id] = 1
    const html = screen(save)
    expect(html).toContain(`data-chapter="${chapter}"`)
    expect(html).toContain(`<h2>${title}</h2>`)
    expect(html).toContain(count ? '开始狩猎' : '通关 1-10 沉眠遗迹 后解锁')
  })

  it('keeps compatible choices and switches to an eligible set on changing chapter', () => {
    expect(selectHuntStage(getHuntStage('hunt-backflow')!, 'starweave').setId).toBe('starweave')
    expect(selectHuntStage(getHuntStage('hunt-railway')!, 'starweave').setId).toBe('bulwark')
  })

  it.each(harborArmorSets)('previews epic %s armor, its complete bonuses and collection progress in the harbor hunt', setId => {
    const save = createSave()
    for (const stage of campaignStages) save.clears[stage.id] = 1
    const stageId = 'hunt-harbor'
    const { save: updated } = rewardVictory(save, stageId, 45, setId)
    const html = screen(updated, { setId, stageId })
    expect(html).toContain(`${sets[setId].name} · 史诗`)
    expect(html).not.toContain('传说')
    expect(html).toContain('已收集 1 / 4')
    for (const bonus of sets[setId].bonuses) expect(html).toContain(bonus.description)
  })

  it('prioritizes the pending hunt and displays collection progress only at the target rarity', () => {
    const save = createSave()
    for (const stage of campaignStages) save.clears[stage.id] = 1
    const pending: SaveData = { ...save, pendingHuntReward: { stageId: 'hunt-grove', setId: 'vanguard', seed: 5 } }
    const html = screen(pending, { stageId: 'hunt-railway', setId: 'bulwark' })
    expect(html).toContain('领取待领奖励')
    expect(html).toContain('<h2>雾林回春</h2>')
    expect(html).toContain('已收集 0 / 4')
    expect(html).not.toContain('value="bulwark"')
    const reward = rewardVictory(save, 'hunt-grove', 5, 'vanguard')
    expect(screen(reward.save, { stageId: 'hunt-grove', setId: 'vanguard' })).toContain('已收集 1 / 4')
  })
})
