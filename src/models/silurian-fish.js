import { builder, cos, sin, PI, tau } from '../geometry.js'
import { body, blade, caudal, sides, clamp } from './forms.js'

// A terminal opening with a fleshy rim. These two early vertebrates
// lack a hinged jaw. The opening expands and relaxes when feeding.
function oralRing(b, x, y, h, w) {
  b.grid(
    8,
    28,
    (u, v) => {
      const r = 0.68 + 0.33 * cos(PI * u)
      return [x + 0.037 * sin(PI * u) - 0.009 * u, y + h * r * cos(tau * v), w * r * sin(tau * v)]
    },
    (u, v) => b.tint(b.mix('#cdad80', '#483023', u), 1 + 0.132 * cos(tau * v * 11)),
    0,
    true
  )
  b.oval(x + 0.006, y, 0, 0.009, h * 0.54, w * 0.54, '#281618', 0, 14)
}

// Birkenia. Slender, compressed, with inclined scale rows and a
// hypocercal tail (the lower lobe carries the body axis).
export function birkenia() {
  const b = builder()
  const { oval, eye, spine, mix, tint, tube } = b
  const shape = body(
    b,
    [
      [-1.628, -0.105, -0.137, 0.012],
      [-1.43, 0.035, -0.145, 0.056],
      [-1.293, 0.072, -0.104, 0.079],
      [-1.08, 0.106, -0.094, 0.084],
      [-0.786, 0.149, -0.119, 0.101],
      [-0.41, 0.206, -0.182, 0.122],
      [0.354, 0.294, -0.256, 0.161],
      [0.936, 0.315, -0.238, 0.163],
      [1.418, 0.266, -0.185, 0.145],
      [1.765, 0.18, -0.117, 0.127],
      [1.924, 0.128, -0.05, 0.075],
      [1.976, 0.073, 0.006, 0.025],
    ],
    (u, v, p) => {
      const a = cos(v * tau),
        lateral = 1 - Math.abs(a)
      const side = mix('#bea87b', '#7d7c73', clamp(0.64 + a))
      const palette = mix(side, '#415060', clamp(1.44 * a))
      const line = 0.086 * cos((p[0] - 0.56 * p[1]) * 48)
      return tint(mix(palette, '#b3b6ac', lateral * 0.32), 0.896 + line + 0.176 * sin(61 * u + 8 * a))
    },
    26,
    58,
    28
  )
  caudal(
    b,
    [
      [-0.785, -2.08, -2.077],
      [-0.57, -2.012, -1.884],
      [-0.322, -1.871, -1.617],
      [-0.144, -1.755, -1.389],
      [-0.051, -1.726, -1.254],
      [0.053, -1.778, -1.293],
      [0.143, -1.947, -1.599],
      [0.201, -2.084, -1.886],
      [0.219, -2.037, -2.032],
    ],
    (u, v) => tint(mix('#77583a', '#b5986a', v), 0.877 + 0.152 * cos(61 * u)),
    0.047
  )
  blade(
    b,
    [
      [0, -0.824, -0.295, -0.093, 0, 0.023],
      [0.42, -0.73, -0.449, -0.197, 0.004, 0.013],
      [1, -0.804, -0.785, -0.32, 0.008, 0.002],
    ],
    (u, v) => mix('#80613a', '#c5ac84', u * v),
    { n: 10, m: 14 }
  )
  for (const s of sides) {
    eye(...shape.on(1.683, 0.101, s), 0.062, '#c7ab7e', s, {
      pupil: 0.721,
      eyelid: '#977b5b',
      deep: 0.41,
      tilt: 0.095,
    })
    // A single sloping series of pores behind and below each eye.
    for (let k = 0; k < 8; k++) {
      const x = 1.503 - 0.052 * k,
        y = 0.002 + 0.016 * k
      const [, , z] = shape.on(x, y, s)
      oval(x, y, z, 0.026, 0.039, 0.011, '#c6a671', 0, 10, 0.28)
      oval(x, y, z + s * 0.005, 0.017, 0.029, 0.011, '#3d271f', 0, 10, 0.28)
    }
    // Thin lateral fold behind the gills with a stiff postbranchial spine.
    blade(
      b,
      [
        [0, 0.398, 1.215, -0.064, 0.126, 0.022],
        [0.5, 0.211, 0.784, -0.104, 0.178, 0.008],
        [1, 0.086, 0.104, -0.121, 0.201, 0.001],
      ],
      (u, v) => mix('#837157', '#d1ba8f', u),
      { s, n: 8, m: 10, wave: 0.019 }
    )
    const join = shape.on(1.144, -0.034, s)
    for (const [x, y] of [
      [0.922, -0.1],
      [0.993, -0.168],
      [1.172, 0.025],
    ])
      spine([join, [x, y, 0.186 * s]], 0.019, '#c69356', 8, 5, 6)
    const seam = Array.from({ length: 28 }, (_, i) =>
      shape.at(-1.28 + i * 0.087, 1.448 + 0.03 * sin(i * 0.36), s, 0.002)
    )
    tube(seam, 0.005, '#c8ac79', 8, 5)
  }
  // Dorsal midline scutes, not a continuous second fin.
  for (let i = 0; i < 14; i++) {
    const x = 0.991 - i * 0.128
    const [y, h] = shape.ring(x)
    const length = 0.035 + 0.027 * sin((i * PI) / 14)
    spine(
      [
        [x, y + h - 0.015, 0],
        [x - 0.034, y + h + 0.016, 0],
        [x - 0.112, y + h + length, 0],
      ],
      0.025,
      (u) => mix('#83562f', '#d8b675', u),
      8,
      5,
      6
    )
  }
  oralRing(b, 1.951, 0.04, 0.058, 0.057)
  return b.geometry()
}

export function loganellia() {
  const b = builder()
  const { oval, mix, tint, eye, tube } = b
  const shape = body(
    b,
    [
      [-1.582, -0.038, -0.055, 0.004],
      [-1.398, 0.082, -0.1, 0.052],
      [-1.18, 0.124, -0.111, 0.087],
      [-0.807, 0.152, -0.148, 0.142],
      [-0.43, 0.187, -0.179, 0.202],
      [0.004, 0.216, -0.187, 0.268],
      [0.574, 0.227, -0.199, 0.421],
      [1.102, 0.229, -0.173, 0.474],
      [1.491, 0.21, -0.151, 0.39],
      [1.83, 0.142, -0.094, 0.275],
      [1.987, 0.059, -0.074, 0.157],
      [2.04, -0.012, -0.039, 0.042],
    ],
    (u, v, p) => {
      const d = cos(tau * v),
        spots = clamp(0.8 * sin(5 * p[0] + 2 * sin(18 * v)) + 0.53 * cos(tau * 9 * v + u * 22))
      const coat = mix('#81724e', '#40473c', 0.31 + 0.56 * spots)
      return tint(mix(coat, '#cfb788', clamp(0.184 - 1.39 * d)), 1 + 0.121 * sin(59 * u + 13 * v))
    },
    27,
    76,
    40
  )
  const fins = (u, v) => tint(mix('#615338', '#b59c63', u ** 2), 1 + 0.11 * sin(66 * v))
  caudal(
    b,
    [
      [-0.617, -2.115, -2.114],
      [-0.492, -2.039, -1.953],
      [-0.359, -1.927, -1.746],
      [-0.121, -1.739, -1.313],
      [0.016, -1.716, -1.22],
      [0.173, -1.848, -1.482],
      [0.359, -2.061, -1.846],
      [0.425, -2.106, -2.094],
    ],
    fins,
    0.061
  )
  for (const s of sides) {
    // Broad triangular fin folds extend directly out of the flattened head.
    blade(
      b,
      [
        [0, 0.132, 1.331, 0.011, 0.27, 0.102],
        [0.24, 0.28, 1.178, 0.008, 0.424, 0.074],
        [0.66, 0.199, 0.829, -0.049, 0.623, 0.042],
        [0.891, 0.094, 0.422, -0.106, 0.764, 0.021],
        [1, 0.113, 0.116, -0.131, 0.809, 0.001],
      ],
      (u, v) => tint(mix('#726043', '#b09763', u * u), 0.846 + 0.27 * sin(16 * u + 16 * v)),
      { s, n: 26, m: 24, kind: 27, wave: 0.078, phase: 1.209 }
    )
    const pt = shape.at(1.631, 0.862, s)
    oval(...pt, 0.064, 0.033, 0.047, '#806746', 8, 21)
    eye(pt[0] + 0.003, pt[1] + 0.01, pt[2] + s * 0.008, 0.057, '#967645', s, {
      pupil: 0.745,
      eyelid: '#744c2d',
      tilt: 0.2,
      elevation: 1.04,
      deep: 0.41,
    })
    for (let i = 0; i < 8; i++) {
      const x = 1.429 - 0.068 * i
      const p = Array.from({ length: 8 }, (_, k) =>
        shape.at(x - 0.023 * sin((PI * k) / 7), 2.175 + (0.316 * k) / 7, s, 0.001)
      )
      tube(p, (u) => 0.011 * sin(u * PI) + 0.002, '#443324', 0, 6)
    }
    const line = Array.from({ length: 41 }, (_, k) =>
      shape.at(-1.213 + 0.067 * k, 1.375 + 0.079 * sin(k * 0.233), s, 0.002)
    )
    tube(line, 0.006, '#968257', 0, 6)
  }
  blade(
    b,
    [
      [0, -0.786, -0.15, 0.129, 0, 0.031],
      [0.4, -0.768, -0.46, 0.211, 0, 0.026],
      [0.84, -0.815, -0.671, 0.286, 0.003, 0.012],
      [1, -0.777, -0.768, 0.303, 0, 0.001],
    ],
    fins
  )
  blade(
    b,
    [
      [0, -0.974, -0.49, -0.109, 0, 0.026],
      [0.6, -0.938, -0.724, -0.226, 0.003, 0.013],
      [1, -0.965, -0.958, -0.263, 0.003, 0.001],
    ],
    fins
  )
  oralRing(b, 2.011, -0.023, 0.039, 0.089)
  return b.geometry()
}
