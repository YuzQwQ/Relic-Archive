import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'
import { drawAccessoryArt } from './accessory-art.mjs'
import { drawArchiveAssets } from './archive-assets.mjs'
import { drawCharacterSprites } from './character-sprites.mjs'
import { drawCrystalAssets } from './crystal-assets.mjs'
import { drawHarborAssets } from './harbor-assets.mjs'
import { drawHardCharms } from './hard-charms.mjs'
import { armorPalettes } from './equipment-palettes.mjs'
import { drawEmptySlots } from './equipment-slots.mjs'
import { drawHead } from './equipment-heads.mjs'
import { drawChest } from './equipment-chests.mjs'
import { drawWrists, drawFeet } from './equipment-limbs.mjs'
import { drawRailwayAssets } from './railway-assets.mjs'
import { drawWeaponArt } from './weapon-art.mjs'

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const palette = new Map()
function rgb(hex) {
  if (Array.isArray(hex)) return hex
  if (!palette.has(hex)) palette.set(hex, hex.match(/.{2}/g).map((value) => parseInt(value, 16)))
  return palette.get(hex)
}

const mix = (a, b, weight) => rgb(a).map((value, i) => Math.round(value + (rgb(b)[i] - value) * weight))

class Pixels {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.data = Buffer.alloc(width * height * 4)
  }

  pixel(x, y, color, opacity = 1) {
    x = Math.floor(x)
    y = Math.floor(y)
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    const i = (y * this.width + x) * 4
    const oldAlpha = this.data[i + 3] / 255
    const alpha = opacity + oldAlpha * (1 - opacity)
    const channels = rgb(color)
    for (let channel = 0; channel < 3; channel++) {
      this.data[i + channel] = (channels[channel] * opacity + this.data[i + channel] * oldAlpha * (1 - opacity)) / alpha
    }
    this.data[i + 3] = Math.round(alpha * 255)
  }

  rect(x, y, width, height, color, opacity) {
    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) this.pixel(x + column, y + row, color, opacity)
    }
  }

  ellipse(x, y, rx, ry, color, opacity) {
    for (let dy = -ry; dy <= ry; dy++) {
      const width = Math.floor(rx * Math.sqrt(1 - (dy / ry) ** 2))
      this.rect(x - width, y + dy, width * 2 + 1, 1, color, opacity)
    }
  }

  poly(points, color, opacity) {
    const min = Math.floor(Math.min(...points.map((point) => point[1])))
    const max = Math.ceil(Math.max(...points.map((point) => point[1])))
    for (let y = min; y < max; y++) {
      const edges = []
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i]
        const [bx, by] = points[(i + 1) % points.length]
        if ((ay > y + .5) !== (by > y + .5)) edges.push(ax + (bx - ax) * (y + .5 - ay) / (by - ay))
      }
      edges.sort((a, b) => a - b)
      for (let i = 0; i < edges.length; i += 2) {
        const start = Math.ceil(edges[i])
        this.rect(start, y, Math.floor(edges[i + 1]) - start + 1, 1, color, opacity)
      }
    }
  }

  line(ax, ay, bx, by, color, width = 1, opacity) {
    const steps = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))) || 1
    for (let i = 0; i <= steps; i++) this.rect(ax + (bx - ax) * i / steps, ay + (by - ay) * i / steps, width, width, color, opacity)
  }

  sparkle(x, y, size, color) {
    this.line(x - size, y, x + size, y, color, 1, .65)
    this.line(x, y - size, x, y + size, color, 1, .65)
    this.pixel(x, y, 'fff4bb')
  }
}

function chunk(type, data) {
  const payload = Buffer.concat([Buffer.from(type), data])
  let checksum = 0xffffffff
  for (const byte of payload) {
    checksum ^= byte
    for (let bit = 0; bit < 8; bit++) checksum = (checksum >>> 1) ^ (checksum & 1 ? 0xedb88320 : 0)
  }
  const header = Buffer.alloc(4)
  header.writeUInt32BE(data.length)
  const footer = Buffer.alloc(4)
  footer.writeUInt32BE((checksum ^ 0xffffffff) >>> 0)
  return Buffer.concat([header, payload, footer])
}

function save(name, image) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(image.width)
  header.writeUInt32BE(image.height, 4)
  header[8] = 8
  header[9] = 6
  const stride = image.width * 4
  const scanlines = Buffer.alloc((stride + 1) * image.height)
  for (let y = 0; y < image.height; y++) image.data.copy(scanlines, (stride + 1) * y + 1, stride * y, stride * (y + 1))
  const path = fileURLToPath(new URL(`../../public/assets/${name}.png`, import.meta.url))
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('IDAT', deflateSync(scanlines, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]))
}

const armorSlots = { head: drawHead, chest: drawChest, wrists: drawWrists, feet: drawFeet }
const epicArmor = ['bulwark', 'dawnprayer', 'prismfire', 'furnacebreak']
const legendaryArmor = ['deepanchor', 'windrunner', 'tidechant', 'beacon']

function drawArmor(sets = Object.keys(armorPalettes), slots = Object.keys(armorSlots)) {
  for (const id of sets) {
    for (const slot of slots) {
      const icon = new Pixels(32, 32)
      armorSlots[slot](icon, id, armorPalettes[id])
      save(`equipment/${id}-${slot}`, upscale(icon, 2))
    }
  }
}

function drawEquipment() {
  drawEmptySlots({ Pixels, save, upscale })
  drawArmor()
  drawAccessoryArt({ Pixels, save, upscale })
  drawHardCharms({ Pixels, save, upscale })
  drawWeaponArt({ Pixels, save, upscale })
}

if (process.argv.includes('--equipment')) {
  drawEquipment()
  process.exit(0)
}

if (process.argv.includes('--empty-slots')) {
  drawEmptySlots({ Pixels, save, upscale })
  process.exit(0)
}

if (process.argv.includes('--weapons')) {
  drawWeaponArt({ Pixels, save, upscale })
  process.exit(0)
}

if (process.argv.includes('--railway')) {
  drawRailwayAssets({ Pixels, save, random, mix })
  drawAccessoryArt({ Pixels, save, upscale, railwayOnly: true })
  process.exit(0)
}

if (process.argv.includes('--harbor')) {
  drawHarborAssets({ Pixels, save, random, mix })
  process.exit(0)
}

if (process.argv.includes('--hard-charms')) {
  drawHardCharms({ Pixels, save, upscale })
  process.exit(0)
}

if (process.argv.includes('--accessories')) {
  drawAccessoryArt({ Pixels, save, upscale })
  process.exit(0)
}

const slot = Object.keys(armorSlots).find(name => process.argv.includes(`--armor-${name}`))
if (slot || process.argv.includes('--armor')) {
  drawArmor(undefined, slot ? [slot] : undefined)
  process.exit(0)
}

if (process.argv.includes('--epic-armor') || process.argv.includes('--legendary-armor')) {
  drawArmor(process.argv.includes('--epic-armor') ? epicArmor : legendaryArmor)
  process.exit(0)
}

function pine(scene, x, ground, size, color, rng) {
  const top = ground - size
  const width = size / 8
  scene.line(x, top + 9, x - 2, ground, color, Math.max(1, size / 33))
  for (let tier = 0; tier < 8; tier++) {
    const y = top + size * tier * .11
    const spread = width * (.16 + tier * .14)
    const offset = (rng() - .5) * spread * .35
    scene.poly([[x + offset, y], [x - spread, y + size * .19], [x - spread * .38, y + size * .17],
      [x - spread * .44, y + size * .22], [x + spread * .57, y + size * .20],
      [x + spread, y + size * .225], [x + spread * .62, y + size * .12]], color)
  }
}

function stone(scene, x, y, width, height, shades, rng) {
  scene.poly([[x, y + height], [x + 3, y + height * .28], [x + width * .35, y], [x + width * .82, y + 1],
    [x + width, y + height * .48], [x + width - 1, y + height]], shades[0])
  scene.poly([[x + 3, y + height * .28], [x + width * .35, y], [x + width * .82, y + 1],
    [x + width * .7, y + height * .35], [x + width * .64, y + height * .56], [x + 2, y + height * .55]], shades[1])
  for (let i = 0; i < width; i++) {
    const dx = Math.floor(rng() * width * .66 + width * .15)
    const dy = Math.floor(rng() * height * .44 + height * .25)
    scene.rect(x + dx, y + dy, 1 + Math.floor(rng() * 3), 1, shades[2], .58)
  }
}

function portal(scene, x, y, rng, arcane) {
  const dark = arcane ? '202d37' : '253b38'
  const mid = arcane ? '455663' : '465b48'
  const light = arcane ? '6f8988' : '798b63'
  const rim = arcane ? '8de1e2' : 'ffcd76'
  const glow = arcane ? '59b6c9' : 'e09145'
  const deep = arcane ? '144058' : '573822'
  const radius = 32
  const spring = y - 43
  scene.ellipse(x, y + 4, 55, 12, '0b1715', .63)
  for (let row = spring - radius - 3; row <= y; row++) {
    const heightRatio = Math.abs(Math.min(0, row - spring)) / (radius + 3)
    const half = Math.ceil((radius + 3) * Math.sqrt(1 - heightRatio ** 2))
    for (let dx = -half; dx <= half; dx++) {
      const shift = .17 * Math.sin(row * .51 + dx * .19) + .13 * Math.cos(dx * .34 - row * .2)
      const strength = Math.max(0, .19 + .36 * ((row - spring + radius) / 77) + shift + rng() * .08)
      scene.pixel(x + dx, row, mix(deep, glow, Math.round(strength * 10) / 10))
    }
  }
  const eyeY = y - 38
  scene.poly([[x, eyeY - 20], [x + 14, eyeY], [x, eyeY + 18], [x - 14, eyeY]], glow, .45)
  for (const quarter of [-1, 1]) {
    scene.line(x, eyeY - 18, x + quarter * 12, eyeY, rim, 1, .66)
    scene.line(x + quarter * 12, eyeY, x, eyeY + 16, rim, 1, .66)
    scene.line(x, eyeY - 10, x + quarter * 6, eyeY, rim)
    scene.line(x + quarter * 6, eyeY, x, eyeY + 9, rim)
  }
  scene.sparkle(x, eyeY, 5, rim)
  for (let i = 0; i < 145; i++) {
    const dx = (rng() - .5) * 63
    const dy = rng() * 71
    if (dy < 44 || dx * dx + (dy - 44) ** 2 < 900) scene.pixel(x + dx, y - dy, rim, .15 + rng() * .6)
  }
  const point = (r, a) => [x + Math.cos(a) * r, spring + Math.sin(a) * r]
  for (let i = 0; i < 13; i++) {
    const from = Math.PI + i * Math.PI / 13
    const to = Math.PI + (i + .94) * Math.PI / 13
    const outer = radius + 12 + Math.floor(rng() * 4)
    const wedge = [point(radius, from), point(outer, from), point(outer, to), point(radius, to)]
    scene.poly(wedge, dark)
    scene.poly([point(radius + 4, from + .027), point(outer - 1, from + .025),
      point(outer - 2, to - .021), point(radius + 4, to - .015)], mix(mid, light, rng() * .51))
    scene.line(...point(outer - 2, from + .02), ...point(outer - 2, to - .045), light, 1, .76)
    scene.line(...point(radius + 1, from), ...point(radius + 1, to), rim, 1, .8)
    scene.pixel(...point(radius + 7, (from + to) / 2), light)
  }
  for (const sign of [-1, 1]) {
    const left = x + sign * 39 - 7
    scene.rect(left, spring - 2, 15, 45, dark)
    for (let i = 0; i < 5; i++) {
      const row = spring + i * 9
      scene.rect(left + 2, row, 11, 7, mix(mid, light, rng() * .36))
      scene.rect(left + 3, row, 7, 1, light, .7)
      scene.rect(left + (sign > 0 ? 2 : 12), row + 1, 1, 6, rim, .51)
      scene.rect(left + 4 + Math.floor(rng() * 5), row + 3, 3, 1, dark, .65)
    }
    scene.rect(left - 4, y - 4, 22, 4, mid)
    scene.rect(left - 6, y, 26, 3, dark)
    for (let i = 0; i < 10; i++) {
      const cy = spring - 16 + i * 5
      scene.rect(left + 2 + (i * sign % 4), cy, 3 + (i % 3), 2, '536b37')
      scene.rect(left + 2 + (i * sign % 4), cy, 2, 1, '819452')
    }
  }
  scene.poly([[x - 54, y + 3], [x + 53, y + 3], [x + 60, y + 11], [x - 61, y + 11]], dark)
  scene.line(x - 53, y + 3, x + 52, y + 3, light)
  scene.line(x - 47, y + 2, x + 46, y + 2, rim, 1, .47)
  scene.line(x - 61, y + 11, x + 60, y + 11, mid)
  scene.poly([[x - 7, spring - 45], [x + 6, spring - 45], [x + 5, spring - 35], [x, spring - 31], [x - 5, spring - 34]], mid)
  scene.sparkle(x, spring - 39, 3, rim)
}

function landscape(arcane) {
  const rng = random(arcane ? 12454 : 30210232)
  const scene = new Pixels(484, 220)
  const x = 336
  const y = 174
  const night = arcane ? '101e29' : '111d19'
  const haze = arcane ? '52798b' : '557967'
  const sky = arcane ? '172e43' : '1b302c'
  const bayer = [0, .5, .125, .625, .75, .25, .875, .375]
  for (let dy = 0; dy < scene.height; dy++) {
    for (let dx = 0; dx < scene.width; dx++) {
      const halo = Math.max(0, 1 - Math.hypot((dx - x + 9) / 192, (dy - y + 84) / 120))
      const ridge = .11 * Math.sin(dy * .06 + dx * .012) + .06 * Math.cos(dy * .11 - dx * .015)
      const light = (Math.max(.01, halo * .82 + ridge * halo) + .07 * rng()) * 12
      const weight = Math.min(1, (Math.floor(light) + Number(light % 1 > bayer[(dy % 2) * 4 + dx % 4])) / 12)
      scene.pixel(dx, dy, mix(dy < 124 ? sky : night, haze, weight))
    }
  }
  if (arcane) {
    scene.ellipse(387, 62, 24, 24, '8ec7c3', .6)
    scene.ellipse(395, 57, 21, 21, '385d72')
    for (let i = 0; i < 80; i++) scene.pixel(174 + rng() * 300, 20 + rng() * 92, 'c2e4d4', .2 + rng() * .65)
  } else {
    scene.poly([[349, 0], [382, 0], [345, 125], [252, 161]], 'a4bb80', .12)
    scene.poly([[319, 0], [333, 0], [304, 119], [267, 153]], 'afc483', .11)
  }
  for (let layer = 0; layer < 3; layer++) {
    const count = [36, 28, 20][layer]
    for (let i = 0; i < count; i++) {
      const dx = (i + rng()) * scene.width / count
      const dy = 130 + layer * 11 + rng() * 20
      const size = 34 + rng() * (42 + layer * 28)
      const color = mix(haze, night, Math.min(.98, .62 + layer * .14 + Math.abs(dx - x) / 1400))
      if (arcane && layer === 1) {
        const top = dy - size
        scene.poly([[dx - 8, dy], [dx - 6, top + 9], [dx - 4, top], [dx + 5, top + 3], [dx + 8, dy]], color)
        scene.rect(dx - 7, top + 10, 13, 2, mix(color, haze, .3))
      } else pine(scene, dx, dy, size, color, rng)
    }
    for (let i = 0; i < 33; i++) {
      const dy = 116 + 13 * layer + rng() * 22
      scene.rect(158 + rng() * 299, dy, 8 + rng() * 38, 1, haze, .13)
    }
  }
  scene.poly([[0, 159], [41, 150], [104, 144], [189, 154], [247, 151], [302, 160], [354, 151], [405, 144], [484, 142],
    [484, 220], [0, 220]], arcane ? '182831' : '1c302a')
  const path = [[320, 170], [359, 171], [357, 185], [397, 198], [423, 220], [223, 220], [249, 204], [303, 193], [329, 184]]
  scene.poly(path, arcane ? '364749' : '424836')
  for (let i = 0; i < 7200; i++) {
    const dy = 147 + rng() * 73
    const dx = rng() * scene.width
    if (dy < 163 && rng() < .8) continue
    const pathSpread = (dy - 171) * 2.1 + 15
    const onPath = dy > 169 && Math.abs(dx - x) < pathSpread
    const base = onPath ? (arcane ? '6c7970' : '817851') : (arcane ? '37595c' : '456040')
    scene.rect(dx, dy, 1 + rng() * (dy - 129) / 33, 1, base, rng() * .54)
  }
  for (let i = 0; i < 135; i++) {
    const dy = 166 + rng() * 55
    const dx = rng() * scene.width
    const spread = (dy - 168) * 2.1 + 14
    const size = Math.abs(dx - x) > spread && rng() > .76 ? 12 + rng() * 22 : 3 + rng() * 9
    stone(scene, dx, dy, size, size * (.23 + rng() * .21), arcane ? ['21313a', '475952', '5d7467'] : ['303d2f', '4c5c3d', '82915b'], rng)
  }
  for (const [dx, dy, width, height] of [[220, 166, 22, 15], [252, 157, 17, 31], [389, 164, 29, 27], [435, 168, 17, 42], [267, 184, 17, 15]]) {
    scene.rect(dx, dy - height, width, height, arcane ? '2a3c42' : '2b4137')
    for (let i = 0; i < height; i += 5) {
      scene.rect(dx + 2, dy - i - 2, width - 5 - i % 4, 1, arcane ? '4d6767' : '4f6343')
      if (i % 10 === 0) scene.pixel(dx + 3 + i % 7, dy - i - 4, '71855a')
    }
    stone(scene, dx - 3, dy - height - 4, width + 7, 5, ['1a3029', '536659', '728263'], rng)
  }
  portal(scene, x, y, rng, arcane)
  const warm = arcane ? '9ee9d8' : 'f7c56b'
  for (const [dx, dy] of [[221, 193], [276, 177], [403, 181], [448, 200]]) {
    scene.ellipse(dx, dy, 14, 5, warm, .13)
    scene.rect(dx - 3, dy - 12, 7, 12, '212e29')
    scene.rect(dx - 1, dy - 10, 3, 4, warm)
    scene.rect(dx - 2, dy - 12, 5, 1, '9d9b75')
    scene.sparkle(dx, dy - 10, 3, warm)
  }
  for (let i = 0; i < 440; i++) {
    const dx = rng() * 485
    const dy = 164 + rng() * 58
    if (Math.abs(dx - x) < (dy - 165) * 1.76 + 33) continue
    const height = (dy - 149) * .1 * rng() + 1
    const grass = arcane ? '304f4c' : '465e3a'
    scene.line(dx, dy, dx + (rng() - .5) * height, dy - height, grass)
    if (rng() < .09) scene.pixel(dx, dy - height, warm, .59)
  }
  for (const [dx, height, width, turn] of [[13, 220, 41, 1], [105, 156, 19, 1], [464, 218, 32, -1], [485, 220, 42, -1]]) {
    const base = 216
    const top = base - height
    const tree = arcane ? '0d1920' : '101d18'
    scene.poly([[dx - width * .64, base], [dx - width * .28, base - 43], [dx - width * .2, top],
      [dx + width * .48, top], [dx + width * .36, base - 86], [dx + width * .55, base - 22],
      [dx + width * 1.03, base + 2], [dx + width * .15, base - 4]], tree)
    for (let branch = 0; branch < 5; branch++) {
      const dy = top + branch * height / 7
      const end = dx + (turn * width * (2.9 - branch * .22)) + rng() * 7
      scene.poly([[dx, dy], [end, dy - height * .25], [end - turn * 11, dy - height * .15], [dx, dy + 19]], tree)
      for (let i = 0; i < 16; i++) {
        const ratio = rng()
        const leafX = dx + (end - dx) * ratio + (rng() - .5) * 28
        const leafY = dy - height * .17 * ratio - rng() * 19
        const leaves = mix(tree, night, rng())
        scene.ellipse(Math.floor(leafX), Math.floor(leafY), 6 + Math.floor(rng() * 13), 3 + Math.floor(rng() * 7), leaves)
      }
    }
    for (let i = 0; i < 85; i++) {
      const dy = top + rng() * height
      const bx = dx + (rng() - .5) * width * .6
      scene.rect(bx, dy, 1 + rng() * 3, 1 + rng() * 9, '33443b', .21)
    }
  }
  for (let i = 0; i < 65; i++) {
    const dx = 155 + rng() * 301
    const dy = 38 + rng() * 169
    if (i % 11 === 0) scene.sparkle(Math.floor(dx), Math.floor(dy), 1, warm)
    else scene.pixel(dx, dy, warm, .21 + rng() * .58)
  }
  return scene
}

drawCharacterSprites({ Pixels, save })
if (process.argv.includes('--characters')) process.exit(0)

save('backgrounds/forest', landscape(false))
save('backgrounds/ruins', landscape(true))

const outline = '171c21'

const slime = new Pixels(16, 16)
slime.poly([[1, 12], [3, 8], [5, 5], [10, 5], [12, 7], [15, 12], [14, 14], [2, 14]], '1b2930')
slime.poly([[2, 12], [5, 7], [9, 6], [12, 8], [14, 12], [13, 13], [3, 13]], '618688')
slime.poly([[4, 11], [5, 8], [9, 7], [12, 9], [12, 11]], '77aaa0')
slime.rect(5, 10, 2, 2, outline)
slime.rect(9, 10, 2, 2, outline)
slime.rect(6, 8, 3, 1, 'b7d6af')
save('enemies/slime', slime)

const raider = new Pixels(16, 16)
raider.poly([[1, 4], [5, 4], [6, 2], [11, 2], [13, 4], [15, 4], [13, 8], [11, 9], [12, 12], [11, 15], [8, 15], [7, 14], [5, 15], [3, 15], [3, 12], [4, 9], [2, 7]], outline)
raider.poly([[2, 5], [5, 5], [6, 3], [11, 3], [12, 5], [14, 5], [12, 7], [11, 9], [5, 9], [4, 7], [3, 7]], '819060')
raider.rect(6, 4, 5, 1, 'b0ad77')
raider.rect(5, 6, 2, 1, outline)
raider.rect(9, 6, 2, 1, outline)
raider.rect(5, 10, 6, 4, '8c5149')
raider.rect(6, 10, 2, 2, 'c68570')
raider.line(11, 12, 14, 8, 'a98c6e', 2)
raider.pixel(5, 14, '6f7254')
raider.pixel(9, 14, '6f7254')
save('enemies/raider', raider)

const mossGuard = new Pixels(16, 16)
mossGuard.poly([[5, 3], [7, 1], [11, 1], [14, 3], [15, 7], [14, 10], [15, 13], [14, 15],
  [10, 15], [9, 13], [8, 15], [4, 15], [3, 12], [3, 7]], outline)
mossGuard.poly([[6, 7], [12, 7], [14, 9], [13, 13], [14, 14], [11, 14], [10, 12], [6, 14], [4, 12]], '465b50')
mossGuard.poly([[6, 4], [8, 2], [11, 2], [13, 4], [13, 7], [11, 8], [6, 7]], '809181')
mossGuard.rect(7, 3, 3, 1, 'adb385')
mossGuard.rect(7, 5, 5, 1, outline)
mossGuard.pixel(8, 5, 'f0be76')
mossGuard.pixel(11, 5, 'f0be76')
mossGuard.line(12, 8, 12, 10, '7c8e72')
mossGuard.poly([[1, 7], [4, 5], [8, 6], [9, 9], [8, 12], [5, 15], [2, 13], [1, 10]], outline)
mossGuard.poly([[2, 7], [4, 6], [7, 7], [8, 9], [7, 12], [5, 14], [3, 12], [2, 10]], '8b9979')
mossGuard.poly([[3, 8], [5, 7], [7, 8], [7, 11], [5, 13], [3, 11]], '546858')
mossGuard.rect(3, 7, 3, 1, 'b5c077')
mossGuard.pixel(4, 8, '98a965')
mossGuard.rect(4, 9, 2, 2, '758b58')
mossGuard.pixel(4, 9, 'c6c48a')
save('enemies/moss-guard', mossGuard)

const thornArcher = new Pixels(16, 16)
thornArcher.poly([[5, 6], [6, 3], [8, 1], [10, 2], [12, 2], [13, 4], [15, 5], [14, 7],
  [12, 9], [13, 11], [14, 14], [12, 15], [10, 15], [9, 13], [7, 15], [5, 15], [5, 12], [3, 11]], outline)
thornArcher.poly([[6, 6], [7, 4], [8, 3], [10, 3], [12, 4], [13, 6], [11, 8], [7, 8]], 'a85c42')
thornArcher.line(6, 5, 8, 3, 'e4a46d')
thornArcher.pixel(12, 5, 'd08753')
thornArcher.rect(6, 6, 5, 1, '613e3d')
thornArcher.pixel(7, 6, 'ffd698')
thornArcher.rect(7, 8, 4, 1, 'b57350')
thornArcher.poly([[8, 9], [11, 8], [12, 11], [13, 14], [11, 14], [9, 12], [7, 14], [6, 12]], '758952')
thornArcher.line(11, 9, 12, 12, 'a6a96b')
thornArcher.rect(4, 9, 4, 2, '9b6748')
thornArcher.poly([[1, 5], [4, 7], [6, 8], [6, 11], [4, 12], [3, 13], [2, 14], [1, 13], [2, 10], [2, 8]], outline)
thornArcher.line(2, 6, 3, 8, 'a17a49')
thornArcher.line(3, 8, 5, 9, 'd9a76a')
thornArcher.line(5, 9, 3, 12, 'a77c4e')
thornArcher.pixel(2, 13, 'd1a665')
thornArcher.line(2, 8, 2, 11, 'd1d29c')
thornArcher.pixel(4, 10, 'efd397')
save('enemies/thorn-archer', thornArcher)

const sporeTender = new Pixels(16, 16)
sporeTender.poly([[1, 6], [3, 3], [6, 1], [10, 1], [13, 3], [14, 5], [15, 8], [13, 10], [11, 10],
  [12, 13], [11, 15], [5, 15], [4, 13], [5, 10], [2, 10], [1, 8]], outline)
sporeTender.poly([[2, 7], [4, 4], [6, 2], [10, 2], [13, 5], [14, 8], [12, 9], [4, 9]], 'a05970')
sporeTender.poly([[4, 5], [6, 3], [10, 3], [12, 5], [12, 7], [8, 7], [5, 8], [3, 7]], 'cf7d7d')
sporeTender.rect(5, 4, 2, 2, 'f6cba3')
sporeTender.pixel(10, 3, 'ffeece')
sporeTender.rect(10, 6, 2, 1, 'f6cba3')
sporeTender.pixel(4, 7, 'e5af91')
sporeTender.poly([[6, 8], [10, 8], [11, 13], [10, 14], [6, 14], [5, 13]], 'd8bc92')
sporeTender.rect(6, 9, 4, 1, 'b38a7a')
sporeTender.pixel(6, 11, '49343b')
sporeTender.pixel(9, 11, '49343b')
sporeTender.rect(7, 13, 3, 1, 'a98975')
sporeTender.poly([[11, 10], [14, 10], [14, 12], [15, 13], [14, 15], [11, 15], [10, 13]], outline)
sporeTender.rect(12, 10, 2, 1, 'd1a883')
sporeTender.rect(12, 11, 2, 1, '73aa8a')
sporeTender.rect(11, 12, 3, 2, '68bf98')
sporeTender.pixel(12, 12, 'd1f4c8')
save('enemies/spore-tender', sporeTender)

const mistCaster = new Pixels(16, 16)
mistCaster.poly([[6, 5], [9, 1], [11, 2], [12, 4], [13, 7], [12, 9], [14, 12], [15, 14],
  [12, 15], [6, 15], [3, 14], [6, 10], [5, 8]], outline)
mistCaster.poly([[7, 6], [9, 3], [11, 4], [12, 7], [10, 9], [7, 9]], '576b86')
mistCaster.line(7, 6, 9, 3, '8aa1b3')
mistCaster.rect(7, 7, 4, 1, '26374a')
mistCaster.pixel(8, 7, 'b6ede7')
mistCaster.pixel(10, 7, '84cfd4')
mistCaster.poly([[8, 9], [11, 9], [13, 12], [14, 14], [5, 14], [7, 12]], '52628a')
mistCaster.poly([[8, 10], [10, 10], [11, 14], [7, 14]], '34476b')
mistCaster.line(10, 10, 12, 13, '778eac')
mistCaster.rect(7, 9, 4, 1, '5aaaae')
mistCaster.line(4, 9, 7, 11, '5e7990', 2)
mistCaster.poly([[1, 5], [3, 4], [5, 5], [6, 7], [5, 9], [3, 10], [1, 9], [0, 7]], outline)
mistCaster.poly([[2, 6], [3, 5], [5, 6], [5, 8], [3, 9], [1, 8]], '57acb6')
mistCaster.rect(2, 6, 2, 2, 'a3e1df')
mistCaster.pixel(3, 6, 'effad9')
mistCaster.pixel(1, 3, '86c1ce')
save('enemies/mist-caster', mistCaster)

function construct(size, boss) {
  const s = new Pixels(size, size)
  const rng = random(boss ? 249 : 42)
  const scale = size / 48
  const poly = (points, color) => s.poly(points.map(([x, y]) => [Math.round(x * scale), Math.ceil(y * scale)]), color)
  const box = (x, y, w, h, color, opacity) => s.rect(x * scale, y * scale, Math.ceil(w * scale), Math.ceil(h * scale), color, opacity)
  const shadow = boss ? '263342' : '303a2e'
  const middle = boss ? '4a5962' : '535f44'
  const stone = boss ? '6d7975' : '77825a'
  const glint = boss ? 'aac5ad' : 'a4a975'
  const light = boss ? '85e7dc' : 'f3b576'
  poly([[3, 36], [1, 29], [1, 16], [6, 12], [14, 12], [15, 8], [21, 5], [29, 5], [34, 10], [35, 13], [41, 12], [47, 16], [47, 32], [43, 39], [38, 37], [38, 45], [28, 46], [23, 42], [19, 46], [8, 46], [8, 38]], outline)
  poly([[10, 16], [16, 11], [33, 11], [39, 18], [37, 33], [31, 38], [33, 42], [30, 44], [26, 44], [23, 39], [20, 43], [18, 45], [10, 45], [10, 37], [14, 32]], shadow)
  poly([[14, 19], [21, 15], [31, 15], [36, 20], [34, 27], [29, 32], [21, 32], [15, 29]], middle)
  poly([[4, 16], [7, 13], [13, 13], [16, 19], [12, 25], [12, 32], [8, 36], [4, 34], [3, 28]], middle)
  poly([[35, 17], [42, 14], [45, 18], [45, 28], [43, 36], [39, 35], [38, 29], [37, 24]], middle)
  poly([[4, 17], [7, 14], [11, 14], [14, 18], [11, 20], [5, 22]], stone)
  poly([[38, 17], [42, 15], [44, 17], [44, 20], [40, 21]], stone)
  poly([[16, 10], [21, 6], [29, 6], [33, 10], [32, 17], [28, 19], [21, 19], [16, 16]], middle)
  poly([[17, 10], [21, 7], [28, 7], [31, 10], [28, 12], [21, 12], [17, 13]], stone)
  box(18, 13, 12, 2, outline)
  box(19, 13, 3, 1, light)
  box(26, 13, 3, 1, light)
  box(21, 17, 7, 1, glint, .8)
  box(12, 39, 6, 1, stone)
  box(28, 37, 5, 1, stone)
  const facets = [[4, 15, 7, 19], [39, 16, 5, 17], [17, 9, 13, 7], [15, 21, 19, 7], [11, 41, 6, 2]]
  for (const [x, y, width, height] of facets) {
    for (let i = 0; i < 15; i++) box(x + rng() * width, y + rng() * height, 1 + rng() * 2, 1, i % 3 ? glint : shadow, .63)
  }
  poly([[24, 20], [30, 25], [24, 31], [19, 25]], shadow)
  poly([[24, 21], [28, 25], [24, 29], [20, 25]], light)
  poly([[24, 23], [26, 25], [24, 27], [22, 25]], 'eff6c0')
  if (boss) {
    s.line(9, 23, 7, 28, light, 1, .7)
    s.line(41, 24, 43, 26, light, 1, .7)
    s.line(43, 26, 41, 30, light, 1, .7)
    s.line(14, 18, 17, 21, stone, 1, .9)
    s.line(32, 35, 29, 37, stone, 1, .9)
    s.sparkle(25, 2, 2, light)
    s.pixel(16, 4, light)
    s.pixel(33, 4, light)
  }
  return s
}

save('enemies/brute', construct(32, false))
save('bosses/guardian', construct(48, true))

function upscale(source, factor) {
  const s = new Pixels(source.width * factor, source.height * factor)
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const i = (y * source.width + x) * 4
      const alpha = source.data[i + 3] / 255
      if (alpha > 0) s.rect(x * factor, y * factor, factor, factor, [...source.data.subarray(i, i + 3)], alpha)
    }
  }
  return s
}

drawArchiveAssets({ Pixels, save, random, mix })
drawCrystalAssets({ Pixels, save, random, mix })
drawRailwayAssets({ Pixels, save, random, mix })
drawHarborAssets({ Pixels, save, random, mix })

drawEquipment()

const sigils = {
  attack: { color: 'e5b181', points: [[2, 5, 2, 12], [3, 10, 12, 2], [4, 13, 13, 3], [4, 8, 8, 12]] },
  heal: { color: 'add785', points: [[7, 3, 7, 12], [8, 3, 8, 12], [3, 7, 12, 7], [3, 8, 12, 8]] },
  shield: { color: '95bfde', points: [[3, 4, 12, 4], [3, 4, 4, 10], [12, 4, 11, 10], [4, 10, 8, 13], [11, 10, 8, 13], [8, 5, 8, 11]] },
  buff: { color: 'f1cc76', points: [[3, 9, 8, 3], [8, 3, 12, 9], [8, 3, 8, 13]] },
  debuff: { color: 'd895bd', points: [[3, 7, 8, 13], [8, 13, 12, 7], [8, 13, 8, 3]] },
  magic: { color: 'cab3ea', points: [[8, 2, 12, 8], [12, 8, 8, 13], [8, 13, 3, 8], [3, 8, 8, 2], [8, 6, 8, 10]] },
}
for (const [id, { color, points }] of Object.entries(sigils)) {
  const icon = new Pixels(16, 16)
  icon.poly([[2, 3], [4, 1], [12, 1], [14, 3], [14, 12], [12, 14], [4, 14], [2, 12]], '202a2b', .92)
  for (const [ax, ay, bx, by] of points) icon.line(ax, ay, bx, by, color)
  save(`skills/${id}`, icon)
  save(`status/${id}`, icon)
}

const ground = new Pixels(16, 16)
const texture = random(63)
ground.rect(0, 0, 16, 16, '273831')
for (let i = 0; i < 75; i++) ground.rect(texture() * 16, texture() * 16, 1 + texture() * 2, 1, i % 3 ? '526247' : '132a28', .34)
save('tiles/ground', ground)

const favicon = new Pixels(32, 32)
favicon.poly([[16, 0], [32, 16], [16, 32], [0, 16]], '171e1c')
for (const [radius, color] of [[14, 'aa8b52'], [10, 'd6b474'], [5, 'ead2a0']]) {
  favicon.line(16, 16 - radius, 16 + radius, 16, color)
  favicon.line(16 + radius, 16, 16, 16 + radius, color)
  favicon.line(16, 16 + radius, 16 - radius, 16, color)
  favicon.line(16 - radius, 16, 16, 16 - radius, color)
}
favicon.sparkle(16, 16, 3, 'ead2a0')
save('favicon', favicon)
