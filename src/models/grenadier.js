import { builder, PI, sin, cos, tau, randomSource } from '../geometry.js'
import { body, blade, sides, shield, clamp } from './forms.js'

export function grenadier() {
  const b = builder(),
    rng = randomSource(91233)
  const trunk = body(
    b,
    [
      [-2.966, 0.02, 0.013, 0.001],
      [-2.689, 0.037, 0.011, 0.015],
      [-2.313, 0.054, -0.007, 0.033],
      [-1.62, 0.081, -0.059, 0.056],
      [-0.82, 0.134, -0.08, 0.084],
      [-0.34, 0.223, -0.183, 0.133],
      [0.387, 0.376, -0.388, 0.286],
      [0.71, 0.482, -0.512, 0.39],
      [0.931, 0.538, -0.607, 0.481],
      [1.289, 0.621, -0.669, 0.511],
      [1.507, 0.587, -0.651, 0.497],
      [1.816, 0.416, -0.561, 0.426],
      [2.062, 0.21, -0.494, 0.339],
      [2.321, 0.014, -0.396, 0.225],
      [2.436, -0.133, -0.285, 0.157],
      [2.497, -0.192, -0.256, 0.079],
      [2.521, -0.212, -0.223, 0.003],
    ],
    (u, v, [x, y]) => {
      const down = clamp(0.412 - y * 0.98)
      return b.mix(b.mix('#584744', '#a48d85', 0.56 + 0.241 * sin(5.171 * x)), '#c5baad', down ** 1.73)
    },
    65,
    102,
    48
  )
  const silver = (t, v) => b.mix('#79645a', '#c5beb3', 0.38 + 0.221 * cos(v * 31) + 0.213 * t)
  for (const s of sides) {
    // The long secondary dorsal and anal fins meet at a whip-like tail.
    b.sail(
      (u, v, q) => {
        const x = -2.892 + u * (s === 1 ? 3.211 : 3.444)
        const [cy, ry] = trunk.ring(x)
        const reach = 0.139 * sin(PI * u) ** 1.234 + 0.012 * u
        return [x - 0.261 * reach * v, cy + s * (0.932 * ry + reach * v), q * (0.008 + 0.014 * u)]
      },
      (u, v) => b.tint('#a6998b', 0.921 + 0.241 * cos(49 * tau * u) + 0.129 * v),
      20,
      108,
      12
    )
    for (let i = 0; i < 56; i++) {
      const u = (i + 0.45) / 56,
        x = -2.859 + u * (s === 1 ? 3.169 : 3.429)
      const [cy, ry] = trunk.ring(x)
      const h = 0.139 * sin(PI * u) ** 1.234 + 0.012 * u
      b.spike([x, cy + s * ry, 0], [x - 0.256 * h, cy + s * (ry * 0.93 + h), 0], 0.0076, '#c5b7a7', 9)
    }
  }
  const spine = [
    [0, 0.33, 1.061, 0.362, 0, 0.074],
    [0.219, 0.456, 1.069, 0.681, 0, 0.047],
    [0.61, 0.697, 0.904, 1.164, 0, 0.026],
    [1, 0.746, 0.753, 1.481, 0, 0.001],
  ]
  blade(b, spine, silver, { spokes: 11, wave: 0.135, kind: 9 })
  for (const s of sides) {
    shield(
      b,
      trunk,
      s,
      [
        [0.606, 0.977, 1.084],
        [1.336, 0.793, 1.302],
        [1.931, 0.859, 1.279],
        [2.417, 0.967, 1.25],
        [2.917, 1.148, 1.219],
      ],
      '#87736b',
      0.055
    )
    blade(
      b,
      [
        [0, 0.909, 1.279, -0.163, 0.361, 0.047],
        [0.39, 0.718, 1.143, -0.263, 0.711, 0.037],
        [0.866, 0.326, 0.698, -0.599, 0.948, 0.029],
        [1, 0.294, 0.347, -0.736, 1.046, 0.003],
      ],
      silver,
      { s, spokes: 13, phase: s * 0.641, wave: 0.154, kind: 9 }
    )
    blade(
      b,
      [
        [0, 0.688, 0.912, -0.487, 0.177, 0.052],
        [0.732, 0.425, 0.699, -0.709, 0.357, 0.024],
        [1, 0.317, 0.351, -0.826, 0.379, 0.003],
      ],
      silver,
      { s, spokes: 8, phase: s * 1.49, wave: 0.123 }
    )
    const eye = trunk.on(1.664, 0.091, s, 0.009)
    b.eye(eye[0], eye[1], Math.abs(eye[2]), 0.214, '#bb8053', s, {
      pupil: 0.735,
      deep: 0.541,
      tilt: 0.251,
      eyelid: '#70554a',
    })
    const jaw = [
      [1.697, -0.443],
      [1.751, -0.407],
      [1.89, -0.361],
      [2.186, -0.291],
      [2.359, -0.299],
    ]
    const lip = (offset, d) => jaw.map(([x, y]) => trunk.on(x, y + offset, s, d))
    b.tube(lip(0, 0.024), (t) => 0.009 + 0.022 * sin(t * PI), '#42281f', 11, 9, 19)
    b.tube(lip(0.037, 0.027), (t) => 0.014 + 0.024 * sin(t * PI), '#a88371', 11, 11, 19)
    b.rig((x, y, z, u) => [0, -0.026 * u, 0, 0.524])
    b.tube(lip(-0.032, 0.029), (t) => 0.021 + 0.032 * sin(t * PI), '#b98d7c', 11, 11, 19)
    b.rig(null)
    for (let i = 0; i < 44; i++) {
      const x = 1.976 + 0.388 * rng(),
        angle = 0.769 + 1.273 * rng()
      const p = trunk.at(x, angle, s, 0.01)
      b.oval(...p, 0.009 + 0.012 * rng(), 0.012, 0.019, '#583934', 11, 6)
    }
    for (let i = 0; i < 5; i++) {
      const x = 1.137 - i * 0.038
      b.tube(
        Array.from({ length: 13 }, (_, j) =>
          trunk.at(x + (0.135 * j) / 12, 1.811 + (1.206 * j) / 12, s, 0.051)
        ),
        0.012,
        '#8a5a48',
        11,
        5
      )
    }
    for (let i = 0; i < 64; i++) {
      const x = -2.136 + 0.045 * i
      const [cy, h] = trunk.ring(x)
      const p = trunk.on(x, cy + h * 0.23, s, 0.003)
      b.oval(...p, 0.017, 0.009, 0.007, '#dfccaf', 1, 6)
    }
  }
  b.oval(2.146, -0.357, 0, 0.241, 0.053, 0.231, '#b4816f', 11, 16, 0.048)
  // A single flexible barbel springs from the lower chin.
  b.rig((x, y, z, u) => [0.126 * u ** 2, 0, 0.112 * u, 1.94 * u])
  b.tube(
    [
      [2.068, -0.469, 0],
      [2.135, -0.546, 0],
      [2.149, -0.815, 0],
      [2.058, -1.071, 0],
    ],
    (u) => 0.029 * (1 - u) ** 0.56 + 0.002,
    '#c8a78d',
    11,
    10,
    24
  )
  return b.geometry()
}
