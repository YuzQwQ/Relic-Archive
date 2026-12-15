const defaultInk = '282539'

// Shared face: a round cheek, a larger near eye and a narrower far eye on the right.
export function chibiFace(p, {
  x = 7, y = 8, ink = defaultInk, skin = 'ffd1a2', shade = 'e69c7b', blush = 'f49786', expression = 'calm',
} = {}) {
  const shape = (points, color) => p.poly(points.map(([dx, dy]) => [x + dx, y + dy]), color)
  shape([[4, 0], [10, 0], [14, 3], [14, 9], [11, 13], [5, 14], [2, 12], [0, 9], [0, 4]], ink)
  shape([[4, 1], [10, 1], [13, 4], [13, 9], [11, 12], [5, 13], [3, 11], [1, 9], [1, 4]], shade)
  shape([[4, 2], [10, 2], [13, 5], [13, 8], [10, 11], [5, 12], [3, 10], [2, 8], [2, 4]], skin)
  p.rect(x + 6, y + 6, 2, 3, ink)
  p.rect(x + 11, y + 6, 1, 3, ink)
  p.pixel(x + 6, y + 6, 'fff1da')
  p.rect(x + 3, y + 9, 2, 1, blush)
  p.pixel(x + 12, y + 9, blush)
  if (expression === 'bold') p.line(x + 6, y + 4, x + 8, y + 5, ink)
  if (expression === 'smile' || expression === 'bold') {
    p.line(x + 9, y + 10, x + 10, y + 10, shade)
    p.pixel(x + 11, y + 9, shade)
  } else {
    p.pixel(x + 10, y + 10, shade)
  }
}

export function chibiBoots(p, { x = 9, y = 25, ink = defaultInk, color = '6d6079', light = 'a999ad' } = {}) {
  for (const offset of [0, 7]) {
    const left = x + offset
    p.poly([[left + 1, y], [left + 4, y], [left + 4, y + 2], [left + 5, y + 3], [left + 5, y + 5],
      [left, y + 5], [left - 1, y + 3]], ink)
    p.rect(left, y + 2, 4, 2, color)
    p.rect(left + 1, y + 2, 3, 1, light)
  }
}
