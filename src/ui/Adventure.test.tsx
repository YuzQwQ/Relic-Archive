import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { campaignChapters, campaignStages, hardStages, huntingStages } from '../content'
import { createSave } from '../systems'
import { Adventure } from './Adventure'
import { chapterRoutes } from './chapterRoutes'

function mapScreen(number: string, clearedThrough?: string) {
  const stage = [...campaignStages, ...hardStages].find(entry => entry.number === number)!
  const save = createSave()
  const end = campaignStages.findIndex(entry => entry.number === clearedThrough)
  for (const entry of campaignStages.slice(0, end + 1)) save.clears[entry.id] = 1
  const noop = () => {}
  return renderToStaticMarkup(<Adventure save={save} stageId={stage.id} selectStage={noop}
    start={noop} edit={noop} viewRole={noop} openHunt={noop} />)
}

describe('campaign map', () => {
  it('uses a distinct route for each painting and keeps all stops inside the image', () => {
    const routes = campaignChapters.map(chapter => chapterRoutes[chapter.id])
    expect(new Set(routes.map(route => JSON.stringify(route.map(([x, y]) => [x, y])))).size).toBe(routes.length)
    for (const route of routes) {
      expect(route.every(([x, y]) => x > 0 && x < 100 && y > 0 && y < 100)).toBe(true)
    }
  })

  it.each(campaignChapters)('places every stage in $name on the map', chapter => {
    const html = mapScreen(chapter.stages[0].number)
    const pins = [...html.matchAll(/data-stage-id="([^"]+)"[^>]*style="left:([\d.]+)%;top:([\d.]+)%"/g)]
    expect(pins.map(pin => pin[1])).toEqual(chapter.stages.map(stage => stage.id))
    expect(new Set(pins.map(pin => pin[2] + ',' + pin[3])).size).toBe(chapter.stages.length)
    expect(html).toContain(`class="chapter-map" src="/assets/maps/${chapter.id}.png"`)
    const hunt = huntingStages.find(entry => entry.chapterId === chapter.id)!
    expect(html).toContain('本章狩猎')
    expect(mapScreen(chapter.stages[0].number, chapter.stages.at(-1)!.number)).toContain(hunt.name)
  })

  it('previews a locked stage without offering a challenge until its prerequisite is cleared', () => {
    expect(mapScreen('2-1')).toContain('class="challenge" disabled=""')
    const open = mapScreen('2-1', '1-10')
    expect(open).toContain('开始挑战')
    expect(open).toContain('首通奖励')
  })

  it.each([
    ['困难 1-1', '3-10', '凝露心坠', '古木年轮'],
    ['困难 2-1', '4-10', '蚀墨羽笔', '昼夜星仪'],
  ])('shows a separate drop atlas and the correct normal gate for %s', (number, gate, midBoss, boss) => {
    const preview = mapScreen(number)
    expect(preview).toContain(`通关普通 ${gate} 后解锁本章`)
    expect(preview).toContain('class="challenge" disabled=""')
    const open = mapScreen(number, gate)
    expect(open).toContain('data-difficulty="hard"')
    expect(open).toContain('首通券 0 / 15')
    expect(open).toContain('开始挑战')
    expect(open).toContain(midBoss)
    expect(open).toContain(boss)
    expect(open).not.toContain('本章狩猎')
    expect(open.match(/class="hard-atlas-row"/g)).toHaveLength(10)
    expect(open.match(/data-stage-id="hard-/g)).toHaveLength(10)
  })

  it('omits chance drops from the guaranteed preview while keeping guaranteed weapons', () => {
    const preview = mapScreen('1-1', '1-1').split('通关必得')[1].split('出战队伍')[0]
    expect(preview).toContain('制式短剑')
    expect(preview).toContain('制式木杖')
    expect(preview).not.toContain('档案铜印')
    expect(preview).not.toContain('招募券')
  })

  it('shows two epic draws for repeat clears of the railway finale', () => {
    const preview = mapScreen('4-10', '4-10').split('通关必得')[1].split('出战队伍')[0]
    expect(preview).toMatch(/随机抽取 2 次[^>]*data-rarity="epic"/)
    expect(preview.match(/随机抽取 1 次[^>]*data-rarity="rare"/g)).toHaveLength(1)
  })
})
