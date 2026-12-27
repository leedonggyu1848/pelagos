import { builder, sin, cos, PI, tau } from '../geometry.js'
import { body, sides, blade } from './forms.js'

function fins(b, s) {
  blade(
    b,
    [
      [0, -2.368, -1.634, 0, 0.046, 0.049],
      [0.441, -2.207, -1.542, 0, 0.278, 0.048],
      [0.84, -2.049, -1.788, 0, 0.48, 0.029],
      [1, -1.946, -1.931, 0, 0.564, 0.002],
    ],
    (u, v) => b.mix('#d7e6d8', '#b79999', 0.442 + 0.309 * cos(tau * v)),
    { s, wave: 0.151, kind: 4, n: 17, m: 14 }
  )
}
// Two longer prey-catching tentacles with terminal clubs can reach
// beyond the crown of eight short flexible arms.
function tentacles(b) {
  for (let i = 0; i < 8; i++) {
    const a = (tau * (i + 0.243)) / 8
    const r = 0.151 + 0.039 * sin(12.1 * i)
    const scale = 0.666 + 0.264 * cos(i * 3.19) ** 2
    const path = Array.from({ length: 28 }, (_, j) => {
      const t = j / 27
      const reach = 0.12 + 0.243 * t + 0.109 * sin(t * PI)
      const curl = 5.38 * Math.max(0, (t - 0.48) / 0.52)
      const arm = reach + 0.136 * (1 - cos(curl))
      const v = a + 0.31 * sin(4 * t + i)
      return [
        0.591 + Math.min(1.22 * t, 0.84) * scale + 0.098 * sin(curl),
        arm * cos(v) + r * 0.14,
        arm * sin(v),
      ]
    })
    b.rig((x, y, z, t) => [0.062 * t, 0.068 * t * cos(a), 0.096 * t * sin(a), 0.63 * i + 1.39 * t])
    b.tube(path, (t) => 0.083 * (1 - t) ** 1.32 + 0.003, '#d8968a', 41, 10)
    for (let j = 4; j < 19; j += 2) {
      const [x, y, z] = path[j]
      const size = 0.033 * (1 - j / 27)
      b.oval(x, y - 0.034 * cos(a), z - 0.034 * sin(a), size, size * 0.94, size, '#f5d1ae', 11, 6)
    }
    b.rig(null)
  }
  for (const s of sides) {
    function club(t) {
      return [
        0.599 + 1.794 * t,
        -0.048 - 0.124 * sin(t * PI) + 0.14 * t * t,
        s * (0.125 + 0.237 * t + 0.138 * sin(t * PI * 1.319)),
      ]
    }
    b.rig((x, y, z) => [0.039 * (x - 0.6), 0.094 * (x - 0.6), s * 0.062 * (x - 0.6), s + 2.446 * x])
    const path = Array.from({ length: 29 }, (_, i) => club(i / 28))
    b.tube(
      path,
      (t) =>
        0.024 +
        0.043 * (1 - t) ** 7 +
        0.068 * Math.max(0, sin(PI * Math.max(0, (t - 0.783) / 0.217))) ** 0.674,
      '#f6bd9a',
      41,
      9
    )
    for (let i = 0; i < 8; i++) {
      const t = 0.812 + 0.022 * i
      const [x, y, z] = club(t)
      for (const j of [-1, 1]) {
        const r = 0.026 + 0.054 * sin((PI * (t - 0.78)) / 0.22)
        b.oval(x, y + j * r * 0.642, z - s * r * 0.69, 0.021, 0.018, r * 0.39, '#f8e5c4', 11, 7)
      }
    }
    b.rig(null)
  }
}

export function glass() {
  const b = builder()
  // A copper digestive gland and two lamellar gills, surrounded by
  // a transparent chamber. The ink sac tapers into a muscular funnel.
  b.oval(
    -0.942,
    -0.062,
    0,
    0.825,
    0.116,
    0.149,
    (u, v) => b.mix('#8d3824', '#eeb05e', 0.467 + 0.409 * cos(12 * u + tau * v)),
    11,
    28,
    -0.029
  )
  b.oval(-0.886, -0.153, 0.037, 0.54, 0.064, 0.102, '#2e1423', 11, 19, -0.134)
  b.tube(
    [
      [-0.481, -0.126, 0],
      [-0.12, -0.178, 0],
      [0.136, -0.231, 0],
      [0.526, -0.319, 0],
    ],
    [0.046, 0.116, 0.112, 0.064],
    '#e69e8a',
    41,
    15
  )
  for (const s of sides) {
    const gill = (t) => [-1.318 + t * 1.117, 0.029 + 0.09 * sin(t * PI), s * (0.192 + 0.146 * sin(PI * t))]
    b.tube(
      Array.from({ length: 23 }, (_, i) => gill(i / 22)),
      0.014,
      '#fb9361',
      11,
      6
    )
    for (let i = 0; i < 17; i++) {
      const [x, y, z] = gill(i / 16)
      const r = 0.039 + 0.081 * sin((i * PI) / 16)
      b.oval(x, y, z, r * 0.446, r * 0.926, 0.038, '#efb7b1', 4, 9, -0.316)
    }
  }
  body(
    b,
    [
      [-2.379, 0.006, -0.005, 0.002],
      [-1.831, 0.264, -0.216, 0.239],
      [-1.118, 0.526, -0.437, 0.491],
      [-0.495, 0.564, -0.477, 0.511],
      [-0.078, 0.487, -0.469, 0.429],
      [0.156, 0.354, -0.301, 0.327],
      [0.237, 0.178, -0.161, 0.194],
    ],
    (t, v) => b.mix('#85abc3', '#f4b494', 0.473 + 0.396 * cos(3.481 * t + tau * v)),
    43,
    72,
    40
  )

  for (const s of sides) fins(b, s)
  b.oval(0.384, 0.052, 0, 0.387, 0.241, 0.308, '#ddad9b', 41, 27)
  for (const s of sides) {
    b.oval(0.407, 0.039, s * 0.291, 0.224, 0.218, 0.16, '#53474b', 8, 25)
    b.eye(0.414, 0.076, s * 0.389, 0.177, '#8e7137', s, {
      pupil: 0.802,
      elevation: 0.176,
      deep: 0.516,
      eyelid: '#af6c50',
    })
    b.oval(0.389, -0.122, s * 0.374, 0.092, 0.069, 0.081, '#76a9bf', 42, 14)
  }
  tentacles(b)
  return b.geometry()
}
