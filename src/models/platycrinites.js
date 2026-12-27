import { builder, cos, sin, PI, tau, randomSource } from '../geometry.js'

function holdfast(b) {
  const { grid, tint, spine } = b
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    const r = 0.248 + 0.12 * sin(7 * i)
    const path = [
      [0, -1.785, 0],
      [0.1 * cos(a), -1.928, 0.1 * sin(a)],
      [r * cos(a), -2.044, r * sin(a)],
    ]
    spine(path, 0.053, '#855122', 8, 10, 7)
    spine(
      [path[1], [r * 0.84 * cos(a + 0.316), -2.031, r * 0.84 * sin(a + 0.316)]],
      0.024,
      '#74511d',
      8,
      4,
      6
    )
  }
  // The elliptical columnals rotate a little from one disc to the next.
  grid(
    152,
    16,
    (u, v) => {
      const t = tau * v
      const spiral = 0.43 + u * 7.93
      const w = 0.061 * (1 + 0.125 * cos(38 * u * tau) + 0.28 * u ** 5)
      const dx = w * cos(t),
        dz = 0.723 * w * sin(t)
      return [
        dx * cos(spiral) - dz * sin(spiral) + 0.052 * sin(6.29 * u),
        -1.92 + 2.117 * u,
        dz * cos(spiral) + dx * sin(spiral),
      ]
    },
    (u, v) => tint('#a9682c', 0.83 + 0.31 * cos(38 * u * tau) + 0.082 * sin(19 * v)),
    8,
    true
  )
}

function calyx(b) {
  b.grid(
    18,
    30,
    (u, v) => {
      const r = 0.057 + 0.17 * sin(PI * 0.715 * u)
      return [r * cos(v * tau), 0.102 + u * 0.304, r * sin(v * tau)]
    },
    (u, v) => b.tint('#874720', 0.69 + 0.23 * sin(v * 13)),
    8,
    true
  )
  for (let ring = 0; ring < 2; ring++) {
    for (let j = 0; j < 5; j++) {
      const a = (tau * (j + ring * 0.5)) / 5
      b.grid(
        12,
        14,
        (u, v) => {
          const y = 0.114 + 0.132 * ring + u * 0.185
          const t = a + (v - 0.5) * 1.24 * (0.801 + 0.199 * sin(PI * u))
          const r = 0.066 + 0.17 * sin(PI * 0.715 * ((y - 0.102) / 0.304)) + 0.023 * sin(PI * u) * sin(PI * v)
          return [r * cos(t), y, r * sin(t)]
        },
        (u, v) => b.tint(ring ? '#ca7834' : '#b06621', 0.595 + 0.594 * sin(PI * v) * sin(PI * u)),
        8
      )
      b.oval(0.231 * cos(a), 0.339, 0.231 * sin(a), 0.038, 0.032, 0.038, '#b46627', 8, 9)
    }
  }
}

export function platycrinites() {
  const b = builder()
  const rng = randomSource(3185)
  holdfast(b)
  calyx(b)
  for (let j = 0; j < 5; j++) {
    const direction = (tau * j) / 5
    const pivot = [0.198 * cos(direction), 0.392, 0.198 * sin(direction)]
    const split = [0.273 * cos(direction), 0.591, 0.273 * sin(direction)]
    b.tube([pivot, split], [0.077, 0.061], '#ab5924', 8, 10)
    for (let k = 0; k < 4; k++) {
      const a = direction + (k - 1.5) * 0.288
      const height = 1.157 + 0.242 * rng() - (k % 2) * 0.238
      const radius = (k % 2 ? 0.997 : 0.541) + 0.188 * rng()
      const curl = 0.18 + 0.116 * rng()
      const phase = 1.16 * a + 0.32 * rng()
      const point = (t, side = 0) => {
        const r = radius * (0.682 * t + 0.318 * t * t) + curl * sin(PI * t) ** 2
        const fold = Math.max(0, (t - 0.758) / 0.242)
        const off = side * (0.043 + 0.058 * sin(PI * t)) * (1 - 0.77 * fold)
        const span = 0.273 + r + 0.124 * sin(PI * fold)
        const y = 0.591 + t * height - 0.361 * fold ** 2 + 0.063 * Math.abs(side)
        const angle = a + (direction - a) * (1 - t) ** 6
        return [span * cos(angle) + off * sin(angle), y, span * sin(angle) - off * cos(angle)]
      }
      // The arm and every side branch use the same phase at their joint.
      b.rig((x, y, z) => {
        const s = Math.max(0, y - 0.592)
        return [0.076 * s * cos(a), 0.035 * s, 0.076 * s * sin(a), phase + 0.92 * s]
      })
      b.tube(
        Array.from({ length: 35 }, (_, i) => point(i / 34)),
        (u) => (0.034 * (1 - u) ** 0.693 + 0.004) * (1 + 0.18 * cos(17 * tau * u)),
        (u, v) =>
          b.tint(b.mix('#b05f24', '#e6933d', u), 0.92 + 0.241 * cos(17 * tau * u) + 0.089 * sin(34 * v)),
        8,
        8
      )
      for (const side of [-1, 1]) {
        for (let i = 0; i < 18; i++) {
          b.fringe(i + k + (side > 0 ? 2 : 0))
          const t = (i + 0.57 + side * 0.12) / 20
          const p = point(t)
          const q = point(t + 0.018, 0.68 * side)
          q[1] += 0.038
          b.tube(
            [p, q, point(t + 0.067, side)],
            [0.011, 0.008, 0.0007],
            (u) => b.mix('#ca6a24', '#f8b65b', u),
            8,
            4
          )
        }
      }
      b.detail()
      b.rig(null)
    }
  }
  return b.geometry()
}
