import { contour, paths } from './equipment-pixels.mjs'

// A single glove or boot leaves room for the outer face of each piece.
function brushes(p, { ink, base: b, trim: t, gem: g }) {
  const { fill, line } = paths(p)
  const stone = (x, y, r = 3, shades = g) => {
    fill(ink, x, y-r-1, x+r+1, y, x, y+r+2, x-r-1, y)
    fill(shades[0], x, y-r, x+r, y, x, y+r+1, x-r, y)
    fill(shades[1], x, y-r, x+r, y, x, y+r-1, x-r, y)
    fill(shades[2], x, y-r, x+1, y, x, y+r-1, x-r, y)
    line(shades[3], x-r+1,y, x,y-r+1)
    p.pixel(x, y-r+1, shades[4])
    line(shades[2], x, y+r-1, x+r-1, y)
  }
  const rivet = (x, y, m = t) => {
    p.rect(x-1, y-1, 3, 3, m[0])
    p.rect(x-1, y-1, 2, 2, m[3])
    p.pixel(x-1, y-1, m[5])
  }
  const star = (x, y, r = 3, c = t) => {
    fill(c[2], x, y-r-1, x+1, y-1, x+r+1, y, x+1, y+1, x, y+r+2, x-1, y+1, x-r-1, y, x-1,y-1)
    p.line(x-r+1, y, x+r-1, y, c[4])
    p.line(x, y-r, x, y+r, c[4])
    p.pixel(x, y, 'fffff4')
  }
  return { ink, b, t, g, fill, line, stone, rivet, star }
}

const leather = '26162a 422033 7c3832 b86133 f2a453 ffe5a4'.split(' ')
const plates = ['vanguard', 'railsteel', 'bulwark', 'furnacebreak', 'deepanchor']
function glove(art, id) {
  const { b, t, ink, fill, line } = art
  const armored = plates.includes(id)
  const m = ['mosswalker','ember'].includes(id) ? leather : b
  // Shadow, thumb, palm and three articulated knuckles.
  fill(ink, 3,19, 7,15, 13,13, 21,20, 19,25, 14,29, 9,30, 3,26, 2,23)
  fill(m[2], 3,20, 8,15, 13,14, 18,21, 14,26, 7,27, 3,24)
  fill(m[1], 4,24, 10,22, 13,17, 20,20, 17,26, 12,29, 7,28)
  fill(m[3], 12,23, 16,21, 19,22, 17,25, 13,27)
  line(m[4], 13,24, 15,22, 17,22)
  line(ink, 12,24, 15,21, 18,21)
  for (let i = 0; i < 3; i++) {
    const x = 3 + 3*i, y = 21 + 2*i
    fill(m[1], x,y, x+3,y-3, x+5,y-2, x+1,y+3, x,y+3)
    line(ink, x+1,y+3, x+4,y)
    line(m[3], x,y+1, x+3,y-2, x+4,y-2)
    line(armored ? m[5] : m[4], x+1,y, x+2,y-1)
    if (armored) line(m[2], x,y+2, x+3,y-1)
  }
  fill(ink, 5,17, 10,13, 17,16, 20,21, 16,25, 11,21)
  fill(m[2], 6,17, 10,14, 16,16, 19,21, 16,23, 12,20)
  fill(m[3], 6,17, 10,14, 15,16, 12,20)
  line(m[4], 7,17, 9,15, 12,15)
  if (armored) line(m[5], 8,17, 9,16, 11,16)
  // Separated thumb joint below the cuff.
  fill(ink, 12,24, 16,20, 20,21, 18,25, 15,27, 12,27)
  fill(m[2], 13,24, 16,21, 19,21, 18,24, 15,26, 13,26)
  line(m[4], 13,24, 16,21, 18,21)
  if (['mosswalker','echo','beacon','windrunner'].includes(id)) line(t[3], 8,17, 11,18, 14,21)
}

export function drawWrists(p, id, colors) {
  const art = brushes(p, colors)
  const { b, t, g, ink, fill: f, line: l, stone, rivet, star } = art
  glove(art, id)
  const plated = plates.includes(id)
  // Axial facets and the far side of the opening are visible between the set-specific bands.
  f(ink, 8,15, 14,5, 19,3, 26,6, 29,11, 28,15, 20,24, 15,22, 10,18)
  f(b[1], 9,15, 15,5, 20,4, 27,9, 28,14, 20,23, 16,20)
  f(b[2], 9,15, 16,5, 21,5, 26,11, 17,21)
  f(b[3], 9,15, 16,5, 21,7, 13,18)
  f(b[4], 10,14, 17,5, 18,7, 12,15)
  l(b[3], 21,20, 26,14)
  const band = (x,y,m,thick=2) => {
    f(m[0], x,y, x+3,y-1, x+10,y+2, x+14,y+7, x+14,y+9, x+12-thick,y+10+thick, x+8-thick,y+5+thick, x-thick,y+thick+1)
    f(m[2], x,y, x+4,y, x+10,y+3, x+13,y+7, x+13,y+9, x+12-thick,y+9+thick, x+8-thick,y+5+thick, x+1-thick,y+thick)
    l(m[4], x,y, x+4,y, x+10,y+3, x+12,y+6)
    l(m[5], x+1,y, x+4,y)
    l(m[1], x+10,y+5, x+12,y+8)
    if (thick >= 2) l(m[3], x+2,y+1, x+5,y+2)
  }
  if (plated) band(15,4,b,3)
  switch (id) {
    case 'vanguard':
      band(10,12,t)
      band(14,5,t,1)
      f(b[0], 9,15, 13,8, 22,12, 16,21, 11,19)
      f(b[3], 9,15, 14,8, 20,12, 16,20, 12,18)
      f(b[4], 9,15, 14,8, 17,10, 11,17)
      l(b[5], 10,14, 14,9, 16,10)
      l(b[1], 14,18, 18,12, 19,12)
      rivet(14,14)
      rivet(24,15)
      break
    case 'ember':
      band(15,4,b,3)
      band(11,10,b,2)
      band(9,13,t,1)
      // Flyaway edges run into the three tongues on the cuff.
      f(b[1], 12,14, 14,5, 18,2, 18,8, 26,3, 25,10, 29,8, 26,16, 17,21)
      f(b[3], 12,14, 15,6, 16,11, 25,4, 20,14, 27,11, 17,20)
      f(t[2], 11,14, 17,9, 16,13, 22,9, 16,19)
      f(g[2], 13,14, 16,11, 16,15, 19,13, 16,18)
      l(g[4], 14,14, 15,16)
      l(t[4], 22,18, 25,16, 28,12)
      break
    case 'fogroot':
      for (const [x,y] of [[16,5],[12,10],[9,15]]) {
        f(b[0], x-2,y+2, x,y-3, x+8,y, x+13,y+4, x+12,y+9, x+7,y+5)
        f(b[2], x-1,y+2, x,y-2, x+8,y+1, x+12,y+5, x+12,y+8, x+6,y+4)
        l(b[4],x,y-1, x+5,y+1, x+7,y+3)
        l(b[1],x+1,y+1, x+3,y+1)
      }
      f(t[2], 9,13, 10,6, 15,10, 21,8, 17,15)
      l(t[4], 10,7, 14,12, 18,10)
      l(t[3], 19,20, 23,15, 29,14, 23,18, 21,21)
      stone(15,15,4)
      break
    case 'mosswalker':
      band(14,5,leather)
      band(9,13,leather,2)
      l(t[4],10,14, 14,15, 17,17)
      f(t[0], 8,15, 15,13, 21,7, 25,8, 17,16, 10,18)
      l(t[3],9,16, 15,14, 22,8)
      f(b[1], 10,15, 11,8, 15,4, 22,2, 20,9, 16,14)
      f(b[3], 11,14, 12,8, 16,4, 21,2, 17,10)
      l(b[5],11,13, 14,8, 18,5)
      f(b[4], 16,14, 21,11, 27,12, 21,15)
      l(t[3],19,19, 22,18, 26,14)
      rivet(13,16)
      break
    case 'morningdew':
      band(14,5,t,3)
      band(12,9,b,3)
      band(9,13,t,2)
      f(b[1], 11,15, 21,7, 25,9, 17,18)
      f(b[4], 10,15, 20,7, 24,9, 16,17)
      l(b[5],11,14, 20,7)
      f(t[2], 18,14, 19,9, 26,6, 24,12)
      l(t[4],19,12, 24,8)
      f(t[3], 17,14, 11,11, 10,6, 15,8)
      l(t[5],12,8, 15,12)
      stone(16,15,3)
      break
    case 'railsteel':
      band(14,5,t,1)
      band(9,13,t,2)
      for (const [x,y] of [[14,7],[11,11],[8,15]]) {
        f(b[0], x-1,y+1, x+3,y-1, x+9,y+1, x+11,y+6, x+7,y+7)
        f(b[2], x,y+1, x+3,y-1, x+8,y+1, x+10,y+6, x+7,y+5)
        l(b[4],x,y, x+3,y-1, x+8,y+1)
        l(b[5],x+2,y-1, x+4,y-1)
        rivet(x+5,y+2)
      }
      l(t[3], 21,19, 26,13)
      rivet(24,10)
      break
    case 'starweave':
      band(14,5,t,1)
      band(9,13,t,1)
      f(b[0], 7,13, 11,9, 22,3, 21,8, 25,11, 22,16, 14,20)
      f(b[2], 8,13, 13,9, 21,4, 20,9, 24,11, 20,16, 14,19)
      l(b[4], 8,13, 14,9, 20,5)
      l(t[2], 11,15, 15,11, 21,13, 25,9)
      star(16,13,5,g)
      star(24,7,2,g)
      l(t[4],19,21, 21,22, 27,18)
      l(t[5],21,16)
      break
    case 'echo':
      band(15,4,t,2)
      band(10,12,t,2)
      for (const [x,y] of [[11,12],[14,15]]) {
        l(t[0], x-1,y, x+4,y-5, x+7,y-5, x+9,y-2, x+4,y+4)
        l(t[2], x,y, x+4,y-4, x+7,y-4, x+8,y-2, x+3,y+3)
        l(t[5], x,y, x+4,y-4, x+6,y-4)
        l(b[0], x+1,y, x+4,y-3)
      }
      rivet(12,16)
      rivet(22,19)
      l(t[3], 7,17, 10,18, 13,21)
      break
    case 'bulwark':
      band(14,5,t)
      band(10,12,b,3)
      f(ink, 7,13, 15,6, 23,10, 22,17, 15,22, 8,20)
      f(b[3], 7,13, 15,6, 22,10, 21,17, 15,21, 9,19)
      f(b[1], 10,19, 19,9, 22,11, 20,17, 15,21)
      l(b[5],8,13, 15,7, 20,9)
      l(b[4],9,17, 15,13, 16,16, 21,13)
      l(t[4],9,19, 14,20, 21,16)
      rivet(13,12)
      rivet(19,12)
      rivet(24,15)
      break
    case 'furnacebreak':
      band(9,13,t,2)
      f(b[0], 7,15, 12,7, 14,2, 18,7, 25,2, 24,9, 29,9, 26,17, 16,23)
      f(b[2], 7,15, 13,8, 14,3, 18,8, 24,3, 23,10, 28,10, 23,17, 17,21)
      f(b[1], 12,18, 19,10, 23,6, 21,14, 28,10, 17,21)
      l(b[4],9,13, 13,8, 14,5, 16,9, 22,5)
      l(g[0], 9,16, 16,11, 16,14, 22,8)
      l(g[2], 9,16, 16,12, 15,16, 21,10, 24,5)
      l(g[4],13,14, 15,13)
      l(g[1],17,20, 22,15, 25,14)
      rivet(21,20)
      break
    case 'prismfire':
      band(10,12,t)
      f(b[0], 8,14, 15,3, 16,9, 25,2, 24,10, 29,9, 24,17, 15,22)
      f(b[3], 8,14, 14,5, 15,12, 24,3, 22,14, 29,9, 24,16, 15,21)
      f(b[1], 14,20, 24,4, 19,17, 26,14, 15,21)
      l(b[5], 9,13, 14,6, 14,11, 23,4)
      l(t[3],11,18, 20,16, 26,10)
      l(t[4],9,16, 13,14, 20,8)
      stone(15,15,4)
      star(24,5,2,g)
      break
    case 'dawnprayer':
      band(14,5,t)
      band(9,13,t)
      f(b[3], 9,13, 16,6, 24,10, 25,14, 18,20)
      f(b[5], 9,13, 16,6, 20,8, 14,16)
      l(t[2], 11,16, 22,9, 20,20, 15,7, 12,15)
      l(t[4], 11,15, 21,9, 20,16)
      f(t[3], 12,16, 12,7, 15,11, 23,4, 20,13, 25,13, 17,19)
      f(b[5], 14,14, 21,7, 18,14, 22,14, 16,18)
      stone(15,15,3)
      star(16,14,2,g)
      break
    case 'deepanchor':
      band(14,5,t,3)
      band(9,13,t)
      f(b[0], 6,14, 13,7, 21,8, 23,15, 17,22, 10,19)
      f(b[2], 7,14, 14,7, 20,9, 22,15, 16,21, 11,18)
      l(b[5],8,13, 14,8, 16,8)
      p.ellipse(16,14,6,6,t[0])
      p.ellipse(16,14,5,5,t[2])
      p.ellipse(15,13,4,4,t[4])
      p.ellipse(16,14,3,3,b[0])
      l(t[5],11,13, 14,10, 16,10)
      l(t[4],16,19, 19,18, 21,15)
      l(g[2],14,15, 17,12)
      l(t[3],10,20, 14,21, 17,20, 16,16)
      rivet(25,13)
      break
    case 'windrunner':
      band(15,4,t,3)
      band(9,13,t)
      f(b[1], 9,15, 10,9, 16,5, 18,10, 24,7, 25,15, 19,20)
      f(b[3], 8,15, 12,9, 18,7, 15,15, 24,9, 21,15, 14,19)
      l(b[5],10,14, 14,9, 17,8)
      f(t[3], 14,13, 18,7, 29,3, 26,8, 20,12, 28,9, 22,14)
      f(t[5], 14,13, 19,7, 29,3, 20,10)
      l(t[4],15,16, 24,12)
      f(b[4], 13,14, 7,11, 3,12, 7,8)
      stone(14,15,3)
      break
    case 'tidechant':
      band(14,5,t,2)
      band(9,13,t,2)
      for (const [x,y] of [[12,9],[16,6],[21,5],[25,8],[26,13]]) {
        f(b[1], 14,19, x-3,y+2, x-2,y-2, x+1,y-3, x+3,y)
        f(b[3], 14,19, x-2,y+1, x-1,y-2, x+1,y-2, x+2,y)
        l(b[5], x-1,y-1, x,y-2, x+1,y-2)
        l(t[3], 15,17, x,y)
      }
      p.ellipse(14,15,5,5,t[0])
      p.ellipse(14,15,4,4,t[2])
      p.ellipse(14,14,3,3,t[4])
      p.ellipse(13,13,1,1,t[5])
      l(b[5], 17,21, 22,19, 24,16)
      star(10,12,2,t)
      break
    case 'beacon':
      band(15,4,t,2)
      band(9,13,t,2)
      l(t[3],11,11, 19,6, 24,9, 26,15, 21,20)
      p.ellipse(16,14,7,7,t[0])
      p.ellipse(16,14,6,6,t[3])
      p.ellipse(16,14,5,5,'272049')
      l(t[5],10,14, 11,11, 14,8, 17,8)
      star(16,14,5,t)
      l(g[4],14,16, 18,12)
      rivet(25,12)
      break
    default: throw new Error(`Missing bracer art: ${id}`)
  }
  contour(p, ink)
}

function sole(p, art, heavy, highHeel) {
  const { b, ink, fill: f, line: l } = art
  if (heavy) {
    f(ink, 3,23, 10,19, 23,18, 27,21, 27,27, 21,29, 18,27, 11,30, 3,29)
    f(b[0], 3,23, 12,20, 25,19, 27,26, 21,28, 18,26, 10,29, 3,28)
    l(b[2], 3,26, 10,27, 24,23, 26,23)
    for (const x of [6,10,14,22]) l(ink, x,28 - Math.floor(x/16), x-1,26 - Math.floor(x/16))
    return
  }
  f(ink, 3,24, 15,20, 25,20, 25,27, 21,28, 18,25, 11,29, 5,29)
  f(b[0], 3,23, 14,20, 25,20, 24,26, 21,27, 19,24, 10,28, 4,28)
  l(b[2], 5,26, 11,26, 21,22, 24,23)
  if (highHeel) {
    p.rect(20,24,5,5,b[0])
    l(b[2],21,26, 22,28, 24,27)
  }
}

// The outer edge of an armoured toe slopes to the side. Cloth slippers
// have a narrow curved sole and a raised heel.
function upper(art, heavy, cuff, curled) {
  const { b, fill: f, line: l } = art
  const toe = curled ? 19 : 23
  if (heavy) {
    f(b[0], 3,22, 6,19, 11,17, 12,cuff, 26,cuff-1, 24,16, 26,21, 25,23, 11,27, 3,26)
    f(b[1], 4,22, 12,17, 13,cuff, 25,cuff, 23,17, 25,21, 11,26, 4,25)
    f(b[2], 4,22, 12,18, 13,cuff, 22,cuff+1, 20,15, 23,20, 11,25, 4,25)
    f(b[3], 4,22, 12,17, 13,cuff, 17,cuff, 16,16, 19,20, 9,24)
    l(b[4], 12,16, 13,cuff+2)
    l(b[2], 23,17, 24,cuff+3)
    f(b[0], 3,22, 8,18, 13,18, 17,21, 15,25, 8,27, 3,26)
    f(b[2], 3,22, 8,19, 12,19, 16,22, 14,24, 8,26, 3,25)
    f(b[3], 3,22, 8,19, 12,19, 14,22, 6,24, 3,24)
    l(b[4],3,22, 8,19, 12,19)
    l(b[5],5,22, 8,20, 10,20)
    l(b[1],16,22, 10,24, 6,25)
    return
  }
  f(b[0], 3,toe, 7,21, 11,21, 15,16, 14,cuff, 26,cuff-1, 23,16, 25,21, 24,24, 19,24, 12,27, 5,28, 3,26)
  f(b[1], 4,toe+1, 7,22, 11,21, 15,16, 15,cuff+1, 25,cuff, 22,16, 24,22, 18,23, 12,26, 6,27, 4,26)
  f(b[2], 3,toe, 7,22, 12,20, 15,16, 15,cuff, 23,cuff, 21,15, 22,20, 12,25, 6,26, 4,25)
  f(b[3], 4,toe, 8,22, 12,20, 15,16, 15,cuff, 19,cuff, 18,16, 20,18, 11,24, 6,25)
  l(b[4],4,22, 10,22, 15,17, 15,cuff+1)
  l(b[5],6,22, 9,22)
  l(b[2],23,19, 23,22)
  l(b[4],17,16, 19,15)
  if (curled) {
    f(b[3],2,19, 7,22, 9,26, 4,25)
    l(b[5],2,19, 5,22, 8,22)
  }
}

export function drawFeet(p, id, colors) {
  const art = brushes(p, colors)
  const { b, t, g, ink, fill: f, line: l, stone, rivet, star } = art
  const heavy = plates.includes(id) || id === 'fogroot'
  const tall = ['vanguard','railsteel','bulwark','deepanchor','beacon','fogroot','dawnprayer','mosswalker'].includes(id)
  const light = ['tidechant','starweave','morningdew','prismfire','dawnprayer'].includes(id)
  const curled = ['tidechant','ember','starweave','windrunner'].includes(id)
  const y = tall ? 5 : 9
  sole(p, art, heavy, light)
  upper(art, heavy, y, curled)
  const band = (x, y, m, depth=3, rise=2, w=14) => {
    f(ink, x,y, x+w,y-rise, x+w,y+depth-rise+1, x+5,y+depth+2, x,y+depth+1)
    f(m[1], x,y, x+w,y-rise, x+w-1,y+depth-rise, x+5,y+depth+1, x,y+depth)
    f(m[3], x,y, x+w-2,y-rise, x+w-4,y+depth-rise, x+5,y+depth, x,y+depth)
    l(m[4], x,y, x+5,y, x+w,y-rise)
    l(m[5], x+1,y, x+4,y)
    l(m[2], x+1,y+depth, x+5,y+depth, x+w-3,y+depth-rise)
  }
  const seam = (x,y,m) => {
    l(ink,x,y, x+4,y+1, x+6,y+4)
    l(m[4],x,y-1, x+4,y, x+6,y+3)
  }
  switch (id) {
    case 'vanguard':
      band(11,5,b,3,2,16)
      band(12,9,t,2,2,13)
      l(b[4],14,13, 15,16)
      l(b[1],19,13, 19,16)
      band(12,17,leather,2,2,13)
      rivet(19,18)
      l(b[3], 19,23, 25,21)
      break
    case 'ember':
      band(12,8,b,5,3,15)
      band(14,14,t,2,3,11)
      // Singed cuff, burning plume and a gilded curled toe.
      f(b[1], 17,13, 20,5, 22,9, 28,3, 27,10, 29,9, 23,15)
      f(b[3], 17,13, 20,7, 21,11, 27,5, 25,12, 23,14)
      f(t[3], 18,13, 21,10, 22,12, 25,9, 21,14)
      l(g[3],19,12, 21,11)
      l(t[4], 2,19, 6,22, 10,22, 14,18)
      l(t[2], 4,25, 8,26, 14,24)
      stone(19,17,3)
      break
    case 'fogroot':
      f(b[0],10,17, 11,4, 15,6, 18,2, 22,6, 27,2, 25,15, 20,20)
      f(b[2],11,16, 11,5, 16,8, 18,3, 21,10, 26,4, 24,14, 19,19)
      l(b[4],12,6, 15,10, 14,16, 18,18)
      l(b[1],17,16, 19,12, 18,6)
      l(b[3],19,15, 24,9)
      f(t[3], 11,11, 8,6, 14,7, 16,11, 21,6, 19,12)
      l(t[4],10,7, 14,10)
      l(t[2],5,24, 13,21, 18,15, 25,14, 28,10, 26,16, 19,17, 15,22, 9,25)
      l(b[1],6,20, 9,21, 11,26)
      l(b[4],8,19, 11,20, 13,24)
      stone(17,15,3)
      break
    case 'mosswalker':
      band(12,6,leather,4,2,15)
      band(14,13,leather,2,3,11)
      f(b[1], 12,12, 9,5, 17,8, 20,5, 29,2, 24,10, 19,12)
      f(b[3], 11,6, 17,9, 21,6, 28,3, 23,9, 17,11)
      l(b[4], 11,6, 17,10, 21,7, 27,4)
      f(leather[2], 3,24, 9,22, 13,19, 16,20, 13,25, 5,27)
      l(t[3], 4,23, 11,22, 14,19)
      l(t[4],10,21, 13,22)
      l(t[3],13,19, 16,20)
      rivet(19,13)
      l(b[4],19,17, 23,15, 22,18, 19,19)
      break
    case 'morningdew':
      band(13,9,t,4,2,13)
      band(14,13,b,3,2,10)
      seam(10,21,t)
      f(t[2], 17,15, 18,9, 26,5, 24,12)
      f(t[3], 17,15, 23,12, 29,12, 25,16)
      l(t[4],18,13, 25,6)
      l(t[5],21,14, 27,13)
      stone(18,15,3)
      l(t[2],17,22, 21,20, 24,20)
      l(t[4], 7,26, 14,24)
      break
    case 'railsteel':
      band(10,5,t,2,1,17)
      for (const i of [16,12,8]) {
        band(11,i,b,3,2,15)
        rivet(21,i)
        l(b[5],12,i+1, 14,i+1)
      }
      l(b[1],9,23, 12,20)
      l(b[1],11,24, 14,21)
      l(t[3],3,25, 10,26, 17,24)
      rivet(24,21)
      break
    case 'starweave':
      band(12,9,t,2,4,15)
      f(b[0], 13,10, 14,17, 18,15, 21,17, 29,4, 20,9)
      f(b[2], 13,10, 15,15, 19,13, 21,15, 28,5, 20,10)
      l(t[4], 13,10, 16,11, 22,9, 28,5)
      l(b[4], 17,13, 24,10)
      l(t[3],5,24, 10,25, 20,20, 24,20)
      l(b[5],2,19, 6,22)
      l(t[4],10,22, 17,18, 23,10)
      star(18,16,4,g)
      star(25,6,2,g)
      l(t[3],21,27, 24,26)
      break
    case 'echo':
      band(12,8,b,5,2,15)
      band(13,11,t,2,2,13)
      seam(11,20,t)
      f(t[0], 19,18, 20,9, 26,6, 25,14, 22,18)
      l(t[3], 19,16, 21,11, 26,7, 25,11, 22,14)
      p.ellipse(19,17,4,4,t[0])
      p.ellipse(19,17,3,3,t[3])
      p.ellipse(19,17,2,2,b[0])
      p.pixel(19,16,g[3])
      l(t[4], 17,15, 19,14, 21,15)
      l(t[3], 20,24, 24,23, 24,26, 21,27)
      l(t[2], 4,25, 8,26, 14,24)
      break
    case 'bulwark':
      band(10,5,t,2,1,17)
      band(11,9,b,5,2,15)
      f(b[0],10,6, 18,6, 19,16, 15,20, 11,18)
      f(b[3],10,6, 17,6, 18,16, 15,19, 11,17)
      f(b[4],10,6, 13,6, 15,19, 11,17)
      l(b[5],10,6, 14,6)
      rivet(15,9)
      p.ellipse(21,18,4,4,b[0])
      p.ellipse(21,18,3,3,b[3])
      rivet(21,18)
      l(t[4], 3,24, 8,25, 16,23, 25,22)
      l(b[4], 10,20, 13,21)
      break
    case 'furnacebreak':
      band(11,10,t,3,3,16)
      f(b[0],9,18, 10,8, 14,11, 18,4, 21,8, 28,2, 26,15, 19,21)
      f(b[2],10,17, 11,10, 15,12, 18,5, 20,10, 27,4, 25,14, 19,20)
      f(b[1],12,18, 17,10, 18,14, 26,6, 23,15, 19,20)
      l(b[4],11,11, 15,13, 18,6, 20,10, 27,4)
      l(g[1],12,18, 17,13, 17,17, 24,11, 26,6)
      l(g[3],17,16, 20,14)
      l(g[2],5,25, 13,23, 16,24, 22,21, 26,21)
      l(b[1],6,21, 8,22, 9,24)
      l(g[2],9,20, 11,21, 12,23)
      break
    case 'prismfire':
      band(13,9,b,6,2,13)
      f(b[0],12,15, 12,6, 17,10, 20,4, 22,10, 29,4, 25,14, 18,18)
      f(b[3],12,14, 13,8, 18,12, 20,5, 21,12, 28,5, 24,13, 18,17)
      f(b[1],14,14, 17,12, 19,16, 26,9, 23,15)
      l(b[5],13,8, 17,12, 20,6)
      l(t[4],5,26, 11,25, 17,21, 21,22, 24,20)
      l(b[5],12,21, 15,20, 18,17)
      stone(18,16,4)
      star(26,7,2,g)
      l(t[3],22,28, 24,26)
      break
    case 'dawnprayer':
      band(12,6,t,2,3,15)
      band(14,13,t,2,3,10)
      l(t[2],15,10, 22,19)
      l(t[3],17,14, 23,8)
      f(t[2],15,17, 20,10, 25,8, 29,5, 26,14, 21,18)
      f(b[4],17,16, 21,11, 28,7, 25,13, 21,17)
      l(t[3],18,16, 25,12)
      stone(17,17,3)
      l(t[2], 4,25, 10,26, 18,22, 24,21)
      l(t[4],21,25, 24,24)
      star(11,21,2,t)
      break
    case 'deepanchor':
      band(11,5,t,3,2,16)
      band(12,11,b,3,2,13)
      l(b[5],12,9, 17,10, 24,8)
      l(b[3],12,15, 16,16, 23,14)
      f(t[0], 15,4, 21,4, 21,16, 25,13, 29,10, 26,19, 19,23, 13,19, 10,14, 16,17)
      f(t[3], 16,5, 20,4, 19,19, 25,15, 28,12, 25,18, 19,22, 13,18, 11,15, 17,18)
      l(t[5],17,8, 17,17, 19,20, 25,16, 27,13)
      p.ellipse(18,7,4,4,t[1])
      p.ellipse(18,7,3,3,t[4])
      p.ellipse(18,7,2,2,b[0])
      l(g[3],17,7, 18,6)
      l(t[3], 3,25, 10,26, 18,23, 25,22)
      l(b[5],5,22, 10,20, 13,21)
      break
    case 'windrunner':
      band(12,9,t,3,2,14)
      l(t[4],13,12, 19,17, 23,14)
      f(b[0],14,17, 19,10, 27,4, 29,3, 27,11, 29,11, 24,17)
      f(b[4],16,16, 20,10, 28,4, 26,11, 22,13, 29,11, 24,16)
      f(t[5],16,16, 20,10, 28,4, 24,10)
      l(t[4],16,16, 26,12)
      f(b[2],19,17, 26,16, 29,19, 23,18)
      stone(17,17,3)
      l(t[4], 2,19, 6,23, 11,23, 15,20)
      l(b[4], 7,26, 15,23)
      break
    case 'tidechant':
      band(13,11,b,4,4,13)
      for (const [x,y] of [[13,8],[18,6],[22,5],[26,6],[27,10]]) {
        f(b[1], 18,17, x-3,y+1, x-1,y-2, x+2,y-1, x+2,y+1)
        f(b[3], 18,17, x-2,y+1, x-1,y-2, x+1,y-1, x+2,y+1)
        l(t[4],18,16, x,y)
        l(b[5], x-1,y-1, x+1,y-1)
      }
      p.ellipse(18,16,4,4,t[0])
      p.ellipse(18,16,3,3,t[3])
      p.ellipse(17,15,2,2,t[4])
      p.pixel(16,15,t[5])
      l(t[4],3,20, 6,23, 11,23, 16,20, 20,21, 23,19)
      l(b[4],6,26, 10,26, 15,23)
      l(t[3],22,27, 24,26)
      star(11,20,2,t)
      break
    case 'beacon':
      band(12,6,t,4,3,15)
      band(13,7,b,2,3,14)
      l(t[3],14,11, 17,12, 24,9, 27,5)
      l(t[2],19,12, 19,18)
      band(14,17,t,2,3,11)
      l(t[3],5,26, 12,25, 18,22, 24,21)
      l(t[3],21,26, 24,25)
      seam(11,21,t)
      p.ellipse(20,16,4,4,t[1])
      p.ellipse(20,16,3,3,b[0])
      star(20,16,3,g)
      rivet(17,8)
      break
    default: throw new Error(`Missing boot art: ${id}`)
  }
  contour(p, ink)
}
