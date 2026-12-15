// Each piece occupies a 32-pixel grid. Warm highlights and violet outlines
// keep both the metalwork and its silhouette legible against dark slot art.
const ink = '19152b', umber = '512637', copper = 'a74e2b', brass = 'ec903a'
const gold = 'ffce64', ivory = 'fff5bd', white = 'ffffff'
const steel = '41547a', slate = '252d50', silver = '91b8d4', frost = 'd9f6ff'

function stroke(p, color, points) {
  for (let i = 1; i < points.length; i++) p.line(...points[i - 1], ...points[i], color)
}

function shape(p, color, points, outline) {
  p.poly(points, color)
  if (outline) stroke(p, outline, [...points, points[0]])
}

function disc(p, x, y, radius, color) {
  for (let dy = -radius; dy <= radius; dy++) {
    const half = Math.floor(Math.sqrt((radius + 0.4) ** 2 - dy ** 2))
    p.rect(x - half, y + dy, half * 2 + 1, 1, color)
  }
}

function chain(p, y, bright, dark) {
  for (const sign of [-1, 1]) {
    p.line(15, y, 15 + 12 * sign, y - 7, ink, 3)
    for (let i = 0; i < 6; i++) {
      const x = 15 + sign * (2 * i + 2), top = y - Math.round((i + 1) * 1.2)
      p.rect(x, top, 2, 3, dark)
      p.rect(x, top, 2, 1, bright)
      p.pixel(x + 1, top + 1, bright)
    }
  }
}

function archiveSeal(p) {
  // Dried sealing wax behind a stamp held at an angle.
  shape(p, '8c2041', [[3, 23], [8, 20], [20, 22], [27, 24], [28, 27], [24, 28], [20, 28],
    [17, 30], [6, 30], [2, 27]], ink)
  stroke(p, 'f04645', [[4, 27], [8, 29], [15, 29], [20, 26], [26, 26]])
  p.line(7, 29, 10, 29, 'ff9e68')
  shape(p, umber, [[9, 18], [14, 11], [13, 6], [16, 2], [21, 1], [26, 3], [29, 7], [29, 11],
    [26, 14], [21, 15], [18, 20], [17, 23]], ink)
  shape(p, '933730', [[14, 8], [17, 4], [24, 5], [28, 9], [25, 13], [18, 13]])
  shape(p, 'cc5637', [[14, 7], [17, 3], [21, 2], [25, 4], [27, 7], [23, 10], [17, 10]])
  stroke(p, 'ff9147', [[15, 7], [17, 4], [21, 3], [24, 4]])
  p.rect(17, 5, 3, 2, ivory)
  stroke(p, brass, [[14, 9], [17, 11], [22, 12], [25, 11]])
  shape(p, copper, [[10, 18], [15, 12], [20, 15], [17, 21]])
  p.line(12, 18, 15, 13, gold, 2)
  p.line(13, 16, 15, 13, ivory)
  p.line(16, 13, 20, 15, brass)
  // Bevel of the copper die and dark, ink-coated underside.
  shape(p, copper, [[3, 19], [7, 16], [14, 17], [20, 21], [21, 25], [17, 28], [11, 28],
    [5, 25], [3, 23]], ink)
  shape(p, brass, [[4, 20], [7, 17], [14, 18], [19, 22], [19, 24], [9, 23]])
  stroke(p, gold, [[4, 20], [8, 17], [13, 18], [16, 20]])
  p.line(6, 19, 9, 18, ivory)
  p.line(5, 21, 11, 24, gold)
  p.line(6, 22, 9, 24, ivory)
  p.line(10, 24, 18, 26, brass)
  stroke(p, umber, [[4, 23], [10, 26], [16, 27], [19, 26]])
  p.line(15, 25, 18, 25, gold)
  p.line(8, 24, 13, 26, 'cf6830')
  p.line(8, 22, 13, 23, 'ffbf4a')
  p.line(16, 20, 18, 21, ivory)
  p.line(23, 27, 26, 26, 'ff6756')
}

function vanguardSeal(p) {
  shape(p, copper, [[3, 5], [11, 5], [16, 2], [21, 5], [29, 5], [28, 17], [24, 24],
    [16, 30], [8, 24], [4, 17]], ink)
  shape(p, brass, [[4, 6], [11, 6], [16, 3], [21, 6], [28, 6], [26, 15], [16, 27], [9, 23], [5, 16]])
  stroke(p, gold, [[5, 15], [4, 6], [11, 6], [16, 3], [21, 6], [27, 6]])
  stroke(p, ivory, [[5, 11], [5, 6], [9, 6]])
  stroke(p, gold, [[27, 16], [23, 23], [16, 28], [9, 23]])
  shape(p, '2b506f', [[6, 8], [12, 8], [16, 6], [20, 8], [26, 8], [25, 16], [22, 21],
    [16, 26], [10, 21], [7, 16]], umber)
  shape(p, '4c89a0', [[7, 9], [12, 9], [16, 7], [16, 24], [11, 21], [8, 16]])
  // The gate's open arch silhouettes the original blue enamel.
  shape(p, copper, [[10, 11], [13, 11], [13, 13], [19, 13], [19, 11], [22, 11],
    [22, 20], [18, 20], [18, 17], [16, 15], [14, 17], [14, 20], [10, 20]], slate)
  p.rect(10, 11, 3, 8, gold)
  p.rect(19, 11, 3, 8, brass)
  p.rect(12, 13, 8, 2, gold)
  for (const x of [10, 19]) {
    p.rect(x, 11, 3, 1, ivory)
    p.line(x, 12, x, 18, gold)
  }
  p.line(10, 12, 10, 17, ivory)
  for (const x of [10, 19]) {
    p.rect(x - 1, 10, 5, 2, gold)
    p.line(x - 1, 10, x + 3, 10, ivory)
    p.pixel(x, 10, '366386')
    p.pixel(x + 2, 10, '366386')
    p.pixel(x + 1, 14, copper)
  }
  p.line(14, 14, 18, 14, brass)
  p.line(16, 16, 16, 19, brass)
  p.line(12, 20, 20, 20, gold)
  p.pixel(16, 23, ivory)
  p.pixel(16, 5, ivory)
}

function emberPendant(p) {
  chain(p, 8, gold, copper)
  disc(p, 16, 8, 5, ink)
  disc(p, 16, 8, 4, brass)
  disc(p, 16, 8, 2, umber)
  p.line(13, 6, 15, 4, ivory)
  shape(p, copper, [[12, 9], [20, 9], [26, 15], [26, 24], [20, 30], [12, 30], [6, 24], [6, 15]], ink)
  stroke(p, gold, [[7, 22], [7, 15], [12, 10], [20, 10], [25, 15]])
  stroke(p, brass, [[8, 24], [13, 29], [19, 29], [24, 24]])
  shape(p, '5d1637', [[13, 11], [19, 11], [24, 16], [24, 23], [19, 28], [13, 28], [8, 23], [8, 16]], ink)
  // Smoke behind the flame and a cool reflection on the glass.
  shape(p, 'ae2037', [[9, 19], [12, 14], [13, 16], [14, 12], [19, 14], [23, 21], [21, 25], [15, 27], [10, 23]])
  shape(p, 'f34823', [[11, 21], [13, 16], [15, 18], [16, 12], [20, 18], [21, 16], [22, 22],
    [18, 26], [14, 26], [11, 24]])
  shape(p, 'ff931f', [[12, 22], [14, 18], [15, 20], [17, 15], [20, 21], [19, 25], [14, 25]])
  shape(p, 'ffe453', [[14, 23], [17, 18], [19, 22], [17, 25], [15, 25]])
  p.line(15, 23, 16, 21, ivory)
  stroke(p, 'ffd6ac', [[9, 19], [9, 16], [12, 13]])
  p.pixel(11, 16, white)
  p.pixel(22, 22, 'ffba88')
  p.line(12, 10, 19, 10, brass)
  p.line(13, 10, 16, 10, ivory)
  p.line(17, 29, 20, 28, gold)
}

function fogrootSeed(p) {
  // An emerald kernel, still cradled in the split seed coat.
  shape(p, '0b5955', [[7, 20], [8, 13], [13, 7], [19, 5], [24, 2], [27, 9], [26, 16],
    [22, 23], [16, 27], [9, 24]], ink)
  shape(p, '008965', [[8, 19], [10, 12], [17, 7], [23, 4], [25, 10], [22, 18], [14, 23]])
  shape(p, '1eda7e', [[10, 18], [12, 11], [18, 8], [23, 5], [21, 9], [21, 14], [17, 19], [13, 21]])
  shape(p, 'b1ff92', [[11, 17], [13, 12], [19, 9], [16, 13], [15, 16]])
  p.line(13, 14, 16, 11, ivory)
  stroke(p, '4de4be', [[19, 20], [23, 15], [24, 11]])
  p.pixel(17, 16, 'e1fff6')
  shape(p, umber, [[10, 26], [5, 22], [2, 16], [3, 10], [7, 6], [6, 12], [8, 17], [13, 21],
    [21, 22], [25, 25], [21, 27]], ink)
  shape(p, '975334', [[13, 25], [6, 21], [3, 15], [5, 9], [6, 16], [11, 21], [22, 24]])
  stroke(p, brass, [[4, 12], [5, 17], [9, 21], [13, 22]])
  p.line(4, 12, 5, 9, gold)
  shape(p, '663035', [[3, 26], [11, 23], [20, 21], [26, 16], [29, 11], [29, 19], [26, 24],
    [20, 28], [12, 30], [14, 27], [7, 28]], ink)
  shape(p, 'ad5e31', [[5, 26], [19, 22], [25, 18], [28, 15], [25, 22], [21, 25], [11, 26]])
  stroke(p, 'ffae4d', [[8, 25], [19, 22], [24, 19], [27, 16]])
  stroke(p, 'e4813a', [[15, 28], [22, 24], [24, 24]])
  p.line(14, 24, 18, 22, 'eaec7b')
  p.line(25, 19, 28, 14, 'a8ce4b')
  p.pixel(6, 21, '75cd74')
  stroke(p, '028566', [[24, 5], [20, 7], [19, 11], [16, 16], [15, 20]])
  p.line(16, 17, 19, 13, '7fffd3')
  p.pixel(11, 20, 'cfff94')
}

function mosswalkerWhistle(p) {
  // Short whistle with a braided cord, leaf tassel and a flared mouth.
  const loop = [[21, 11], [27, 16], [27, 21], [21, 28], [15, 29], [10, 24]]
  stroke(p, copper, loop.map(([x, y]) => [x, y + 1]))
  stroke(p, 'e6ac5f', loop)
  shape(p, '28673d', [[17, 14], [10, 12], [6, 7], [5, 3], [13, 4], [17, 8]], ink)
  shape(p, '6dae36', [[16, 12], [11, 11], [7, 6], [6, 4], [13, 5]])
  stroke(p, 'd9ee76', [[7, 5], [12, 6], [16, 11]])
  shape(p, '517d32', [[18, 12], [16, 6], [20, 1], [21, 7]], ink)
  p.line(17, 8, 19, 4, 'c4eb63')
  shape(p, copper, [[2, 21], [10, 16], [20, 9], [24, 8], [27, 5], [30, 8], [22, 15], [15, 20],
    [10, 28], [6, 28], [2, 24]], ink)
  shape(p, 'c07236', [[3, 22], [17, 12], [27, 7], [19, 15], [10, 26], [5, 25]])
  shape(p, brass, [[4, 21], [16, 13], [25, 8], [17, 15], [8, 23]])
  p.line(7, 20, 19, 12, gold)
  p.line(22, 10, 27, 7, ivory)
  p.line(6, 19, 11, 24, umber, 2)
  p.line(6, 19, 11, 24, gold)
  p.line(8, 18, 12, 22, '37723b', 2)
  p.line(8, 18, 11, 21, 'aece43')
  p.line(10, 17, 13, 20, gold)
  p.line(19, 11, 22, 14, gold)
  for (const [x, y] of [[13, 17], [16, 15], [21, 11]]) {
    p.rect(x, y, 2, 2, umber)
    p.pixel(x, y, ink)
  }
  shape(p, umber, [[2, 21], [5, 21], [9, 25], [9, 28], [6, 28], [2, 24]], brass)
  p.line(3, 22, 7, 26, ink, 2)
  p.line(2, 21, 5, 21, ivory)
  p.line(8, 18, 9, 19, ivory)
  p.line(22, 11, 23, 12, brass)
  p.line(19, 12, 21, 14, gold)
}

function morningdewSachet(p) {
  // Medicines and herbs bound up in linen with a turquoise bow.
  shape(p, '14795a', [[16, 12], [17, 5], [24, 1], [22, 8], [27, 6], [26, 11], [19, 15]], ink)
  shape(p, '70c54a', [[17, 10], [18, 6], [23, 2], [22, 6]])
  p.line(18, 8, 21, 4, 'edfe86')
  p.line(20, 12, 25, 8, '93e35b')
  shape(p, 'af6450', [[7, 6], [12, 3], [16, 6], [19, 4], [21, 6], [18, 12], [23, 15], [27, 21],
    [26, 26], [21, 30], [10, 30], [5, 27], [4, 21], [7, 16], [11, 13]], ink)
  shape(p, 'f5b56c', [[8, 6], [12, 4], [16, 7], [19, 5], [18, 10], [16, 14], [23, 16],
    [25, 22], [22, 27], [12, 29], [7, 27], [5, 22], [8, 17], [12, 13]])
  shape(p, 'ffe9a7', [[6, 22], [9, 17], [13, 14], [12, 20], [16, 16], [20, 22], [17, 27], [10, 27]])
  p.line(7, 21, 10, 17, ivory, 2)
  shape(p, ivory, [[8, 6], [12, 5], [14, 9], [13, 12]])
  p.line(9, 6, 12, 5, white)
  p.line(10, 12, 20, 11, '124354', 3)
  p.line(10, 12, 20, 11, '27be9f', 2)
  p.line(11, 12, 15, 11, 'a6ffe0')
  p.line(17, 13, 12, 19, '006563', 2)
  p.line(18, 14, 15, 18, '34c697')
  p.line(18, 14, 20, 19, '006563', 2)
  disc(p, 20, 21, 5, umber)
  disc(p, 20, 21, 4, gold)
  disc(p, 20, 21, 3, '087578')
  disc(p, 19, 20, 2, '4edad1')
  p.line(18, 20, 19, 19, white)
  p.pixel(21, 22, 'a6ffe0')
  p.line(11, 14, 9, 18, 'd07e54')
  p.line(13, 14, 13, 16, 'dc9259')
  p.line(13, 6, 15, 11, 'bf7156')
  p.line(16, 9, 18, 6, ivory)
  p.line(9, 26, 11, 27, 'e89f5f')
  p.rect(17, 12, 3, 3, '73f0c2')
  p.rect(18, 13, 2, 2, '159f86')
}

function railsteelBadge(p) {
  // A thick beveled coupling, pressed with its original line number.
  shape(p, '883048', [[8, 19], [16, 21], [12, 30], [8, 27], [3, 28]], ink)
  shape(p, 'b4353f', [[15, 21], [23, 19], [28, 28], [23, 27], [20, 30]], ink)
  p.line(9, 22, 6, 26, 'ff7958')
  p.line(23, 23, 25, 26, 'ffaf56')
  shape(p, slate, [[4, 7], [9, 2], [22, 2], [27, 7], [27, 19], [22, 24], [9, 24], [4, 19]], ink)
  shape(p, steel, [[5, 8], [10, 3], [21, 3], [26, 8], [26, 18], [21, 22], [9, 22], [5, 18]])
  shape(p, silver, [[5, 8], [10, 3], [21, 3], [24, 6], [16, 13], [8, 21], [5, 18]])
  stroke(p, frost, [[5, 14], [5, 8], [10, 3], [20, 3]])
  stroke(p, silver, [[11, 22], [21, 22], [26, 17]])
  shape(p, slate, [[8, 10], [12, 6], [19, 6], [23, 10], [23, 16], [19, 19], [12, 19], [8, 16]], ink)
  for (const [x, y] of [[8, 7], [23, 7], [8, 18], [23, 18]]) {
    disc(p, x, y, 1, slate)
    p.pixel(x, y - 1, frost)
    p.pixel(x, y, gold)
  }
  for (const x of [13, 17]) {
    p.rect(x, 9, 2, 9, brass)
    p.line(x, 10, x, 15, gold)
    p.line(x + 1, 10, x + 1, 15, copper)
  }
  for (const y of [9, 15]) {
    p.rect(11, y, 10, 3, copper)
    p.rect(11, y, 10, 2, brass)
    p.line(11, y, 20, y, gold)
    p.line(11, y, 15, y, ivory)
  }
  p.line(13, 12, 13, 13, ivory)
}

function starweavePendant(p) {
  chain(p, 8, frost, '887acc')
  disc(p, 16, 8, 4, ink)
  disc(p, 16, 8, 3, 'b1a1f9')
  disc(p, 16, 8, 1, slate)
  p.line(14, 6, 16, 5, white)
  // Silver crescent and five points of an embroidered constellation.
  disc(p, 16, 19, 11, ink)
  disc(p, 16, 19, 10, '8274e2')
  disc(p, 16, 18, 9, 'eddafa')
  disc(p, 17, 17, 8, '302568')
  disc(p, 16, 16, 6, '412c84')
  shape(p, '5b3bb8', [[10, 18], [12, 16], [21, 12], [22, 14], [13, 20], [11, 20]])
  stroke(p, '8fa6ff', [[9, 20], [13, 16], [17, 17], [20, 14], [21, 20]])
  for (const [x, y] of [[9, 20], [13, 16], [17, 17], [20, 14], [21, 20]]) {
    p.rect(x, y, 2, 2, '92e8ff')
    p.pixel(x, y, white)
  }
  p.line(11, 23, 15, 25, frost)
  p.line(16, 27, 20, 26, 'bea2ff')
  p.pixel(16, 13, 'bd91fb')
  p.pixel(16, 22, gold)
  p.line(7, 16, 10, 12, white)
  p.line(13, 13, 13, 19, '8bd4ff')
  p.line(11, 16, 15, 16, white)
  p.line(13, 15, 13, 17, white)
  p.pixel(20, 14, white)
  p.sparkle(26, 22, 2, 'ffdd8a')
}

function echoTuningFork(p) {
  // Stepped tines are offset from the handle to suggest vibration.
  shape(p, copper, [[9, 4], [13, 2], [15, 4], [13, 14], [14, 16], [17, 16], [19, 13],
    [21, 4], [25, 3], [27, 6], [24, 16], [19, 21], [16, 22], [13, 30], [8, 29],
    [8, 26], [11, 21], [7, 16]], ink)
  shape(p, brass, [[10, 5], [13, 3], [11, 15], [13, 18], [17, 19], [21, 14],
    [22, 5], [25, 4], [22, 15], [17, 20], [12, 20], [8, 16]])
  stroke(p, gold, [[12, 19], [9, 15], [11, 4], [13, 3]])
  stroke(p, gold, [[17, 18], [21, 14], [23, 5], [25, 4]])
  p.line(10, 9, 11, 4, ivory)
  p.line(22, 10, 23, 5, ivory)
  p.line(11, 4, 13, 3, white)
  p.line(23, 5, 25, 4, white)
  p.line(9, 11, 12, 12, umber)
  p.line(21, 12, 24, 13, umber)
  p.line(10, 28, 14, 20, gold, 2)
  p.line(11, 24, 14, 25, umber)
  p.line(10, 26, 13, 27, umber)
  disc(p, 14, 20, 4, umber)
  disc(p, 14, 20, 3, gold)
  disc(p, 14, 20, 2, 'ae234f')
  p.rect(13, 19, 2, 2, 'ff6b82')
  p.pixel(13, 19, ivory)
  stroke(p, 'ff7797', [[5, 5], [3, 9], [4, 13]])
  stroke(p, 'ffaf9c', [[6, 8], [5, 10], [6, 11]])
  stroke(p, 'f58fc3', [[29, 9], [29, 14], [26, 18]])
  p.line(16, 10, 18, 10, 'ff8fa6')
  p.line(17, 8, 17, 12, 'ff8fa6')
  p.pixel(17, 10, white)
}

function calibrationRing(p) {
  // Four castellated points around a turning dial and floating needle.
  disc(p, 16, 16, 12, ink)
  disc(p, 16, 16, 11, copper)
  disc(p, 16, 15, 10, gold)
  disc(p, 16, 16, 9, slate)
  disc(p, 16, 16, 8, '344065')
  for (const sign of [-1, 1]) {
    for (const side of [-1, 1]) {
      p.line(16 + 6 * sign, 16 + 6 * side, 16 + 8 * sign, 16 + 8 * side, brass)
      p.pixel(16 + 5 * sign, 16 + 7 * side, gold)
      p.pixel(16 + 7 * sign, 16 + 5 * side, gold)
    }
    const horizontal = points => points.map(([x, y]) => [16 + sign * x, 16 + y])
    const vertical = points => points.map(([x, y]) => [16 + y, 16 + sign * x])
    for (const rotate of [horizontal, vertical]) {
      shape(p, brass, rotate([[6, 0], [10, -3], [14, 0], [10, 3]]), umber)
      shape(p, gold, rotate([[7, 0], [10, -2], [13, 0]]))
      const [[x, y]] = rotate([[10, -1]])
      p.pixel(x, y, ivory)
    }
  }
  shape(p, '05768c', [[12, 14], [23, 7], [20, 18], [9, 25]], ink)
  shape(p, '27d8d0', [[13, 14], [22, 9], [16, 16], [10, 23]])
  shape(p, '65ffee', [[13, 14], [22, 9], [16, 16]])
  p.line(14, 14, 18, 12, white)
  p.line(15, 19, 19, 17, '5cfeff')
  p.line(7, 10, 10, 7, ivory)
  p.line(19, 26, 23, 24, gold)
}

function shockCharm(p) {
  // Opposed copper springs hold a split prism clear of the housing.
  disc(p, 16, 5, 4, ink)
  disc(p, 16, 5, 3, gold)
  disc(p, 16, 5, 1, umber)
  p.line(14, 3, 16, 2, ivory)
  shape(p, '4a247e', [[16, 6], [25, 13], [24, 21], [16, 30], [8, 21], [7, 13]], ink)
  shape(p, '9357df', [[16, 7], [23, 14], [21, 20], [16, 27], [10, 21], [8, 15]])
  shape(p, 'd88aff', [[16, 7], [16, 17], [11, 22], [9, 14]])
  shape(p, '7731b9', [[16, 9], [22, 14], [16, 26]])
  p.line(12, 13, 15, 9, white)
  p.line(20, 20, 16, 26, 'f184ff')
  stroke(p, '582079', [[21, 12], [15, 17], [19, 18], [12, 23]])
  stroke(p, '95ffff', [[21, 11], [14, 16], [18, 17], [12, 22]])
  p.line(15, 16, 17, 16, white)
  for (const sign of [-1, 1]) {
    const side = points => points.map(([x, y]) => [16 + x * sign, y])
    shape(p, copper, side([[1, 7], [7, 6], [13, 12], [13, 18], [10, 22], [6, 23], [8, 18],
      [9, 13], [6, 10], [2, 10]]), ink)
    shape(p, brass, side([[2, 8], [7, 7], [12, 12], [12, 17], [9, 20], [10, 13], [7, 9]]))
    stroke(p, gold, side([[3, 8], [7, 7], [12, 12], [12, 16]]))
    stroke(p, ivory, side([[5, 8], [7, 7], [9, 9]]))
    stroke(p, gold, side([[8, 21], [10, 20], [11, 18]]))
    const x = 16 + 9 * sign
    disc(p, x, 15, 3, umber)
    disc(p, x, 15, 2, gold)
    p.pixel(x, 15, copper)
    p.pixel(x - 1, 14, white)
  }
  p.sparkle(5, 24, 2, 'efa5ff')
  p.sparkle(26, 5, 1, gold)
}

function wedgeBadge(p) {
  // One bright edge bites through a purple shell. Keep the fragments
  // detached from the shield so the fracture stays readable at slot scale.
  shape(p, copper, [[2, 10], [14, 4], [27, 9], [26, 20], [21, 26], [13, 30], [6, 25], [3, 18]], ink)
  stroke(p, gold, [[4, 18], [3, 10], [14, 5], [25, 9]])
  p.line(4, 10, 10, 7, ivory)
  shape(p, '41216e', [[5, 12], [14, 7], [24, 11], [23, 19], [19, 24], [13, 27], [7, 23]], ink)
  shape(p, '793aae', [[6, 12], [12, 9], [11, 18], [15, 24], [9, 23]])
  shape(p, 'b348de', [[7, 13], [11, 10], [8, 18]])
  shape(p, 'bd71ff', [[13, 25], [16, 20], [20, 19], [18, 23]])
  stroke(p, 'ffd3fc', [[12, 25], [13, 20], [19, 19], [18, 17], [24, 14]])
  stroke(p, 'db94ff', [[12, 20], [9, 18], [6, 19]])
  shape(p, steel, [[8, 22], [12, 11], [20, 2], [24, 2], [29, 7], [28, 11], [19, 18]], ink)
  shape(p, silver, [[9, 21], [13, 11], [20, 4], [26, 9], [18, 15]])
  shape(p, frost, [[9, 21], [13, 11], [20, 4], [22, 6]])
  p.line(11, 18, 14, 11, white)
  p.line(12, 20, 22, 12, '62dedc')
  shape(p, '467da7', [[20, 5], [23, 2], [29, 8], [26, 11]], slate)
  p.line(21, 5, 23, 3, frost)
  p.line(23, 3, 28, 8, silver)
  p.line(22, 5, 26, 9, '77f3f0')
  shape(p, 'ae67ff', [[26, 19], [30, 16], [29, 20]])
  p.line(26, 19, 29, 17, 'ffbafe')
  p.sparkle(25, 25, 2, 'fc94ff')
  p.sparkle(7, 11, 2, gold)
}

function flowCharm(p) {
  chain(p, 8, '8ffee6', '21777c')
  disc(p, 16, 7, 5, ink)
  disc(p, 16, 7, 4, brass)
  disc(p, 16, 7, 2, umber)
  p.line(13, 6, 16, 3, ivory)
  disc(p, 16, 18, 12, ink)
  disc(p, 16, 18, 11, '1ba299')
  disc(p, 16, 18, 10, '17395b')
  disc(p, 16, 18, 8, '056571')
  stroke(p, '75ffe4', [[6, 13], [10, 9], [16, 7], [21, 8]])
  stroke(p, '59e8ce', [[20, 28], [24, 25], [26, 21]])
  // The twin, counterbalanced blades chase each other around the hub.
  for (const sign of [1, -1]) {
    const blade = points => points.map(([x, y]) => [16 + x * sign, 18 + y * sign])
    shape(p, '139e9e', blade([[-7, 3], [-7, -3], [-4, -7], [1, -8], [7, -5], [3, -5],
      [-1, -3], [-3, 0], [-2, 3], [2, 5], [-3, 5]]), slate)
    shape(p, '1ef9cb', blade([[-6, 3], [-6, -3], [-4, -6], [2, -7], [-3, -3], [-4, 2], [-2, 4]]))
    stroke(p, 'b1ffe9', blade([[-6, 0], [-5, -4], [-2, -6], [2, -7]]))
    stroke(p, brass, blade([[-12, -2], [-10, -9], [-3, -12]]))
    stroke(p, gold, blade([[-12, -5], [-10, -9], [-4, -12]]))
    stroke(p, ivory, blade([[-10, -9], [-7, -11]]))
  }
  disc(p, 16, 18, 3, umber)
  disc(p, 16, 18, 2, gold)
  p.rect(15, 17, 2, 2, ivory)
  p.sparkle(24, 12, 2, '9afcee')
  p.sparkle(6, 26, 1, '56f7db')
}

function silverBell(p) {
  disc(p, 16, 26, 4, ink)
  disc(p, 16, 26, 3, brass)
  disc(p, 15, 26, 2, gold)
  p.line(14, 27, 16, 27, ivory)
  disc(p, 16, 6, 5, ink)
  disc(p, 16, 6, 4, gold)
  disc(p, 16, 6, 2, umber)
  p.line(13, 4, 16, 2, ivory)
  shape(p, steel, [[3, 24], [7, 18], [8, 12], [12, 8], [20, 8], [24, 12], [25, 18], [29, 24],
    [28, 26], [4, 26]], ink)
  shape(p, '668bce', [[6, 23], [9, 17], [9, 12], [13, 9], [19, 9], [23, 13], [23, 17], [26, 23]])
  shape(p, silver, [[6, 23], [9, 17], [10, 12], [15, 9], [19, 10], [17, 15], [21, 24]])
  shape(p, frost, [[7, 22], [10, 16], [11, 12], [16, 10], [13, 17], [13, 22]])
  p.line(12, 12, 11, 18, white, 2)
  p.line(21, 12, 22, 16, frost)
  p.line(10, 19, 8, 22, white)
  p.line(22, 21, 25, 23, 'a0faff')
  p.rect(5, 23, 23, 2, brass)
  p.line(5, 23, 26, 23, gold)
  p.line(7, 23, 13, 23, ivory)
  p.line(7, 22, 24, 22, slate)
  // A folded green ribbon wraps the crown, with a matching enamel drop.
  shape(p, '068276', [[15, 9], [6, 4], [7, 10], [12, 10], [16, 9], [24, 10], [26, 4]], ink)
  p.line(7, 5, 13, 8, '54f2bc')
  p.line(19, 8, 25, 5, '54f2bc')
  p.rect(14, 7, 5, 3, brass)
  p.line(15, 7, 17, 7, ivory)
  shape(p, '0bc8ae', [[16, 13], [19, 17], [16, 21], [13, 17]], '166174')
  p.line(15, 17, 16, 15, '9bffea')
  p.pixel(16, 16, ivory)
  p.sparkle(5, 15, 2, '98feee')
  p.sparkle(27, 12, 1, gold)
}

export function drawAccessoryArt({ Pixels, save, upscale, railwayOnly = false }) {
  const accessories = {
    'archive-seal': archiveSeal,
    'vanguard-accessory': vanguardSeal,
    'ember-accessory': emberPendant,
    'fogroot-accessory': fogrootSeed,
    'mosswalker-accessory': mosswalkerWhistle,
    'morningdew-accessory': morningdewSachet,
    'railsteel-accessory': railsteelBadge,
    'starweave-accessory': starweavePendant,
    'echo-accessory': echoTuningFork,
    'calibration-charm': calibrationRing,
    'railway-shock-charm': shockCharm,
    'railway-wedge': wedgeBadge,
    'railway-flow-charm': flowCharm,
    'railway-silver-bell': silverBell,
  }
  for (const [id, draw] of Object.entries(accessories)) {
    if (railwayOnly && !id.startsWith('railway-')) continue
    const icon = new Pixels(32, 32)
    draw(icon)
    save(`equipment/${id}`, upscale(icon, 2))
  }
}
