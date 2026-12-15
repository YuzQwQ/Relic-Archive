import { describe, expect, it, vi } from 'vitest'
import { drawCombatNumber } from './floatingNumbers'

describe('combat bitmap numbers', () => {
  it('centers signed numbers with proportional glyph advances', () => {
    const drawImage = vi.fn()
    const ctx = { drawImage } as unknown as CanvasRenderingContext2D
    const atlas = {} as HTMLImageElement

    expect(drawCombatNumber(ctx, atlas, '-10', 100, 50)).toBe(true)
    expect(drawImage.mock.calls).toEqual([
      [atlas, 143, 0, 9, 14, 89, 40, 9, 14],
      [atlas, 13, 0, 8, 14, 95, 40, 8, 14],
      [atlas, 0, 0, 10, 14, 100, 40, 10, 14],
    ])
  })

  it('keeps the Chinese block label and draws the amount beside it', () => {
    const drawImage = vi.fn()
    const fillText = vi.fn()
    const ctx = { drawImage, strokeText: vi.fn(), fillText, measureText: () => ({ width: 20 }) } as unknown as CanvasRenderingContext2D
    const atlas = {} as HTMLImageElement

    expect(drawCombatNumber(ctx, atlas, '-1', 100, 50, '格挡')).toBe(true)
    expect(fillText).toHaveBeenCalledWith('格挡', 83, 50)
    expect(drawImage).toHaveBeenNthCalledWith(1, atlas, 143, 0, 9, 14, 104, 40, 9, 14)
    expect(drawCombatNumber(ctx, atlas, '-1e+21', 100, 50)).toBe(false)
    expect(drawImage).toHaveBeenCalledTimes(2)
  })
})
