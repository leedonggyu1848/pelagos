import { builder, sin, cos, PI, tau } from '../geometry.js'
import { body, sides } from './forms.js'
import { paddles, tip, stroke } from '../ecology/gossamer.js'

export function tomopteris() {
  const b = builder()
  const gut = (x) => 0.034 + 0.035 * sin(0.672 * (x + 2.21))
  const n = 86
  b.tube(
    Array.from({ length: n }, (_, i) => {
      const x = -2.352 + (4.031 * i) / (n - 1)
      return [x, 0.012 * sin(3 * x), 0]
    }),
    (t) => gut(4 * t - 2.3) * (0.931 + 0.072 * sin(t * PI * 44)),
    (t, v) => b.mix('#841429', '#fa3f36', 0.412 + 0.386 * sin(tau * t * 12 + cos(v * tau))),
    11,
    12
  )
  for (const { x, size } of paddles) {
    const r = 0.049 + 0.093 * size
    const loop = Array.from({ length: 19 }, (_, j) => [
      x + 0.026 * cos((tau * j) / 18),
      0.844 * r * sin((tau * j) / 18),
      r * cos((tau * j) / 18),
    ])
    b.tube(loop, 0.0072, '#e5b567', 4, 5)
    for (const s of sides) {
      const [px, py, pz] = tip(x, size, s)
      const base = 0.072 + 0.172 * size
      const radial = 0.617 * size + 0.072
      b.rig((u, v, z) => stroke(x, size, s, Math.max(0, (Math.abs(z) - 0.073) / (radial - 0.073))))
      b.tube(
        [
          [x, 0, s * r * 0.31],
          [x - 0.026 * size, 0, s * base],
          [x - 0.048 * size, 0, s * (base + 0.067 * size)],
        ],
        [0.087 * size, 0.042 * size, 0.018 * size],
        '#e9b568',
        4,
        8
      )
      // The parapodium divides distally into two flattened leaflike lobes.
      for (const k of sides) {
        function shape(t, u, q) {
          const h = sin(t * PI) ** 0.692
          const reach = base + (radial - base) * t * (k < 0 ? 0.889 : 1)
          const wide = (0.083 * h + 0.016 * (1 - t)) * (2 * u - 1)
          return [
            x - size * (0.022 + 0.161 * t * t + 0.029 * t - wide + k * 0.018 * h),
            size * (k * (0.026 * t + 0.047 * h) + 0.021 * h * q * s + 0.37 * wide),
            s * reach,
          ]
        }
        b.sail(shape, (t, v) => b.mix('#fff3c1', '#c5986d', 0.58 + 0.386 * cos(PI * v)), 43, 13, 12)
        b.tube(
          Array.from({ length: 10 }, (_, i) => shape(i / 9, 0.529, 0.71)),
          (t) => 0.011 * size * (1.039 - t),
          '#f4b330',
          4,
          5
        )
      }
      b.oval(px, py, pz, 0.031 * size, 0.026 * size, 0.071 * size, '#ffc936', 47, 10)
      b.rig(null)
    }
  }
  body(
    b,
    [
      [-2.501, 0.003, -0.003, 0.001],
      [-2.023, 0.06, -0.062, 0.083],
      [-1.446, 0.104, -0.112, 0.124],
      [-0.169, 0.138, -0.133, 0.16],
      [0.973, 0.136, -0.132, 0.158],
      [1.456, 0.126, -0.11, 0.148],
      [1.634, 0.096, -0.079, 0.181],
      [1.745, 0.021, -0.022, 0.067],
      [1.763, 0.002, -0.003, 0.002],
    ],
    (t, v) => b.mix('#ecab64', '#ebeadb', 0.486 + 0.431 * cos(tau * v)),
    43,
    84,
    18
  )
  for (const s of sides) {
    b.oval(1.527, 0.087, s * 0.09, 0.038, 0.029, 0.034, '#281a16', 2, 16)
    b.rig((x, y, z, t) => [0.078 * t, 0.111 * t, s * 0.187 * t * t, 0.81 * t + 1.641 * s])
    b.spine(
      [
        [1.626, 0, s * 0.105],
        [1.87, 0.011, s * 0.13],
        [2.428, 0.067, s * 0.318],
        [2.688, 0.024, s * 0.803],
      ],
      0.023,
      '#e4a348',
      11,
      17,
      7
    )
    b.spine(
      [
        [1.553, 0, s * 0.105],
        [1.706, -0.026, s * 0.174],
        [1.698, 0, s * 0.293],
      ],
      0.029,
      '#e7ab57',
      11,
      9,
      6
    )
    b.rig(null)
  }
  return b.geometry()
}
