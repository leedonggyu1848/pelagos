import { builder, cos, sin, PI, tau } from '../geometry.js'
import { body, blade, caudal, clamp, sides } from './forms.js'

// The roots and crowns belong to a single file along the midline.
// Younger, larger crowns occupy the outer turn. Neither the teeth nor
// their supporting cartilage rotate independently of the mandible.
function whorl(b) {
  const angle = (f) => 2.36 - (1 - f) * tau * 2.74
  const radius = (f) => 0.395 * Math.exp(0.118 * (angle(f) - 2.36))
  const center = [1.647, -0.438]
  const polar = (a, r, z) => [center[0] + r * cos(a), center[1] + r * sin(a), z]
  b.grid(
    229,
    16,
    (u, v) => {
      const r = radius(u)
      return polar(angle(u), r * (0.9 + 0.171 * cos(tau * v)), r * 0.099 * sin(tau * v))
    },
    (u, v) => b.tint(b.mix('#8c5444', '#d69b72', u), 0.906 + 0.32 * cos(tau * v)),
    32,
    true
  )
  const count = 100
  const step = (tau * 2.74) / count
  for (let i = 0; i < count; i++) {
    const f = (i + 0.48) / count,
      a = angle(f),
      r = radius(f)
    b.grid(
      8,
      10,
      (u, v) => {
        const z = sin(tau * v) * r * 0.072 * (1 - u ** 1.616)
        const c = cos(tau * v)
        const t = a + step * (0.524 * c * (1 - u ** 1.27) + 0.316 * u + 0.274 * u ** 3)
        const h = 0.948 + 0.379 * u + 0.021 * sin(PI * u) * (1 - c * c)
        return polar(t, r * h, z)
      },
      (u, v) =>
        b.tint(b.mix('#a75e42', '#fff0bd', clamp(u * 2.79)), 0.785 + 0.215 * u + 0.15 * cos(2 * tau * v)),
      31,
      true
    )
  }
}
function mandible(b) {
  b.rig(() => [0, 0, 0, -21])
  const jaw = body(
    b,
    [
      [0.574, -0.277, -0.281, 0.006],
      [0.905, -0.162, -0.493, 0.294],
      [1.118, -0.116, -0.586, 0.339],
      [1.262, -0.083, -0.641, 0.307],
      [1.423, -0.034, -0.732, 0.283],
      [1.576, -0.018, -0.798, 0.266],
      [1.717, -0.039, -0.813, 0.236],
      [1.881, -0.169, -0.784, 0.199],
      [2.01, -0.269, -0.702, 0.127],
      [2.077, -0.382, -0.579, 0.054],
      [2.092, -0.471, -0.472, 0.001],
    ],
    (u, v, [x, y]) => {
      const upper = clamp(cos(tau * v) * 5.9 - 3.9) * clamp((x - 1.18) * 6)
      const edge = b.mix('#d48a7d', '#752f2d', clamp((cos(tau * v) - 0.852) * 8))
      return b.mix(b.mix('#a79885', '#e2cfaf', clamp(-y * 1.61)), edge, upper)
    },
    30,
    70,
    38
  )
  for (const s of sides) {
    const path = Array.from({ length: 33 }, (_, i) =>
      jaw.at(1.193 + (0.823 * i) / 32, 0.716 - 0.38 * (i / 32) ** 2, s, 0.004)
    )
    b.tube(
      path,
      (u) => 0.002 + 0.017 * sin(PI * u) ** 0.46,
      (u) => b.mix('#8f4143', '#ce9174', u),
      30,
      7
    )
  }
  // The cut face is hidden under the intact skin in live dives.
  b.grid(
    64,
    18,
    (u, v) => {
      const x = 0.617 + u * 1.473
      const [y, h] = jaw.ring(x)
      return [x, y + h * (v * 2 - 1) * 0.999, -0.003]
    },
    (u, v) => b.tint(b.mix('#833938', '#3f1819', sin(v * PI)), 1 + 0.145 * sin(45 * u + 13 * v)),
    33
  )
  whorl(b)
  b.rig(null)
}
function fin(b, u, v) {
  const rim = clamp(Math.min(v, 1 - v, 1 - u) * 11)
  return b.tint(b.mix('#ad9c8a', '#384557', rim), 0.78 + 0.22 * u + 0.06 * sin(v * 43))
}

export function helicoprion() {
  const b = builder()
  const shape = body(
    b,
    [
      [-1.997, 0.07, 0.069, 0.002],
      [-1.815, 0.119, -0.102, 0.085],
      [-1.565, 0.128, -0.127, 0.111],
      [-1.328, 0.197, -0.192, 0.193],
      [-0.92, 0.329, -0.338, 0.271],
      [-0.308, 0.483, -0.49, 0.409],
      [0.343, 0.56, -0.591, 0.448],
      [0.69, 0.557, -0.559, 0.463],
      [1.014, 0.532, -0.479, 0.434],
      [1.164, 0.508, -0.356, 0.413],
      [1.241, 0.496, -0.212, 0.394],
      [1.36, 0.48, -0.033, 0.354],
      [1.586, 0.443, 0.081, 0.306],
      [1.844, 0.399, 0.123, 0.242],
      [2.033, 0.365, 0.152, 0.186],
      [2.292, 0.327, 0.217, 0.109],
      [2.404, 0.284, 0.271, 0.003],
    ],
    (u, v, [x, y]) => {
      const flank = cos(tau * v)
      const shade = b.mix('#677483', '#303949', clamp(flank + 0.015))
      const stripe = 0.11 + 0.89 * (0.5 + 0.5 * sin(20.56 * x + 1.76 * y + 1.22 * sin(5.14 * x))) ** 1.63
      const mark = 1 - 0.78 * stripe * clamp((0.84 - x) * 1.65) * clamp((flank + 0.48) * 2.4)
      const underside = clamp((-flank - 0.126) * 1.66)
      const pale = b.mix('#a09383', '#ecd7ac', clamp(-flank * 1.47 - 0.52))
      const face = clamp((x - 1.208) * 4.57) * clamp((-flank - 0.862) * 8.1)
      const throat = b.mix('#4e1b22', '#b36353', clamp((x - 1.37) * 2.94))
      return b.mix(b.mix(b.tint(shade, mark), pale, underside), throat, face)
    },
    27,
    112,
    52
  )
  mandible(b)
  for (const s of sides) {
    b.eye(...shape.on(1.509, 0.28, s, -0.011), 0.084, '#c89353', s, {
      pupil: 0.561,
      eyelid: '#645746',
      elevation: 0.151,
    })
    b.oval(...shape.on(1.93, 0.239, s, 0.003), 0.034, 0.016, 0.009, '#1e1820', 0, 14, 0.256)
    // The number and placement of the gill openings and the body
    // outline are reconstructions. The fossil jaw is better constrained.
    for (let i = 0; i < 5; i++) {
      const x = 1.077 - 0.095 * i
      const line = Array.from({ length: 18 }, (_, j) => {
        const f = j / 17
        return shape.at(x + 0.108 * f - 0.107 * sin(PI * f), 1.117 + 1.42 * f - 0.058 * i, s, 0.002)
      })
      b.tube(line, (u) => 0.002 + 0.012 * sin(PI * u) ** 0.68, '#231925', 0, 8)
      b.rig((x, y, z, u) => [0.006 * sin(u * PI), 0, s * 0.007 * sin(u * PI), 0.53 * i])
      b.tube(
        line.map(([x, y, z]) => [x - 0.023, y, z]),
        (u) => 0.003 + 0.013 * sin(PI * u),
        (u) => b.mix('#524e53', '#bfaf95', u),
        0,
        8
      )
      b.rig(null)
    }
    blade(
      b,
      [
        [0, 0.739, 0.226, -0.183, 0.204, 0.097],
        [0.16, 0.653, 0.044, -0.207, 0.468, 0.091],
        [0.45, 0.39, -0.297, -0.314, 0.942, 0.047],
        [0.81, -0.155, -0.592, -0.496, 1.405, 0.026],
        [0.96, -0.58, -0.747, -0.607, 1.641, 0.011],
        [1, -0.787, -0.791, -0.629, 1.683, 0.001],
      ],
      (u, v, p) => b.mix(fin(b, u, v), '#beac98', 0.48 * clamp((-p[1] - 0.345) * 18)),
      { s, wave: 0.092, kind: 27 }
    )
    blade(
      b,
      [
        [0, -0.417, -0.929, -0.352, 0.086, 0.068],
        [0.5, -0.638, -1.047, -0.524, 0.395, 0.032],
        [1, -1.09, -1.096, -0.631, 0.567, 0.001],
      ],
      (u, v) => b.mix(fin(b, u, v), '#e0bb89', 0.45),
      { s, wave: 0.055, n: 16, m: 16 }
    )
    const keel = [-1.304, -1.424, -1.647, -1.769, -1.87].map((x) => shape.at(x, 1.435, s, 0.018))
    b.tube(keel, [0.006, 0.02, 0.018, 0.013, 0.001], '#87908a', 27, 7)
  }
  blade(
    b,
    [
      [0, 0.396, -0.611, 0.339, 0, 0.11],
      [0.25, 0.169, -0.513, 0.606, 0, 0.089],
      [0.533, -0.093, -0.442, 0.886, 0, 0.054],
      [0.852, -0.452, -0.551, 1.085, 0, 0.026],
      [1, -0.66, -0.663, 1.129, 0, 0.001],
    ],
    (u, v) => fin(b, u, v),
    { kind: 27, n: 37, m: 28 }
  )
  blade(
    b,
    [
      [0, -0.97, -1.412, 0.184, 0, 0.055],
      [0.53, -1.158, -1.348, 0.316, 0, 0.027],
      [1, -1.448, -1.45, 0.379, 0, 0.002],
    ],
    (u, v) => fin(b, u, v),
    { kind: 27, n: 15, m: 12 }
  )
  caudal(
    b,
    [
      [-0.878, -2.493, -2.49],
      [-0.758, -2.348, -2.191],
      [-0.503, -2.181, -1.891],
      [-0.21, -2.021, -1.662],
      [0.024, -1.986, -1.539],
      [0.227, -2.024, -1.674],
      [0.592, -2.194, -1.886],
      [0.877, -2.398, -2.217],
      [1.027, -2.498, -2.492],
    ],
    (u, v) => b.tint(fin(b, u, v), 0.917 + 0.07 * sin(61 * PI * u)),
    0.119
  )
  return b.geometry()
}
