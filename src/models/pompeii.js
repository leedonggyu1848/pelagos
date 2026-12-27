import { builder, cos, sin, PI, tau, randomSource } from '../geometry.js'

// A thin, layered tube, open at the top. The axial line of the exposed
// trunk travels away from the mineral wall, then curves back in again.
const curve = (t) => 0.239 * sin(5.58 * t) * sin(PI * t) + 0.061 * t
const mid = (t) => -0.453 + 1.747 * t
const radius = (t) => 0.252 - 0.058 * t + 0.014 * sin(20 * tau * t + 0.69 * sin(21 * t))

function sleeve(b) {
  for (let i = 0; i < 6; i++) {
    const x = -2.124 + i * 0.257
    b.grid(
      13,
      34,
      (u, v) => {
        const t = v * tau
        const r = 0.273 + i * 0.018 + 0.054 * u ** 4 + 0.03 * cos(t * 7 + i * 0.45) + 0.017 * sin(t * 16 + u)
        return [r * cos(t), x + 0.514 * u + 0.073 * sin(t * 4 + 1.4 * u) + 0.118 * sin(t), r * sin(t)]
      },
      (u, v) => b.tint(b.mix('#291f1d', '#aa8c69', u ** 3), 0.83 + 0.136 * cos(v * 73) + 0.183 * sin(42 * u)),
      8,
      true
    )
  }
  b.grid(
    9,
    28,
    (u, v) => [0.319 * cos(tau * v), -0.809 + 0.465 * u, 0.319 * sin(tau * v)],
    '#302223',
    8,
    true
  )
}

function chaetae(b, rng) {
  b.grid(
    157,
    22,
    (u, v) => {
      const a = v * tau
      return [curve(u) + 0.953 * radius(u) * cos(a), mid(u), radius(u) * sin(a)]
    },
    (u, v) =>
      b.tint(b.mix('#812319', '#cc722a', 0.57 + 0.382 * cos(tau * v)), 0.928 + 0.259 * sin(20 * tau * u)),
    62,
    true
  )
  for (let i = 0; i < 20; i++) {
    const t = (i + 0.25) / 20,
      x = curve(t),
      y = mid(t),
      r = radius(t)
    for (const s of [-1, 1]) {
      b.spine(
        [
          [x + 0.076, y, r * 0.73 * s],
          [x + 0.13, y - 0.027, r * 1.154 * s],
          [x + 0.15, y - 0.063, r * 1.298 * s],
        ],
        0.043,
        '#bb4524',
        62,
        4,
        7
      )
      for (let j = 0; j < 16; j++) {
        b.fringe(j)
        const a = s * (rng() * 1.361)
        const dz = r * sin(a),
          dx = -r * cos(a)
        const length = 0.142 + 0.219 * rng()
        const side = 0.213 * (rng() - 0.5)
        const start = [x + dx * 0.903, y, dz]
        const end = [x + dx * 0.98 - length, y + 0.327 * length, dz * 1.34 + side]
        const p = [x + dx - 0.339 * length, y + 0.776 * length, dz * 1.22 + side * 0.44]
        const q = [x + dx - 0.613 * length, y + 0.694 * length, dz * 1.306 + side * 0.79]
        b.rig((x, y, z, u) => [0.054 * u, 0.129 * u, s * 0.063 * u, 1.29 * t + a + 0.51 * i])
        b.tube(
          [start, p, q, end],
          (u) => 0.002 + 0.0127 * (1 - u) ** 0.663,
          (u) => b.mix('#93704c', '#fff7d5', u),
          63,
          3,
          5
        )
        b.rig(null)
      }
      b.detail()
    }
  }
}

function gills(b, rng) {
  b.oval(0.041, 1.256, 0, 0.214, 0.177, 0.208, '#b7461b', 62, 18)
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.42) * PI) / 2
    function point(u, side = 0) {
      const r = 0.086 + (0.571 + 0.094 * cos(1.75 * i)) * u + 0.051 * sin(6 * u)
      const t = a + 0.372 * sin(5.213 * u + 0.068 * i)
      const w = side * (0.112 + 0.072 * sin(PI * u)) * (1 - 0.643 * u ** 3)
      return [
        0.037 + r * cos(t) - w * sin(t),
        1.29 + u * (0.599 + 0.086 * sin(a)) + 0.274 * sin(PI * u) + 0.084 * side * sin(u * PI),
        r * sin(t) + w * cos(t),
      ]
    }
    b.rig((x, y, z) => {
      const s = Math.max(0, y - 1.271)
      return [0.13 * s * cos(a), 0.116 * s, 0.11 * s * sin(a), a + 0.43 * y]
    })
    b.tube(
      Array.from({ length: 24 }, (_, j) => point(j / 23)),
      (u) => 0.008 + 0.062 * (1 - u) ** 0.773,
      '#ba200d',
      64,
      10
    )
    for (let j = 0; j < 16; j++)
      for (const side of [-1, 1]) {
        b.detail(j % 2 ? 'mid' : 'far')
        const t = 0.05 + 0.056 * j
        const u = t + 0.041 + 0.026 * rng()
        b.spine([point(t), point(u, 0.62 * side), point(u + 0.057, side)], 0.021, '#fd4821', 64, 5, 4)
      }
    b.detail()
    b.rig(null)
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4
    b.spine(
      [
        [0.183, 1.266, 0.091 * cos(a)],
        [0.274, 1.344, 0.186 * cos(a)],
        [0.319, 1.31 + 0.114 * sin(a), 0.184 * sin(a)],
      ],
      0.015,
      '#f79964',
      64,
      8,
      4
    )
  }
}
export function pompeii() {
  const b = builder(),
    rng = randomSource(4924)
  sleeve(b)
  chaetae(b, rng)
  gills(b, rng)
  return b.geometry()
}
