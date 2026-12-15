import { afterEach, describe, expect, it, vi } from 'vitest'
import { Battle } from '../core/battle'
import { buildBattle, createSave } from '../systems'
import { BattlePainter, assetUrl } from './index'
import type { BattleUnit } from '../core/types'

type ImageSizes = Record<string, readonly [number, number]>

function paintUnits(units: BattleUnit[], sizes: ImageSizes, bounds = { width: 480, height: 220 }) {
  class TestImage {
    src = ''
    get naturalWidth() { return sizes[this.src]?.[0] ?? 0 }
    get naturalHeight() { return sizes[this.src]?.[1] ?? 0 }
    get complete() { return true }
  }
  vi.stubGlobal('Image', TestImage)
  const noop = () => undefined
  const drawImage = vi.fn((_image: TestImage, _x: number, _y: number, _width: number, _height: number) => undefined)
  const context = {
    imageSmoothingEnabled: true, drawImage, fillRect: vi.fn(), strokeRect: noop, fillText: noop,
    save: noop, restore: noop, translate: noop, rotate: noop, beginPath: noop, ellipse: noop, fill: noop, stroke: noop,
    setTransform: vi.fn(),
  }
  const canvas = { style: { imageRendering: '' }, getContext: () => context, getBoundingClientRect: () => bounds } as unknown as HTMLCanvasElement
  const painter = new BattlePainter(canvas)
  const battle = { units, events: [] }
  const draw = () => painter.draw(battle, 'test', 0)
  draw()
  return { canvas, context, calls: drawImage.mock.calls, draw }
}

const createUnit = () => new Battle(buildBattle(createSave(), 'forest', { seed: 17 })).units[0]

afterEach(() => vi.unstubAllGlobals())

describe('battle sprite rendering', () => {
  it('tracks display size and pixel density without changing the logical coordinates', () => {
    vi.stubGlobal('devicePixelRatio', 2)
    const bounds = { width: 720, height: 330 }
    const { canvas, context, calls, draw } = paintUnits([createUnit()], { [assetUrl('characters', 'grant')]: [294, 230] }, bounds)
    expect([canvas.width, canvas.height]).toEqual([1440, 660])
    expect(context.setTransform).toHaveBeenLastCalledWith(3, 0, 0, 3, 0, 0)
    expect(calls[0].slice(1)).toEqual([159, 94, 33, 26])

    draw()
    expect(context.setTransform).toHaveBeenCalledTimes(1)

    bounds.width = 600
    bounds.height = 275
    draw()
    expect([canvas.width, canvas.height]).toEqual([1200, 550])
    expect(context.setTransform).toHaveBeenLastCalledWith(2.5, 0, 0, 2.5, 0, 0)

    vi.stubGlobal('devicePixelRatio', 1)
    draw()
    expect([canvas.width, canvas.height]).toEqual([600, 275])
    expect(context.setTransform).toHaveBeenLastCalledWith(1.25, 0, 0, 1.25, 0, 0)
    expect(context.imageSmoothingEnabled).toBe(false)
    expect(calls.at(-1)?.slice(1)).toEqual(calls[0].slice(1))
  })

  it('fits the character cutouts at their shared scale and aligns their visible feet', () => {
    const cutouts = [
      ['grant', 294, 230], ['reina', 296, 230], ['leon', 283, 251], ['sylvie', 279, 229],
      ['fia', 329, 260], ['elsa', 273, 239], ['lucien', 297, 251], ['vesper', 310, 243],
      ['bran', 264, 251], ['marta', 281, 242], ['nora', 257, 240], ['hettie', 270, 238],
      ['mira', 255, 240], ['sera', 253, 240], ['herd', 246, 253],
      ['liv', 220, 240], ['oren', 276, 249],
    ] as const
    const template = createUnit()
    const units = cutouts.map(([sprite]) => ({ ...template, id: sprite, sprite, cell: { lane: 1, depth: 0 } as const }))
    const sizes = Object.fromEntries(cutouts.map(([sprite, width, height]) => [assetUrl('characters', sprite), [width, height] as const]))
    const { canvas, context, calls } = paintUnits(units, sizes)

    expect(canvas.style.imageRendering).toBe('pixelated')
    expect(context.imageSmoothingEnabled).toBe(false)
    expect(calls).toHaveLength(cutouts.length)
    for (const [index, [, sourceWidth, sourceHeight]] of cutouts.entries()) {
      const [, x, top, width, height] = calls[index]
      expect([x, top, width, height].every(Number.isInteger)).toBe(true)
      expect(width).toBe(Math.round(sourceWidth / 9))
      expect(height).toBe(Math.round(sourceHeight / 9))
      expect(width).toBeLessThanOrEqual(40)
      expect(height).toBeLessThanOrEqual(46)
      expect(top + height - 1).toBe(119)
    }
  })

  it('positions the glint on Sera’s bottle', () => {
    const save = createSave('sandbox')
    save.formation = [{ characterId: 'sera', lane: 1, depth: 0 }]
    const unit = new Battle(buildBattle(save, 'forest', { seed: 17 })).units[0]
    const { context, calls } = paintUnits([unit], { [assetUrl('characters', 'sera')]: [253, 240] })
    const [, x, top] = calls[0]
    expect(context.fillRect).toHaveBeenCalledWith(x + 23, top + 16, 2, 1)
  })

  it('anchors the stance effect to the ground beside Herd’s feet', () => {
    const save = createSave('sandbox')
    save.formation = [{ characterId: 'herd', lane: 1, depth: 0 }]
    const unit = new Battle(buildBattle(save, 'forest', { seed: 17 })).units[0]
    const { context, calls, draw } = paintUnits([unit], { [assetUrl('characters', 'herd')]: [246, 253] })
    const [, x, top] = calls[0]
    expect(context.fillRect).not.toHaveBeenCalledWith(x + 16, top + 27, 7, 1)
    unit.statuses.push({ id: 'herd-braced-spear', sourceId: unit.id, layers: 1, expiresAt: 10 })
    draw()
    expect(context.fillRect).toHaveBeenCalledWith(x + 16, top + 27, 7, 1)
  })

  it('fits Marta to the battle grid and lights her sword at half health', () => {
    const save = createSave('sandbox')
    save.formation = [{ characterId: 'marta', lane: 1, depth: 0 }]
    const unit = new Battle(buildBattle(save, 'forest', { seed: 17 })).units[0]
    const { context, calls, draw } = paintUnits([unit], { [assetUrl('characters', 'marta')]: [281, 242] })
    expect(calls).toHaveLength(1)
    const [, x, top, width, height] = calls[0]
    expect([x, width, height]).toEqual([160, 31, 27])
    expect(top + height - 1).toBe(119)
    const bladeHighlights = [[x + 29, top + 8], [x + 27, top + 10], [x + 25, top + 13]]
    for (const [left, y] of bladeHighlights) expect(context.fillRect).not.toHaveBeenCalledWith(left, y, 1, 1)

    context.fillRect.mockClear()
    unit.hp = unit.attributes.maxHp / 2
    draw()
    for (const [left, y] of bladeHighlights) expect(context.fillRect).toHaveBeenCalledWith(left, y, 1, 1)

    context.fillRect.mockClear()
    unit.hp += 0.01
    draw()
    for (const [left, y] of bladeHighlights) expect(context.fillRect).not.toHaveBeenCalledWith(left, y, 1, 1)
  })

  it('keeps the integer upscaling of ordinary enemy art and a character loading fallback', () => {
    const template = createUnit()
    const units: BattleUnit[] = [
      { ...template, id: 'loading', sprite: 'grant' },
      { ...template, id: 'opponent', sprite: 'raider', team: 'enemy' },
      { ...template, id: 'boss', sprite: 'bosses/guardian', team: 'enemy', footprint: { lanes: 2, depths: 2 } },
    ]
    const sizes: ImageSizes = {
      [assetUrl('characters', 'support')]: [16, 16],
      [assetUrl('enemies', 'raider')]: [16, 16],
      [assetUrl('bosses', 'guardian')]: [48, 48],
    }
    const { calls } = paintUnits(units, sizes)
    expect(calls.map(([image, , , width, height]) => [image.src, width, height])).toEqual([
      [assetUrl('characters', 'support'), 32, 32],
      [assetUrl('enemies', 'raider'), 32, 32],
      [assetUrl('bosses', 'guardian'), 48, 48],
    ])
  })
})
