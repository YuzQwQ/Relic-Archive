const iron = {
  edge: '171a25', dark: '2b303d', mid: '454b59', light: '777d88', shine: 'a7a5a8',
  brass: '785337', gold: 'c79559', warm: 'f3cf84', pale: 'ffe6a7',
  violet: '65518d', glow: 'a994e1', ice: 'daceff',
  teal: '477d77', mint: 'a4d9bd', chalk: 'e5dfc0',
}

const { edge, dark, mid, light, shine, brass, gold, warm, pale, violet, glow, ice, teal, mint, chalk } = iron

function rivetGuard(Pixels) {
  const sprite = new Pixels(16, 16)
  sprite.poly([[4, 5], [6, 2], [11, 1], [14, 4], [14, 7], [15, 9], [14, 12],
    [15, 15], [11, 15], [9, 13], [7, 15], [3, 15], [3, 12], [1, 10], [2, 7]], edge)
  sprite.poly([[6, 5], [8, 2], [12, 2], [13, 4], [13, 7], [11, 8], [6, 7]], light)
  sprite.poly([[7, 5], [11, 5], [13, 4], [13, 7], [11, 8], [7, 7]], mid)
  sprite.line(8, 3, 11, 3, shine)
  sprite.rect(7, 5, 5, 1, edge)
  sprite.pixel(8, 5, warm)
  sprite.pixel(11, 5, gold)
  sprite.poly([[7, 8], [11, 8], [13, 7], [14, 9], [13, 11], [11, 12], [6, 11]], mid)
  sprite.rect(12, 8, 2, 2, light)
  sprite.rect(10, 10, 3, 1, brass)
  sprite.pixel(11, 10, warm)
  sprite.poly([[5, 11], [9, 12], [8, 13], [7, 14], [4, 14]], light)
  sprite.poly([[10, 12], [12, 12], [14, 14], [11, 14]], mid)
  sprite.poly([[2, 6], [5, 5], [8, 6], [9, 9], [7, 13], [5, 15], [2, 13], [0, 10], [1, 8]], edge)
  sprite.poly([[2, 7], [5, 6], [7, 7], [8, 9], [6, 13], [5, 14], [2, 12], [1, 10]], brass)
  sprite.poly([[2, 8], [5, 7], [7, 8], [7, 10], [5, 13], [3, 12], [2, 10]], dark)
  sprite.line(2, 8, 5, 7, gold)
  sprite.rect(4, 9, 2, 3, light)
  sprite.pixel(4, 9, shine)
  sprite.pixel(6, 11, gold)
  return sprite
}

function railCrossbow(Pixels) {
  const sprite = new Pixels(16, 16)
  sprite.poly([[6, 5], [9, 4], [13, 6], [15, 9], [15, 13], [13, 15], [10, 15],
    [8, 13], [5, 13], [3, 15], [1, 14], [1, 11], [4, 9]], edge)
  sprite.poly([[5, 9], [8, 6], [12, 6], [14, 9], [14, 11], [9, 12], [3, 11]], mid)
  sprite.poly([[5, 9], [9, 7], [12, 7], [14, 9], [10, 9], [7, 11], [3, 11]], brass)
  sprite.line(9, 7, 12, 7, gold)
  sprite.line(6, 11, 11, 11, light)
  for (const x of [3, 12]) {
    sprite.ellipse(x, 12, 2, 2, edge)
    sprite.ellipse(x, 12, 1, 1, brass)
    sprite.pixel(x, 11, gold)
    sprite.pixel(x, 12, light)
  }
  sprite.poly([[1, 2], [4, 3], [6, 6], [8, 7], [8, 9], [5, 9], [4, 8], [1, 9],
    [0, 8], [1, 7], [2, 6], [1, 5], [0, 3]], edge)
  sprite.line(1, 3, 2, 5, gold)
  sprite.line(2, 5, 5, 7, gold)
  sprite.line(5, 7, 1, 8, brass)
  sprite.line(3, 4, 4, 6, warm)
  sprite.line(2, 5, 2, 7, shine)
  sprite.line(1, 6, 9, 6, violet)
  sprite.line(0, 6, 5, 6, glow)
  sprite.pixel(0, 6, ice)
  sprite.rect(9, 5, 2, 2, light)
  sprite.pixel(10, 5, warm)
  return sprite
}

function echoScribe(Pixels) {
  const sprite = new Pixels(16, 16)
  sprite.poly([[3, 3], [6, 1], [10, 0], [13, 4], [13, 7], [14, 9], [12, 11], [14, 14],
    [11, 15], [8, 13], [5, 14], [3, 12], [0, 11], [1, 8], [3, 7]], edge)
  sprite.poly([[4, 3], [7, 2], [10, 1], [12, 4], [12, 7], [8, 9], [4, 7]], violet)
  sprite.poly([[4, 4], [7, 3], [10, 4], [11, 6], [8, 8], [4, 7]], dark)
  sprite.line(5, 3, 9, 2, glow)
  sprite.line(5, 5, 7, 5, ice)
  sprite.pixel(9, 6, glow)
  sprite.poly([[9, 8], [12, 7], [13, 9], [11, 11], [13, 14], [10, 14], [8, 12], [5, 13], [5, 10]], violet)
  sprite.poly([[9, 8], [12, 8], [11, 10], [9, 11], [10, 13], [8, 12], [6, 12], [7, 9]], mid)
  sprite.line(9, 9, 9, 11, glow)
  sprite.poly([[1, 8], [4, 8], [5, 9], [8, 8], [9, 9], [7, 12], [5, 12], [4, 11], [0, 11]], edge)
  sprite.poly([[1, 9], [4, 9], [5, 10], [8, 9], [7, 11], [5, 11], [4, 10], [1, 10]], gold)
  sprite.line(1, 9, 4, 9, chalk)
  sprite.line(6, 10, 8, 9, chalk)
  sprite.pixel(2, 6, glow)
  sprite.pixel(14, 4, glow)
  sprite.pixel(13, 12, ice)
  return sprite
}

function repairAttendant(Pixels) {
  const sprite = new Pixels(16, 16)
  sprite.poly([[6, 2], [10, 1], [13, 3], [14, 6], [13, 8], [15, 10], [14, 13],
    [12, 13], [13, 15], [8, 15], [7, 13], [6, 15], [3, 15], [3, 12], [1, 12], [0, 10],
    [1, 7], [4, 7]], edge)
  sprite.poly([[6, 4], [8, 2], [11, 2], [13, 4], [13, 6], [11, 7], [6, 7]], light)
  sprite.poly([[6, 4], [8, 2], [11, 2], [13, 4], [10, 4], [9, 5], [6, 5]], chalk)
  sprite.rect(6, 5, 6, 1, edge)
  sprite.pixel(7, 5, mint)
  sprite.pixel(10, 5, mint)
  sprite.poly([[5, 8], [9, 7], [12, 8], [14, 10], [13, 12], [11, 11], [9, 13], [6, 12], [4, 10]], light)
  sprite.line(6, 8, 11, 8, chalk)
  sprite.rect(7, 9, 3, 3, teal)
  sprite.rect(8, 9, 1, 3, mint)
  sprite.rect(7, 10, 3, 1, mint)
  sprite.rect(4, 13, 2, 1, brass)
  sprite.rect(10, 13, 2, 1, brass)
  sprite.pixel(12, 10, gold)
  sprite.poly([[1, 8], [3, 7], [5, 8], [5, 11], [2, 12], [1, 11]], brass)
  sprite.rect(2, 8, 2, 3, teal)
  sprite.pixel(2, 8, chalk)
  sprite.pixel(3, 9, mint)
  sprite.pixel(0, 6, mint)
  return sprite
}

function polyRing(sprite, x, y, outerX, outerY, innerX, innerY, colors, from = 0, to = Math.PI * 2, steps = 12) {
  const point = (radiusX, radiusY, angle) => [x + Math.cos(angle) * radiusX, y + Math.sin(angle) * radiusY]
  for (let i = 0; i < steps; i++) {
    const start = from + (to - from) * i / steps
    const end = from + (to - from) * (i + 1) / steps
    sprite.poly([point(outerX, outerY, start), point(outerX, outerY, end),
      point(innerX, innerY, end), point(innerX, innerY, start)], colors[i % colors.length])
  }
}

function axleInspector(Pixels) {
  const sprite = new Pixels(32, 32)
  sprite.poly([[3, 19], [3, 13], [6, 9], [8, 9], [9, 5], [12, 2], [19, 2], [22, 6],
    [24, 7], [27, 7], [29, 10], [28, 14], [30, 18], [30, 23], [27, 25], [27, 29],
    [24, 30], [7, 30], [3, 28], [2, 24], [0, 24], [0, 19]], edge)
  sprite.poly([[7, 10], [10, 6], [18, 4], [22, 7], [22, 11], [26, 12], [27, 18],
    [25, 24], [21, 27], [9, 26], [5, 23], [3, 19], [5, 13]], dark)
  sprite.poly([[9, 11], [11, 7], [16, 5], [19, 5], [21, 8], [21, 12], [18, 14], [11, 14]], mid)
  sprite.poly([[10, 8], [12, 5], [18, 4], [20, 6], [18, 7], [13, 7]], gold)
  sprite.line(11, 9, 19, 9, edge, 2)
  sprite.line(11, 9, 18, 9, warm)
  sprite.line(12, 9, 15, 9, pale)
  sprite.poly([[22, 8], [26, 8], [28, 10], [27, 13], [24, 14], [22, 12]], brass)
  sprite.line(23, 9, 26, 9, gold)
  sprite.poly([[26, 14], [27, 15], [29, 19], [29, 23], [26, 24], [25, 23], [25, 18]], mid)
  sprite.line(27, 16, 28, 20, light)
  sprite.poly([[5, 11], [8, 10], [10, 14], [9, 20], [6, 21], [5, 19], [2, 23], [1, 23], [1, 20]], brass)
  sprite.poly([[4, 12], [7, 11], [9, 14], [8, 17], [5, 17], [3, 18]], gold)
  sprite.line(5, 13, 7, 12, warm)
  sprite.rect(3, 18, 3, 2, dark)
  sprite.pixel(4, 19, pale)
  sprite.ellipse(16, 22, 10, 8, edge)
  sprite.ellipse(16, 22, 9, 7, mid)
  polyRing(sprite, 16, 22, 8, 7, 5, 4, [brass, gold, mid, brass, gold, mid, gold, warm])
  sprite.ellipse(16, 22, 4, 4, dark)
  sprite.ellipse(16, 22, 3, 3, brass)
  sprite.ellipse(16, 22, 2, 2, gold)
  sprite.pixel(15, 21, pale)
  sprite.line(8, 24, 10, 26, light)
  sprite.poly([[5, 25], [8, 28], [21, 28], [25, 25], [26, 27], [24, 29], [7, 29], [4, 27]], dark)
  sprite.line(9, 28, 21, 28, mid)
  for (const [x, y] of [[6, 13], [10, 16], [24, 11], [27, 21], [18, 13]]) sprite.pixel(x, y, warm)
  return sprite
}

function archiveRegent(Pixels) {
  const sprite = new Pixels(32, 32)
  sprite.poly([[2, 15], [1, 7], [3, 4], [8, 7], [10, 9], [10, 6], [13, 3], [16, 1], [20, 3],
    [22, 8], [26, 5], [28, 3], [30, 6], [30, 14], [29, 19], [29, 24], [25, 26], [21, 26],
    [17, 31], [15, 30], [11, 26], [5, 26], [3, 24], [4, 19]], edge)
  sprite.poly([[2, 8], [3, 6], [8, 9], [10, 12], [10, 16], [7, 21], [4, 24], [5, 17]], mid)
  sprite.poly([[3, 7], [8, 10], [9, 13], [7, 16], [5, 13]], brass)
  sprite.line(3, 8, 7, 11, gold)
  sprite.line(5, 11, 7, 14, warm)
  sprite.poly([[22, 10], [26, 7], [28, 5], [29, 7], [29, 14], [27, 19], [28, 23],
    [25, 24], [24, 20], [22, 16]], mid)
  sprite.poly([[24, 10], [28, 7], [28, 12], [27, 14], [25, 15]], brass)
  sprite.line(26, 9, 28, 7, gold)
  sprite.line(26, 10, 27, 12, warm)
  sprite.poly([[10, 10], [12, 6], [16, 2], [20, 5], [21, 8], [21, 11], [24, 14], [25, 19],
    [23, 24], [20, 25], [16, 29], [12, 26], [9, 25], [7, 22], [7, 16]], dark)
  sprite.poly([[12, 7], [16, 3], [20, 6], [21, 8], [19, 10], [12, 10]], light)
  sprite.poly([[13, 7], [16, 4], [19, 6], [19, 8], [17, 10], [13, 9]], violet)
  sprite.line(14, 7, 16, 5, glow)
  sprite.pixel(16, 6, ice)
  sprite.poly([[8, 15], [12, 11], [19, 11], [24, 15], [24, 21], [20, 25], [16, 28],
    [11, 25], [8, 22]], mid)
  sprite.ellipse(16, 18, 7, 7, edge)
  polyRing(sprite, 16, 18, 7, 7, 5, 5, [violet, light, light, glow, violet, glow, light, violet], 0, Math.PI * 2, 16)
  sprite.ellipse(16, 18, 4, 4, violet)
  sprite.poly([[16, 14], [19, 18], [16, 22], [13, 18]], glow)
  sprite.poly([[16, 16], [18, 18], [16, 20], [14, 18]], ice)
  sprite.pixel(16, 18, 'fff3f9')
  sprite.line(12, 23, 16, 27, brass)
  sprite.line(19, 24, 16, 27, gold)
  sprite.rect(14, 25, 2, 1, glow)
  sprite.line(5, 19, 4, 22, light)
  sprite.line(27, 19, 27, 22, light)
  sprite.pixel(4, 17, glow)
  sprite.pixel(28, 15, glow)
  sprite.pixel(23, 4, ice)
  sprite.pixel(8, 5, glow)
  return sprite
}

const wallShades = ['22212d', '252534', '2a2939', '242432', '2d2c3c', '303041', '343345']
const rimShades = ['343241', '3f3a48', '423e4e', '393548', '4a4352', '433b4f', '4e4657']

function vault(scene, { x, spring, rx, ry, foot, foreground }, rng) {
  const depth = foreground ? 11 : 7
  const colors = foreground ? rimShades : wallShades
  polyRing(scene, x, spring, rx + depth, ry + depth, rx - 1, ry - 1, colors, Math.PI, 2 * Math.PI, 19)
  polyRing(scene, x, spring, rx + depth, ry + depth, rx + depth - 2, ry + depth - 2,
    foreground ? ['5b525e', '4a4255', '584f62'] : ['363343', '3c3949'],
    Math.PI, 2 * Math.PI, 42)
  for (let block = 1; block < 19; block++) {
    const angle = Math.PI + block * Math.PI / 19
    const color = foreground ? '272431' : '1b1b28'
    scene.line(x + rx * Math.cos(angle), spring + ry * Math.sin(angle),
      x + (rx + depth - 1) * Math.cos(angle), spring + (ry + depth - 1) * Math.sin(angle), color)
  }
  for (const sign of [-1, 1]) {
    const left = x + sign * rx - (sign < 0 ? depth : 0)
    scene.rect(left - 3, spring - 1, depth + 6, 4, colors[4])
    scene.rect(left, spring + 3, depth, foot - spring - 3, colors[0])
    for (let y = spring + 4; y < foot; y += 9) {
      scene.rect(left + 1, y, depth - 1, Math.min(8, foot - y), colors[Math.floor(rng() * colors.length)])
      scene.rect(left + 1, y, depth - 1, 1, colors.at(-1))
      scene.rect(left + 3 + Math.floor(rng() * (depth - 4)), y + 4, 2, 1, colors[2])
    }
    scene.rect(left - 3, foot - 1, depth + 6, 3, colors[4])
    scene.rect(left - 5, foot + 2, depth + 10, 2, colors[1])
  }
}

function shelves(scene, x, y, width, levels, rng, dim = false) {
  const shelfHeight = dim ? 13 : 15
  const trim = dim ? '413547' : '70574d'
  const post = dim ? '2d2735' : '4f3e43'
  const volumes = dim ? ['332c40', '3c354a', '423c50', '3b313b'] : ['4f4059', '69535b', '715047', '454965', '63587d']
  const floor = y + levels * shelfHeight + 1
  scene.rect(x - 2, y + 1, width + 5, floor - y, '181622')
  scene.line(x - 1, y, x + width, y, trim, 2)
  for (let tier = 0; tier < levels; tier++) {
    const top = y + tier * shelfHeight
    for (let book = 3; book < width - 3;) {
      const size = 1 + Math.floor(rng() * 4)
      const height = Math.floor(shelfHeight * (.43 + rng() * .41))
      if (rng() > .17 && book + size < width - 2) {
        const color = volumes[Math.floor(rng() * volumes.length)]
        const bottom = top + shelfHeight
        scene.rect(x + book, bottom - height, size, height, color)
        scene.rect(x + book, bottom - height + 1, size, 1, trim)
        if (size > 2 && rng() > .5) scene.rect(x + book, bottom - 3, size, 1, trim)
      }
      book += size + 1
    }
    scene.line(x, top + shelfHeight, x + width, top + shelfHeight, trim)
  }
  scene.rect(x - 1, y, 3, floor - y + 2, post)
  scene.rect(x + width - 1, y, 3, floor - y + 2, post)
  scene.rect(x + 1, y + 1, 1, floor - y, trim)
  scene.rect(x + width - 1, y + 1, 1, floor - y, trim)
  scene.rect(x - 2, floor, width + 5, 2, post)
}

function archiveBeacon(scene, x, y, core) {
  const glow = core ? '8f76d2' : 'bf92dc'
  const highlight = core ? 'cab7ff' : 'f0d5fb'
  const beamWidth = core ? 42 : 34
  for (let layer = 4; layer > 0; layer--) {
    scene.poly([[x - layer * 2, y - 35], [x + layer * 2, y - 35],
      [x + beamWidth * layer / 4, y + 18], [x - beamWidth * layer / 4, y + 18]], glow, .023)
    scene.ellipse(x, y + 21, beamWidth + layer * 4, 4 + layer * 2, glow, .055)
  }
  if (core) {
    scene.ellipse(x, y, 45, 43, '151321')
    polyRing(scene, x, y, 45, 42, 39, 36, ['50415f', '443d52', '3e344f', '534664'], 0, Math.PI * 2, 20)
    polyRing(scene, x, y, 39, 36, 38, 35, ['735b9a', '614a84', '9984c1'], 0, Math.PI * 2, 36)
    scene.ellipse(x, y, 34, 32, '241c38')
    scene.ellipse(x, y, 23, 25, '40315e')
    polyRing(scene, x, y, 29, 27, 28, 26, ['ac8be1', '715199', '9474c7'], 0, Math.PI * 2, 35)
    polyRing(scene, x, y, 32, 30, 30, 28, ['a381b3', '5f467d'], Math.PI * .17, Math.PI * .91, 10)
    polyRing(scene, x, y, 32, 30, 30, 28, ['a381b3', '5f467d'], Math.PI * 1.18, Math.PI * 1.95, 10)
    for (const side of [-1, 1]) {
      scene.poly([[x, y - 27], [x + side * 20, y], [x, y + 24]], glow, .24)
      scene.line(x, y - 27, x + side * 18, y, highlight, 1, .61)
      scene.line(x + side * 18, y, x, y + 24, highlight, 1, .61)
      scene.line(x + side * 37, y, x + side * 47, y, 'a97c60', 2)
    }
    scene.poly([[x, y - 16], [x + 11, y - 2], [x + 6, y + 12], [x - 2, y + 15], [x - 11, y + 1]], glow, .81)
    scene.poly([[x, y - 16], [x + 3, y - 1], [x - 2, y + 15], [x - 7, y - 1]], highlight, .73)
    scene.sparkle(x, y - 1, 4, highlight)
  } else {
    scene.poly([[x - 20, y + 7], [x - 16, y - 19], [x - 9, y - 21], [x + 13, y - 21],
      [x + 18, y - 14], [x + 21, y + 7]], '19202a')
    scene.line(x - 16, y - 19, x - 20, y + 7, '9d786a')
    scene.line(x - 15, y - 19, x + 14, y - 21, 'aa8a79')
    scene.line(x + 16, y - 19, x + 20, y + 6, '9d786a')
    scene.poly([[x - 14, y - 9], [x - 7, y - 16], [x, y - 16], [x + 1, y - 13],
      [x + 9, y - 17], [x + 15, y - 12], [x + 2, y - 4], [x - 1, y - 6]], glow, .82)
    scene.line(x - 9, y - 9, x - 1, y - 8, highlight)
    scene.line(x + 4, y - 9, x + 11, y - 13, highlight)
    scene.line(x + 1, y - 11, x + 2, y - 6, '674984')
    scene.sparkle(x + 3, y - 16, 2, 'cab7ff')
    scene.rect(x - 18, y + 1, 37, 6, '413342')
    scene.line(x - 18, y + 1, x + 18, y + 1, 'bc9768')
  }
  const baseY = core ? y + 31 : y + 11
  scene.poly([[x - 34, baseY], [x + 32, baseY], [x + 43, baseY + 7], [x - 43, baseY + 7]], '554557')
  scene.poly([[x - 43, baseY + 7], [x + 43, baseY + 7], [x + 45, baseY + 11], [x - 46, baseY + 11]], '302839')
  scene.line(x - 33, baseY, x + 31, baseY, '8c675e')
  scene.line(x - 33, baseY + 7, x + 29, baseY + 7, '8770aa')
}

function archiveBackdrop(Pixels, random, mix, core) {
  const scene = new Pixels(484, 220)
  const rng = random(core ? 2840513 : 425129)
  const intervals = 26
  const shades = Array.from({ length: intervals + 1 }, (_, i) => mix(core ? '12111d' : '151320', core ? '463450' : '3c2e44', i / intervals))
  const focusX = 348
  for (let y = 0; y < 220; y++) {
    for (let x = 0; x < 484; x++) {
      const focus = Math.max(0, 1 - Math.hypot((x - focusX) / 330, (y - 103) / 170))
      const texture = rng() * .09 + .012 * Math.sin(x * .8 + y * .4)
      scene.pixel(x, y, shades[Math.round(Math.min(1, .04 + focus * .77 + texture) * intervals)])
    }
  }
  for (let y = 9; y < 141; y += 10) {
    const start = (y % 20 === 9 ? 0 : -11) + (y % 4)
    scene.line(0, y, 483, y, '100e1b', 1, .26)
    for (let x = start; x < 484; x += 25) {
      scene.line(x, y, x, y + 10, '120f19', 1, .35)
      if (rng() > .6) scene.line(x + 2, y + 1, x + 5 + Math.floor(rng() * 14), y + 1, '766076', 1, .22)
    }
  }
  scene.poly([[0, 137], [268, 130], [443, 128], [483, 137], [483, 219], [0, 219]], '191723')
  for (const [column, end] of [[298, -220], [315, -18], [332, 126], [347, 252], [362, 366], [377, 514], [393, 680]]) {
    scene.line(column, 130, end, 219, '3c3346', 1)
  }
  for (const y of [138, 147, 160, 176, 198]) scene.line(0, y, 483, y - (y < 165 ? 1 : 0), '352d3e', 1)
  for (let mark = 0; mark < 780; mark++) {
    const x = rng() * 484
    const y = 137 + rng() * 83
    scene.rect(x, y, 1 + Math.floor(rng() * (y - 130) / 12), 1, x > 240 ? '7a687c' : '42394a', .09 + .14 * rng())
  }

  vault(scene, { x: 346, spring: 89, rx: 42, ry: 36, foot: 136, foreground: false }, rng)
  vault(scene, { x: 348, spring: 99, rx: 65, ry: 62, foot: 141, foreground: false }, rng)
  shelves(scene, 26, 61, 62, 6, rng, true)
  shelves(scene, 113, 46, 65, 7, rng, true)
  shelves(scene, 200, 64, 52, 5, rng)
  shelves(scene, 418, 61, 57, 5, rng)
  if (!core) {
    shelves(scene, 282, 68, 32, 4, rng)
    shelves(scene, 384, 69, 28, 4, rng)
  }
  archiveBeacon(scene, 350, core ? 90 : 120, core)
  vault(scene, { x: 352, spring: 94, rx: 105, ry: 88, foot: 159, foreground: true }, rng)
  for (const x of [214, 268, 441]) {
    for (let size = 11; size > 2; size -= 3) scene.ellipse(x, 70, size, size * 2, 'ad724b', .036)
    scene.line(x, 52, x, 64, '735649')
    scene.rect(x - 3, 64, 7, 12, '362d38')
    scene.rect(x - 2, 66, 5, 7, 'ae7b54')
    scene.rect(x - 1, 67, 3, 5, 'e2ad72')
    scene.pixel(x, 69, 'ffd88c')
    scene.rect(x - 2, 73, 5, 2, '6e5147')
  }
  for (let mote = 0; mote < 115; mote++) {
    const x = focusX + (rng() - .5) * 140
    const y = 20 + rng() * 165
    const warm = rng() > .7
    scene.pixel(x, y, warm ? 'cfac90' : 'c5a7e7', .13 + .55 * rng())
  }
  for (let x = 0; x < 188; x++) scene.rect(x, 0, 1, 220, '100f1a', .44 * (1 - x / 188))
  for (let y = 182; y < 220; y++) scene.rect(0, y, 484, 1, '100e18', .25 * (y - 182) / 38)
  return scene
}

export function drawArchiveAssets({ Pixels, save, random, mix }) {
  save('enemies/rivet-guard', rivetGuard(Pixels))
  save('enemies/rail-crossbow', railCrossbow(Pixels))
  save('enemies/echo-scribe', echoScribe(Pixels))
  save('enemies/repair-attendant', repairAttendant(Pixels))
  save('bosses/axle-inspector', axleInspector(Pixels))
  save('bosses/archive-regent', archiveRegent(Pixels))
  save('backgrounds/archive', archiveBackdrop(Pixels, random, mix, false))
  save('backgrounds/archive-core', archiveBackdrop(Pixels, random, mix, true))
}
