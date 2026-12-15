// Run node src/rendering/generate-assets.mjs --harbor to regenerate chapter five only.
const ink = '17142d'
const brass = ['602a32', '9c4930', 'dd8536', 'fbbe54', 'fff1a8', 'fff8e8']
const shell = ['5d2032', 'a33638', 'dc5142', 'ff8550', 'ffce82']
const steel = ['282744', '384666', '5377a0', '85b3d0', 'c9edf1']
const sea = ['183451', '18516d', '168e9b', '47d7d4', 'affff1']
const violet = ['422158', '782976', 'ba4b9f', 'e986cf', 'ffc6eb']

function stroke(image, points, color, width = 1) {
  for (let i = 1; i < points.length; i++) image.line(...points[i - 1], ...points[i], color, width)
}

function outline(image) {
  const { data, width, height } = image
  const occupied = i => data[i * 4 + 3] > 0
  const marked = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const hasNeighbor = (x > 0 && occupied(i - 1)) || (x + 1 < width && occupied(i + 1)) ||
        occupied(i - width) || occupied(i + width)
      if (hasNeighbor && !occupied(i)) marked.push([x, y])
    }
  }
  for (const [x, y] of marked) image.pixel(x, y, ink)
}

function gem(image, x, y, size, colors) {
  image.poly([[x, y - size], [x + size, y], [x, y + size], [x - size, y]], colors[1])
  image.poly([[x, y - size], [x + size, y], [x, y + 1], [x - size, y]], colors[3])
  image.line(x, y - size + 1, x, y + size - 2, colors[4])
  image.pixel(x, y, 'ffffff')
}

function crab(p) {
  // Indigo lamellar carapace with a line of brass rivets and bright eyes.
  for (const x of [6, 12, 17, 24]) {
    const dir = x < 15 ? -1 : 1
    const leg = [[x - 2 * dir, 20], [x, 23], [x + 2 * dir, 28]]
    stroke(p, leg, steel[1], 3)
    stroke(p, leg, steel[3])
    p.rect(x, 23, 2, 2, brass[2])
  }
  p.poly([[6, 18], [8, 11], [12, 8], [20, 8], [25, 13], [27, 19], [24, 24], [20, 26], [10, 25]], steel[0])
  p.poly([[7, 17], [9, 11], [13, 9], [20, 9], [24, 13], [26, 18], [23, 23], [13, 24]], steel[2])
  p.poly([[9, 12], [12, 9], [20, 9], [23, 13], [16, 15], [9, 14]], steel[3])
  stroke(p, [[9, 13], [13, 10], [18, 10]], steel[4])
  stroke(p, [[10, 16], [19, 15], [23, 12]], steel[1])
  p.line(16, 9, 21, 14, steel[1])
  for (const [x, y] of [[11, 13], [17, 12], [22, 15], [23, 20]]) {
    p.rect(x, y, 2, 2, brass[1])
    p.pixel(x, y, brass[4])
  }
  p.rect(8, 17, 12, 5, ink)
  p.rect(9, 17, 10, 1, steel[0])
  for (const x of [10, 15]) {
    p.rect(x, 18, 2, 3, sea[3])
    p.rect(x, 18, 2, 1, sea[4])
  }
  p.line(11, 23, 16, 23, steel[4])
  for (const d of [-1, 1]) {
    const claw = points => points.map(([x, y]) => [15 + (x - 15) * d, y + (d === 1 ? 2 : 0)])
    p.poly(claw([[20, 21], [21, 14], [25, 10], [24, 16], [29, 12], [29, 19], [26, 23], [22, 23]]), ink)
    p.poly(claw([[21, 21], [22, 15], [24, 12], [23, 18], [28, 14], [28, 19], [25, 22]]), steel[2])
    p.poly(claw([[22, 17], [23, 14], [23, 18], [28, 14], [27, 18], [25, 20], [22, 20]]), steel[3])
    stroke(p, claw([[24, 18], [28, 14]]), steel[4])
    stroke(p, claw([[22, 22], [26, 21]]), brass[2])
  }
}

function skater(p) {
  // A ray in a banking turn, its silver belly exposed on the near wing.
  const tail = [[18, 15], [23, 15], [26, 12], [27, 8], [29, 6]]
  stroke(p, tail, steel[1], 2)
  stroke(p, tail, sea[4])
  p.poly([[7, 15], [9, 9], [7, 3], [13, 5], [17, 8], [20, 12], [26, 13], [22, 19],
    [27, 27], [19, 25], [14, 23], [8, 22], [3, 19], [2, 15], [5, 16]], steel[1])
  p.poly([[7, 15], [10, 9], [8, 4], [13, 6], [17, 10], [19, 13], [24, 14], [20, 19], [23, 24], [16, 23], [9, 21], [3, 18]], '3787cb')
  p.poly([[6, 17], [11, 11], [9, 5], [14, 8], [17, 12], [20, 14], [13, 15], [11, 18]], '7fcafa')
  stroke(p, [[8, 4], [13, 7], [17, 11]], steel[4])
  p.poly([[9, 16], [14, 13], [21, 14], [16, 16], [10, 19], [4, 18]], steel[3])
  p.poly([[10, 19], [18, 14], [23, 14], [19, 19], [24, 25], [17, 22]], '2756a0')
  stroke(p, [[3, 18], [8, 20], [13, 20], [17, 23], [25, 26]], steel[4], 2)
  stroke(p, [[3, 18], [9, 19], [13, 19], [17, 22], [23, 24]], sea[3])
  p.poly([[2, 22], [6, 20], [10, 21], [7, 23], [4, 23]], steel[3])
  p.rect(7, 16, 4, 3, ink)
  p.rect(7, 16, 2, 1, steel[4])
  p.pixel(9, 18, sea[3])
  gem(p, 14, 14, 3, sea)
  for (const [x, y] of [[11, 8], [12, 10], [18, 17], [20, 16], [17, 19], [21, 22]]) p.pixel(x, y, 'fff6c4')
}

function jelly(p) {
  for (const [i, strand] of [
    [[7, 15], [5, 20], [8, 23], [8, 26], [6, 28]],
    [[11, 16], [13, 22], [11, 26]],
    [[16, 17], [15, 23], [18, 26], [17, 29]],
    [[21, 17], [20, 21], [23, 25], [22, 27]],
    [[24, 15], [27, 20], [26, 23], [28, 25]],
  ].entries()) {
    stroke(p, strand, violet[1], 2)
    stroke(p, strand, violet[i % 2 ? 3 : 4])
    const [x, y] = strand.at(-1)
    p.rect(x, y, 2, 2, sea[3])
    p.pixel(x, y, sea[4])
  }
  p.ellipse(15, 15, 12, 4, violet[0])
  p.poly([[4, 13], [6, 7], [10, 4], [13, 3], [18, 3], [23, 5], [26, 9], [28, 15], [25, 17], [20, 15], [9, 15], [4, 17]], violet[1])
  p.poly([[4, 14], [6, 8], [10, 5], [14, 3], [18, 3], [23, 6], [25, 10], [24, 14], [17, 13], [9, 14], [5, 16]], violet[2])
  p.poly([[5, 13], [7, 8], [12, 4], [17, 4], [10, 9], [8, 13]], violet[3])
  p.ellipse(11, 7, 3, 1, violet[4])
  p.rect(8, 8, 2, 2, 'fff6e7')
  p.poly([[16, 5], [22, 7], [24, 11], [23, 13], [21, 9]], violet[3])
  for (let i = 0; i < 5; i++) {
    const x = 5 + i * 5, y = 13 + Math.abs(i - 2)
    p.ellipse(x, y, 3, 2, violet[2])
    p.line(x - 2, y, x + 1, y + 1, violet[4])
  }
  p.ellipse(14, 16, 5, 3, violet[0])
  for (const x of [11, 15]) p.rect(x, 15, 2, 3, sea[4])
  gem(p, 15, 10, 3, violet)
  p.rect(21, 10, 2, 1, sea[4])
  p.pixel(18, 5, violet[4])
}

function lantern(p) {
  // Winglike glass fins and a single hanging teardrop instead of a human body.
  for (const d of [-1, 1]) {
    const wing = points => points.map(([x, y]) => [15 + d * (x - 15), y])
    p.poly(wing([[21, 14], [29, 8], [28, 15], [25, 19], [28, 18], [25, 23], [21, 22]]), sea[2])
    p.poly(wing([[21, 15], [29, 8], [27, 14], [23, 18]]), sea[3])
    stroke(p, wing([[22, 14], [29, 8]]), sea[4])
    stroke(p, wing([[22, 19], [26, 16]]), brass[4])
  }
  p.ellipse(15, 5, 4, 4, brass[2])
  p.ellipse(15, 5, 2, 2, ink)
  p.line(13, 2, 16, 2, brass[4])
  gem(p, 15, 26, 4, sea)
  p.poly([[6, 11], [12, 7], [18, 7], [24, 11], [21, 22], [15, 25], [9, 22]], brass[0])
  p.poly([[8, 12], [22, 12], [20, 21], [15, 23], [10, 21]], brass[2])
  p.poly([[10, 12], [20, 12], [19, 20], [15, 22], [11, 19]], brass[3])
  p.ellipse(14, 16, 4, 4, brass[4])
  p.line(10, 12, 11, 19, brass[5])
  for (const x of [12, 16]) p.rect(x, 15, 2, 3, ink)
  p.poly([[4, 12], [10, 8], [12, 6], [18, 6], [20, 8], [26, 12], [24, 14], [6, 14]], ink)
  p.poly([[6, 12], [11, 8], [12, 7], [18, 7], [20, 9], [24, 12]], brass[1])
  p.poly([[6, 12], [12, 7], [17, 7], [14, 12]], brass[3])
  p.rect(5, 11, 20, 2, brass[2])
  p.line(6, 11, 19, 11, brass[4])
  gem(p, 15, 10, 3, sea)
  p.line(10, 22, 14, 23, brass[3])
  p.pixel(12, 22, brass[4])
}

function bastion(p) {
  // The sea wall is built on the giant's back. Copper chelae frame the gate.
  function limb(side) {
    const mirror = points => points.map(([x, y]) => [side ? x : 63 - x, y])
    for (let i = 0; i < 3; i++) {
      const x = 41 + i * 5, y = 45 - i * 3
      const leg = mirror([[36, 37], [x, y - 5], [x + 4, y + 5], [x + 5, y + 5]])
      stroke(p, leg, ink, 4)
      stroke(p, leg, shell[1], 3)
      stroke(p, leg, shell[3])
      const [cx, cy] = leg[1]
      p.rect(cx, cy - 1, 3, 3, brass[3])
      p.pixel(cx, cy - 1, brass[4])
    }
  }
  limb(false)
  limb(true)
  p.poly([[14, 35], [14, 22], [20, 16], [41, 15], [49, 22], [50, 34], [44, 43], [35, 47], [23, 46]], ink)
  p.poly([[16, 34], [16, 22], [22, 17], [40, 17], [47, 22], [48, 34], [43, 42], [37, 45], [23, 44]], shell[1])
  p.poly([[16, 34], [18, 21], [29, 19], [42, 18], [47, 29], [34, 35], [20, 37]], shell[2])
  stroke(p, [[20, 40], [30, 43], [42, 39]], brass[3], 2)
  p.poly([[15, 28], [25, 30], [39, 29], [48, 24], [45, 36], [27, 39], [18, 37]], ink)
  for (const x of [21, 33]) {
    p.rect(x, 32, 5, 5, sea[2])
    p.rect(x, 32, 5, 3, sea[4])
    p.line(x, 32, x + 4, 32, 'fffdcd')
  }
  p.poly([[17, 20], [44, 17], [50, 23], [41, 30], [33, 32], [19, 29], [14, 24]], shell[0])
  p.poly([[18, 20], [44, 18], [48, 22], [42, 28], [32, 30], [19, 28], [15, 24]], shell[2])
  stroke(p, [[17, 26], [26, 28], [38, 28], [46, 24]], shell[4])
  for (const [x, y] of [[20, 11], [28, 7], [38, 11]]) {
    p.rect(x - 1, y + 1, 9, 14, steel[0])
    p.rect(x, y + 1, 5, 12, steel[2])
    p.rect(x + 1, y + 4, 3, 6, ink)
    p.rect(x + 1, y + 5, 2, 5, brass[3])
    p.rect(x - 2, y, 11, 3, steel[1])
    for (const ix of [x - 2, x + 2, x + 6]) {
      p.rect(ix, y - 2, 3, 3, steel[2])
      p.rect(ix, y - 2, 3, 1, steel[4])
    }
  }
  p.rect(18, 20, 28, 3, steel[0])
  p.rect(18, 19, 28, 2, brass[2])
  p.line(19, 19, 40, 19, brass[4])
  p.poly([[24, 18], [39, 18], [36, 26], [31, 31], [25, 25]], brass[0])
  p.poly([[25, 19], [37, 19], [35, 25], [31, 29], [26, 25]], brass[3])
  gem(p, 31, 23, 5, sea)

  for (const side of [-1, 1]) {
    const claw = points => points.map(([x, y]) => [side === 1 ? x : 63 - x, y + (side === 1 ? 2 : 0)])
    p.poly(claw([[41, 33], [42, 19], [47, 13], [52, 11], [50, 21], [54, 19], [57, 9], [61, 14],
    [62, 24], [59, 31], [53, 35], [49, 39], [44, 41], [39, 37]]), ink)
    p.poly(claw([[43, 32], [43, 20], [48, 14], [50, 13], [48, 24], [55, 20], [58, 12], [60, 16],
    [61, 24], [57, 31], [51, 34], [47, 38], [43, 38], [40, 36]]), shell[1])
    p.poly(claw([[43, 29], [44, 19], [49, 14], [47, 25], [56, 20], [58, 13], [60, 20],
    [57, 26], [50, 30]]), shell[2])
    p.poly(claw([[44, 26], [45, 19], [49, 14], [46, 25], [55, 22], [52, 26], [47, 28]]), shell[3])
    stroke(p, claw([[43, 24], [44, 19], [49, 14]]), shell[4])
    stroke(p, claw([[56, 21], [58, 14], [59, 18]]), shell[4])
    stroke(p, claw([[43, 32], [49, 34], [55, 32], [58, 28]]), brass[3], 2)
    stroke(p, claw([[42, 31], [48, 33], [54, 31]]), brass[4])
    for (const [x, y] of claw([[46, 30], [50, 30], [54, 28], [57, 25]])) {
      p.rect(x, y, 2, 2, brass[1])
      p.pixel(x, y, brass[4])
    }
  }
}

function keeper(p) {
  // Tattered coat, breathing hose, brass diving bell and a glass lamp held out to the party.
  p.poly([[36, 24], [45, 23], [52, 16], [56, 16], [53, 23], [57, 20], [55, 31], [48, 37],
  [58, 43], [47, 44], [53, 48], [43, 47], [35, 51]], sea[0])
  p.poly([[39, 25], [45, 25], [54, 18], [50, 28], [55, 23], [53, 30], [44, 36], [54, 42], [42, 40]], sea[2])
  stroke(p, [[42, 30], [48, 26], [54, 18]], sea[3])
  stroke(p, [[41, 38], [44, 39], [53, 41]], brass[3])
  const tube = [[42, 30], [47, 23], [46, 15], [42, 12]]
  stroke(p, tube, ink, 5)
  stroke(p, tube, steel[2], 3)
  for (const y of [17, 21, 25]) p.rect(47, y, 4, 2, brass[1])
  for (const [x, y] of [[18, 43], [32, 44]]) {
    p.rect(x, y - 3, 12, 12, ink)
    p.rect(x + 1, y - 2, 9, 11, steel[1])
    p.rect(x, y + 2, 11, 3, brass[1])
    p.rect(x, y + 2, 8, 1, brass[3])
    p.rect(x - 3, y + 8, 16, 5, ink)
    p.rect(x - 2, y + 7, 14, 4, brass[1])
    p.rect(x - 1, y + 6, 8, 4, brass[2])
    p.line(x - 1, y + 7, x + 5, y + 6, brass[4])
    p.rect(x - 2, y + 11, 13, 1, steel[1])
  }
  p.poly([[16, 24], [40, 21], [45, 29], [41, 37], [45, 45], [33, 48], [29, 41], [23, 46], [13, 44], [18, 36]], ink)
  p.poly([[18, 25], [39, 22], [42, 29], [39, 39], [42, 44], [35, 46], [29, 38], [22, 44], [15, 43], [20, 36]], sea[1])
  p.poly([[19, 26], [29, 25], [25, 35], [18, 41]], sea[2])
  p.rect(18, 36, 20, 4, brass[0])
  p.rect(18, 36, 20, 1, brass[3])
  p.rect(23, 35, 7, 6, brass[2])
  p.rect(24, 36, 5, 4, brass[4])
  p.rect(25, 37, 3, 2, brass[0])
  for (const [x, y] of [[10, 26], [34, 25]]) {
    p.rect(x + 1, y + 6, 13, 9, ink)
    p.rect(x + 2, y + 7, 11, 6, steel[2])
    p.ellipse(x + 6, y + 3, 7, 7, ink)
    p.ellipse(x + 6, y + 3, 6, 6, brass[1])
    p.ellipse(x + 5, y + 2, 5, 4, brass[2])
    p.ellipse(x + 4, y, 3, 1, brass[4])
    p.line(x + 1, y + 6, x + 11, y + 5, brass[3])
    p.ellipse(x + 5, y + 14, 6, 6, ink)
    p.ellipse(x + 5, y + 14, 5, 5, steel[1])
    p.rect(x + 1, y + 9, 10, 3, brass[2])
    p.rect(x + 1, y + 9, 6, 1, brass[4])
    for (const k of [x + 1, x + 4, x + 7]) p.rect(k, y + 13, 2, 4, steel[2])
  }
  p.rect(19, 23, 21, 6, ink)
  p.rect(20, 24, 20, 3, brass[2])
  p.line(21, 25, 35, 25, brass[4])
  gem(p, 28, 30, 5, brass)
  gem(p, 28, 30, 3, sea)

  p.ellipse(30, 15, 13, 13, ink)
  p.ellipse(30, 15, 12, 12, brass[1])
  p.ellipse(29, 14, 12, 11, brass[2])
  p.ellipse(28, 13, 11, 10, brass[3])
  p.ellipse(32, 14, 9, 10, brass[2])
  stroke(p, [[18, 9], [22, 5], [29, 4], [34, 5]], brass[4])
  p.rect(38, 12, 6, 8, ink)
  p.rect(38, 13, 5, 6, brass[2])
  p.rect(39, 14, 3, 4, sea[1])
  p.rect(39, 14, 2, 2, sea[3])
  p.ellipse(26, 15, 10, 10, brass[0])
  p.ellipse(26, 15, 9, 9, brass[4])
  p.ellipse(26, 15, 8, 8, ink)
  p.ellipse(26, 15, 7, 7, sea[1])
  p.ellipse(26, 16, 6, 6, brass[1])
  p.ellipse(26, 16, 5, 5, brass[2])
  p.ellipse(26, 16, 4, 4, brass[3])
  gem(p, 26, 16, 5, brass)
  stroke(p, [[22, 13], [24, 10], [26, 10]], sea[4])
  p.rect(24, 15, 5, 2, brass[5])
  p.rect(26, 13, 1, 6, 'ffffff')
  for (const [x, y] of [[19, 10], [34, 11], [35, 18], [30, 23], [20, 21], [17, 15], [27, 6]]) p.pixel(x, y, brass[1])
  stroke(p, [[15, 38], [9, 34], [6, 34], [5, 38]], ink, 2)
  p.poly([[1, 39], [6, 35], [12, 39], [10, 49], [7, 52], [3, 49]], brass[2])
  p.poly([[2, 40], [11, 40], [9, 48], [6, 50], [4, 48]], sea[2])
  p.ellipse(6, 44, 3, 4, sea[3])
  gem(p, 6, 44, 3, sea)
  p.rect(1, 39, 11, 1, brass[4])
  p.rect(3, 49, 7, 1, brass[4])
}

const sprites = {
  'enemies/harbor-crab': [32, 32, crab],
  'enemies/harbor-skater': [32, 32, skater],
  'enemies/harbor-jelly': [32, 32, jelly],
  'enemies/harbor-lantern': [32, 32, lantern],
  'bosses/harbor-bastion': [64, 56, bastion],
  'bosses/harbor-keeper': [60, 60, keeper],
}

// The 480 × 220 field is covered by the two 3 × 3 boards at x 64–196 and 284–416.
// Keep silhouettes in the sky, along the outer rails and in the gap between teams.
const width = 484
const height = 220

function glow(p, x, y, r, color) {
  for (let i = 6; i >= 1; i--) {
    const radius = Math.round(r * i / 6)
    p.ellipse(x, y, radius, radius, color, 0.09)
  }
}

function gull(p, x, y, s) {
  p.line(x - s, y - 2, x, y, '4b355e')
  p.line(x, y, x + s - 1, y - 3, '4b355e')
  p.line(x - s - 2, y - 2, x - s, y - 2, '4b355e')
  p.line(x + s - 1, y - 3, x + s + 1, y - 3, '4b355e')
  p.line(x - 1, y + 1, x + 1, y + 1, 'ffe9c9')
}

function seascape(p, rng, mix, night) {
  const horizon = night ? 103 : 88
  const sunX = 249
  const sky = night ? ['211f54', '564d97', 'be6892', 'ff9469'] : ['334889', 'c3779f', 'ff9869', 'ffdb89']
  for (let y = 0; y < horizon; y++) {
    const t = Math.floor(y * 48 / horizon) / 16
    const i = Math.floor(t)
    p.rect(0, y, width, 1, mix(sky[i], sky[i + 1], t - i))
  }
  if (night) {
    for (let i = 0; i < 55; i++) p.pixel(rng() * width, rng() * 65, 'dfecff', rng() * .8)
  } else {
    glow(p, sunX, 60, 52, 'ffb05e')
    glow(p, sunX, 60, 36, 'fff3af')
    p.ellipse(sunX, 60, 22, 22, 'fff9c0')
    p.rect(sunX - 17, 74, 34, 1, 'ffc371')
    p.rect(sunX - 13, 78, 26, 2, 'ffab61')
  }
  // Long wind-swept clouds with a ragged lower edge illuminated by the sun.
  for (let i = 0; i < 34; i++) {
    const x = Math.floor(rng() * 575) - 70
    const y = 7 + Math.floor(rng() * (horizon - 14))
    const length = 15 + Math.floor(rng() * 64)
    const color = mix(night ? '393478' : '74598f', night ? 'c76081' : 'e88074', y / horizon)
    if (x < 270 && x + length > 228 && y > 32 && y < 67) continue
    p.rect(x, y, length, 1, 'ffce91', .5)
    let ridge = 1
    for (let k = 1; k < length; k += 3) {
      ridge = Math.max(1, Math.min(9, ridge + Math.floor(rng() * 5) - 2))
      const h = Math.ceil(ridge * Math.sin(k * Math.PI / length))
      p.rect(x + k, y - h, 3, h, color, .83)
      if (rng() > .65) p.rect(x + k - 2, y + 2, 5, 1, 'ffdba4', .5)
    }
  }
  for (let k = 0; k < 2; k++) {
    for (let x = 0; x < width; x += 2) {
      const a = Math.max(0, Math.abs(x - sunX) - 55) / (k === 0 ? 4 : 6)
      const h = Math.round(a * (.62 + Math.sin(x / 22 + k * 3) * .22 + .15 * Math.cos(x / 6 + k) + .1 * rng()))
      if (h > 0) p.rect(x, horizon - h, 2, h, k ? '503960' : 'a75a77')
    }
  }

  for (let y = horizon; y < height; y++) {
    const t = (y - horizon) / (height - horizon)
    p.rect(0, y, width, 1, mix(night ? '6e5885' : 'd17b86', night ? '162845' : '19536e', Math.sqrt(t)))
    const stripe = 10 + t * 95
    for (let j = 0; j < 30; j++) {
      const x = rng() * width
      const warm = Math.abs(x - sunX) < stripe + rng() * 24
      const c = warm ? (rng() < .33 ? 'ffe191' : 'fd9a70') : (rng() < .6 ? 'd1b3bc' : '292d5f')
      p.rect(x, y, 2 + Math.floor(rng() * (7 + 16 * t)), 1, c, warm ? .22 + rng() * .56 : .1 + rng() * .32)
    }
    if (!night && rng() > .3 && t < .58) p.rect(sunX - (rng() + .1) * stripe * .6, y, 4 + rng() * stripe * .7, 1, 'ffdf88', 1 - t)
  }
  gull(p, 211, 35, 6)
  gull(p, 222, 29, 3)
  gull(p, 201, 41, 3)
  gull(p, 278, 54, 4)
  gull(p, 290, 46, 5)
}

function sailboat(p, x, y, size) {
  // The long jib flies on the left of the mast and the flag trails to the right.
  const point = ([u, v]) => [x + Math.round(u * size), y + Math.round(v * size)]
  const poly = (points, color) => p.poly(points.map(point), color)
  const line = (a, b, c) => p.line(...point(a), ...point(b), c)
  const dark = '342341'
  line([0, -84], [0, -4], dark)
  line([-1, -78], [-1, -6], 'ac5853')
  line([-36, -11], [0, -79], dark)
  line([0, -76], [32, -12], dark)
  poly([[-28, -14], [-3, -68], [-4, -19]], 'fff0b6')
  poly([[-25, -15], [-5, -42], [-4, -19]], 'f4a567')
  poly([[2, -73], [22, -33], [29, -15], [3, -19]], 'de785e')
  poly([[3, -68], [19, -32], [22, -20], [6, -22]], 'ffcf88')
  poly([[2, -67], [9, -53], [5, -48], [2, -43]], 'fff2c1')
  poly([[1, -82], [18, -78], [11, -76], [19, -72], [1, -74]], 'a73751')
  poly([[-39, -13], [-10, -9], [24, -11], [37, -15], [34, -6], [23, 0], [-23, 0]], dark)
  line([-34, -10], [-26, -8], 'ffa866')
  for (let i = -3; i < 5; i++) line([i * 6, -6], [i * 6 + 2, -6], 'ffb476')
  line([-31, 1], [32, 1], 'ffbb8c')
  line([-20, 3], [14, 3], dark)
}

function beacon(p) {
  const island = [[361, 103], [372, 91], [397, 86], [416, 79], [423, 71], [449, 66], [480, 79], [484, 96], [462, 104]]
  p.poly(island, '302c55')
  stroke(p, island.slice(0, -2), 'f6a465')
  p.poly([[418, 78], [428, 49], [442, 44], [461, 71], [451, 80], [448, 89], [410, 91]], '524360')
  p.poly([[428, 79], [434, 35], [447, 35], [454, 78]], '6f3953')
  p.poly([[429, 78], [434, 36], [442, 36], [444, 74]], 'fbc07b')
  p.poly([[431, 56], [433, 43], [449, 51], [451, 65]], 'a63c4e')
  p.poly([[431, 56], [434, 43], [443, 48], [444, 63]], 'e15d4c')
  p.rect(436, 65, 3, 10, '663654')
  p.rect(430, 33, 21, 3, '432044')
  p.rect(433, 21, 15, 12, '43305d')
  p.rect(435, 23, 11, 9, 'ffb33d')
  p.poly([[428, 22], [440, 11], [453, 22]], '543452')
  p.line(428, 21, 440, 11, 'ffbc7c')
  p.line(440, 7, 440, 13, '543452')
  p.pixel(440, 7, 'ffe98e')
  p.poly([[438, 26], [308, 36], [307, 50], [438, 30]], 'ffdd9c', .28)
  glow(p, 440, 28, 20, 'ffb73b')
  p.ellipse(440, 27, 4, 4, 'ffef8a')
  p.rect(439, 25, 2, 5, 'ffffdf')
  for (const [x, y] of [[422, 79], [414, 84], [435, 86], [442, 84], [454, 79], [464, 83], [476, 87]]) {
    p.rect(x, y, 8, 6, '292041')
    p.poly([[x - 1, y], [x + 4, y - 5], [x + 10, y]], 'b94c48')
    p.rect(x + 1, y + 1, 2, 2, 'ffb85d')
  }
}

function pier(p, rng) {
  // Low, slanting near pier with separate plank seams, cracks and rope loops.
  for (let y = 144; y < height; y++) {
    const left = Math.max(0, (y - 144) * -12 + 300)
    p.rect(left, y, width - left, 1, '643747')
    for (let x = left; x < width; x += 7) {
      if (rng() < .28) p.rect(x, y, 7, 1, 'a0544e', .58)
    }
  }
  for (let y = 147; y < height; y += 9) {
    const x = Math.max(0, 300 - (y - 144) * 12)
    p.line(x, y, width, y - 5, '271f37', 2)
    p.line(x + 1, y + 2, width, y - 3, 'c57954')
  }
  for (let i = 0; i < 150; i++) {
    const x = rng() * width, y = 170 + rng() * 48
    p.rect(x, y, 2 + rng() * 25, 1, i % 2 ? '342139' : 'd98c5b', .5)
  }
  p.line(0, 166, 310, 141, '392139', 4)
  p.line(0, 166, 310, 141, 'ffbc71')
  p.line(310, 141, width, 141, 'ffbc71')
  for (const [x, y] of [[39, 133], [157, 126], [305, 114], [449, 114]]) {
    p.rect(x - 4, y, 9, 44, '2e1d37')
    p.rect(x - 3, y, 2, 43, 'b45a4e')
    p.ellipse(x, y, 6, 3, 'a45548')
    p.line(x - 4, y - 2, x + 4, y - 2, 'fdb669')
    for (let j = 0; j < 3; j++) p.line(x - 5, y + 5 + j * 2, x + 4, y + 8 + j * 2, 'e49c58')
  }
  for (const x of [2, 33, 437]) {
    const y = x === 2 ? 167 : x === 33 ? 185 : 161
    p.rect(x, y, 38, 40, '281d37')
    p.rect(x + 3, y + 3, 32, 33, '80434b')
    p.line(x + 3, y + 3, x + 32, y + 33, '352036', 5)
    p.line(x + 3, y + 3, x + 32, y + 32, 'c87553', 2)
    p.line(x + 2, y + 1, x + 36, y + 1, 'ffc272')
    p.line(x + 29, y + 4, x + 5, y + 29, '5b2e44', 2)
  }
  // Mooring cables are visible above the horizon on the left edge.
  p.rect(12, 0, 13, 174, '261d39')
  p.rect(22, 0, 3, 174, '9b4b42')
  p.line(24, 8, 49, 134, '281d36', 2)
  stroke(p, [[18, 8], [36, 17], [60, 24], [96, 29], [125, 28], [204, 4]], '2e2040', 2)
  for (const [x, y] of [[34, 18], [53, 24], [72, 27], [91, 29], [114, 29], [137, 26], [160, 19]]) {
    p.poly([[x - 5, y], [x + 7, y + 1], [x, y + 15]], x % 2 ? 'a63957' : 'ffb15e')
  }
  glow(p, 40, 119, 19, 'ff9c54')
  p.rect(35, 111, 10, 18, brass[0])
  p.rect(36, 113, 8, 12, brass[2])
  p.rect(37, 114, 5, 10, 'ffe18e')
  p.poly([[31, 112], [39, 104], [48, 112]], '42253c')
}

function harborScene(Pixels, random, mix) {
  const p = new Pixels(width, height)
  const rng = random(519833)
  seascape(p, rng, mix, false)
  beacon(p)
  sailboat(p, 267, 91, .24)
  sailboat(p, 211, 106, .49)
  sailboat(p, 118, 124, 1.28)
  sailboat(p, 375, 116, .95)
  pier(p, rng)
  return p
}

function lanternGallery(p, rng) {
  // Viewing gallery of the lantern room, with copper mullions framing the open sea.
  for (let x = 8; x < width; x += 32) {
    p.rect(x, 126, 4, 42, ink)
    p.line(x + 1, 126, x + 1, 167, '92608b')
    p.ellipse(x + 1, 137, 3, 2, 'a9666b')
  }
  p.rect(0, 122, width, 6, ink)
  p.rect(0, 122, width, 1, 'eda363')
  p.rect(0, 124, width, 1, '704260')
  p.rect(0, 156, width, 6, '3c2542')
  p.rect(0, 162, width, 58, '212145')
  const lanes = [163, 169, 177, 188, 202, 219]
  for (let j = 0; j < lanes.length; j++) {
    p.rect(0, lanes[j], width, 1, ink)
    p.rect(0, lanes[j] + 1, width, 1, '564267')
  }
  for (let x = -145; x < width + 145; x += 48) {
    p.line(x, 220, 241 + (x - 241) * .65, 162, '131932')
    p.line(x + 1, 220, 242 + (x - 241) * .65, 162, '564267')
  }
  p.poly([[139, 220], [208, 165], [271, 165], [343, 220]], 'b25e42', .25)
  for (let i = 0; i < 100; i++) {
    const y = 165 + rng() * 54
    p.rect(239 + (rng() - .5) * (y - 125) * 1.4, y, 2 + rng() * 12, 1, 'ffc776', .18 + rng() * .22)
  }
  for (const [x, w] of [[10, 21], [102, 9], [182, 7], [296, 7], [373, 9], [451, 21]]) {
    p.rect(x, 2, w, 164, ink)
    p.rect(x + 1, 5, w - 3, 161, '353457')
    p.rect(x + (x < 240 ? w - 4 : 2), 8, 2, 158, '975462')
    p.rect(x + (x < 240 ? w - 2 : 1), 28, 1, 138, 'f9ad74')
    for (const y of [25, 33, 114, 123, 145, 156]) {
      p.rect(x - 2, y, w + 4, 5, '171430')
      p.rect(x - 2, y, w + 4, 1, 'a75653')
      p.rect(x - 1, y + 2, w + 2, 1, '653952')
    }
    if (w === 21) {
      p.rect(x - 10, 161, w + 20, 25, '24203b')
      p.rect(x - 8, 155, w + 16, 7, '773e4f')
      p.line(x - 9, 157, x + w + 7, 157, 'ffae64')
      p.line(x - 8, 178, x + w + 7, 178, '764255')
      p.rect(x + 3, 39, 15, 70, '191937')
      p.rect(x + 5, 41, 10, 64, '613558')
      p.rect(x + 7, 41, 7, 64, '9a424e')
      gem(p, x + 10, 94, 7, brass)
      p.rect(x + 8, 43, 4, 42, 'ec965b')
      p.rect(x + 9, 44, 2, 40, 'ffed89')
    }
  }
  const roof = [[0, 37], [64, 26], [153, 17], [240, 15], [324, 17], [425, 26], [484, 37]]
  p.poly([[0, 0], ...roof, [484, 0]], '241932')
  stroke(p, roof, 'd57953', 2)
  stroke(p, roof.map(([x, y]) => [x, y - 8]), '774565', 3)
  for (const x of [22, 112, 190, 295, 372, 460]) {
    const y = 15 + Math.round(Math.abs(x - 240) * .09)
    p.poly([[x, 51], [x - 26, y], [x + 27, y]], ink)
    p.line(x - 22, y, x, y + 18, '95525d')
    p.line(x + 22, y, x, y + 18, '95525d')
    gem(p, x, y + 5, 5, brass)
  }
  for (const [x, y] of [[49, 58], [67, 43], [415, 47], [434, 61]]) {
    p.line(x, 21, x, y, ink, 2)
    p.rect(x - 4, y, 11, 15, '422645')
    p.rect(x - 3, y + 2, 9, 11, brass[2])
    p.rect(x - 1, y + 3, 5, 9, brass[4])
    p.line(x - 6, y, x + 6, y, '2c1b3a', 2)
    glow(p, x, y + 7, 17, 'ffab34')
  }
}

function lens(p) {
  const x = 241
  p.rect(x - 11, 0, 23, 55, ink)
  for (const y of [3, 12, 21, 30, 39]) {
    p.rect(x - 13, y, 27, 5, '8c4a4a')
    p.rect(x - 12, y, 24, 1, 'ec934c')
    p.rect(x - 8, y, 4, 3, 'ffc667')
  }
  p.ellipse(x, 169, 61, 13, ink)
  p.ellipse(x, 165, 57, 11, brass[1])
  p.ellipse(x, 163, 56, 10, brass[3])
  p.ellipse(x, 161, 55, 10, steel[1])
  p.rect(x - 29, 121, 59, 39, '493352')
  for (let i = -2; i <= 2; i++) p.rect(x + i * 11 - 2, 132, 5, 28, steel[0])
  for (let i = -2; i <= 2; i++) p.line(x + i * 11, 133, x + i * 11, 159, brass[2])
  p.ellipse(x, 153, 34, 7, brass[1])
  p.ellipse(x, 151, 34, 7, brass[3])
  p.ellipse(x, 150, 32, 6, '372642')
  // The concentric lens is seen through a tilted rotating ring.
  p.ellipse(x, 89, 52, 54, ink)
  p.ellipse(x, 89, 49, 52, brass[1])
  p.ellipse(x, 88, 47, 50, brass[3])
  p.ellipse(x, 89, 45, 48, brass[0])
  p.ellipse(x, 89, 42, 46, steel[0])
  p.ellipse(x, 88, 39, 44, '207290')
  for (let i = 0; i < 5; i++) {
    const r = 38 - 5 * i
    p.ellipse(x, 87, r, r + 4, i % 2 ? '5c96b4' : '70ccd6')
    p.ellipse(x, 87, r - 2, r + 2, i % 2 ? '30649a' : '236283')
  }
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI / 9
    const cx = Math.round(x + 47 * Math.cos(a)), cy = Math.round(89 + 50 * Math.sin(a))
    p.ellipse(cx, cy, 2, 2, brass[0])
    p.rect(cx - 1, cy - 1, 2, 2, brass[4])
  }
  p.poly([[0, 11], [x, 74], [x, 94], [0, 68]], 'ffde9c', .35)
  p.poly([[x, 78], [width, 106], [width, 150], [x, 94]], 'ffda8c', .29)
  p.line(0, 42, x, 85, 'ffbc67', 2, .48)
  p.line(x, 85, width, 123, 'ffce8e', 2, .66)
  glow(p, x, 85, 53, 'f8ad48')
  p.ellipse(x, 85, 18, 26, 'f47d3e')
  p.ellipse(x, 85, 16, 24, 'ffbc4b')
  p.ellipse(x, 85, 13, 21, 'ffeb8b')
  gem(p, x, 85, 15, brass)
  p.rect(x - 2, 63, 5, 44, 'ffffd4')
  p.line(x - 26, 85, x + 26, 85, 'fffdd1', 2)
  p.ellipse(x, 85, 8, 8, 'ffffd4')
  const arc = [[182, 84], [187, 103], [207, 121], [236, 130], [268, 132], [295, 118], [301, 105]]
  stroke(p, arc, ink, 6)
  stroke(p, arc, brass[2], 3)
  stroke(p, arc, brass[4])
  gem(p, 267, 133, 8, brass)
  gem(p, 267, 133, 5, sea)
}

function lightRoom(Pixels, random, mix) {
  const p = new Pixels(width, height)
  const rng = random(519919)
  seascape(p, rng, mix, true)
  sailboat(p, 65, 116, .44)
  sailboat(p, 389, 111, .24)
  lanternGallery(p, rng)
  lens(p)
  for (let i = 0; i < 81; i++) {
    const x = rng() * width, y = rng() * 153
    if (i % 11) p.pixel(x, y, 'ffde90', .65)
    else p.sparkle(x, y, 2, 'fff3a3')
  }
  return p
}

export function drawHarborAssets({ Pixels, save, random, mix }) {
  for (const [name, [width, height, draw]] of Object.entries(sprites)) {
    const sprite = new Pixels(width, height)
    draw(sprite)
    outline(sprite)
    save(name, sprite)
  }
  save('backgrounds/harbor', harborScene(Pixels, random, mix))
  save('backgrounds/harbor-core', lightRoom(Pixels, random, mix))
}
