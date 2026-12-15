// Coordinates are percentages of each complete painting. A bend continues the
// outgoing SVG segment along a feature such as a rail curve, stair or bridge.
type Stop = [x: number, y: number, leader?: 'left' | 'right' | 'above', bend?: string]

export const chapterRoutes: Record<string, readonly Stop[]> = {
  forest: [
    [8, 84, 'above', 'Q 15 82'], [20.5, 76.5, 'above', 'Q 23 71 30 67 L'],
    [28, 63, 'right', 'Q 24 57'], [15, 49], [37.5, 51, 'above', 'Q 42 50'],
    [49.5, 52, 'above', 'Q 56 53'], [63, 49, 'above', 'Q 69 47'],
    [74.5, 40.5], [90, 34, 'left', 'Q 82 32'], [80.5, 19, 'left'],
  ],
  archive: [
    [87, 82], [64, 82], [40, 82], [17.6, 82, 'right'],
    [17.6, 56, 'right'], [39, 56], [62, 56], [85.5, 56, 'left'],
    [85.5, 36, 'left', 'L 85.5 30 L'], [90.5, 18.5, 'left'],
  ],
  crystal: [
    [87, 17, 'left'], [68, 13, 'right'], [49, 11, 'right', 'L 45.5 11 L'],
    [45.5, 31, 'right', 'L 40 40 L'], [30, 47, 'left', 'L 29 53 L 36 56 L'],
    [48.5, 61, 'above', 'Q 59 60'], [59, 59, 'above', 'L 70 70 L'],
    [84, 72, 'above'], [68, 75, 'right'], [47, 85.5, 'left'],
  ],
  railway: [
    [9, 80], [24.5, 70.5, 'right', 'Q 18 62'], [13, 46, 'above'],
    [35, 50, 'above'], [55, 58.5, 'right', 'Q 73 63 82 68 L'],
    [87, 66, 'left', 'Q 82 58'], [72.5, 50, 'right', 'L 63 47 L 56 37 L'],
    [42, 27, 'left'], [61, 27, 'above', 'Q 71 29'], [80, 23.5, 'left'],
  ],
  harbor: [
    [11, 55], [26, 61, 'above', 'Q 14 65 15 71 L'], [23, 78, 'left', 'Q 31 80'],
    [39, 81, 'above', 'Q 49 84'], [56, 83, 'above', 'Q 68 84'],
    [77, 77, 'left', 'Q 88 74'], [86.5, 59, 'left', 'Q 96 51'],
    [88, 42, 'left', 'Q 79 40'], [73.5, 33, 'left', 'Q 82 26'], [74, 15, 'right'],
  ],
}

export function routeSegment([x, y, , bend = 'L']: Stop, [nextX, nextY]: Stop) {
  return `M ${x} ${y} ${bend} ${nextX} ${nextY}`
}
