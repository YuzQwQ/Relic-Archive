// Neutral reliefs for the vacant sockets and random-slot reward previews.
// No gemstones, trim colours or glints, even when the surrounding tile is epic.
const ink = '16232e', shade = '465c63', body = '73898a', rim = 'a8bdb4'

function edge(p, color, path) {
  for (let i = 1; i < path.length; i++) p.line(...path[i - 1], ...path[i], color)
}

function plate(p, color, path) {
  p.poly(path, color)
  edge(p, ink, [...path, path[0]])
}

function head(p) {
  plate(p, body, [[4, 16], [5, 10], [10, 5], [16, 3], [23, 5], [27, 10], [28, 22], [22, 28],
    [17, 26], [16, 18], [9, 18], [8, 26], [5, 24]])
  p.poly([[17, 4], [23, 6], [26, 11], [27, 22], [22, 27], [19, 26], [20, 15]], shade)
  edge(p, rim, [[6, 13], [7, 10], [11, 6], [16, 4]])
  edge(p, shade, [[13, 12], [15, 7], [18, 4]])
  edge(p, rim, [[15, 12], [17, 7], [19, 5]])
  plate(p, body, [[4, 14], [12, 12], [23, 13], [21, 16], [17, 18], [5, 18]])
  edge(p, rim, [[5, 15], [12, 13], [20, 14]])
  edge(p, rim, [[17, 19], [18, 25], [21, 26]])
  p.line(6, 19, 6, 23, rim)
  plate(p, body, [[10, 16], [12, 14], [14, 16], [13, 23], [11, 23]])
  p.line(11, 16, 12, 21, rim)
}

function chest(p) {
  plate(p, body, [[6, 9], [10, 4], [12, 7], [16, 9], [20, 7], [22, 4], [26, 9], [22, 20],
    [24, 26], [16, 29], [8, 26], [10, 20]])
  p.poly([[16, 10], [22, 7], [24, 13], [21, 20], [23, 26], [16, 28]], shade)
  for (const sign of [-1, 1]) {
    const side = path => path.map(([x, y]) => [16 + sign * x, y])
    plate(p, sign < 0 ? body : shade, side([[4, 9], [7, 4], [12, 6], [14, 12], [13, 17], [8, 15]]))
    edge(p, rim, side([[6, 8], [7, 5], [11, 7], [13, 11]]))
    edge(p, shade, side([[6, 11], [9, 9], [12, 9]]))
    edge(p, ink, side([[0, 21], [5, 18], [8, 14]]))
    edge(p, rim, side([[0, 20], [5, 17]]))
    edge(p, ink, side([[0, 25], [6, 23]]))
  }
  edge(p, rim, [[11, 9], [16, 12], [21, 9]])
  p.line(15, 13, 15, 19, rim)
}

function wrists(p) {
  plate(p, body, [[3, 20], [8, 15], [14, 14], [21, 21], [14, 29], [8, 29], [3, 25]])
  p.poly([[5, 25], [12, 19], [19, 21], [13, 29], [8, 28]], shade)
  for (let i = 0; i < 3; i++) {
    const x = 4 + i * 3, y = 21 + i * 2
    p.line(x, y, x + 3, y - 3, rim)
    p.line(x + 1, y + 2, x + 5, y - 2, ink)
  }
  plate(p, body, [[8, 13], [17, 6], [26, 15], [20, 23], [13, 21]])
  p.poly([[13, 20], [22, 12], [25, 15], [20, 22]], shade)
  edge(p, rim, [[10, 13], [16, 8], [21, 13]])
  edge(p, rim, [[10, 15], [14, 19], [19, 21]])
  plate(p, body, [[14, 6], [19, 2], [24, 5], [30, 13], [26, 18], [21, 11]])
  edge(p, rim, [[16, 6], [19, 3], [23, 6], [27, 11]])
  p.line(24, 10, 27, 15, shade, 2)
}

function feet(p) {
  plate(p, body, [[3, 23], [6, 20], [11, 19], [15, 15], [14, 6], [26, 6], [25, 17], [27, 23],
    [27, 28], [19, 28], [18, 26], [13, 28], [3, 28], [2, 26]])
  p.poly([[24, 7], [25, 7], [24, 17], [26, 24], [20, 24], [13, 25], [18, 20]], shade)
  edge(p, rim, [[4, 23], [7, 21], [12, 20], [16, 15], [16, 9]])
  edge(p, ink, [[3, 25], [13, 25], [19, 23], [26, 23]])
  edge(p, rim, [[4, 26], [13, 26], [19, 24], [25, 24]])
  edge(p, shade, [[11, 19], [16, 20], [21, 18]])
  edge(p, rim, [[14, 17], [18, 18], [21, 17]])
  plate(p, body, [[12, 4], [27, 3], [27, 9], [13, 11]])
  edge(p, rim, [[14, 9], [13, 5], [26, 4]])
  p.line(19, 9, 26, 8, shade)
}

function accessory(p) {
  for (const side of [-1, 1]) {
    p.line(15 + side * 12, 2, 15, 10, ink, 3)
    p.line(16 + side * 12, 3, 16, 11, rim)
  }
  plate(p, shade, [[16, 6], [28, 17], [16, 30], [4, 17]])
  edge(p, rim, [[6, 17], [16, 8], [26, 17]])
  edge(p, body, [[6, 18], [16, 28], [26, 18]])
  plate(p, body, [[16, 11], [23, 17], [16, 25], [9, 17]])
  p.poly([[16, 12], [22, 17], [16, 24]], shade)
  edge(p, rim, [[11, 17], [16, 13], [16, 23]])
}

export function drawEmptySlots({ Pixels, save, upscale }) {
  for (const [id, draw] of Object.entries({ head, chest, wrists, feet, accessory })) {
    const icon = new Pixels(32, 32)
    draw(icon)
    save(`equipment/${id}`, upscale(icon, 2))
  }
}
