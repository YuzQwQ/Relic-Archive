import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { skills } from '../content'
import { SkillRangePreview } from './CharacterAbilities'

function hitCells(markup: string): string[] {
  return Array.from(markup.matchAll(/data-lane="(\d)" data-depth="(\d)" data-hit="true"/g),
    ([, lane, depth]) => `${lane}:${depth}`)
}

describe('skill range preview', () => {
  it('uses a configured fixed column instead of an example anchor', () => {
    const markup = renderToStaticMarkup(<SkillRangePreview skill={skills.crossfire} exampleCenter={{ lane: 0, depth: 2 }} />)
    expect(hitCells(markup)).toEqual(['0:1', '1:1', '2:1'])
    expect(markup).toContain('固定中心')
  })

  it('keeps the caster outside the adjacent and surrounding effects', () => {
    const intercept = renderToStaticMarkup(<SkillRangePreview skill={skills.intercept} />)
    const rally = renderToStaticMarkup(<SkillRangePreview skill={skills.rally} />)
    expect(hitCells(intercept)).toEqual(['0:1', '1:0', '1:2', '2:1'])
    expect(hitCells(rally)).toHaveLength(8)
    expect(hitCells(rally)).not.toContain('1:1')
  })

  it('labels a dynamic area as an example and shows the configured piercing falloff', () => {
    const wildfire = renderToStaticMarkup(<SkillRangePreview skill={skills.wildfire} />)
    expect(hitCells(wildfire)).toHaveLength(4)
    expect(wildfire).toContain('实际中心由有效目标的分布决定')
    const skewer = renderToStaticMarkup(<SkillRangePreview skill={skills.skewer} />)
    expect(hitCells(skewer)).toEqual(['1:0', '1:1', '1:2'])
    expect(skewer).toContain('示例倍率 100%')
    expect(skewer).toContain('示例倍率 40%')
    expect(skewer).toContain('示例倍率 20%')
    expect(skewer).toContain('空格不占衰减档位')
  })

  it('marks the primary hit and clips Split Ridge to adjacent lanes at the same depth', () => {
    const skill = skills['bran-split-ridge']
    const center = renderToStaticMarkup(<SkillRangePreview skill={skill} exampleCenter={{ lane: 1, depth: 2 }} />)
    expect(hitCells(center)).toEqual(['0:2', '1:2', '2:2'])
    expect(center).toContain('中路后排，主目标落点，有效，示例倍率 100%')
    expect(center).toContain('下路后排，有效，示例倍率 60%')
    const edge = renderToStaticMarkup(<SkillRangePreview skill={skill} exampleCenter={{ lane: 0, depth: 1 }} />)
    expect(hitCells(edge)).toEqual(['0:1', '1:1'])
    expect(edge).toContain('边路只扫一侧')
  })

  it('previews Seal Mountain on the caster and only the same cells behind', () => {
    const skill = skills['bran-seal-mountain']
    const front = renderToStaticMarkup(<SkillRangePreview skill={skill} />)
    expect(hitCells(front)).toEqual(['1:0', '1:1', '1:2'])
    expect(front).toContain('中路前排，施法者，有效，示例倍率 100%')
    expect(front).toContain('中路后排，有效，示例倍率 60%')
    const middle = renderToStaticMarkup(<SkillRangePreview skill={skill} exampleCenter={{ lane: 0, depth: 1 }} />)
    expect(hitCells(middle)).toEqual(['0:1', '0:2'])
    const back = renderToStaticMarkup(<SkillRangePreview skill={skill} exampleCenter={{ lane: 2, depth: 2 }} />)
    expect(hitCells(back)).toEqual(['2:2'])
    expect(back).toContain('空格不截断')
  })

  it('shows one enemy cell for each Marta skill with distinct targeting and a caster-only heal note', () => {
    const open = renderToStaticMarkup(<SkillRangePreview skill={skills['marta-open-furnace']} />)
    expect(hitCells(open)).toEqual(['1:0'])
    expect(open).toContain('同路最靠前，同路无目标时选最近目标')
    const temper = renderToStaticMarkup(<SkillRangePreview skill={skills['marta-temper']} />)
    expect(hitCells(temper)).toEqual(['1:1'])
    expect(temper).toContain('落点按索敌规则决定。最近目标')
    expect(temper).toContain('命中后的恢复仅作用于施法者')
  })

  it('shows opposite same-lane targets and each fallback for Nora’s active skills', () => {
    const far = renderToStaticMarkup(<SkillRangePreview skill={skills['nora-far-call']} />)
    expect(hitCells(far)).toEqual(['1:2'])
    expect(far).toContain('同路最远，同路无目标时选全场最远目标')
    const near = renderToStaticMarkup(<SkillRangePreview skill={skills['nora-bridge-shot']} />)
    expect(hitCells(near)).toEqual(['1:0'])
    expect(near).toContain('同路最靠前，同路无目标时选最近目标')
  })

  it('shows Hettie covering the caster lane, and her alternate as protection for just one other ally', () => {
    const aid = renderToStaticMarkup(<SkillRangePreview skill={skills['hettie-line-aid']} exampleCenter={{ lane: 2, depth: 2 }} />)
    expect(hitCells(aid)).toEqual(['2:0', '2:1', '2:2'])
    expect(aid).toContain('下路后排，施法者，有效')
    expect(aid).toContain('包含施法者，空格不阻断')
    const shield = renderToStaticMarkup(<SkillRangePreview skill={skills['hettie-white-line']} />)
    expect(hitCells(shield)).toEqual(['1:0'])
    expect(shield).toContain('同路单体。目标为同路的其他友方')
    expect(shield).toContain('生命比例最低')
  })

  it('shows Mira’s same-lane single target, with a two-lane preview that clips to just one target from either edge', () => {
    const gorge = renderToStaticMarkup(<SkillRangePreview skill={skills['mira-gorge-arrow']} />)
    expect(hitCells(gorge)).toEqual(['1:0'])
    expect(gorge).toContain('同路最靠前，同路无目标时选最近目标')

    const echo = skills['mira-bank-echo']
    const center = renderToStaticMarkup(<SkillRangePreview skill={echo} />)
    expect(hitCells(center)).toEqual(['0:0', '2:0'])
    expect(center).toContain('施法者在中路" aria-pressed="true"')
    expect(center).toContain('相邻路线全无目标时，回退到同路最前')
    expect(center).toContain('多格敌人只受一次伤害')
    const upper = renderToStaticMarkup(<SkillRangePreview skill={echo} exampleCenter={{ lane: 0, depth: 2 }} />)
    const lower = renderToStaticMarkup(<SkillRangePreview skill={echo} exampleCenter={{ lane: 2, depth: 0 }} />)
    expect(hitCells(upper)).toEqual(['1:0'])
    expect(hitCells(lower)).toEqual(['1:0'])
    expect(upper).toContain('施法者在上路" aria-pressed="true"')
    expect(lower).toContain('施法者在下路" aria-pressed="true"')
  })

  it('shows Sera’s same-lane single target and follows the chosen enemy depth on all three lanes', () => {
    const inch = renderToStaticMarkup(<SkillRangePreview skill={skills['sera-inch-thunder']} />)
    expect(hitCells(inch)).toEqual(['1:0'])
    expect(inch).toContain('同路最靠前，同路无目标时选最近目标')

    const echo = skills['sera-wall-echo']
    const front = renderToStaticMarkup(<SkillRangePreview skill={echo} />)
    expect(hitCells(front)).toEqual(['0:0', '1:0', '2:0'])
    expect(front).toContain('主目标在前排" aria-pressed="true"')
    expect(front).toContain('按主目标所在深度覆盖上、中、下三路。多格敌人只受一次伤害。')
    expect(front).toContain('同路最靠前，同路无目标时选最近目标')

    const middle = renderToStaticMarkup(<SkillRangePreview skill={echo} exampleCenter={{ lane: 0, depth: 1 }} />)
    expect(hitCells(middle)).toEqual(['0:1', '1:1', '2:1'])
    expect(middle).toContain('上路中排，主目标落点，有效')
    const back = renderToStaticMarkup(<SkillRangePreview skill={echo} exampleCenter={{ lane: 2, depth: 2 }} />)
    expect(hitCells(back)).toEqual(['0:2', '1:2', '2:2'])
    expect(back).toContain('下路后排，主目标落点，有效')
  })

  it('shows that Herd can cover either adjacent lane at any depth, with one adjacent lane from the edge', () => {
    const stance = skills['herd-step-across']
    const center = renderToStaticMarkup(<SkillRangePreview skill={stance} />)
    expect(hitCells(center)).toEqual(['0:0', '0:1', '0:2', '2:0', '2:1', '2:2'])
    expect(center).toContain('中路前排，施法者')
    expect(center).toContain('每次架枪只截下可截击贯穿技能的首击')

    const edge = renderToStaticMarkup(<SkillRangePreview skill={stance} exampleCenter={{ lane: 0, depth: 0 }} />)
    expect(hitCells(edge)).toEqual(['1:0', '1:1', '1:2'])
    expect(edge).toContain('施法者在上路" aria-pressed="true"')
    const seal = renderToStaticMarkup(<SkillRangePreview skill={skills['herd-seal-bridge']} />)
    expect(hitCells(seal)).toEqual(['1:0'])
    expect(seal).toContain('同路无目标时无法施放')
  })
})
