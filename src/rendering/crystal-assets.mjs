const edge = '150f20'
const stone = ['292641', '454463', '777695']
const metal = ['493540', '84534e', 'b97d63', 'e0b18a']
const violet = ['472950', '75427d', 'ac62b9', 'e0a1eb', 'f9cff4']
const jade = ['204951', '2d7073', '499c96', '8cd4b8', 'd7f2cb']

function facet(sprite, baseX, baseY, tipX, tipY, width, colors) {
  const baseLeft = [baseX - width, baseY - 2]
  const baseRight = [baseX + width, baseY - 2]
  const left = [tipX - width, tipY + Math.max(2, width)]
  const right = [tipX + width, tipY + Math.max(2, width)]
  const ridge = [baseX - Math.max(1, Math.floor(width * .28)), baseY - 1]
  const tip = [tipX, tipY]
  sprite.poly([tip, right, baseRight, [baseX, baseY + 1], baseLeft, left], colors[0])
  sprite.poly([tip, right, baseRight, ridge], colors[1])
  sprite.poly([tip, ridge, baseLeft, left], colors[2])
  sprite.line(tipX, tipY + 1, ridge[0], ridge[1] - 2, colors[3])
  sprite.pixel(tipX, tipY, colors[4])
}

function crystalGuard(Pixels) {
  const sprite = new Pixels(16, 16)
  sprite.poly([[1, 8], [2, 5], [5, 5], [7, 2], [9, 1], [13, 3], [14, 6], [15, 8], [15, 13],
    [13, 15], [10, 15], [9, 13], [8, 15], [4, 15], [3, 12], [1, 12], [0, 10]], edge)
  sprite.poly([[3, 7], [5, 6], [10, 5], [13, 6], [14, 9], [13, 12], [14, 14], [11, 14],
    [9, 12], [7, 14], [5, 14], [5, 11], [2, 11]], stone[1])
  sprite.poly([[6, 6], [8, 3], [10, 2], [13, 4], [12, 7], [9, 7]], stone[2])
  sprite.line(8, 5, 12, 5, edge, 2)
  sprite.line(8, 5, 10, 5, jade[3])
  sprite.poly([[7, 7], [10, 7], [13, 8], [12, 10], [9, 11], [8, 10]], stone[0])
  facet(sprite, 4, 13, 3, 4, 2, violet)
  facet(sprite, 5, 13, 7, 8, 2, violet)
  sprite.rect(10, 9, 2, 1, metal[2])
  sprite.rect(6, 13, 2, 1, stone[2])
  sprite.pixel(13, 11, metal[2])
  return sprite
}

function crystalSharpshooter(Pixels) {
  const sprite = new Pixels(16, 16)
  sprite.poly([[2, 6], [5, 5], [6, 3], [10, 1], [12, 2], [14, 4], [13, 7], [15, 9], [13, 12],
    [14, 15], [10, 15], [9, 12], [7, 14], [4, 15], [3, 14], [5, 10], [0, 10], [0, 8]], edge)
  sprite.poly([[6, 5], [8, 3], [11, 2], [13, 4], [12, 7], [9, 8], [6, 7]], stone[1])
  sprite.poly([[7, 5], [9, 3], [11, 3], [10, 5], [8, 6]], metal[2])
  sprite.line(7, 6, 10, 6, metal[3])
  sprite.line(8, 6, 9, 6, violet[4])
  sprite.poly([[7, 8], [11, 7], [13, 9], [12, 11], [10, 12], [7, 12], [6, 10]], metal[0])
  sprite.line(8, 9, 11, 11, stone[2], 2)
  sprite.line(8, 11, 5, 14, stone[2])
  sprite.line(11, 11, 13, 14, stone[1])
  sprite.line(4, 13, 7, 13, metal[2])
  sprite.poly([[1, 4], [3, 4], [5, 7], [8, 8], [6, 10], [3, 10], [2, 12], [0, 12], [2, 8]], edge)
  sprite.line(1, 5, 4, 8, metal[2])
  sprite.line(4, 8, 1, 11, metal[1])
  sprite.line(1, 8, 7, 8, violet[3])
  sprite.rect(0, 8, 2, 1, violet[4])
  sprite.pixel(4, 7, violet[3])
  return sprite
}

function crystalConductor(Pixels) {
  const sprite = new Pixels(16, 16)
  sprite.poly([[1, 4], [3, 2], [5, 3], [6, 6], [5, 7], [5, 9], [7, 7], [7, 4], [9, 1], [11, 0],
    [14, 3], [15, 6], [13, 8], [15, 13], [14, 15], [6, 14], [4, 15], [2, 15], [2, 7], [1, 6]], edge)
  sprite.poly([[7, 6], [9, 2], [11, 1], [13, 4], [14, 6], [12, 8], [10, 8]], violet[1])
  sprite.poly([[8, 5], [10, 2], [12, 3], [12, 4], [9, 5]], violet[2])
  sprite.poly([[8, 6], [11, 5], [12, 5], [12, 7], [10, 8]], stone[0])
  sprite.line(9, 6, 11, 6, jade[3])
  sprite.poly([[6, 9], [10, 8], [12, 8], [14, 13], [13, 14], [7, 13], [5, 14]], violet[1])
  sprite.poly([[8, 10], [10, 8], [11, 9], [10, 11], [8, 13], [6, 13]], violet[2])
  sprite.line(11, 9, 12, 13, metal[2])
  sprite.line(3, 5, 3, 14, metal[2])
  facet(sprite, 3, 7, 3, 1, 2, jade)
  sprite.pixel(4, 9, violet[4])
  sprite.pixel(14, 9, violet[3])
  return sprite
}

function crystalMender(Pixels) {
  const sprite = new Pixels(16, 16)
  sprite.poly([[6, 2], [8, 0], [11, 2], [13, 6], [15, 7], [15, 10], [12, 11], [10, 14],
    [8, 15], [6, 13], [5, 11], [1, 11], [0, 9], [1, 6], [5, 6]], edge)
  sprite.poly([[2, 6], [5, 6], [6, 8], [4, 10], [2, 10], [1, 9]], metal[1])
  sprite.poly([[11, 6], [14, 7], [14, 9], [12, 10], [10, 8]], metal[2])
  facet(sprite, 8, 13, 8, 1, 3, jade)
  sprite.poly([[5, 9], [8, 11], [11, 9], [10, 12], [8, 14], [6, 12]], metal[0])
  sprite.line(5, 10, 8, 12, metal[2])
  sprite.line(8, 12, 10, 10, metal[2])
  sprite.line(6, 6, 10, 6, jade[4])
  sprite.line(8, 4, 8, 8, jade[4])
  sprite.pixel(2, 8, jade[3])
  sprite.pixel(13, 8, jade[3])
  sprite.pixel(11, 14, jade[2])
  return sprite
}

function sumpOverseer(Pixels) {
  const sprite = new Pixels(32, 32)
  sprite.poly([[2, 15], [3, 11], [8, 8], [10, 8], [12, 4], [14, 3], [14, 1], [17, 1], [18, 3],
    [22, 4], [24, 8], [27, 9], [28, 12], [30, 12], [31, 17], [28, 19], [29, 23], [31, 26],
    [31, 29], [26, 29], [23, 26], [21, 23], [20, 25], [23, 29], [22, 31], [17, 31], [16, 27],
    [12, 25], [10, 27], [8, 31], [3, 30], [4, 27], [6, 23], [5, 20], [2, 22], [0, 21], [0, 17]], edge)
  for (const [x, y, dx, tip] of [[7, 20, -4, 28], [10, 22, -4, 29], [21, 22, -1, 29], [25, 20, 4, 27]]) {
    sprite.line(x, y, x + dx, tip, stone[1], 2)
    sprite.line(x + 1, y + 1, x + dx + 1, tip - 1, metal[1])
    sprite.rect(x + dx - 1, tip, 4, 1, metal[2])
    sprite.rect(x + Math.sign(dx) * 2, y + 3, 3, 2, stone[2])
  }
  sprite.poly([[6, 13], [11, 10], [14, 5], [20, 4], [23, 9], [26, 12], [27, 18], [24, 22],
    [21, 24], [12, 23], [8, 21], [5, 17]], stone[0])
  sprite.poly([[7, 13], [12, 11], [24, 11], [26, 16], [24, 21], [20, 22], [13, 22], [8, 19]], metal[0])
  sprite.poly([[11, 10], [13, 5], [15, 4], [21, 5], [23, 10], [20, 13], [13, 13]], metal[2])
  sprite.poly([[13, 7], [16, 6], [20, 6], [22, 9], [19, 11], [14, 11]], stone[0])
  sprite.line(14, 8, 20, 8, jade[1], 2)
  sprite.line(14, 8, 18, 8, jade[3])
  sprite.rect(2, 17, 3, 3, metal[1])
  sprite.rect(2, 17, 2, 1, metal[3])
  sprite.rect(27, 13, 3, 4, stone[1])
  sprite.line(23, 11, 27, 14, metal[2], 2)
  sprite.line(7, 15, 11, 12, metal[2], 2)
  sprite.ellipse(17, 17, 6, 6, edge)
  sprite.ellipse(17, 17, 5, 5, metal[1])
  sprite.ellipse(17, 17, 4, 4, jade[0])
  facet(sprite, 17, 20, 18, 13, 2, jade)
  for (const [x, y] of [[6, 16], [10, 12], [12, 19], [22, 16], [26, 16], [20, 21]]) sprite.pixel(x, y, metal[3])
  sprite.rect(15, 2, 2, 2, jade[2])
  return sprite
}

function furnaceWarden(Pixels) {
  const sprite = new Pixels(32, 32)
  sprite.poly([[0, 12], [1, 8], [3, 3], [6, 3], [8, 8], [10, 6], [13, 6], [15, 1], [18, 0], [21, 4],
    [24, 7], [26, 7], [27, 3], [30, 4], [31, 8], [31, 18], [29, 20], [29, 24], [31, 27],
    [29, 31], [24, 31], [20, 28], [11, 28], [8, 31], [3, 31], [1, 27], [4, 23], [3, 19], [0, 17]], edge)
  sprite.poly([[2, 13], [4, 10], [9, 11], [12, 17], [9, 24], [6, 27], [4, 27], [5, 22], [6, 19],
    [2, 16]], stone[1])
  sprite.poly([[22, 12], [27, 9], [30, 10], [30, 17], [27, 20], [26, 24], [29, 27], [28, 29], [25, 29],
    [21, 25], [20, 20]], stone[1])
  facet(sprite, 6, 16, 3, 4, 3, violet)
  facet(sprite, 27, 16, 28, 5, 2, violet)
  sprite.poly([[8, 11], [12, 8], [20, 7], [25, 10], [27, 16], [25, 21], [23, 26], [10, 27],
    [7, 23], [6, 18]], metal[0])
  sprite.poly([[9, 12], [12, 10], [22, 9], [25, 12], [24, 21], [22, 24], [11, 24], [9, 20]], metal[2])
  sprite.poly([[10, 13], [13, 11], [20, 10], [24, 13], [23, 20], [21, 23], [12, 23], [10, 20]], edge)
  facet(sprite, 16, 21, 17, 3, 4, violet)
  sprite.line(17, 10, 14, 14, violet[4])
  sprite.line(14, 14, 18, 16, violet[4])
  sprite.line(18, 16, 14, 19, violet[4])
  sprite.line(12, 24, 22, 24, metal[3])
  sprite.line(10, 26, 22, 26, stone[2])
  sprite.line(3, 17, 7, 20, jade[2])
  sprite.line(25, 18, 29, 15, jade[2])
  sprite.rect(8, 14, 2, 6, stone[1])
  sprite.rect(23, 14, 2, 6, stone[1])
  for (const [x, y] of [[8, 13], [24, 13], [8, 20], [24, 20], [4, 25], [27, 25]]) sprite.pixel(x, y, metal[3])
  return sprite
}

const backgroundWidth = 484
const backgroundHeight = 220
const ceiling = [[0, 76], [36, 74], [78, 92], [125, 61], [160, 69], [204, 44], [248, 42],
  [285, 28], [327, 36], [366, 21], [411, 27], [449, 50], [483, 80]]

function sceneLight(scene, rng, mix, furnace) {
  const shadows = furnace ? '151322' : '0e1820'
  const light = furnace ? '56405b' : '2b464c'
  const shades = Array.from({ length: 25 }, (_, shade) => mix(shadows, light, shade / 24))
  for (let y = 0; y < backgroundHeight; y++) {
    for (let x = 0; x < backgroundWidth; x++) {
      const falloff = Math.max(0, 1 - Math.hypot((x - 338) / 250, (y - 113) / 153))
      const grain = rng() * 2 + .8 * Math.sin((y + x * .2) * .22)
      const shade = Math.max(0, Math.min(24, Math.round(1 + falloff * 20 + grain)))
      scene.pixel(x, y, shades[shade])
    }
  }
}

function slateCeiling(scene, rng, furnace) {
  const shades = furnace ? ['221c30', '2a2137', '392b40', '513750'] : ['142127', '1b2833', '24343b', '374546']
  for (let layer = 0; layer < 4; layer++) {
    const roof = ceiling.map(([x, y]) => [x, y - layer * 13 + rng() * 5])
    scene.poly([[0, 0], [483, 0], ...roof.reverse()], shades[3 - layer])
    for (let i = 1; i < roof.length; i++) {
      const [fromX, fromY] = roof[i - 1]
      const [toX, toY] = roof[i]
      scene.line(fromX, fromY, toX, toY, furnace ? '75617a' : '6b7974', 1, .10 + rng() * .10)
    }
  }
  for (const [x, height, width, span] of [[15, 155, 58, 96], [67, 122, 26, 99], [132, 94, 25, 29],
    [401, 78, 35, 37], [442, 128, 31, 76], [480, 173, 35, 129]]) {
    scene.poly([[x - width, Math.max(0, height - span)], [x, 0], [x + width, Math.max(0, height - span - 20)],
      [x + width * .55, height - 9], [x - width * .3, height], [x - width * .65, height - 17]], shades[0])
    scene.line(x - width * .3, height, x - width * .65, height - 17, shades[2], 2)
    scene.line(x - width * .56, height - 22, x - width * .6, Math.max(0, height - span), shades[1], 3)
  }
}

function poolAndTrack(scene, rng, furnace) {
  const water = furnace ? '242333' : '182e34'
  const ripple = furnace ? '598a88' : '5b8d82'
  scene.poly([[0, 154], [102, 140], [175, 145], [248, 139], [336, 141], [429, 132], [484, 145],
    [484, 220], [0, 220]], water)
  for (let index = 0; index < 725; index++) {
    const y = 143 + rng() * 77
    const x = rng() * backgroundWidth
    const center = Math.max(0, 1 - Math.abs(x - 330) / 190)
    const color = furnace && rng() > .62 ? 'af6b9b' : ripple
    scene.rect(x, y, 1 + rng() * (y - 115) / 11, 1, color, .035 + rng() * center * .18)
  }
  scene.poly([[0, 177], [95, 173], [144, 178], [232, 155], [271, 146], [331, 140], [365, 141],
    [336, 151], [295, 156], [239, 182], [166, 208], [102, 220], [0, 220]], furnace ? '302837' : '292c38')
  scene.line(0, 203, 340, 143, '141720', 2)
  scene.line(31, 215, 348, 144, '19171e', 2)
  scene.line(0, 202, 340, 142, furnace ? '755458' : '63504d', 1)
  scene.line(31, 214, 348, 143, furnace ? '85656a' : '736054', 1)
  for (let step = 0; step <= 12; step++) {
    const ratio = (step / 13) ** 1.7
    const x = 341 * (1 - ratio)
    const y = 142 + ratio * 60
    scene.line(x - 4, y - 1, x + 10 + ratio * 23, y + 1 + ratio * 12, '14141d', 2)
    scene.line(x - 4, y - 2, x + 10 + ratio * 23, y + ratio * 12, '76594c', 1, .5)
  }
  scene.poly([[0, 205], [30, 198], [83, 215], [108, 220], [0, 220]], '121821')
  scene.poly([[443, 209], [462, 196], [484, 189], [484, 220], [409, 220]], '131920')
}

function timberFrame(scene, x, y, width, height) {
  const leg = Math.round(width * .13)
  const colors = ['28212b', '594238', '826451']
  scene.line(x, y + height, x + leg, y + 1, colors[0], leg)
  scene.line(x + 2, y + height, x + leg + 2, y + 2, colors[1], leg - 3)
  scene.line(x + width, y + height - 3, x + width - leg, y - 3, colors[0], leg)
  scene.line(x + width + 1, y + height - 3, x + width - leg + 1, y - 3, colors[1], leg - 3)
  scene.line(x + leg - 5, y, x + width - leg + 9, y - 4, colors[0], leg + 1)
  scene.line(x + leg - 4, y + 1, x + width - leg + 6, y - 3, colors[2], 2)
  scene.line(x + leg, y + Math.round(height * .38), x + Math.round(width * .32), y + 3, colors[1], 4)
  scene.line(x + width - leg - 3, y + Math.round(height * .42), x + Math.round(width * .72), y + 2, colors[0], 4)
  scene.rect(x + leg + 4, y + 3, 2, 2, metal[2])
  scene.rect(x + width - leg + 4, y + 3, 2, 2, metal[2])
}

const sceneViolet = ['302339', '51385b', '775581', 'a779a5', 'c099bd']
const sceneJade = ['243541', '305762', '427478', '5c908c', '8ebab3']

function growingSeams(scene, furnace) {
  const purple = furnace ? ['3a2341', '602e5c', '8c437e', 'ae648e', 'e3a6c3'] : sceneViolet
  for (const [x, y, dx, height, width, aqua] of [[164, 139, -16, 21, 3, false], [172, 142, -3, 30, 5, false],
    [175, 143, 10, 18, 3, true], [258, 145, -6, 34, 5, true], [254, 145, -13, 20, 4, false],
    [414, 149, 14, 57, 7, false], [419, 151, 28, 39, 6, false], [407, 148, 1, 36, 6, true],
    [420, 150, -10, 30, 5, false], [450, 213, 15, 27, 5, false], [453, 216, -8, 35, 5, true],
    [51, 198, -10, 16, 5, true], [47, 198, 4, 12, 3, false]]) {
    facet(scene, x, y, x + dx, y - height, width, aqua ? sceneJade : purple)
  }
}

function shaftPump(scene) {
  timberFrame(scene, 209, 64, 70, 71)
  timberFrame(scene, 294, 52, 108, 94)
  const pipe = [[309, 129], [309, 80], [322, 71], [379, 71], [389, 85], [389, 123]]
  for (let i = 1; i < pipe.length; i++) {
    const [ax, ay] = pipe[i - 1]
    const [bx, by] = pipe[i]
    scene.line(ax, ay, bx, by, '171822', 9)
    scene.line(ax + 2, ay + 1, bx + 2, by + 1, '5f4b48', 5)
    scene.line(ax + 2, ay + 1, bx + 2, by + 1, '957365', 1)
  }
  scene.poly([[319, 89], [329, 80], [363, 80], [374, 88], [375, 128], [366, 139], [325, 141], [316, 133]], '172331')
  scene.poly([[325, 88], [333, 83], [361, 84], [370, 92], [370, 126], [363, 134], [328, 136], [321, 130]], '405358')
  scene.line(325, 89, 327, 130, '6a7975', 1)
  scene.ellipse(349, 107, 17, 17, '202935')
  scene.ellipse(349, 107, 14, 14, '695b5b')
  scene.ellipse(349, 107, 11, 11, '324348')
  for (const [dx, dy] of [[8, 3], [-8, -3], [-3, 8], [3, -8]]) scene.line(349, 107, 349 + dx, 107 + dy, '9b7566', 2)
  scene.ellipse(349, 107, 3, 3, '8baca2')
  scene.rect(331, 129, 34, 4, '2b3440')
  scene.rect(337, 129, 4, 2, '73a99b')
  scene.line(351, 131, 364, 130, 'aa866e')
  scene.line(365, 136, 358, 152, '76ac9c', 2, .5)
  scene.line(367, 137, 366, 147, '78ac9b', 1, .55)
}

function furnaceHall(scene) {
  for (const [sx, sy, ex, ey] of [[239, 96, 293, 96], [239, 96, 233, 121], [294, 96, 304, 78],
    [377, 68, 414, 68], [414, 68, 425, 95], [425, 95, 424, 127]]) {
    scene.line(sx, sy, ex, ey, '171622', 11)
    scene.line(sx + 2, sy + 1, ex + 2, ey + 1, '654751', 6)
    scene.line(sx + 2, sy + 2, ex + 2, ey + 2, '9a686a', 1)
  }
  scene.poly([[280, 136], [282, 82], [295, 71], [304, 71], [309, 40], [323, 32], [371, 32],
    [386, 40], [392, 69], [405, 83], [406, 134], [392, 146], [307, 149]], '171422')
  scene.poly([[290, 127], [291, 82], [308, 75], [318, 45], [329, 38], [366, 38], [380, 45],
    [384, 72], [396, 85], [398, 130], [389, 140], [310, 143]], '443142')
  scene.poly([[300, 125], [301, 82], [315, 75], [323, 49], [333, 43], [364, 43], [376, 48],
    [378, 74], [388, 87], [388, 126], [379, 135], [317, 138]], '503745')
  for (const y of [53, 62, 79, 127, 134]) scene.line(317, y, 380, y, '8a5761', 2)
  scene.poly([[317, 82], [335, 67], [358, 65], [374, 81], [377, 104], [368, 123], [328, 124], [312, 109]],
    '221828')
  for (let layer = 4; layer >= 1; layer--) scene.ellipse(348, 97, 19 + layer * 11, 20 + layer * 7, 'ee7eb5', .045)
  const hot = ['51243e', '9a3f69', 'df709c', 'eea3b9', 'f9cccb']
  facet(scene, 347, 116, 343, 74, 11, hot)
  facet(scene, 337, 117, 328, 90, 5, sceneViolet)
  facet(scene, 356, 117, 365, 89, 6, hot)
  scene.line(336, 114, 360, 114, 'ffbdc9', 2)
  for (const x of [305, 383]) {
    scene.rect(x - 3, 89, 5, 32, '201e2a')
    for (let y = 91; y < 121; y += 6) scene.line(x - 2, y, x + 3, y, '649891')
  }
  scene.poly([[312, 134], [378, 133], [390, 144], [307, 148]], '583b4c')
  scene.line(315, 139, 380, 137, 'b77383', 1)
  scene.line(320, 142, 384, 140, '856674', 1)
}

function crystalBackdrop(Pixels, random, mix, furnace) {
  const scene = new Pixels(backgroundWidth, backgroundHeight)
  const rng = random(furnace ? 902899 : 731437)
  sceneLight(scene, rng, mix, furnace)
  for (let i = 0; i < 162; i++) {
    const x = rng() * backgroundWidth
    const y = 12 + rng() * 138
    const span = 8 + rng() * 34
    scene.line(x, y, x + span, y - 4 - rng() * 6, furnace ? '98738d' : '779388', 1, .09 + rng() * .13)
  }
  slateCeiling(scene, rng, furnace)
  poolAndTrack(scene, rng, furnace)
  if (furnace) furnaceHall(scene)
  else shaftPump(scene)
  growingSeams(scene, furnace)
  for (let i = 0; i < (furnace ? 115 : 53); i++) {
    const x = 250 + rng() * 190
    const y = 36 + rng() * 160
    scene.pixel(x, y, furnace ? 'f3b2a7' : 'c9c2a9', .11 + rng() * .52)
  }
  for (let x = 0; x < 174; x++) scene.rect(x, 0, 1, backgroundHeight, '101421', .44 * (1 - x / 174))
  return scene
}

export function drawCrystalAssets({ Pixels, save, random, mix }) {
  save('enemies/crystal-guard', crystalGuard(Pixels))
  save('enemies/crystal-sharpshooter', crystalSharpshooter(Pixels))
  save('enemies/crystal-conductor', crystalConductor(Pixels))
  save('enemies/crystal-mender', crystalMender(Pixels))
  save('bosses/sump-overseer', sumpOverseer(Pixels))
  save('bosses/furnace-warden', furnaceWarden(Pixels))
  save('backgrounds/crystal-shaft', crystalBackdrop(Pixels, random, mix, false))
  save('backgrounds/crystal-furnace', crystalBackdrop(Pixels, random, mix, true))
}
