import { PI, tau, cos, sin } from '../geometry.js'

export const sides = [1, -1]
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const cap = (x) => Math.sqrt(Math.max(0, 1 - x * x))
// Monotone cubic interpolation through anatomical stations. Keeping the
// radii positive at pinches also lets us place a gill or an eye exactly
// against the moving skin, independent of the mesh's sampling density.
export function profile(rows) {
  const n = rows.length - 1
  const slope = (i, j) => (rows[i + 1][j] - rows[i][j]) / (rows[i + 1][0] - rows[i][0])
  const tangents = rows.map((r, i) =>
    r.map((_, j) => {
      if (!i) return slope(i, j)
      if (i === n) return slope(i - 1, j)
      const a = slope(i - 1, j),
        b = slope(i, j)
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
    })
  )
  return (x) => {
    let i = 0
    while (i < n - 1 && rows[i + 1][0] < x) i++
    const width = rows[i + 1][0] - rows[i][0]
    const t = clamp((x - rows[i][0]) / width),
      s = 1 - t
    const a = t * t * (3 - 2 * t)
    const out = []
    for (let j = 1; j < rows[0].length; j++) {
      out.push(
        (1 - a) * rows[i][j] +
          a * rows[i + 1][j] +
          width * t * s * (s * tangents[i][j] - t * tangents[i + 1][j])
      )
    }
    return out
  }
}

// Stations specify x, dorsal contour, ventral contour, half beam.
export function body(b, stations, paint, kind = 0, steps = 70, sides = 36) {
  const measure = profile(stations)
  const start = stations[0][0],
    end = stations.at(-1)[0]
  function ring(x) {
    const [d, v, w] = measure(x)
    return [(d + v) / 2, (d - v) / 2, w]
  }
  function at(x, t, side, r = 0) {
    const [y, h, w] = ring(x)
    return [x, y + cos(t) * (h + r), side * sin(t) * (w + r)]
  }
  function on(x, h, side, offset = 0) {
    const [y, ry, rz] = ring(x)
    return [x, h, side * (rz * cap((h - y) / ry) + offset)]
  }
  b.hull(
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = 0.5 - 0.5 * cos((PI * i) / steps)
      const x = start + (end - start) * t
      return [x, ...ring(x)]
    }),
    paint,
    kind,
    sides
  )
  return { on, ring, at }
}

// Rounded bevels follow a curved underlying shield instead of floating
// faceted patches. A station is angle from dorsal, left x, right x.
export function shield(b, shape, side, stations, tone, depth = 0.047) {
  const segment = profile(stations)
  const first = stations[0][0],
    last = stations.at(-1)[0]
  const coord = (u, v) => {
    const t = first + (last - first) * v
    const [a, c] = segment(t)
    const edge = Math.min(u, v, 1 - u, 1 - v)
    const h = depth * (0.029 + 0.729 * Math.sqrt(clamp(edge * 11)) + 0.244 * sin(PI * u) * sin(PI * v))
    return shape.at(a + (c - a) * u, t, side, h)
  }
  b.grid(
    24,
    24,
    coord,
    (u, v) => {
      const edge = Math.min(u, v, 1 - u, 1 - v)
      return b.tint(tone, (0.39 + Math.min(0.72, edge * 19)) * (1 + 0.162 * cos(u * 7 + v * 5)))
    },
    8
  )
  for (const flip of [false, true]) {
    const path = Array.from({ length: 23 }, (_, i) => coord(flip ? 0.986 : 0.014, i / 22))
    b.tube(path, depth * 0.156, b.tint(tone, 0.3), 8, 6)
  }
}

// Each control station sets the leading and trailing edges, height,
// lateral reach and half thickness of an elliptical fin section.
export function blade(b, stations, pigment, options = {}) {
  const { s = 1, n = 26, m = 22, kind = 9, phase = 0.67, wave = 0, spokes = 0 } = options
  const measure = profile(stations)
  const shape = (u, v, q) => {
    const [a, c, y, z, r] = measure(u)
    const crease = 0.91 + 0.09 * cos(19 * PI * v)
    return [a + (c - a) * v, y - r * q * z * 1.52 * crease, z * s + r * q * s * crease]
  }
  // Keep a paired blade and all its supporting rays on the same stroke.
  // The positive phase range above 64 distinguishes them from median fins.
  const offset = options.s ? 80 : 0
  if (wave)
    b.rig((x, y, z, u) => [0.083 * wave * u, 0.34 * wave * u, wave * u * s, offset + phase + 0.708 * u])
  b.sail(shape, pigment, kind, n, m)
  if (spokes > 0)
    for (let j = 0; j < spokes; j++) {
      const v = (j + 0.5) / spokes
      const path = Array.from({ length: 15 }, (_, i) => shape(i / 14, v, cap(2 * v - 1)))
      b.tube(
        path,
        (u) => 0.009 * (1 - u) ** 0.71 + 0.0006,
        (u, vv, p) => {
          const c = typeof pigment === 'function' ? pigment(u, v, p) : pigment
          return b.tint(c, 1.44)
        },
        kind,
        5
      )
    }
  if (wave) b.rig(null)
}

export function caudal(b, outline, paint, thickness = 0.092) {
  const measure = profile(outline)
  const lo = outline[0][0],
    hi = outline.at(-1)[0]
  b.sail(
    (u, v, q) => {
      const y = lo + u * (hi - lo)
      const [back, front] = measure(y)
      const w = thickness * cap(2 * u - 1) * (0.315 + v * 0.75)
      const rib = 1 + 0.056 * cos(tau * (u * 27 + 1.7 * v * (2 * u - 1)))
      return [back + (front - back) * v, y, w * q * rib]
    },
    paint,
    20,
    48,
    26
  )
}
