import { builder, vec, randomSource, sin, cos, PI, tau } from '../geometry.js'
import { body, sides, clamp } from './forms.js'

export function kingcrab() {
  const b = builder(),
    rng = randomSource(351)
  const gold = '#ef8038',
    white = '#ffd39e',
    burnt = '#aa3917'
  const chitin = (u, v, [x, y, z]) =>
    b.tint(
      b.mix(gold, white, clamp(0.411 - 0.77 * y + 0.201 * sin(26 * x + 35 * y + 12 * z))),
      0.912 + 0.131 * cos(31 * z - 4 * x)
    )
  const spike = (p, dir, r) => {
    const tip = vec(...p).add(vec(...dir))
    const neck = vec(...p).lerp(tip, 0.34)
    neck.y -= 0.016
    b.tube([p, neck.toArray(), tip.toArray()], [r, r * 0.448, 0.001], (u) => b.mix(burnt, white, u), 8, 7)
  }
  const shell = body(
    b,
    [
      [-1.02, 0.049, 0.022, 0.081],
      [-0.951, 0.194, -0.102, 0.422],
      [-0.703, 0.311, -0.186, 0.687],
      [-0.334, 0.343, -0.241, 0.716],
      [0.023, 0.354, -0.206, 0.668],
      [0.365, 0.262, -0.18, 0.51],
      [0.559, 0.197, -0.154, 0.349],
      [0.712, 0.124, -0.056, 0.132],
      [0.799, 0.11, 0.069, 0.014],
    ],
    chitin,
    8,
    40,
    36
  )
  b.oval(-0.48, -0.185, 0, 0.513, 0.142, 0.423, '#deb18e', 1, 18)
  // A large median rostrum and rows of smaller lateral and gastric spines.
  spike([0.584, 0.119, 0], [0.588, 0.173, 0], 0.107)
  for (let i = 0; i < 5; i++)
    spike(shell.at(-0.79 + i * 0.279, 0, 1, -0.038), [-0.139 + i * 0.061, 0.313 + 0.394 * rng(), 0], 0.107)
  for (const s of sides) {
    for (let i = 0; i < 60; i++) {
      const x = -0.921 + rng() * 1.497,
        t = 0.23 + 1.36 * rng()
      const p = shell.at(x, t, s, -0.018)
      const tall = i < 12,
        length = tall ? 0.173 + 0.251 * rng() : 0.061 + 0.096 * rng()
      spike(
        p,
        [(x + 0.157) * length * 0.76, (0.236 + 0.97 * cos(t)) * length, s * sin(t) * length],
        tall ? 0.077 : 0.049
      )
    }
    for (let i = 0; i < 4; i++) {
      const z = (0.19 + 0.061 * i) * s
      b.spine(
        [
          [0.361, 0.054, z],
          [0.531, -0.17, z],
          [0.242, -0.266, z],
        ],
        0.064,
        chitin,
        1,
        7,
        8
      )
    }
    b.tube(
      [
        [0.442, 0.034, s * 0.238],
        [0.742, 0.187, s * 0.317],
        [0.874, 0.25, s * 0.358],
      ],
      [0.103, 0.071, 0.05],
      chitin,
      8,
      12
    )
    b.oval(0.882, 0.251, s * 0.362, 0.081, 0.088, 0.092, '#220e05', 14, 14)
    b.spine(
      [
        [0.469, 0.049, 0.312 * s],
        [0.936, 0.113, 0.651 * s],
        [1.56, 0.019, 0.951 * s],
      ],
      0.023,
      '#f9bb76',
      8,
      18,
      7
    )
    // Three pairs of visible walking legs with a much smaller fourth pair tucked away.
    for (let i = 0; i < 3; i++) {
      const x = 0.127 - i * 0.411,
        f = 0.882 - i * 0.956
      const z = 2.51 - 0.211 * Math.abs(f)
      const chain = [
        [x, -0.084, 0.414 * s],
        [x + f * 0.296, -0.093, 0.931 * s],
        [x + f * 0.976, 0.236, (z - 0.919) * s],
        [x + f * 1.143, 0.189, (z - 0.767) * s],
        [x + f * 1.397, -0.253, z * s],
        [x + f * 1.451, -0.663, (z + 0.249) * s],
        [x + f * 1.511, -0.842, (z + 0.23) * s],
      ]
      const phase = PI * i + s * 1.541 + i * 0.14
      b.rig((x, y, z) => [0.217 * clamp((Math.abs(z) - 0.59) / 1.91), 0, 0.048 * s, phase])
      const radii = [0.103, 0.091, 0.082, 0.071, 0.049, 0.021, 0.001]
      for (let j = 0; j < 6; j++) {
        const a = chain[j],
          c = chain[j + 1],
          r = radii[j]
        b.tube([a, c], [r, radii[j + 1]], j < 5 ? chitin : burnt, 1, 10)
        if (j > 4) continue
        b.oval(...a, r * 1.011, r, r, gold, 8, 9)
        for (let q = 0; q < (j === 2 ? 1 : 7); q++) {
          const p = vec(...a).lerp(vec(...c), q * 0.141)
          const t = q * 2.418
          spike(p.toArray(), [r * 1.96 * cos(t), r * (1.36 + 2 * sin(t)), s * r * 1.221], r * 0.548)
        }
      }
      b.rig(null)
    }
    b.tube(
      [
        [-0.713, -0.091, 0.571 * s],
        [-0.709, -0.301, 0.496 * s],
        [-0.414, -0.21, 0.327 * s],
      ],
      [0.071, 0.054, 0.012],
      chitin,
      8,
      9,
      0
    )
    const z = s * 0.681,
      f = s === 1 ? 1 : 0.768
    b.rig((x, y, z) => [0.063 * x, 0.079 * x, 0.061 * s * x, s * 1.139])
    b.tube(
      [
        [0.142, -0.113, 0.312 * s],
        [0.585, -0.167, 0.953 * s],
        [1.023, -0.22, z],
        [1.462, -0.375, z],
      ],
      [0.155, 0.124, 0.094, 0.079],
      chitin,
      8,
      14
    )
    b.oval(1.314, -0.302, z, 0.324, 0.156 * f, 0.198 * f, chitin, 8, 18, -0.304)
    for (let i = 0; i < 23; i++) {
      const t = i * 2.13,
        x = 0.411 + i * 0.046
      const p = [x, -0.096 - 0.176 * x + 0.096 * cos(t), z + 0.127 * sin(t)]
      spike(p, [0.076, 0.127 * cos(t), 0.103 * sin(t)], 0.047)
    }
    for (const k of sides) {
      const m = z + 0.104 * f * k
      b.rig((x, y, z) => [0.063 * x, 0.079 * x, 0.061 * s * x - 0.034 * k, s * 1.139])
      b.tube(
        [
          [1.342, -0.308, m],
          [1.601, -0.409, m + 0.018 * k],
          [1.86, -0.522, z + 0.096 * k],
          [1.96, -0.547, z + 0.043 * k],
        ],
        (u) => 0.114 * f * (1 - u) ** 0.769,
        (u) => b.mix(white, '#a95b34', u ** 4),
        12,
        11,
        15
      )
      for (let j = 0; j < 6; j++) {
        const x = 1.54 + j * 0.053
        b.oval(x, -0.384 - j * 0.024, z + k * 0.054, 0.023, 0.029, 0.028, '#e1bc83', 12, 7)
      }
    }
    b.rig(null)
  }
  return b.geometry()
}
