const ink = '152222'
const iron = ['263838', '3c5350', '52766f', '80a298', 'b3cbc0']
const brass = ['603b2a', '9e6744', 'd09560', 'f4c487', 'fff0b0']
const teal = ['1b4d4c', '287773', '55a89e', '97e1d0', 'dff8de']
const indigo = ['2a243b', '4b3a64', '72548e', 'a27bba', 'd6b3e4']

function octagon(image, x, y, width, height, corner, color) {
  image.poly([[x + corner, y], [x + width - corner, y], [x + width, y + corner],
    [x + width, y + height - corner], [x + width - corner, y + height],
    [x + corner, y + height], [x, y + height - corner], [x, y + corner]], color)
}

function lantern(image, x, y, amber) {
  const color = amber ? brass : teal
  image.rect(x - 2, y - 1, 6, 5, ink)
  image.rect(x - 1, y, 4, 3, color[1])
  image.rect(x, y, 2, 2, color[3])
  image.pixel(x, y, color[4])
}

function scoutBody(image, armor, buckle) {
  image.poly([[9, 12], [20, 10], [24, 14], [24, 22], [26, 27], [24, 29], [17, 29],
    [15, 24], [13, 26], [12, 29], [6, 29], [6, 25], [8, 21], [6, 17]], ink)
  image.poly([[11, 13], [20, 12], [23, 15], [22, 21], [23, 26], [24, 27], [18, 27],
    [15, 21], [13, 23], [11, 27], [8, 27], [9, 24], [10, 20], [8, 16]], armor[1])
  image.poly([[11, 14], [18, 13], [20, 15], [18, 20], [11, 20], [9, 16]], armor[2])
  image.line(11, 14, 17, 13, armor[3])
  image.line(10, 21, 20, 21, ink, 2)
  image.rect(14, 21, 3, 1, buckle)
  image.rect(8, 26, 4, 1, armor[3])
  image.rect(19, 25, 4, 1, armor[2])
}

function drawBoltman(image) {
  scoutBody(image, iron, brass[2])
  image.poly([[9, 6], [14, 2], [21, 3], [25, 7], [24, 14], [19, 17], [11, 14], [8, 10]], ink)
  image.poly([[10, 7], [14, 4], [21, 5], [23, 7], [22, 13], [18, 15], [12, 13]], iron[2])
  image.poly([[10, 8], [14, 4], [20, 5], [18, 8], [13, 9]], iron[3])
  image.line(10, 10, 19, 10, ink, 2)
  image.line(11, 10, 14, 10, brass[3])
  image.line(20, 6, 22, 8, iron[4])
  image.poly([[1, 13], [3, 11], [6, 13], [8, 15], [20, 15], [24, 17], [23, 21],
    [16, 21], [10, 19], [6, 21], [3, 25], [1, 24], [2, 20], [3, 17]], ink)
  image.line(3, 15, 7, 18, brass[2], 2)
  image.line(3, 22, 7, 18, brass[2], 2)
  image.line(7, 17, 19, 17, iron[3], 2)
  image.line(3, 17, 13, 17, brass[3])
  image.pixel(2, 17, brass[4])
  image.rect(20, 17, 3, 3, iron[2])
}

function drawTechnician(image) {
  scoutBody(image, teal, brass[3])
  image.poly([[11, 4], [16, 2], [21, 3], [24, 6], [24, 12], [20, 16], [13, 15], [9, 11]], ink)
  image.poly([[11, 7], [16, 4], [21, 5], [23, 8], [22, 12], [19, 14], [13, 13], [11, 10]], brass[2])
  image.line(13, 7, 19, 5, brass[3])
  image.rect(11, 9, 8, 3, ink)
  image.rect(12, 9, 4, 1, teal[3])
  image.rect(20, 10, 3, 3, brass[1])
  octagon(image, 2, 14, 10, 13, 2, ink)
  octagon(image, 3, 15, 8, 11, 2, iron[2])
  image.rect(4, 16, 6, 6, iron[0])
  image.rect(5, 21, 4, 2, teal[3])
  image.rect(6, 19, 2, 6, teal[3])
  image.line(4, 16, 9, 16, iron[4])
  image.line(6, 24, 7, 24, teal[4])
  image.rect(11, 16, 3, 3, brass[2])
  image.line(23, 16, 28, 21, ink, 3)
  image.line(24, 16, 27, 20, brass[2], 2)
}

function drawDrainer(image) {
  scoutBody(image, indigo, teal[3])
  image.poly([[10, 5], [15, 1], [20, 3], [25, 7], [26, 14], [21, 16], [13, 15], [9, 11]], ink)
  image.poly([[11, 7], [15, 3], [20, 5], [23, 8], [24, 13], [21, 14], [14, 13], [11, 10]], indigo[2])
  image.line(12, 7, 15, 4, indigo[3])
  image.line(14, 11, 19, 11, ink, 2)
  image.rect(14, 11, 3, 1, teal[3])
  image.line(19, 16, 25, 13, ink, 3)
  image.line(25, 13, 28, 19, ink, 3)
  image.line(27, 19, 24, 24, ink, 3)
  image.line(20, 16, 25, 14, teal[2], 2)
  image.line(25, 14, 28, 19, teal[2], 2)
  image.line(27, 20, 24, 24, teal[3])
  image.poly([[1, 12], [5, 9], [10, 11], [11, 16], [8, 21], [3, 21], [1, 18]], ink)
  octagon(image, 2, 11, 8, 9, 2, teal[1])
  image.rect(4, 13, 3, 5, teal[3])
  image.pixel(4, 13, teal[4])
  image.rect(9, 18, 4, 2, brass[2])
}

function drawConductor(image) {
  image.poly([[13, 5], [17, 2], [21, 5], [24, 10], [23, 14], [26, 20], [28, 28], [24, 30],
    [12, 29], [9, 27], [10, 18], [9, 12]], ink)
  image.poly([[14, 7], [17, 4], [21, 6], [22, 11], [21, 15], [25, 21], [26, 27],
    [23, 28], [13, 27], [11, 25], [12, 17], [11, 12]], indigo[2])
  image.poly([[14, 8], [17, 4], [20, 6], [20, 9], [17, 10], [14, 14], [14, 18],
    [18, 19], [17, 24], [12, 25], [13, 15]], indigo[3])
  image.rect(13, 10, 8, 3, ink)
  image.line(14, 11, 18, 11, teal[3])
  image.line(24, 20, 27, 25, brass[2])
  image.line(14, 27, 23, 28, brass[2])
  image.line(5, 12, 6, 28, ink, 3)
  image.line(6, 11, 7, 27, brass[2])
  image.poly([[2, 6], [6, 1], [9, 4], [11, 7], [7, 12], [4, 11]], ink)
  image.poly([[3, 7], [6, 3], [9, 6], [7, 10], [5, 9]], teal[2])
  image.poly([[4, 7], [6, 3], [6, 8], [5, 9]], teal[4])
  image.line(8, 14, 13, 17, brass[3], 2)
  image.pixel(4, 13, teal[3])
}

function drawCannon(image) {
  octagon(image, 3, 20, 26, 9, 3, ink)
  octagon(image, 4, 22, 24, 6, 2, iron[2])
  image.line(6, 27, 25, 27, iron[0], 2)
  image.poly([[8, 18], [13, 12], [25, 11], [28, 15], [27, 21], [22, 25], [10, 24]], ink)
  image.poly([[10, 18], [14, 14], [23, 13], [26, 15], [25, 20], [22, 23], [11, 22]], iron[2])
  image.poly([[14, 13], [14, 6], [19, 3], [24, 4], [28, 8], [28, 16],
    [25, 18], [10, 16], [1, 15], [1, 9], [12, 7]], ink)
  image.poly([[16, 7], [19, 5], [24, 6], [26, 9], [26, 15], [24, 16], [14, 14], [4, 13], [4, 10], [14, 9]], iron[2])
  image.line(5, 10, 15, 10, iron[4], 2)
  image.rect(2, 10, 3, 4, brass[2])
  image.rect(2, 11, 2, 2, ink)
  image.rect(17, 11, 6, 2, ink)
  image.line(17, 11, 20, 11, brass[3])
  image.rect(20, 3, 2, 2, brass[4])
  image.line(9, 24, 22, 24, iron[3])
  for (const x of [8, 14, 21]) image.rect(x, 25, 3, 2, brass[1])
}

function crystal(image, vertices, shades) {
  const [tip, shoulder, bottom, left, ridge] = vertices
  image.poly([tip, shoulder, bottom, left], shades[0])
  image.poly([tip, ridge, bottom, left], shades[2])
  image.poly([tip, shoulder, bottom, ridge], shades[1])
  image.line(...tip, ...ridge, shades[3])
  image.pixel(...tip, shades[4])
}

function drawLockwork(image) {
  image.poly([[1, 47], [5, 37], [9, 36], [5, 28], [6, 20], [11, 17], [16, 14],
    [17, 7], [22, 3], [38, 2], [44, 7], [46, 14], [52, 17], [55, 24],
    [55, 34], [49, 40], [54, 45], [53, 51], [44, 53], [36, 49], [31, 43],
    [26, 49], [22, 52], [13, 52], [11, 49], [6, 52], [2, 51]], ink)
  for (const [x, y] of [[6, 38], [15, 39], [37, 38], [44, 38]]) {
    octagon(image, x, y, 9, 11, 2, iron[2])
    image.rect(x + 1, y + 7, 6, 2, iron[3])
    image.rect(x + 2, y + 2, 5, 2, brass[1])
  }
  octagon(image, 12, 14, 35, 28, 6, iron[0])
  octagon(image, 13, 15, 33, 25, 5, iron[2])
  image.poly([[15, 20], [22, 15], [38, 15], [43, 19], [36, 23], [22, 23]], iron[3])
  octagon(image, 19, 6, 23, 16, 4, iron[1])
  image.poly([[20, 10], [24, 6], [37, 6], [41, 10], [37, 12], [20, 12]], iron[4])
  image.rect(20, 12, 16, 5, ink)
  image.line(21, 13, 32, 13, brass[2], 2)
  image.line(21, 13, 26, 13, brass[4])
  octagon(image, 21, 24, 17, 14, 3, ink)
  octagon(image, 23, 25, 13, 11, 2, brass[1])
  image.rect(27, 27, 5, 5, brass[3])
  image.rect(29, 29, 1, 5, ink)
  image.poly([[4, 23], [8, 19], [17, 20], [19, 32], [15, 39], [6, 40], [3, 36]], ink)
  image.poly([[5, 24], [9, 21], [15, 22], [17, 31], [14, 37], [6, 38], [5, 35]], brass[1])
  image.poly([[6, 23], [9, 21], [14, 22], [14, 26], [6, 27]], brass[3])
  for (const y of [28, 32, 36]) image.line(7, y, 14, y - 2, brass[0])
  image.poly([[43, 20], [49, 18], [53, 22], [53, 31], [49, 36], [43, 34]], iron[1])
  image.line(45, 20, 51, 23, iron[4], 2)
  for (const x of [19, 38, 46]) lantern(image, x, 33, true)
}

function drawDispatcher(image) {
  image.poly([[1, 43], [6, 38], [8, 28], [5, 25], [3, 17], [7, 10], [14, 8],
    [21, 14], [25, 8], [30, 8], [31, 3], [36, 1], [42, 5], [44, 12], [52, 12],
    [57, 17], [60, 25], [59, 37], [54, 41], [57, 46], [59, 50], [55, 54], [9, 54], [2, 50]], ink)
  octagon(image, 4, 42, 52, 10, 4, iron[2])
  image.rect(8, 48, 44, 3, iron[0])
  image.line(9, 43, 50, 43, iron[4])
  for (const x of [10, 20, 39, 49]) {
    image.ellipse(x, 48, 4, 4, ink)
    image.ellipse(x, 48, 3, 3, iron[1])
    image.pixel(x, 47, brass[2])
  }
  octagon(image, 12, 20, 44, 23, 6, iron[0])
  octagon(image, 14, 20, 40, 21, 5, iron[2])
  image.poly([[15, 25], [21, 21], [46, 21], [52, 24], [46, 29], [17, 29]], iron[3])
  octagon(image, 25, 10, 23, 28, 6, ink)
  octagon(image, 27, 11, 19, 25, 5, brass[1])
  octagon(image, 29, 13, 15, 21, 4, ink)
  octagon(image, 30, 15, 13, 17, 4, teal[0])
  crystal(image, [[37, 15], [41, 21], [36, 30], [31, 24], [35, 23]], teal)
  image.line(29, 15, 33, 12, brass[3], 2)
  image.line(40, 33, 44, 28, brass[2], 2)
  for (const [x, y, width] of [[2, 19, 21], [7, 25, 17], [10, 30, 15]]) {
    octagon(image, x, y, width, 6, 2, ink)
    image.line(x + 3, y + 1, x + width - 3, y + 1, iron[3])
    image.line(x + 2, y + 3, x + width - 3, y + 3, iron[1])
    image.rect(x + 1, y + 2, 2, 3, brass[2])
  }
  octagon(image, 45, 17, 12, 16, 3, ink)
  octagon(image, 46, 18, 10, 13, 2, iron[1])
  for (const y of [22, 25, 28]) image.line(49, y, 54, y, brass[3], 1)
  image.poly([[31, 8], [33, 4], [37, 3], [40, 6], [41, 11], [35, 11]], brass[1])
  image.rect(34, 6, 4, 3, brass[3])
  image.pixel(35, 6, brass[4])
  image.line(19, 37, 47, 37, iron[3])
  for (const x of [18, 24, 48]) lantern(image, x, 37, x === 48)
}

const sprites = {
  'enemies/railway-boltman': [32, 32, drawBoltman],
  'enemies/railway-technician': [32, 32, drawTechnician],
  'enemies/railway-drainer': [32, 32, drawDrainer],
  'enemies/railway-conductor': [32, 32, drawConductor],
  'enemies/railway-cannon': [32, 32, drawCannon],
  'bosses/railway-lockwork': [56, 56, drawLockwork],
  'bosses/railway-dispatcher': [62, 56, drawDispatcher],
}

const stageWidth = 484
const stageHeight = 220

function signal(scene, x, y, positive = false) {
  const color = positive ? teal : brass
  for (let halo = 5; halo > 0; halo--) scene.ellipse(x, y + 2, 2 + halo * 4, 3 + halo * 3, color[2], .04)
  scene.rect(x - 3, y - 8, 7, 15, '132120')
  scene.rect(x - 2, y - 8, 1, 16, iron[2])
  scene.rect(x - 1, y, 4, 5, color[1])
  scene.rect(x, y + 1, 2, 2, color[4])
  scene.pixel(x, y - 3, iron[2])
}

function columns(scene, core) {
  const pillar = [
    { x: 48, y: 12, w: 17, floor: 177 }, { x: 178, y: 25, w: 12, floor: 159 },
    { x: 253, y: 35, w: 10, floor: 146 }, { x: 316, y: 47, w: 7, floor: 136 },
    { x: 362, y: 53, w: 5, floor: 129 }, { x: 449, y: 8, w: 20, floor: 174 },
  ]
  for (const { x, y, w, floor } of pillar.toReversed()) {
    scene.poly([[x - 1, y], [x + w, y - 8], [x + w + 7, y - 8], [x + w + 7, floor - 1],
      [x + w + 1, floor + 3], [x - 1, floor + 4]], '102021')
    scene.rect(x, y, w, floor - y, '2a4443')
    scene.rect(x + w - 3, y + 1, 3, floor - y - 2, '192c30')
    scene.rect(x + 1, y, 2, floor - y, '426963')
    for (const band of [y + 8, floor - 28, floor - 10]) {
      scene.rect(x - 2, band, w + 8, 5, '223433')
      scene.rect(x - 1, band + 1, w + 4, 1, '648477')
      scene.pixel(x + 1, band + 2, '9a8b70')
    }
    scene.line(x + w, y, x + 55, y + 23, '233b3a', 5)
    scene.line(x + w, y, x + 55, y + 23, '46635f', 1)
    if (x !== 316 && (!core || x !== 362)) signal(scene, x + 4, floor - 47, x === 253)
  }
  scene.poly([[0, 0], [285, 0], [243, 10], [127, 15], [32, 26], [0, 36]], '172727')
  scene.line(0, 33, 135, 16, '4d655a', 2)
  scene.line(136, 16, 285, 6, '385550', 2)
  scene.line(0, 59, 180, 40, '142927', 4)
  scene.line(0, 58, 177, 39, '426b61', 1)
}

function stationDeck(scene, rng, core) {
  scene.poly([[0, 166], [304, 129], [432, 127], [484, 169], [484, 220], [0, 220]], '273a35')
  scene.poly([[0, 182], [324, 134], [414, 133], [468, 185], [484, 220],
    [0, 220]], '293430')
  scene.poly([[0, 165], [317, 130], [345, 130], [0, 182]], '475b4d')
  scene.line(0, 181, 345, 131, '839183', 1)
  scene.line(0, 182, 345, 132, '1b2a29', 4)
  scene.poly([[375, 132], [399, 132], [484, 196], [484, 220], [468, 209]], '364943')
  for (let i = 0; i < 370; i++) {
    const y = 137 + rng() * 82
    const minX = Math.max(0, (161 - y) * 7)
    const x = minX + rng() * (stageWidth - minX)
    scene.rect(x, y, 1 + Math.floor(rng() * ((y - 129) / 14)), 1, i % 3 ? '667e6d' : '111f20', .25 + .3 * rng())
  }
  const convergence = { x: core ? 371 : 357, y: 130 }
  const paths = core
    ? [[19, 138], [159, 280], [321, 456]]
    : [[8, 164], [185, 386]]
  for (const [left, right] of paths) {
    for (let step = 1; step <= 19; step++) {
      const depth = (step / 19) ** 2
      const x1 = convergence.x + (left - convergence.x) * depth
      const x2 = convergence.x + (right - convergence.x) * depth
      const y = convergence.y + 90 * depth
      const overhang = 4 + 17 * depth
      scene.rect(x1 - overhang, y + 2, x2 - x1 + 2 * overhang, 2 + depth * 3, '162423')
      scene.rect(x1 - overhang, y, x2 - x1 + 2 * overhang, 1 + depth * 2, '655346')
      scene.line(x1 - overhang, y, x2 + overhang, y, '827360', 1)
    }
    for (const endpoint of [left, right]) {
      scene.poly([[convergence.x - 1, convergence.y], [convergence.x + 2, convergence.y], [endpoint + 6, 220],
        [endpoint - 3, 220]], '151f23')
      scene.poly([[convergence.x, convergence.y], [convergence.x + 1, convergence.y], [endpoint + 3, 220],
        [endpoint - 1, 220]], '7e9891')
      scene.line(convergence.x, convergence.y, endpoint, 219, 'b4beab')
    }
  }
}

function loadingWagon(scene) {
  scene.ellipse(381, 152, 69, 7, '142324', .7)
  scene.poly([[326, 149], [330, 101], [352, 88], [432, 91], [446, 95], [455, 106],
    [453, 134], [442, 145], [419, 156], [344, 157]], '152423')
  scene.poly([[332, 104], [350, 92], [432, 94], [447, 99], [451, 106], [436, 114], [347, 111]], '4b6660')
  scene.line(350, 93, 432, 95, '91aa9b', 2)
  scene.poly([[332, 108], [351, 113], [436, 114], [434, 143], [416, 151], [348, 153],
    [331, 146]], '344e47')
  scene.poly([[436, 114], [451, 106], [451, 132], [434, 143]], '223631')
  scene.rect(342, 117, 87, 3, '906f48')
  scene.rect(342, 119, 87, 1, 'd3a66b')
  for (const x of [347, 370, 392, 414]) {
    scene.rect(x, 115, 15, 20, '141f22')
    scene.rect(x + 1, 116, 13, 17, '42685f')
    scene.rect(x + 2, 117, 10, 2, '8aad9a')
    scene.line(x + 1, 131, x + 11, 126, '53766a')
    scene.rect(x + 1, 133, 13, 1, '49685e')
  }
  scene.line(333, 137, 426, 136, '7f9787', 2)
  scene.line(335, 145, 429, 143, '243c38', 3)
  for (const x of [352, 370, 416]) {
    scene.ellipse(x, 153, 8, 5, '121d21')
    scene.ellipse(x, 152, 6, 3, '526661')
    scene.pixel(x - 1, 151, '8a9380')
  }
  signal(scene, 335, 138)
  scene.rect(441, 113, 5, 14, '161e23')
  scene.rect(442, 115, 3, 10, '536d62')
}

function dispatchHub(scene) {
  scene.poly([[292, 138], [294, 54], [316, 25], [346, 14], [390, 13], [426, 30],
    [448, 63], [444, 146]], '152926')
  scene.poly([[299, 138], [302, 56], [321, 29], [348, 19], [389, 18], [423, 34],
    [440, 62], [438, 140]], '3c5953')
  scene.poly([[305, 135], [309, 58], [327, 33], [359, 26], [386, 25], [414, 38],
    [432, 65], [430, 137]], '273f3b')
  scene.line(313, 51, 328, 34, '84a697', 2)
  scene.line(328, 34, 351, 25, '84a697', 2)
  scene.line(351, 25, 390, 24, '6c978b', 2)
  scene.ellipse(368, 80, 56, 46, '142724')
  scene.ellipse(368, 80, 52, 43, '66796b')
  scene.ellipse(368, 80, 46, 37, '966b49')
  scene.ellipse(368, 80, 42, 34, '1c3533')
  scene.ellipse(368, 80, 36, 29, '2c5550')
  scene.ellipse(368, 80, 31, 23, '162b2a')
  scene.ellipse(368, 80, 24, 17, '438678')
  scene.ellipse(368, 80, 18, 11, '9be0c0')
  for (let halo = 4; halo >= 1; halo--) scene.ellipse(368, 80, 19 + halo * 5, 11 + halo * 5, '68d4b1', .08)
  for (const x of [359, 367, 375]) {
    scene.poly([[x - 3, 65], [x + 2, 65], [x + 4, 79], [x, 94], [x - 4, 89], [x - 2, 79]], '345951')
    scene.line(x, 70, x + 1, 80, 'b3e1c8', 2)
    scene.line(x + 1, 80, x - 1, 89, '74bda6', 1)
  }
  for (const [x, y] of [[332, 50], [347, 41], [368, 37], [395, 45], [410, 59], [415, 80],
    [405, 104], [384, 116], [357, 120], [333, 106], [322, 87], [322, 65]]) {
    scene.rect(x - 1, y - 1, 4, 4, '2f3e37')
    scene.pixel(x, y, 'e3ab75')
  }
  for (const [x, y, width] of [[284, 105, 35], [415, 111, 37]]) {
    scene.rect(x, y - 2, width, 14, '233835')
    scene.rect(x + 1, y, width - 2, 3, '6d8e7c')
    scene.rect(x + 2, y + 5, width - 5, 1, 'a57c51')
    scene.rect(x + 4, y + 11, 3, 14, '283c38')
    signal(scene, x + 8, y - 17, x > 400)
  }
  scene.poly([[338, 130], [395, 130], [414, 144], [425, 152], [311, 152], [323, 139]], '304e45')
  for (const [y, x, width] of [[132, 340, 54], [138, 331, 72], [145, 320, 95], [152, 312, 113]]) {
    scene.rect(x, y, width, 2, '779280')
    scene.rect(x, y + 2, width, 3, '1b2e2b')
  }
}

function railwayBackdrop(Pixels, random, mix, core) {
  const scene = new Pixels(stageWidth, stageHeight)
  const rng = random(core ? 43308 : 43201)
  for (let y = 0; y < stageHeight; y++) {
    for (let x = 0; x < stageWidth; x++) {
      const falloff = Math.max(0, 1 - Math.hypot((x - 354) / 300, (y - 84) / 158))
      const light = Math.floor((.15 + .7 * falloff) * 12) / 12
      scene.pixel(x, y, mix('142226', core ? '35665b' : '47685e', light))
    }
  }
  for (let i = 0; i < 220; i++) {
    const x = rng() * stageWidth
    const y = rng() * 132
    scene.rect(x, y, 2 + rng() * 23, 1, 'a2b1a0', .07 + rng() * .15)
  }
  scene.poly([[116, 113], [240, 55], [283, 43], [383, 40], [451, 81], [454, 120],
    [386, 139], [227, 138]], '192e2e')
  for (const [x, y, width] of [[218, 90, 61], [286, 79, 51], [345, 73, 46], [396, 94, 38]]) {
    scene.poly([[x, y + 34], [x, y + 8], [x + 7, y], [x + width - 8, y - 3],
      [x + width, y + 4], [x + width, y + 35]], '486f63')
    scene.poly([[x + 3, y + 34], [x + 3, y + 9], [x + 10, y + 3], [x + width - 9, y],
      [x + width - 4, y + 5], [x + width - 4, y + 36]], '172b2a')
    scene.line(x + 9, y + 1, x + width - 9, y - 1, '638b7c')
  }
  columns(scene, core)
  stationDeck(scene, rng, core)
  if (core) dispatchHub(scene)
  else loadingWagon(scene)
  for (const [x, y] of [[65, 172], [185, 151], [260, 143]]) {
    scene.rect(x, y - 10, 3, 12, '142222')
    scene.rect(x + 2, y - 9, 1, 7, 'ad946d')
    scene.line(x - 2, y - 10, x + 7, y - 11, '182727', 2)
    scene.line(x - 1, y - 9, x + 6, y - 10, brass[2])
    scene.line(x + 1, y - 9, x + 3, y - 10, brass[4])
  }
  for (let i = 0; i < 78; i++) {
    const x = 220 + rng() * 250
    const y = 27 + rng() * 163
    scene.pixel(x, y, i % 4 ? 'c9cbb1' : 'f2ba7d', .18 + rng() * .42)
  }
  for (let x = 0; x < 187; x++) scene.rect(x, 0, 1, stageHeight, '102026', .50 * (1 - x / 187))
  return scene
}

export function drawRailwayAssets({ Pixels, save, random, mix }) {
  for (const [name, [width, height, draw]] of Object.entries(sprites)) {
    const image = new Pixels(width, height)
    draw(image)
    save(name, image)
  }
  save('backgrounds/railway', railwayBackdrop(Pixels, random, mix, false))
  save('backgrounds/railway-core', railwayBackdrop(Pixels, random, mix, true))
}
