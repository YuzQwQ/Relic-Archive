import { chibiBoots, chibiFace } from './character-chibi-style.mjs'

export function grant(p) {
  const ink = '25324b'
  const steelShade = '718aa6'
  const steel = 'afc9df'
  const steelLight = 'e2f4fb'

  p.poly([[7, 17], [13, 18], [13, 25], [9, 29], [3, 29], [3, 26], [5, 24], [5, 20]], ink)
  p.poly([[7, 19], [11, 19], [11, 25], [8, 28], [4, 28], [6, 24], [6, 20]], '345287')
  p.line(7, 21, 6, 26, '5a7bb0')
  chibiBoots(p, { x: 8, ink, color: steelShade, light: steel })

  p.poly([[9, 18], [18, 18], [22, 20], [23, 23], [21, 26], [19, 27], [9, 27], [7, 25], [6, 22]], ink)
  p.poly([[10, 19], [17, 19], [21, 21], [21, 24], [19, 26], [10, 26], [8, 24], [8, 22]], steel)
  p.poly([[9, 23], [13, 24], [18, 24], [20, 23], [20, 25], [18, 26], [10, 26]], steelShade)
  p.rect(12, 22, 5, 1, steelLight)

  chibiFace(p, { x: 7, y: 7, ink, skin: 'ffd1a6', shade: 'e4a282', blush: 'f3a393', expression: 'calm' })
  // The stepped helmet leaves the far edge open around the eyes.
  p.poly([[7, 16], [5, 13], [5, 10], [7, 7], [10, 5], [17, 5], [20, 6], [23, 9], [23, 13],
    [21, 14], [20, 12], [15, 11], [12, 12], [11, 14], [11, 18], [9, 19], [7, 18]], ink)
  p.poly([[7, 15], [6, 13], [6, 10], [8, 7], [11, 6], [17, 6], [20, 7], [22, 9], [22, 12],
    [21, 12], [20, 10], [15, 10], [12, 11], [10, 13], [10, 17], [9, 18], [8, 17]], steel)
  p.poly([[7, 12], [7, 10], [9, 8], [12, 7], [16, 7], [15, 8], [12, 8], [9, 10], [8, 12]], steelLight)
  p.line(19, 8, 21, 10, steelShade)
  p.line(7, 13, 8, 16, steelShade)
  p.pixel(9, 16, steelLight)

  // The small sword sits behind the cape edge and the shield leads the stance.
  p.poly([[2, 14], [5, 16], [9, 21], [10, 22], [8, 24], [6, 22], [2, 17]], ink)
  p.line(3, 16, 7, 21, steelLight)
  p.line(4, 17, 7, 21, steelShade)
  p.line(6, 22, 9, 20, 'edc779')
  p.rect(8, 22, 2, 2, steel)

  p.poly([[21, 16], [28, 16], [30, 18], [30, 25], [28, 28], [25, 30], [22, 29], [19, 26], [19, 18]], ink)
  p.poly([[21, 17], [27, 17], [29, 19], [29, 25], [27, 27], [25, 29], [22, 28], [20, 26], [20, 19]], steel)
  p.poly([[22, 18], [27, 18], [28, 19], [28, 24], [26, 27], [24, 27], [21, 25], [21, 19]], '4879b9')
  p.poly([[22, 19], [26, 19], [27, 20], [27, 22], [24, 24], [22, 23]], '6f9ed9')
  p.line(22, 17, 27, 17, steelLight)
  p.line(20, 19, 20, 24, steelLight)
  p.line(24, 20, 24, 25, steelLight)
  p.line(22, 22, 26, 22, steelLight)
}

export function reina(p) {
  const ink = '36263e'
  const hairShade = 'a9443e'
  const hair = 'd46846'
  const hairLight = 'f79d64'
  const scarf = 'ed4f63'
  const scarfLight = 'ff8e81'
  const steel = 'a0b5ce'
  const steelLight = 'f4f5eb'

  // A full ponytail breaks the silhouette behind the right-facing profile.
  p.poly([[8, 7], [5, 6], [3, 7], [2, 11], [3, 13], [2, 16], [1, 18], [4, 20], [7, 18],
    [8, 15], [8, 13], [10, 11]], ink)
  p.poly([[7, 8], [5, 7], [4, 8], [3, 10], [4, 13], [3, 17], [2, 18], [4, 19], [6, 18],
    [7, 15], [7, 12], [9, 10]], hairShade)
  p.poly([[5, 8], [7, 9], [7, 11], [6, 12], [6, 16], [4, 17], [5, 13], [4, 11]], hair)
  p.line(5, 9, 5, 11, hairLight)
  p.rect(7, 9, 2, 2, scarf)

  chibiBoots(p, { x: 9, ink, color: '585772', light: '8d87a4' })
  p.poly([[9, 18], [18, 18], [22, 20], [24, 22], [21, 24], [21, 26], [18, 28], [14, 26], [9, 27],
    [8, 24], [6, 23], [7, 20]], ink)
  p.poly([[10, 19], [18, 20], [21, 21], [22, 22], [20, 23], [19, 26], [17, 27], [14, 25], [10, 26],
    [9, 23], [8, 22]], '565470')
  p.poly([[12, 20], [18, 21], [19, 23], [16, 25], [12, 24], [11, 22]], '797895')
  p.line(11, 25, 19, 25, 'a86b55')
  p.pixel(15, 25, 'f7c279')

  chibiFace(p, { x: 8, y: 7, ink, skin: 'ffd0ab', shade: 'e8a080', blush: 'f18e82', expression: 'bold' })
  p.poly([[7, 15], [7, 10], [9, 7], [13, 5], [18, 5], [21, 7], [23, 10], [22, 13], [21, 11],
    [18, 10], [17, 11], [16, 10], [14, 12], [12, 13], [10, 17], [9, 18]], ink)
  p.poly([[8, 14], [8, 10], [10, 8], [13, 6], [18, 6], [21, 8], [22, 10], [21, 11], [19, 9],
    [17, 10], [16, 9], [14, 11], [11, 13], [10, 16], [9, 16]], hair)
  p.poly([[9, 11], [10, 9], [13, 7], [17, 7], [19, 8], [15, 8], [13, 9], [11, 10]], hairLight)
  p.line(10, 13, 9, 16, hairShade)

  p.poly([[10, 19], [15, 19], [19, 18], [21, 19], [21, 22], [18, 23], [11, 22], [8, 22], [3, 25],
    [1, 23], [3, 22], [2, 21], [6, 19]], ink)
  p.poly([[10, 20], [15, 20], [19, 19], [20, 20], [20, 21], [18, 22], [11, 21], [7, 21], [3, 24],
    [2, 23], [4, 22], [3, 21], [6, 20]], scarf)
  p.line(13, 20, 19, 20, scarfLight)
  p.line(4, 22, 7, 20, scarfLight)

  // The two blades point in different directions so they still read at 1×.
  p.poly([[9, 22], [10, 23], [7, 27], [2, 29], [2, 27], [6, 23]], ink)
  p.poly([[7, 24], [8, 24], [6, 27], [3, 28], [4, 26]], steel)
  p.line(3, 28, 7, 24, steelLight)
  p.line(6, 22, 10, 24, 'eac184')
  p.rect(9, 22, 2, 2, 'f3ba95')

  p.poly([[21, 22], [22, 19], [25, 15], [29, 12], [30, 12], [30, 15], [28, 18], [24, 22], [22, 24]], ink)
  p.poly([[23, 20], [26, 16], [29, 13], [29, 15], [27, 18], [24, 21]], steel)
  p.line(24, 20, 29, 13, steelLight)
  p.line(22, 19, 25, 22, 'eac184')
  p.rect(21, 22, 2, 2, 'f3ba95')
}
