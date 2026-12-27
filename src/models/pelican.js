import { builder, cos, sin, PI, tau } from '../geometry.js'
import { body, sides, blade, clamp } from './forms.js'

const hinge = 0.981
const tip = 2.522
const width = (t) => 0.226 * (1 - t) ** 0.64 + 0.177 * sin(PI * t) + 0.014
function jaw(t, s) {
  return [hinge + (tip - hinge) * t, -0.103 + 0.022 * t, s * width(t)]
}
function throat(t, a) {
  const x = 0.594 + 1.928 * t
  const f = clamp((x - hinge) / (tip - hinge))
  const w = x < hinge ? 0.168 + (x - 0.594) * 0.186 : width(f)
  const seam = 0.013 * cos(24.31 * a + 0.418 * t) * sin(PI * t)
  const depth = 0.16 * (1 - t) + 0.301 * sin(PI * t) ** 0.794 + seam
  return [x, -0.103 + 0.022 * f - depth * cos(a), w * sin(a)]
}

function pouch(b) {
  // Lower jaw, outer folds and lining share a hinge. A separate
  // distension value persists as the jaws close after a successful gulp.
  b.rig(() => [0, 0, 0, -30])
  b.grid(
    51,
    44,
    (u, v) => throat(u, (v - 0.5) * PI),
    (u, v) => b.mix('#261921', '#663d36', 0.45 + 0.289 * cos(12 * PI * v + 0.917 * u)),
    48
  )
  b.grid(
    40,
    36,
    (u, v) => {
      const [x, y, z] = throat(u, (v - 0.5) * PI)
      return [x, y + 0.028, 0.93 * z]
    },
    (u, v) => b.mix('#581d20', '#733633', 0.5 + 0.43 * cos(17 * PI * v)),
    49
  )
  for (const s of sides) {
    const path = Array.from({ length: 39 }, (_, i) => jaw(i / 38, s))
    b.tube(path, (t) => 0.052 + 0.017 * sin(PI * t), '#6e4a45', 11, 11)
    for (let i = 1; i <= 23; i++) {
      const t = i / 24
      const [x, y, z] = jaw(t, s)
      b.spike([x, y + 0.034, z * 0.901], [x - 0.017, y + 0.058 + 0.004 * sin(i), z * 0.86], 0.0088, '#dac1a2')
    }
  }
  b.oval(tip, -0.086, 0, 0.058, 0.051, 0.059, '#5f3e38', 11, 13)
  b.rig(null)
}

export function pelican() {
  const b = builder()
  const trunk = body(
    b,
    [
      [-2.757, -0.27, -0.273, 0.002],
      [-2.639, -0.236, -0.262, 0.012],
      [-2.194, -0.091, -0.14, 0.024],
      [-1.665, 0.08, -0.004, 0.033],
      [-1.127, 0.173, 0.021, 0.052],
      [-0.718, 0.191, -0.054, 0.071],
      [-0.324, 0.224, -0.126, 0.112],
      [0.318, 0.279, -0.224, 0.185],
      [0.741, 0.301, -0.279, 0.232],
      [0.943, 0.311, -0.233, 0.238],
      [1.119, 0.326, 0.011, 0.225],
      [1.726, 0.291, 0.027, 0.193],
      [2.154, 0.234, 0.018, 0.132],
      [2.398, 0.166, 0.018, 0.079],
      [2.555, 0.104, 0.019, 0.031],
      [2.584, 0.071, 0.064, 0.001],
    ],
    (u, v, [x, y]) => b.mix('#1b1418', '#423439', clamp(0.321 + 0.801 * y + 0.097 * cos(23 * x + 2 * v))),
    0,
    96,
    40
  )
  b.oval(-2.733, -0.268, 0, 0.053, 0.025, 0.023, '#f64c69', 3, 16, 0.275)
  for (const up of sides) {
    b.rig((x, y, z, u, v) => [0, 0, 0.058 * (1 + cos(tau * v)) * u * (1 - u), 1.571 + x * 3.2])
    b.sail(
      (t, v, q) => {
        const x = -2.576 + 3.125 * t
        const [base, h] = trunk.ring(x)
        return [
          x,
          base + up * (h * 0.807 + v * (0.24 * h + 0.116 * sin(PI * t) ** 1.57)),
          q * (0.01 + 0.019 * t),
        ]
      },
      (t, v) => b.mix('#301e27', '#70535a', 0.417 * v + 0.112 * sin(73 * t)),
      18,
      62,
      12
    )
    b.rig(null)
  }
  // Upper palate is a wide blade. Rows of tiny teeth follow its edge.
  b.grid(
    40,
    22,
    (t, v) => {
      const [x, , z] = jaw(t, 1)
      const q = 2 * v - 1
      return [x, -0.008 + 0.047 * (1 - q * q), z * q]
    },
    (u, v) => b.mix('#461819', '#703333', sin(PI * u) * sin(PI * v)),
    11
  )
  for (const s of sides) {
    const lip = Array.from({ length: 39 }, (_, i) => {
      const [x, , z] = jaw(i / 38, s)
      return [x, 0.024, z]
    })
    b.tube(lip, (t) => 0.051 + 0.014 * sin(t * PI), '#594344', 11, 9)
    // Transition from the bony roof into the flexible cheek.
    b.grid(
      34,
      12,
      (t, v) => {
        const [x, , z] = jaw(t, s)
        const point = trunk.at(x, 1.431, s)
        const y = 0.024 * (1 - v) + point[1] * v
        return [x, y, z * (1 - v) + point[2] * v + 0.022 * s * sin(PI * v)]
      },
      (t, v) => b.mix('#5e4546', '#282027', v),
      11
    )
    for (let i = 1; i <= 24; i++) {
      const t = i / 25,
        [x, , z] = jaw(t, s)
      b.spike([x, -0.003, z * 0.916], [x - 0.016, -0.037 - 0.009 * sin(i), z * 0.856], 0.008, '#d5b891')
    }
    const [x, y, z] = trunk.on(2.139, 0.163, s)
    b.eye(x, y, z, 0.069, '#836856', s, { deep: 0.487, pupil: 0.682, eyelid: '#51393b', elevation: 0.219 })
    b.oval(2.392, 0.119, s * 0.072, 0.026, 0.014, 0.013, '#080505', 2, 9)
    b.oval(0.646, -0.061, s * 0.217, 0.072, 0.021, 0.013, '#100f14', 11, 12, 0.517)
    blade(
      b,
      [
        [0, 0.569, 0.762, -0.042, 0.19, 0.019],
        [0.396, 0.381, 0.562, -0.131, 0.351, 0.023],
        [0.933, 0.105, 0.207, -0.446, 0.423, 0.008],
        [1, 0.093, 0.101, -0.487, 0.448, 0.002],
      ],
      (t, v) => b.mix('#40353b', '#907d7e', t),
      { wave: 0.086, phase: 0.632, s, spokes: 6 }
    )
  }
  pouch(b)
  return b.geometry()
}
