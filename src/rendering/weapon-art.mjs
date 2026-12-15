import { contour, paths } from './equipment-pixels.mjs'

// A small palette for each school. The blade, handle and accents are kept
// in separate value ranges so they still read at 24–32 CSS pixels.
const ink = '18162d', white = 'fffde6', pale = 'ffe39a', gold = 'ffa53a', bronze = 'b35829'
const wood = 'a44c2c', bark = '54243b', honey = 'ea8c42', linen = 'f5d997'
const moss = '18443e', leaf = '4ba543', lime = 'c1f251', sea = '0a818d', foam = '67fff4'
const blue = '245397', iron = '3a3859', edge = '6691bc', steel = 'add8e7'

function jewel(p, x, y, dark, light) {
  p.ellipse(x,y,3,3,ink)
  p.ellipse(x,y,2,2,dark)
  p.rect(x-1,y-1,2,2,light)
  p.pixel(x-1,y-1,white)
  p.pixel(x+1,y,light)
}

function sword({ p, shape: f, line: l, tier }) {
  const field = tier === 'field'
  const rare = tier === 'standard'
  const mid = field ? '508589' : rare ? '3f82c4' : '7184a1'
  const light = field ? 'b6e2ba' : rare ? '97eeff' : 'c9d6df'
  if (field) {
    f(iron, 8,17, 19,6, 29,2, 27,10, 17,20, 12,22)
    f(mid, 11,18, 19,6, 29,2, 25,11, 16,20)
    f(light,9,17, 19,6, 29,2, 12,19)
    l(white,10,16, 19,7, 26,4)
    l(moss,15,18, 23,10, 24,7, 16,15)
    l(lime,16,18, 20,14)
  } else if (rare) {
    f(blue, 9,15, 14,10, 17,10, 23,4, 29,2, 28,8, 22,14, 22,17, 16,23)
    f(mid, 12,17, 29,2, 27,8, 17,18, 16,21)
    f(light, 10,15, 14,11, 17,10, 23,4, 29,2, 13,18)
    l(white,11,14, 14,11, 17,11, 23,5, 28,3)
    l(steel,17,21, 21,17, 21,14, 27,8)
    l(blue,13,17, 18,12, 19,13, 14,18)
    l(foam,14,17, 19,12)
    l(white,20,9, 22,9)
  } else {
    f(iron, 9,17, 22,4, 29,2, 27,9, 14,22)
    f(mid, 11,18, 28,3, 26,9, 14,21)
    f(light,9,17, 22,4, 29,2, 12,19)
    l(white,10,16, 21,5, 26,3)
    l(light,15,20, 25,10)
    l(iron,13,18, 18,13)
  }
  f(rare ? blue : field ? moss : bark, 2,26, 10,18, 14,21, 5,29)
  l(rare ? edge : field ? leaf : honey, 3,26, 10,19)
  for (const i of [5,8]) l(ink,i,29-i, i+2,31-i)
  f(rare || field ? bronze : iron, 2,25, 6,26, 7,29, 3,29)
  l(rare || field ? pale : steel,2,25, 5,26, 6,28)
  if (rare) {
    f(bronze, 4,14, 9,14, 13,17, 16,20, 18,20, 18,27, 16,26, 14,22, 10,20, 8,17)
    f(gold, 4,14, 8,14, 13,17, 10,19, 9,16)
    l(pale,4,14, 8,14, 11,16)
    l(pale,15,20, 17,22, 17,25)
    jewel(p,12,19,blue,foam)
  } else if (field) {
    f(bronze, 5,15, 11,14, 13,18, 17,19, 16,25, 14,25, 10,21, 6,18)
    f(gold, 6,15, 10,15, 12,18, 10,20, 6,17)
    l(pale,6,16, 9,15, 11,17)
    l(gold,13,21, 16,20, 15,24)
    jewel(p,11,20,leaf,lime)
  } else {
    f(bronze, 6,15, 9,15, 16,22, 16,25, 6,17)
    l(linen,6,15, 9,15, 16,22)
    l(gold,8,17, 15,24)
    l(iron,10,19, 12,21)
    p.pixel(11,19,steel)
  }
}

function polearm({ p, shape: f, line: l, tier }) {
  const rare = tier === 'standard'
  const field = tier === 'field'
  if (field) {
    f(moss, 19,13, 18,19, 21,23, 19,29, 23,26, 24,22, 21,15)
    f(leaf,19,14, 20,19, 23,22, 21,27, 24,23, 21,16)
    l(lime,20,15, 23,20)
  }
  f(rare ? iron : bark, 2,26, 22,6, 25,9, 5,29, 2,28)
  l(rare ? blue : wood,4,26, 21,9)
  l(rare ? edge : honey,3,26, 22,7)
  l(rare ? steel : linen,5,24, 9,20)
  l(rare ? gold : edge,2,26, 5,29)
  l(white,2,26, 3,27)
  if (rare || field) {
    f(rare ? sea : moss, 7,21, 13,15, 16,18, 10,24)
    for (const i of [8,11,14]) l(rare ? foam : lime, i,29-i, i+2,31-i)
  }
  if (rare) {
    f(blue, 8,6, 12,3, 17,3, 23,7, 26,15, 29,12, 29,17, 25,20, 19,18, 15,12, 10,11, 12,8)
    f(edge,9,6, 13,3, 17,3, 22,7, 19,10, 15,6)
    l(white,9,6, 13,4, 17,4, 20,6)
    l(steel,21,17, 25,18, 29,15)
    l(foam,12,10, 16,8, 18,10)
    f(ink, 15,15, 21,6, 29,2, 26,11, 17,17)
    f(edge,17,14, 22,6, 29,2, 25,11)
    f(steel,17,14, 22,6, 29,2, 22,10)
    l(white,20,9, 23,6, 28,3)
    l(pale,14,12, 19,17)
    jewel(p,17,14,sea,foam)
  } else if (field) {
    f(moss, 15,13, 18,6, 23,3, 29,2, 28,9, 25,13, 18,16)
    f('6bb995',17,13, 20,6, 24,4, 29,2, 26,10, 20,14)
    f('c5eece',16,13, 19,6, 23,4, 29,2)
    l(white,18,9, 21,5, 26,3)
    l(moss,18,13, 25,6)
    l(lime,20,13, 23,11)
    l(gold,14,13, 18,17)
    l(pale,15,12, 17,14)
    l(bronze,14,14, 17,17)
  } else {
    f(iron, 16,12, 20,5, 29,2, 26,11, 19,15)
    f(edge,16,12, 22,6, 28,3, 26,10, 20,14)
    f(steel,16,12, 20,5, 29,2, 17,14)
    l(white,18,9, 21,5, 26,3)
    l(iron,19,12, 24,7)
    l(bronze,14,13, 18,17)
    l(linen,15,12, 19,16)
    l(wood,16,11, 20,15)
  }
}

function bow({ p, shape: f, line: l, tier }) {
  const rare = tier === 'standard'
  const field = tier === 'field'
  if (rare) {
    l(foam, 23,3, 4,28)
    f(blue,21,2, 26,3, 29,9, 27,15, 23,21, 15,26, 7,29, 3,28, 5,26, 11,24, 19,19, 23,12, 24,7)
    l(edge, 22,3, 26,6, 26,11, 22,19, 16,24, 5,28)
    l(white,22,2, 26,4, 28,8, 26,12)
    l(steel,4,28, 10,26, 17,22)
    f(gold,20,10, 20,5, 23,8, 26,6, 25,13, 24,15)
    l(pale,20,6, 21,10, 24,13)
    f(moss,14,22, 14,26, 10,29, 15,28, 19,25, 20,29, 21,24, 17,20)
    l(lime,11,29, 16,26, 16,22)
    l(leaf,17,22, 20,24, 20,28)
    f(ink,16,19, 22,13, 26,16, 20,23)
    l(gold,17,19, 20,22)
    l(pale,22,14, 25,17)
    l(sea,19,19, 22,16)
    l(foam,20,18, 22,20)
    jewel(p,24,12,sea,foam)
    jewel(p,15,22,sea,foam)
  } else if (field) {
    l(linen,23,3, 5,27)
    f(bark, 24,2, 19,5, 18,9, 22,13, 21,18, 17,21, 9,21, 4,25, 3,28, 8,29, 12,26, 21,24, 27,18, 27,12, 23,7, 26,3)
    l(honey,25,3, 21,6, 21,9, 25,14, 24,18, 20,22, 10,24, 5,27)
    f(moss, 18,11, 17,5, 22,9, 26,6, 25,12, 27,14, 22,14)
    f(leaf,17,6, 22,10, 25,7, 24,14)
    l(lime,18,7, 22,11, 24,13)
    f(moss,8,18, 14,21, 20,20, 17,25, 10,27, 13,24)
    f(leaf,9,19, 15,21, 18,21, 13,23)
    l(lime,10,19, 14,21, 17,21)
    l(leaf,12,26, 16,24)
    l(pale, 4,25, 7,28)
    l(linen,21,5, 23,7)
    for (const [x,y] of [[23,14],[22,17],[20,20]]) l(gold,x,y, x+3,y+1)
    jewel(p,18,22,leaf,lime)
  } else {
    l(linen,18,3, 5,28)
    f(bark,18,2, 23,6, 26,11, 26,17, 23,22, 15,27, 5,29, 4,27, 13,24, 20,20, 22,15, 21,10, 16,4)
    l(wood,18,3, 23,8, 25,14, 22,20, 16,25, 7,28)
    l(honey,18,3, 22,8, 24,15, 21,20, 15,24, 5,28)
    l(linen,18,3, 21,7)
    l(linen,7,27, 14,24)
    f(iron,21,13, 26,14, 26,17, 24,21, 20,19)
    for (const [x,y] of [[21,13],[21,16],[20,19]]) l(y===16 ? edge : gold,x,y, x+4,y+1)
    l(steel,4,26, 6,29)
    l(steel,16,4, 19,2)
  }
}

function staff({ p, shape: f, line: l, tier }) {
  if (tier === 'field') {
    // The open handle and hot centre read separately on the dark loot tile.
    l(bronze,10,10, 10,6, 13,3, 18,3, 21,6, 21,10)
    l(pale,11,9, 11,6, 14,3, 17,3, 20,6)
    f(bark,5,12, 10,8, 21,8, 26,12, 24,24, 26,27, 21,29, 9,29, 5,27, 7,24)
    f(wood,7,12, 11,8, 20,8, 24,12, 19,14, 10,14)
    f(honey,7,12, 11,9, 17,9, 20,12)
    l(pale,7,12, 12,9, 16,9)
    f('dd4b1e',9,14, 21,14, 21,23, 17,26, 10,24)
    f('ff9920',10,16, 15,18, 17,14, 20,21, 17,25, 12,24)
    f('ffe044',11,21, 14,16, 16,21, 19,18, 18,23, 15,25, 12,23)
    f(white,13,22, 15,20, 17,23, 15,24)
    l(leaf,8,14, 8,23, 12,26, 19,26, 23,23, 23,14)
    l(lime,7,15, 7,22)
    l(pale,6,12, 11,14, 20,14, 25,12)
    l(gold,6,26, 11,28, 20,28, 24,26)
    l(white,9,26, 15,27)
    jewel(p,16,11,leaf,lime)
  } else if (tier === 'standard') {
    f(iron,2,26, 15,13, 20,18, 6,29, 3,29)
    l(edge,3,26, 16,13, 17,14, 4,27)
    l(white,3,26, 16,13)
    for (const x of [7,10,13]) l(x===13 ? gold : sea, x,28-x, x+3,31-x)
    p.ellipse(20,11,8,8,iron)
    p.ellipse(20,10,8,8,edge)
    p.ellipse(20,10,6,6,ink)
    l(white,13,8, 16,4, 21,2, 25,4, 27,7)
    l(steel,18,17, 23,17, 28,12)
    f(blue,19,6, 23,9, 21,15, 17,12)
    f(sea,20,6, 23,9, 20,14, 18,10)
    f(foam,20,6, 21,10, 20,13, 18,10)
    l(white,19,9, 20,7)
    f(gold, 13,11, 14,16, 20,19, 16,20, 12,17)
    l(pale,13,13, 15,17, 18,18)
    l(gold,25,5, 28,3, 27,7)
    jewel(p,5,26,blue,foam)
    p.sparkle(27,16,2,foam)
    p.sparkle(10,8,2,foam)
  } else {
    f(bark,3,27, 15,13, 17,5, 22,2, 27,4, 29,8, 26,12, 22,12, 18,17, 7,29, 4,29)
    f(wood,4,27, 16,13, 18,5, 23,3, 27,5, 28,8, 25,11, 21,10, 18,16, 6,28)
    l(honey,4,27, 16,13, 18,6, 22,3, 26,5)
    l(linen,5,25, 12,17)
    f(bark,19,12, 21,6, 25,5, 26,8, 24,9, 22,8)
    l(linen,17,9, 19,5, 23,3)
    l(honey,21,9, 23,6, 25,7)
    l(linen,13,14, 17,17)
    l(gold,13,16, 16,18)
    l(bark,7,21, 10,24)
    l(linen,8,20, 11,23)
    l(bronze,16,15, 21,18, 23,17)
    p.rect(22,18,2,3,honey)
    p.pixel(22,18,pale)
  }
}

// These six designs belong to the training ground. Their icon keys are
// independent of whether a battle or recruitment pool can award them.
function crimson({ p, shape: f, line: l }) {
  const ruby = 'ce1742', rose = 'ff5066'
  f('67123d',9,17, 16,10, 23,7, 29,2, 27,10, 21,16, 14,21)
  f(ruby, 10,18, 18,10, 24,8, 29,2, 26,10, 13,20)
  l('ffb2ca',10,17, 18,10, 23,8, 28,4)
  l(rose,14,17, 24,10)
  l(white,15,19, 22,15, 26,11)
  f('73183d',9,20, 5,16, 2,16, 6,12, 12,15, 14,20, 19,22, 22,21, 20,26, 15,25)
  l(rose,3,15, 6,13, 11,16, 15,22, 20,23)
  l(gold,4,27, 12,19)
  l(bronze,5,28, 13,20)
  f(ruby,2,25, 6,26, 7,29, 3,29)
  l(pale,3,25, 6,27)
  l(pale,8,19, 10,22, 15,24)
  l(gold,8,17, 12,16, 16,19)
  jewel(p,12,19,ruby,'ffabb0')
  p.sparkle(24,7,2,'ffa5ca')
}

function chime({ p, shape: f, line: l }) {
  f('981843',15,13, 11,8, 5,10, 2,8, 6,14, 12,12, 13,15, 6,17, 13,17)
  l('ff7555',3,9, 7,11, 11,9, 15,13)
  l(gold,7,16, 12,15, 16,12)
  f(iron,2,27, 16,13, 19,16, 6,29, 3,29)
  l(edge,3,26, 15,14)
  for (const k of [7,10,13]) l(gold,k,28-k, k+2,30-k)
  f(blue,13,12, 18,11, 20,5, 29,2, 26,11, 20,15, 20,19, 16,17)
  f(steel,15,13, 20,9, 21,5, 29,2, 22,10, 19,13)
  l(white,17,11, 21,5, 28,3)
  l(foam,19,14, 25,10)
  l(gold,12,10, 14,14, 19,18, 22,19)
  l(pale,13,10, 16,14, 21,17)
  l(honey,17,17, 20,22, 23,21, 26,16)
  l(pale,18,17, 21,20, 24,19)
  jewel(p,16,15,bronze,pale)
  p.sparkle(26,6,2,white)
}

function echoBow({ p, shape: f, line: l }) {
  const violet = '813cc2', amethyst = 'ef8bff'
  l('d4abf7',4,4, 9,23, 27,27)
  f(bark, 3,25, 17,11, 20,14, 7,29, 3,29)
  l(bronze,3,26, 17,12, 19,13, 5,28)
  l(gold,4,25, 14,15)
  f('36204e',3,3, 11,4, 19,8, 24,14, 28,23, 27,28, 24,21, 17,15, 9,8)
  f(violet,4,4, 11,5, 18,9, 22,13, 27,22, 25,22, 18,14, 11,7)
  l(amethyst,4,4, 10,5, 17,8, 23,14, 26,20, 27,26)
  l(pale,6,7, 11,6, 15,8, 13,10)
  l(pale,21,17, 24,17, 25,23, 23,20)
  f(iron,11,16, 21,6, 21,4, 29,2, 26,10, 23,10, 14,19)
  l(steel,12,17, 25,4, 28,3)
  l(white,22,5, 29,2)
  l(amethyst,24,9, 28,4)
  l(gold,11,14, 17,20)
  jewel(p,16,15,violet,amethyst)
  l(pale,5,24, 8,27)
}

function stardust({ p, shape: f, line: l }) {
  const purple = '5634b7', lilac = 'ca8aff'
  f('36205a',2,26, 15,13, 19,17, 6,29, 3,29)
  l(purple,4,27, 16,15)
  l(lilac,3,26, 15,14)
  for(const x of [5,10,13]) l(gold,x,28-x,x+2,30-x)
  p.ellipse(20,11,8,8,purple)
  p.ellipse(20,11,7,7,'20265e')
  f('9764db',13,7, 16,3, 20,3, 15,10, 17,16, 11,13)
  l(lilac,13,9, 15,5, 19,3)
  l('ffbfff',12,13, 16,17, 21,19, 26,16)
  f(bronze,10,5, 12,12, 17,17, 22,18, 29,13, 26,20, 20,22, 13,19, 9,13)
  l(pale,10,6, 12,13, 16,17, 21,19, 26,17, 29,13)
  l(gold,14,19, 20,21, 26,19)
  f(foam,21,4, 22,9, 28,10, 22,11, 21,16, 19,11, 15,10, 19,9)
  l(white,21,6, 21,13)
  l(white,18,10, 24,10)
  jewel(p,13,18,purple,lilac)
  p.sparkle(28,4,2,lilac)
  p.sparkle(6,14,2,pale)
}

function rampart({ p, shape: f, line: l }) {
  f('79332b',7,16, 20,3, 29,2, 28,11, 16,23)
  f(gold,9,16, 21,3, 29,2, 27,11, 16,22)
  f(blue,12,16, 24,5, 27,4, 25,10, 15,20)
  f(steel,10,15, 21,4, 28,3, 13,17)
  l(white,11,15, 21,4, 26,3)
  l(pale,16,16, 23,9, 24,10, 26,6)
  l(white,16,22, 27,11, 28,6)
  f(iron,2,26, 11,17, 14,20, 5,29)
  l(edge,3,26, 9,20)
  l(gold,5,25, 7,27)
  f(bronze,2,12, 8,14, 8,11, 16,16, 20,23, 17,23, 19,29, 13,25, 8,19, 4,17)
  l(pale,2,12, 9,15, 8,12, 15,17, 19,23)
  l(gold,5,16, 11,19, 17,27)
  f(blue,5,14, 9,16, 8,17)
  l(white,13,23, 16,25)
  jewel(p,11,20,blue,foam)
  jewel(p,4,27,bronze,pale)
  p.sparkle(24,4,2,white)
}

function holyLamp({ p, shape: f, line: l }) {
  p.ellipse(16,8,6,6,bronze)
  p.ellipse(16,8,5,5,pale)
  p.ellipse(16,8,4,4,ink)
  f(bronze,5,14, 14,8, 16,4, 18,8, 27,14, 23,23, 16,29, 9,23)
  f(gold,6,14, 14,9, 16,5, 18,9, 26,14, 22,23, 16,28, 10,23)
  f(sea,10,14, 16,9, 22,14, 21,21, 16,25, 11,21)
  f(foam,11,15, 16,11, 21,15, 19,21, 16,23, 13,21)
  f(white,16,11, 17,16, 21,17, 17,18, 16,23, 15,18, 11,17, 15,16)
  for (const sign of [-1,1]) {
    const x = n=>16+sign*n
    f(honey, x(7),14, x(13),9, x(12),16, x(9),19, x(12),19, x(7),24)
    f(white, x(7),15, x(13),9, x(11),15, x(8),18)
    l(pale,x(6),21, x(11),18, x(8),22, x(5),24)
    l(pale,x(1),8, x(7),12, x(9),13)
    l(white,x(1),27, x(5),24)
  }
  jewel(p,16,8,bronze,pale)
  p.sparkle(6,7,2,pale)
  p.sparkle(26,25,2,white)
}

export function drawWeaponArt({ Pixels, save, upscale }) {
  const emit = (id, draw, tier) => {
    const p = new Pixels(32, 32)
    draw({ p, tier, ...paths(p) })
    contour(p, ink)
    save(`equipment/weapon-${id}`, upscale(p, 2))
  }
  const types = { sword, polearm, ranged: bow, catalyst: staff }
  for (const tier of ['training', 'field', 'standard']) {
    for (const [type, draw] of Object.entries(types)) emit(`${tier}-${type}`, draw, tier)
  }
  emit('test-crit-sword', crimson)
  emit('test-impact-polearm', chime)
  emit('test-finish-ranged', echoBow)
  emit('test-recharge-catalyst', stardust)
  emit('test-guard-sword', rampart)
  emit('test-aid-catalyst', holyLamp)
}
