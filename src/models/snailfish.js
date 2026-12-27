import { builder, sin, cos, tau, PI } from '../geometry.js'
import { body, sides, cap, clamp } from './forms.js'

function anatomy(b) {
  // Render the internal opaque skeleton and gills before the jelly coat.
  for (let i = 0; i < 60; i++) {
    const t = i / 60,
      x = -2.36 + 3.976 * t
    const h = 0.049 - 0.057 * cos(3 * t + 0.1),
      r = 0.016 + 0.031 * t
    b.oval(x, h, 0, 0.042, r, r * 0.83, i % 2 ? '#e1a8a6' : '#ffc3bf', 55, 8)
    for (const s of sides)
      b.spike([x, h, 0], [x - 0.042 - 0.061 * t, h + s * (0.034 + 0.101 * t), 0], r * 0.41, '#eac1bb', 55)
  }
  // An asymmetrical visceral mass leaves the vertebral column visible.
  b.oval(0.886, -0.069, -0.067, 0.557, 0.194, 0.211, '#c67262', 55, 21, 0.179)
  b.oval(1.069, -0.084, 0.093, 0.326, 0.192, 0.214, '#ac565c', 55, 23, -0.381)
  b.tube(
    [
      [1.561, 0.063, 0.002],
      [1.227, -0.091, 0.143],
      [0.728, -0.132, 0.166],
      [0.379, -0.079, 0.098],
      [0.221, -0.138, 0.076],
      [0.437, -0.241, 0.041],
      [0.819, -0.213, 0.11],
      [0.516, -0.196, -0.05],
      [0.114, -0.262, 0],
    ],
    (u) => 0.032 + 0.041 * sin(PI * u) + 0.009 * cos(53 * u),
    '#f4a495',
    55,
    10,
    44
  )
  b.tube(
    [
      [1.553, 0.014, 0.064],
      [1.101, 0.064, 0.109],
      [0.381, 0.035, 0.06],
      [-0.504, 0.007, 0.042],
      [-1.719, -0.024, 0.034],
    ],
    (u) => 0.018 * (1 - 0.669 * u),
    '#a53541',
    55,
    8,
    51
  )
  b.oval(1.937, 0.116, 0, 0.346, 0.233, 0.312, '#e69d99', 55, 25)
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = 1.421 + 0.051 * i
      b.tube(
        [
          [x - 0.105, 0.309, 0.261 * s],
          [x - 0.104, 0.11, 0.384 * s],
          [x, -0.078, 0.367 * s],
          [x + 0.153, -0.263, 0.249 * s],
        ],
        0.025,
        '#d66665',
        55,
        9,
        17
      )
    }
    for (let j = 0; j < 18; j++) {
      const t = j / 17
      const x = 1.538 + 0.117 * t * t,
        y = 0.279 - 0.461 * t,
        z = 0.239 + 0.114 * sin(PI * t)
      b.tube(
        [
          [x, y, z * s],
          [x - 0.113, y + 0.091 * (0.467 - t), (z + 0.031) * s],
          [x - 0.268, y + 0.263 * (0.529 - t), z * 0.91 * s],
        ],
        (t) => 0.016 * (1 - t * 0.61),
        '#c64a59',
        55,
        6,
        9
      )
    }
  }
}

function fins(b, shape, s) {
  // Smooth dorsal and anal finfolds with fine lepidotrichia.
  const start = -2.665,
    end = s > 0 ? 1.289 : 0.617
  const point = (u, v, q) => {
    const x = start + (end - start) * u
    const [yc, ry] = shape.ring(x)
    const h = 0.194 * sin(PI * u) ** 0.49 * (0.911 + 0.503 * cos(tau * u) + 0.316 * sin(12.76 * u))
    return [
      x - v * (0.053 + 0.197 * sin(PI * u)),
      yc + s * (ry * (0.72 + 0.281 * v) + h * v),
      q * 0.0151 * sin(u * PI),
    ]
  }
  b.sail(point, (u, v) => b.mix('#f0dbde', '#c7bec9', v), 79, 108, 14)
  const n = s > 0 ? 55 : 48
  for (let i = 1; i <= n; i++) {
    const u = i / (n + 1)
    b.spine([point(u, 0.08, 0), point(u, 0.557, 0), point(u, 0.968, 0)], 0.0067, '#fff8e5', 79, 6, 5)
  }
}

function fan(b, s, small) {
  // The lower lobe is separated by a conspicuous notch.
  const point = (u, v, q) => {
    const angle = small ? 1.042 + v * 1.097 : -1.334 + v * 2.571
    const reach = small ? 0.484 : 1.029
    const l = reach * (0.907 + 0.167 * sin(PI * v) + 0.006 * cos(17 * PI * v) * u)
    const base = small ? 1.247 : 1.226
    const x = base - u * l * cos(angle) + 0.054 * sin(PI * u)
    const y = small ? -0.089 - u * l * sin(angle) : -0.082 - u * 0.616 * l * sin(angle)
    const z = 0.411 + (0.321 + 0.376 * cos(angle)) * u + 0.133 * sin(PI * u) + 0.021 * q * u
    return [x, y, s * z]
  }
  b.rig((x, y, z, u, v) => [u * 0.044, u * 0.124, s * 0.221 * u, s * 0.326 - u * 1.633 + 1.31 * y])
  b.sail(point, (u, v) => b.tint(b.mix('#efafa7', '#ecd7e0', u), 0.79 + 0.163 * sin(12.6 * v)), 80, 30, 46)
  const n = small ? 8 : 22
  for (let j = 0; j < n; j++) {
    const v = (j + 0.51) / n
    const path = Array.from({ length: 13 }, (_, i) => point(i / 12, v, 0))
    b.rig((x, y, z, u) => [u * 0.044, u * 0.124, s * 0.221 * u, s * 0.326 - u * 1.633 + 1.31 * y])
    b.tube(path, (u) => 0.012 * (1 - u * 0.81), '#f1dfd9', 79, 5)
  }
  b.rig(null)
}

export function snailfish() {
  const b = builder()
  anatomy(b)
  const pigment = (u, v, [x, y, z]) => {
    const blush =
      0.346 * Math.exp(-((x - 1.36) ** 2 + (y - 0.129) ** 2) * 9.51) +
      0.113 * cos(6.26 * x + 0.894 * sin(8.34 * y))
    const tone = b.mix('#e3d6dd', '#f5ab9f', clamp(0.182 + blush))
    return b.tint(tone, 0.883 + 0.134 * cos(x * 2.14 + y * 3.15) + 0.063 * sin(17 * x + 9 * y))
  }
  const shape = body(
    b,
    [
      [-2.701, -0.003, -0.021, 0.007],
      [-2.497, 0.028, -0.051, 0.021],
      [-2.276, 0.039, -0.071, 0.029],
      [-1.794, 0.079, -0.101, 0.052],
      [-1.409, 0.122, -0.128, 0.073],
      [-0.837, 0.161, -0.198, 0.098],
      [-0.482, 0.208, -0.227, 0.139],
      [-0.074, 0.287, -0.295, 0.211],
      [0.553, 0.494, -0.349, 0.358],
      [1.007, 0.601, -0.388, 0.441],
      [1.471, 0.669, -0.423, 0.512],
      [1.816, 0.646, -0.398, 0.513],
      [2.103, 0.538, -0.313, 0.446],
      [2.279, 0.384, -0.224, 0.341],
      [2.421, 0.167, -0.153, 0.213],
      [2.466, 0.058, -0.114, 0.116],
      [2.475, -0.032, -0.079, 0.028],
    ],
    pigment,
    78,
    108,
    48
  )
  for (const s of sides) {
    b.eye(2.111, 0.138, 0.431 * s, 0.058, '#706456', s, { elevation: 0.137, tilt: 0.291, eyelid: '#dca5a1' })
    b.oval(...shape.on(2.289, 0.096, s, 0.004), 0.016, 0.008, 0.01, '#945451', 11, 11)
    b.spine(
      [
        shape.on(1.756, 0.376, s, 0.006),
        shape.on(1.684, 0.128, s, 0.019),
        shape.on(1.778, -0.193, s, 0.011),
        shape.on(1.85, -0.246, s, 0.003),
      ],
      0.018,
      '#ffddd4',
      11,
      20,
      9
    )
    for (let i = 0; i < 9; i++) {
      const t = i * 0.121
      b.oval(
        ...shape.on(1.765 + 0.531 * t, 0.007 - 0.199 * t + 0.053 * cos(6 * t), s, 0.006),
        0.011,
        0.009,
        0.006,
        '#e6a696',
        11,
        8
      )
    }
    fins(b, shape, s)
    fan(b, s, false)
    fan(b, s, true)
  }
  // The maxilla stays in place. Stretch the buccal cavity as the
  // lower lip descends. The narrow tube becomes the edge of the opening.
  const arc = (u) => {
    const z = 2 * u - 1
    const x = 2.482 - 0.288 * z * z
    const y = -0.074 - 0.087 * z * z
    const edge = shape.on(x, y, Math.sign(z), 0.011)
    return [x, y, edge[2] * clamp(Math.abs(z) * 9.48)]
  }
  b.grid(
    36,
    8,
    (u, v) => {
      const [x, y, z] = arc(u)
      return [x - 0.017 * sin(v * PI), y + 0.017 - 0.039 * v, z]
    },
    (u, v) => b.mix('#51333b', '#990f27', 0.116 + 0.239 * cos(v * 6.28)),
    81
  )
  for (const s of sides) {
    const path = Array.from({ length: 37 }, (_, i) => {
      const [x, y, z] = arc(i / 36)
      return [x, y + 0.027 * s, z]
    })
    b.tube(
      path,
      (u) => 0.021 * (0.45 + 0.55 * sin(PI * u)),
      s === 1 ? '#f6c0b8' : '#ffe7d0',
      s === 1 ? 11 : 82,
      10
    )
  }
  b.oval(2.266, -0.165, 0, 0.205, 0.061, 0.192, '#ffd4be', 82, 24, 0.284)
  b.oval(1.416, -0.378, 0, 0.113, 0.041, 0.087, '#efc9b8', 11, 20)
  return b.geometry()
}
