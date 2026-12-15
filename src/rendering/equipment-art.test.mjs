import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { equipmentSlots, equipmentTemplates } from '../content/equipment'
import { weaponTemplates } from '../content/weapons'

describe('equipment illustrations', () => {
  const items = [...Object.values(equipmentTemplates), ...Object.values(weaponTemplates), ...equipmentSlots]

  it('resolves every template and empty slot to its own icon', () => {
    expect(new Set(items.map(item => item.icon)).size).toBe(items.length)
  })

  it('ships each icon as a square 64 px RGBA PNG', () => {
    for (const { icon } of items) {
      const bytes = readFileSync(`public/assets/equipment/${icon}.png`)
      expect(bytes.toString('hex', 0, 8), icon).toBe('89504e470d0a1a0a')
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], icon).toEqual([64, 64])
      expect(bytes[25], icon).toBe(6)
    }
  })
})
