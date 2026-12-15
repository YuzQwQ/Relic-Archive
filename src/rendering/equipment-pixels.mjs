// Use unrounded vertices for filled facets. For thin ridges, "shape"
// includes the last pixel of each edge so that adjacent facets meet.
export function paths(p) {
  const line = (color, ...points) => {
    if (points.length === 2) p.pixel(points[0], points[1], color)
    for (let i = 2; i < points.length; i += 2) {
      p.line(points[i - 2], points[i - 1], points[i], points[i + 1], color)
    }
  }
  const fill = (color, ...points) => {
    const vertices = []
    for (let i = 0; i < points.length; i += 2) vertices.push([points[i], points[i + 1]])
    p.poly(vertices, color)
  }
  const shape = (color, ...points) => {
    fill(color, ...points)
    line(color, ...points, points[0], points[1])
  }
  const dot = (color, ...points) => {
    for (let i = 0; i < points.length; i += 2) p.pixel(points[i], points[i + 1], color)
  }
  return { fill, shape, line, dot }
}

// Read the original mask once so ink cannot spread beyond a one-pixel rim.
export function contour(p, ink) {
  const mask = p.data.filter((_, i) => i % 4 === 3)
  for (let y = 1; y < p.height - 1; y++) {
    for (let x = 1; x < p.width - 1; x++) {
      const i = y * p.width + x
      if (!mask[i] && (mask[i - 1] || mask[i + 1] || mask[i - p.width] || mask[i + p.width])) {
        p.pixel(x, y, ink)
      }
    }
  }
}
