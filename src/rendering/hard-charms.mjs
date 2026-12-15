const ink = '1c162a', bronze = '9c4c36', amber = 'ed9744', gold = 'ffd775', light = 'fff9c7'

function dew(p) {
  // Leaf bail and chain, with a faceted drop hanging clear of the setting.
  for (const sign of [-1, 1]) {
    p.line(15, 8, 15 + sign * 10, 2, ink, 3)
    p.line(16, 9, 16 + sign * 10, 3, bronze, 1)
    for (let i = 1; i <= 5; i++) {
      p.rect(15 + sign * 2 * i, 8 - Math.round(i * 1.2), 2, 2, amber)
      p.pixel(15 + sign * 2 * i, 8 - Math.round(i * 1.2), light)
    }
  }
  p.ellipse(16, 8, 4, 5, ink)
  p.ellipse(16, 8, 3, 4, gold)
  p.ellipse(16, 8, 2, 3, bronze)
  p.ellipse(16, 8, 1, 2, ink)
  p.poly([[15, 8], [17, 8], [25, 18], [25, 24], [22, 28], [18, 30], [14, 30], [9, 28], [7, 24], [7, 18]], ink)
  p.poly([[16, 9], [23, 18], [24, 23], [21, 27], [16, 29], [11, 27], [8, 23], [9, 18]], gold)
  p.poly([[16, 10], [23, 19], [23, 23], [20, 26], [16, 28], [12, 26], [9, 23], [9, 19]], '163456')
  p.poly([[16, 12], [22, 20], [21, 24], [16, 27], [11, 24], [10, 20]], '1664a2')
  p.poly([[16, 12], [20, 19], [19, 23], [13, 25], [10, 21], [12, 17]], '15caba')
  p.poly([[16, 12], [17, 18], [14, 22], [11, 20]], '8dfff1')
  p.line(13, 19, 15, 16, 'ffffff')
  p.line(16, 26, 20, 23, '52f6da')
  p.pixel(19, 21, light)
  for (const sign of [-1, 1]) {
    const leaf = (points, color) => p.poly(points.map(([x, y]) => [16 + sign * x, y]), color)
    leaf([[1, 10], [6, 9], [14, 7], [13, 13], [10, 17], [6, 18]], ink)
    leaf([[2, 11], [9, 10], [13, 8], [11, 14], [7, 17]], 'a65829')
    leaf([[2, 11], [9, 10], [13, 8], [9, 14], [6, 15]], gold)
    p.line(16 + sign * 4, 11, 16 + sign * 8, 11, light)
    p.line(16 + sign * 5, 14, 16 + sign * 10, 11, bronze)
  }
  p.ellipse(16, 10, 2, 1, amber)
  p.pixel(15, 9, light)
  p.sparkle(9, 23, 2, 'b1ffec')
}

function root(p) {
  p.poly([[3, 11], [10, 7], [20, 6], [27, 11], [29, 20], [27, 25], [20, 30], [11, 29], [4, 24], [2, 18]], ink)
  p.ellipse(15, 18, 12, 11, '67332c')
  p.ellipse(15, 16, 11, 10, 'b85831')
  p.ellipse(15, 16, 10, 9, gold)
  p.ellipse(15, 16, 9, 8, '8c4027')
  p.ellipse(14, 16, 7, 7, 'ffbb54')
  p.ellipse(14, 16, 6, 5, '9b4922')
  p.ellipse(14, 16, 5, 4, 'f89a37')
  p.ellipse(14, 16, 3, 3, '9b4922')
  p.ellipse(14, 16, 2, 1, light)
  p.line(6, 13, 9, 9, light)
  p.line(9, 17, 10, 14, gold)
  p.line(18, 17, 17, 19, gold)
  p.line(23, 12, 19, 15, '4a2027')
  p.line(5, 20, 10, 19, '642929')
  p.line(11, 19, 13, 20, '834124')
  p.line(19, 28, 17, 22, '3a1c22', 2)
  p.line(20, 28, 18, 23, amber)
  p.line(8, 26, 9, 23, '33192b')
  p.line(10, 26, 13, 27, 'c46c36')
  p.line(4, 18, 6, 23, 'c46c36')
  p.line(24, 24, 26, 20, 'c46c36')
  // A fresh shoot pushes through the split bark.
  p.line(19, 11, 22, 5, ink, 3)
  p.poly([[20, 8], [16, 7], [13, 2], [19, 1], [22, 4], [23, 8]], ink)
  p.poly([[21, 7], [17, 6], [15, 3], [19, 2], [21, 5]], '7eba44')
  p.line(16, 3, 20, 5, 'e8ff84')
  p.poly([[20, 11], [22, 4], [29, 1], [30, 5], [28, 10], [24, 12]], ink)
  p.poly([[21, 10], [23, 5], [29, 2], [28, 8], [25, 10]], '227948')
  p.poly([[21, 9], [23, 5], [29, 2], [25, 8]], '7fce3e')
  p.line(21, 9, 27, 4, 'e3f787')
  p.line(20, 11, 21, 9, 'a4ce35')
  p.sparkle(7, 8, 2, 'fff69a')
}

function quill(p) {
  // Cobalt ink bottle and gilt collar.
  p.poly([[3, 19], [7, 17], [7, 14], [15, 14], [15, 18], [19, 21], [18, 27], [15, 30], [5, 30], [2, 26]], ink)
  p.poly([[4, 21], [9, 17], [13, 17], [17, 21], [16, 27], [6, 28], [3, 25]], '424e95')
  p.poly([[5, 21], [16, 21], [15, 27], [7, 28], [4, 25]], '302454')
  p.line(4, 21, 4, 25, '83eff4')
  p.line(6, 27, 12, 27, '8d68d6')
  p.line(6, 20, 10, 19, '97aef2')
  p.rect(6, 15, 11, 4, ink)
  p.rect(7, 16, 9, 2, amber)
  p.rect(7, 16, 4, 1, light)
  p.poly([[11, 20], [14, 23], [11, 26], [8, 23]], gold)
  p.ellipse(11, 23, 1, 1, '9c3a99')
  p.pixel(11, 22, 'ffdfff')
  p.poly([[10, 18], [13, 8], [16, 5], [24, 2], [30, 1], [29, 8], [26, 13], [22, 15], [24, 15], [19, 19], [13, 19], [10, 22]], ink)
  p.poly([[12, 17], [14, 9], [17, 6], [24, 3], [29, 2], [28, 7], [24, 12], [20, 14], [22, 15], [18, 18]], '703eb0')
  p.poly([[12, 17], [14, 9], [17, 6], [24, 3], [29, 2], [22, 7], [18, 13]], 'bf7eea')
  p.line(15, 8, 21, 5, 'ffc0ff')
  p.line(20, 5, 27, 3, 'ffe9ff')
  p.line(18, 5, 18, 8, ink)
  p.line(12, 12, 15, 13, ink)
  p.line(17, 14, 21, 13, 'db83ee')
  p.line(22, 9, 26, 8, 'eea4ff')
  p.line(10, 20, 25, 5, amber)
  p.line(12, 18, 23, 7, light)
  p.line(15, 16, 17, 16, gold)
  p.line(17, 16, 16, 17, amber)
  p.sparkle(24, 19, 2, 'ffd3ff')
  p.sparkle(10, 10, 1, 'f594ff')
}

function orrery(p) {
  // An equatorial orbit crosses the dark side of a sapphire globe.
  p.poly([[13, 19], [18, 19], [20, 25], [25, 27], [25, 30], [6, 30], [6, 27], [12, 25]], ink)
  p.rect(14, 21, 4, 6, bronze)
  p.rect(14, 22, 2, 5, gold)
  p.rect(10, 26, 11, 2, amber)
  p.rect(7, 27, 17, 2, bronze)
  p.rect(8, 27, 8, 1, light)
  p.rect(17, 27, 6, 1, gold)
  p.ellipse(16, 13, 11, 11, ink)
  p.ellipse(16, 13, 10, 10, bronze)
  p.ellipse(16, 12, 10, 9, gold)
  p.ellipse(16, 13, 9, 9, ink)
  p.ellipse(16, 13, 8, 8, '283277')
  p.ellipse(14, 11, 6, 6, '2f5ca9')
  p.line(10, 10, 13, 7, '82beed')
  p.line(13, 7, 15, 7, 'c5ebfc')
  p.pixel(20, 15, 'b8d6ec')
  p.pixel(17, 19, '9ad5ff')
  p.line(20, 3, 13, 22, '6f4960')
  p.line(19, 3, 12, 22, amber)
  p.ellipse(16, 13, 4, 4, bronze)
  p.ellipse(16, 13, 3, 3, amber)
  p.ellipse(15, 12, 2, 2, light)
  p.poly([[1, 17], [6, 12], [6, 15], [4, 18], [9, 18], [21, 13], [28, 8], [26, 7], [25, 5], [30, 5], [31, 8], [26, 13], [12, 20], [3, 22], [1, 21]], ink)
  p.line(2, 18, 5, 15, amber)
  p.line(2, 19, 5, 20, bronze)
  p.line(3, 19, 9, 18, light)
  p.line(9, 18, 22, 13, gold)
  p.line(21, 13, 29, 8, amber)
  p.line(27, 6, 29, 7, gold)
  for (const [x, y, color] of [[6, 19, '3fb6e8'], [26, 10, 'ff6b41']]) {
    p.ellipse(x, y, 3, 3, ink)
    p.ellipse(x, y, 2, 2, color)
    p.line(x - 1, y - 1, x, y - 1, light)
  }
  p.sparkle(7, 5, 2, gold)
  p.sparkle(25, 19, 1, '79e1ff')
}

export function drawHardCharms({ Pixels, save, upscale }) {
  for (const [name, draw] of Object.entries({ dew, root, quill, orrery })) {
    const icon = new Pixels(32, 32)
    draw(icon)
    save(`equipment/hard-${name}`, upscale(icon, 2))
  }
}
