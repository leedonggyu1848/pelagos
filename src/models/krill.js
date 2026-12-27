import { builder, cos, sin, PI, tau } from '../geometry.js'
import { body, sides, clamp } from './forms.js'

const shell = '#edb99e',
  scarlet = '#b02317',
  coral = '#d98655'
function photophore(b, x, y, z, r) {
  b.oval(x, y, z, r, r * 0.81, r, '#183c53', 8, 8)
  b.oval(x, y - 0.36 * r, z + Math.sign(z) * r * 0.551, r * 0.72, r * 0.569, r * 0.594, '#60cde0', 42, 8)
}
function fan(b, s, j) {
  const length = 0.556 + 0.116 * j
  const theta = s * (0.217 + 0.296 * j)
  b.rig((x, y, z, u) => [0, 0.027 * u, 0.055 * s * u, 1.066 * j])
  b.sail(
    (u, v, q) => {
      const breadth = sin(u * PI) ** 0.616 * (0.211 + 0.043 * j)
      const x = -1.553 - u * length * cos(theta)
      return [
        x,
        0.004 + 0.293 * (x + 1.334) - 0.213 * u + 0.028 * q * sin(PI * u),
        0.052 * s + length * u * sin(theta) + (v - 0.5) * breadth,
      ]
    },
    (u, v) => b.tint(b.mix(coral, '#d4bec2', u), 0.873 + 0.273 * sin(28 * v)),
    9,
    13,
    12
  )
  b.rig(null)
}
function basket(b, s, i) {
  const x = 0.196 + i * 0.108
  const spread = 0.241 + 0.095 * cos(i * 0.985)
  const phase = -0.353 * i
  const pts = [
    [x, 0.018, 0.136 * s],
    [x + 0.091, -0.167, s * spread],
    [x + 0.197, -0.296, s * 0.26],
    [x + 0.342, -0.337, 0.197 * s],
    [x + 0.392, -0.347, 0.133 * s],
  ]
  b.rig((x, y) => {
    const u = clamp(-y / 0.367)
    return [u * 0.071, u * 0.049, u * 0.02 * s, phase]
  })
  b.tube(pts, [0.026, 0.023, 0.016, 0.01, 0.002], coral, 1, 6)
  for (let j = 0; j < 6; j++) {
    const [x0, y0, z0] = pts[1 + Math.floor(j / 3)].map(
      (v, k) => v + ((pts[2 + Math.floor(j / 3)][k] - v) * (j % 3)) / 3
    )
    b.tube(
      [
        [x0, y0, z0],
        [x0 + 0.106, y0 - 0.12, z0 * 0.891],
        [x0 + 0.116, y0 - 0.165, z0 * 0.799],
      ],
      [0.007, 0.004, 0.0008],
      j % 2 === 0 ? '#eba353' : '#b94826',
      1,
      3
    )
  }
  b.rig(null)
}

export function krill() {
  const b = builder()
  // Digestive tract and exposed branchial filaments sit beneath the
  // transparent segmented carapace. No solid painted pink abdomen.
  b.oval(0.533, 0.118, 0, 0.368, 0.128, 0.123, '#b45625', 11, 17)
  for (const s of sides) {
    for (let i = 0; i < 7; i++) {
      b.oval(
        0.208 + i * 0.062,
        -0.016,
        0.179 * s,
        0.047,
        0.129,
        0.053,
        (u, v) => b.mix('#771516', '#ef6951', 0.51 + 0.344 * cos(tau * 3 * u)),
        11,
        11,
        0.196
      )
      basket(b, s, i)
    }
    b.tube(
      [
        [0.844, 0.148, 0],
        [1.032, 0.19, 0.187 * s],
      ],
      0.066,
      coral,
      1,
      9
    )
    b.oval(1.043, 0.203, 0.198 * s, 0.136, 0.132, 0.115, '#200d0f', 14, 21)
    b.tube(
      [
        [0.938, 0.112, 0.108 * s],
        [1.166, 0.109, 0.124 * s],
        [1.307, 0.119, 0.15 * s],
      ],
      [0.04, 0.027, 0.016],
      coral,
      1,
      7
    )
    for (let j = 0; j < 2; j++) {
      const path = Array.from({ length: 25 }, (_, k) => {
        const t = k / 24
        return [
          1.279 + (1.454 - 0.216 * j) * t - 0.281 * t ** 2,
          0.115 + 0.214 * sin(t * 2.731) - 0.276 * j * t + (j ? -0.497 : 0.264) * t ** 3,
          s * (0.149 + 0.348 * t + 0.166 * j * t * t),
        ]
      })
      b.rig((x, y, z, u) => [0, 0.107 * u * u, 0.071 * s * u, 2.585 * u + 2.614 * j])
      b.tube(path, (u) => 0.003 + 0.011 * (1 - u) ** 2, j ? '#ecbd88' : '#eb8864', 1, 4)
    }
    b.rig(null)
    photophore(b, 0.586, -0.141, 0.168 * s, 0.031)
    photophore(b, 0.041, -0.138, 0.142 * s, 0.027)
    for (let j = 0; j < 2; j++) fan(b, s, j)
  }
  const joint = (j) => {
    const f = j / 6
    const x = 0.114 - 1.791 * f
    return [x, 0.097 - 0.174 * f * f, 0.247 - 0.15 * f ** 3, 0.182 - 0.116 * f ** 2]
  }
  b.tube(
    Array.from({ length: 7 }, (_, j) => {
      const [x, y] = joint(j)
      return [x, y + 0.031, 0]
    }),
    0.021,
    '#bc5445',
    11,
    6
  )
  for (let i = 0; i < 6; i++) {
    const [x, y, h, w] = joint(i),
      [x1, y1, h1, w1] = joint(i + 1)
    if (i < 5)
      for (const s of sides) {
        const phase = -i * 0.968 + 1.801
        const ry = y - h * 0.8
        // Pleopods accelerate water in successive travelling strokes.
        b.rig((x, y) => {
          const u = clamp((ry - y) / 0.414)
          return [0.182 * u, 0.069 * u, 0.02 * u * s, phase + 0.253 * u]
        })
        b.tube(
          [
            [x - 0.132, ry, w * s * 0.56],
            [x - 0.078, ry - 0.13, w * s * 0.78],
            [x - 0.149, ry - 0.267, w * s],
            [x - 0.229, ry - 0.362, w * s * 0.721],
          ],
          [0.036, 0.036, 0.023, 0.004],
          shell,
          1,
          6
        )
        for (let j = 0; j < 3; j++) {
          b.tube(
            [
              [x - 0.149, ry - 0.267, w * s],
              [x - 0.194 - j * 0.027, ry - 0.362, w * s],
              [x - 0.31 - j * 0.03, ry - 0.414, w * s * 0.879],
            ],
            [0.011, 0.007, 0.001],
            coral,
            9,
            3
          )
        }
        b.rig(null)
        if (i < 4) photophore(b, x - 0.201, y - h * 0.792, w * 0.61 * s, 0.034)
      }
    b.oval(
      x - 0.137,
      y + 0.031,
      0,
      0.178,
      0.586 * h,
      w * 0.737,
      (u, v) => b.mix('#e1c8ae', '#b9715e', 0.311 * cos(tau * v) + 0.316),
      41,
      12
    )
    b.hull(
      [
        [x1 - 0.007, y1, h1 * 0.969, w1 * 0.988],
        [x1, y1, h1, w1],
        [x - 0.106, y, h + 0.009, w + 0.013],
        [x + 0.005, y, h * 0.994, w * 0.973],
      ],
      (u, v) => b.tint(b.mix(shell, scarlet, u < 0.32 ? 0.316 : 0.049), 1 + 0.29 * sin(tau * v * 3)),
      41,
      16
    )
  }
  body(
    b,
    [
      [0.014, 0.284, -0.108, 0.134],
      [0.198, 0.352, -0.154, 0.216],
      [0.516, 0.38, -0.121, 0.251],
      [0.843, 0.372, -0.039, 0.218],
      [0.979, 0.267, 0.016, 0.138],
      [1.172, 0.159, 0.117, 0.027],
    ],
    (u, v) => b.tint(b.mix('#e5987d', '#f2cebc', u), 0.91 + 0.09 * sin(tau * v * 3)),
    41,
    31,
    19
  )
  return b.geometry()
}
