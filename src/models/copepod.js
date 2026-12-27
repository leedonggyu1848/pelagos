import { builder, PI, sin, cos, tau } from '../geometry.js'
import { body, sides, clamp } from './forms.js'

// Delicate bristles are sampled from their supporting curves. They
// share displacements with the segment where they are attached.
function setae(b, point, reach, n, side) {
  for (let j = 1; j < n; j++) {
    const t = j / n
    const [x, y, z] = point(t)
    const r = reach * (0.683 + 0.321 * cos(5.141 * t))
    b.tube(
      [
        [x, y, z],
        [x - r * 0.311, y + r * 0.53, z + side * r * 0.452],
        [x - r * 0.96, y + r * 0.737, z + side * r * 0.703],
      ],
      [0.005, 0.003, 0.001],
      '#f6bc71',
      11,
      3
    )
  }
}
export function copepod() {
  const b = builder()
  // A median eye, a coloured digestive tract, and a refractive oil sac.
  b.oval(
    0.509,
    0.065,
    0,
    0.683,
    0.157,
    0.161,
    (u, v) => b.mix('#c74220', '#ffa634', clamp(0.29 + 0.37 * sin(5 * tau * u) + 0.335 * cos(tau * v))),
    11,
    28,
    0.154
  )
  b.oval(0.591, 0.207, -0.004, 0.487, 0.082, 0.093, '#edb549', 11, 21, 0.083)
  b.oval(1.539, 0.155, 0, 0.081, 0.087, 0.105, '#e31314', 13, 17)
  b.oval(1.574, 0.159, 0, 0.044, 0.048, 0.105, '#970609', 2, 16)
  const coat = (u, v) => b.mix('#d46f2c', '#f4c697', 0.614 + 0.372 * cos(tau * v * 3.41 + u))
  for (const s of sides) {
    const feeler = (t) => {
      const u = 0.36 + 2.622 * t
      const x = 1.314 - 2.792 * t - 0.431 * t * t
      return [x, 0.117 + 0.488 * sin(u) - 0.134 * t, s * (0.604 * t + 0.354 * sin(u))]
    }
    b.rig((x, y, z) => {
      const t = clamp((1.41 - x) / 3.173)
      return [0, t * 0.172, 0.177 * t * s, 2.83 + 2.614 * t]
    })
    b.tube(
      Array.from({ length: 48 }, (_, i) => feeler(i / 47)),
      (u) => 0.006 + 0.029 * (1 - u) ** 1.41,
      (u, v) => b.tint(coat(u, v), 1 + 0.28 * cos(23 * tau * u)),
      1,
      7
    )
    for (let j = 0; j < 13; j++) {
      const t = j / 14
      b.oval(
        ...feeler(t),
        0.032 - 0.011 * t,
        0.03 - 0.018 * t,
        0.034 - 0.019 * t,
        '#e2a35b',
        1,
        7,
        0.21 * sin(t * 5.21)
      )
    }
    setae(b, feeler, 0.123, 26, s)
    b.rig(null)
    // The five pairs of thoracic legs progressively turn into a stroke
    // during a jump. Fine branches splay on the recovery stroke.
    for (let j = 0; j < 5; j++) {
      const k = 1 - j / 6
      const x = 0.962 - 0.224 * j
      const point = (t) => [
        x - 0.195 * t + 0.101 * sin(PI * t * 1.5),
        -0.116 - t * (0.278 + 0.223 * k),
        s * (0.157 + 0.12 * sin(PI * t)),
      ]
      const phase = -0.729 * j
      b.rig((x, y) => {
        const t = clamp((-y - 0.115) / (0.278 + 0.223 * k))
        return [0.144 * t, 0.071 * t, s * 0.044 * t, phase + 0.285 * t]
      })
      b.tube(
        Array.from({ length: 9 }, (_, i) => point(i / 8)),
        (t) => 0.046 * (1 - t) + 0.006,
        coat,
        1,
        6
      )
      for (let i = 0; i < 2; i++) {
        const [u, v, w] = point(0.28 + 0.346 * i)
        b.tube(
          [
            [u, v, w],
            [u - 0.132, v - 0.156, w + s * 0.046],
            [u - 0.311, v - 0.251, w + s * 0.066],
          ],
          [0.016, 0.012, 0.002],
          coat,
          41,
          5
        )
      }
      setae(b, (t) => point(0.516 + 0.467 * t), -0.079, 7, s)
      b.rig(null)
    }
    // Twin caudal rami with a setal fan.
    b.oval(-1.039, -0.119, 0.067 * s, 0.143, 0.056, 0.064, '#c9985c', 41, 14, 0.145)
    for (let j = 0; j < 5; j++) {
      const l = (j - 2) / 2
      b.rig((x, y, z, u) => [0.008 * u, 0.066 * u, 0.073 * s * u, 1.367 * l + 0.721])
      b.tube(
        [
          [-1.093, -0.114, 0.067 * s],
          [-1.326, -0.149 + l * 0.082, 0.129 * s],
          [-1.674 + 0.261 * l * l, -0.164 + 0.334 * l, s * (0.388 + 0.043 * j)],
        ],
        (u) => 0.002 + 0.012 * (1 - u),
        coat,
        1,
        5,
        11
      )
    }
    b.rig(null)
  }
  for (let i = 0; i < 5; i++) {
    const x = -0.268 - i * 0.15,
      r = 0.073 + 0.022 * (4 - i)
    b.oval(x, -0.071 - i * 0.012, 0, 0.124, r, r, coat, 41, 13, 0.062)
    b.oval(x - 0.023, -0.061 - i * 0.012, 0, 0.086, r * 0.521, r * 0.531, '#d17a29', 41, 13)
  }
  body(
    b,
    [
      [-0.357, -0.014, -0.186, 0.06],
      [-0.116, 0.145, -0.249, 0.141],
      [0.193, 0.302, -0.258, 0.221],
      [0.626, 0.416, -0.223, 0.289],
      [1.143, 0.435, -0.144, 0.296],
      [1.476, 0.322, -0.016, 0.174],
      [1.613, 0.127, 0.094, 0.021],
    ],
    coat,
    41,
    49,
    28
  )
  return b.geometry()
}
