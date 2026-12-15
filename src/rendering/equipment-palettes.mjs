// Shared shadow → highlight ramps keep a set recognisable across its four slots.
const gold = '542335 9e4328 d9782d ffba4d ffe187 fffad4'
const silver = '252044 485189 808fc2 accff4 d3efff fffff7'
const brass = '452437 80422e b76938 e69d51 ffd98a fff3bd'
const leaf = '162b2e 28543c 518936 93c947 d5f266 f9ffcb'
const ice = '263069 1466bd 2fc9f4 97fcff f3ffff'
const sun = '982b31 f97d27 ffd236 fff791 ffffee'
const jade = '12404a 0a9780 21e4af 87ffe3 ebffdd'

function tones(base, trim, gem) {
  return { ink: '16132a', base: base.split(' '), trim: trim.split(' '), gem: gem.split(' ') }
}

export const armorPalettes = {
  vanguard: tones('24223b 374257 586b80 8fa8b5 c9dad9 fffbe4', brass, ice),
  ember: tones('38172c 6f1e33 a82f36 df4b36 ff8550 ffd490', gold, sun),
  fogroot: tones('311d2d 57302b 88472f b96a37 e6a35b ffdb96', leaf, jade),
  mosswalker: tones('172635 254134 466931 7da33d bad856 eaf799', brass, '235132 62a330 c3e049 fff083 fffccb'),
  morningdew: tones('4b4055 877176 bc9e84 e3d3ac fff0ce fffff4', '163047 155663 168582 4fc6ac a1f4ca ebffe4', jade),
  railsteel: tones('201d36 36334d 535569 81899f bfc6d4 fff9e0', '502438 993c2a c96134 f69345 ffca75 ffeebe', sun),
  starweave: tones('1b163e 2a2360 403699 6154cc 9984f8 d7c5ff', silver, ice),
  echo: tones('30152d 561a40 89254d b84252 e46762 ffa584', '572036 993435 ca6337 fb9649 ffd688 fff2ce', '83204b e53c63 ff7782 ffbfbb fff2db'),
  bulwark: tones('141e40 203569 345899 547ec6 87b9f4 d2eaff', '3b3457 6e6174 a39484 d8bb82 ffdfa3 fffad8', ice),
  furnacebreak: tones('251630 40223c 624051 8f5660 c48174 ffbd8d', '5f1728 b73522 ee5822 ff932c ffd767 fff3be', '9a1028 ff3d0d ff921c ffe749 fffccc'),
  prismfire: tones('221241 3e1a76 6829b6 9953ed c996ff f5d3ff', '5b1a51 a52361 e53e62 ff7958 ffb04e fff4aa', sun),
  dawnprayer: tones('443561 76668e a7a0bd e6d6d5 fff3dc ffffff', gold, sun),
  deepanchor: tones('101536 132c54 10507e 157aa5 4fc4dd b8faff', gold, '0d528c 0cb6e0 4dfbfe c2fffa fffffa'),
  windrunner: tones('0b2438 0c4b52 007968 13ad7b 57eda0 c2ffc3', '553246 9a5133 e29942 ffdb78 fff5bf fffff7', jade),
  tidechant: tones('24215a 453599 6556dc 8696ff 9ce7ff e5ffff', '632984 a066cd da92ed fbbde9 ffe6ea fffffa', '553487 ac73ec fbb2fb fff6b1 ffffff'),
  beacon: tones('351334 711339 b51e39 e43b31 ff6842 ffa66b', gold, sun),
}
