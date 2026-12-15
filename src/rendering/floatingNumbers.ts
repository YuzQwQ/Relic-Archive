import damageLayout from '../../resources/PixelFloatingText/Fonts/Damage/Damage_Regular.json'
import damageAtlas from '../../resources/PixelFloatingText/Fonts/Damage/Damage_Regular.png?no-inline'
import criticalAtlas from '../../resources/PixelFloatingText/Fonts/Critical/Critical_Regular.png?no-inline'
import healAtlas from '../../resources/PixelFloatingText/Fonts/Heal/Heal_Regular.png?no-inline'
import shieldAtlas from '../../resources/PixelFloatingText/Fonts/Mana/Mana_Regular.png?no-inline'

export const combatNumberAtlases = { damage: damageAtlas, critical: criticalAtlas, heal: healAtlas, shield: shieldAtlas }

// The Regular sheets share the same atlas layout and glyph metrics.
const glyphs = new Map(damageLayout.chars.map(glyph => [glyph.char, glyph]))

export function drawCombatNumber(ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, text: string,
  center: number, baseline: number, prefix?: string): boolean {
  const run: typeof damageLayout.chars = []
  let width = 0
  for (const char of text) {
    const glyph = glyphs.get(char)
    if (!glyph) return false
    run.push(glyph)
    width += glyph.xadvance
  }
  const prefixWidth = prefix ? Math.ceil(ctx.measureText(prefix).width) + 3 : 0
  let x = Math.round(center - (width + prefixWidth) / 2)
  if (prefix) {
    ctx.textAlign = 'left'
    ctx.strokeText(prefix, x, baseline)
    ctx.fillText(prefix, x, baseline)
    x += prefixWidth
  }
  const y = baseline - damageLayout.glyph_height
  for (const glyph of run) {
    ctx.drawImage(atlas, glyph.x, glyph.y, glyph.w, glyph.h, x + glyph.xoffset, y + glyph.yoffset, glyph.w, glyph.h)
    x += glyph.xadvance
  }
  return run.length > 0
}
