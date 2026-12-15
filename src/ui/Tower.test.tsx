import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { campaignStages, towerStages } from '../content'
import { createSave } from '../systems'
import { Tower } from './Tower'

function screen(cleared: number, selection?: string) {
  const save = createSave()
  if (cleared >= 0) {
    for (const stage of [...campaignStages.slice(0, 30), ...towerStages.slice(0, cleared)]) save.clears[stage.id] = 1
  }
  const noop = () => {}
  return renderToStaticMarkup(<Tower save={save} selection={selection} select={noop} start={noop}
    edit={noop} viewRole={noop} adventure={noop} />)
}

describe('回响之塔选层', () => {
  it('shows the unlock requirement and previews guarded floors without offering a battle', () => {
    const locked = screen(-1)
    expect(locked).toContain('通关主线 3-10')
    expect(locked).toContain('前往主线')
    expect(locked).not.toContain('开始挑战')
    const preview = screen(2, 'tower-30')
    expect(preview).toContain('封卷之巅')
    expect(preview).toContain('前往第 3 层')
    expect(preview).not.toContain('开始挑战')
  })

  it('resumes at the first uncleared floor and shows only the tickets already earned', () => {
    for (const [cleared, tickets] of [[0, 0], [5, 3], [10, 8], [15, 11], [20, 16], [25, 19], [29, 19]]) {
      const html = screen(cleared)
      expect(html).toContain(`已获得招募券 ${tickets} / 24`)
      expect(html).toContain(`第 ${cleared + 1} 层 · ${towerStages[cleared].name} · 可挑战`)
      expect(html.match(/class="tower-tier"/g)).toHaveLength(6)
      expect(html).toContain('开始挑战')
    }
  })

  it('keeps cleared floors available for practice and shows a permanent summit', () => {
    expect(screen(5, 'tower-4')).toContain('再次挑战不再获得奖励')
    const html = screen(30)
    expect(html).toContain('已登顶')
    expect(html).toContain('已获得招募券 24 / 24')
    expect(html).toContain('第 30 层 · 封卷之巅 · 已通关')
    expect(html).not.toContain('开始挑战')
  })
})
