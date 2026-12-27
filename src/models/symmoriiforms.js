import { builder, cos, sin, PI, tau, randomSource } from '../geometry.js'
import { body, blade, caudal, clamp, profile, sides } from './forms.js'

// The upper brush and the corresponding cranial patch carry actual rows
// of tooth-like projections. The purpose of this apparatus is uncertain.
function brush(b, shape) {
  const center = 0.906
  const rng = randomSource(7483)
  const section = profile([
    [0.192, 0.553, 0.236, -0.022],
    [0.334, 0.411, 0.184, 0.005],
    [0.411, 0.282, 0.135, 0.024],
    [0.526, 0.219, 0.094, 0.036],
    [0.605, 0.242, 0.106, 0.039],
    [0.703, 0.353, 0.139, 0.021],
    [0.815, 0.588, 0.231, -0.011],
    [0.862, 0.659, 0.269, -0.021],
    [0.895, 0.672, 0.275, -0.016],
    [0.918, 0.615, 0.234, -0.018],
    [0.925, 0.001, 0.001, -0.021],
  ])
  b.grid(
    55,
    48,
    (u, v) => {
      const y = 0.192 + 0.733 * (1 - (1 - u) ** 1.32)
      const [a, z, x] = section(y)
      const seam = 1 + 0.017 * cos(13 * v * tau + u * 0.426)
      return [center + x + a * cos(tau * v) * seam, y, z * sin(tau * v) * seam]
    },
    (u, v) => {
      const ventral = b.mix('#4d5365', '#383641', clamp(u * 1.6))
      const pigment = b.mix(ventral, '#a19893', clamp((u - 0.723) * 5.53))
      return b.tint(pigment, 0.896 + 0.151 * cos(v * 119 + 2 * u) + 0.151 * rng())
    },
    0,
    true
  )
  function denticle(pos, h, tilt) {
    const [x, y, z] = pos
    b.spine(
      [
        [x, y - 0.013, z],
        [x + tilt * 0.118, y + h * 0.56, z + 0.007],
        [x + tilt, y + h, z + 0.004],
      ],
      0.226 * h,
      (u, v) => b.tint(b.mix('#41343a', '#0e1017', u), 1 + 0.12 * sin(tau * 4 * v)),
      12,
      4,
      6
    )
  }
  for (let i = 0; i <= 21; i++) {
    const f = (i - 10.5) / 10.76
    for (let j = -3; j <= 3; j++) {
      const g = j / 3.39
      if (f * f + g * g > 0.941) continue
      const h = (0.06 + 0.057 * rng()) * (1 - 0.17 * (f * f + g * g))
      denticle(
        [center - 0.018 + 0.618 * f + (rng() - 0.5) * 0.031, 0.913, 0.226 * g + 0.021 * (rng() - 0.5)],
        h,
        0.023 * (rng() - 0.008)
      )
    }
  }
  for (let i = 0; i <= 10; i++) {
    const t = i / 10
    const x = 1.701 + 0.467 * t
    for (let j = -2; j <= 2; j++) {
      if ((2 * t - 1) ** 2 + (j / 2.28) ** 2 > 1.017) continue
      denticle(shape.at(x, 0.219 * Math.abs(j), j < 0 ? -1 : 1), 0.034 + 0.045 * rng(), -0.019)
    }
  }
}

// The mature male Falcatus carries a long forward-curving spine in the
// same position as the spine-brush complex of the larger swimmer.
function sickle(b) {
  const form = profile([
    [0, 0.423, 0.159, 0.163, 0.132],
    [0.092, 0.514, 0.349, 0.141, 0.095],
    [0.254, 0.748, 0.516, 0.078, 0.062],
    [0.426, 1.114, 0.618, 0.052, 0.049],
    [0.66, 1.517, 0.633, 0.039, 0.038],
    [0.834, 1.858, 0.589, 0.024, 0.023],
    [0.976, 2.141, 0.517, 0.009, 0.008],
    [1, 2.181, 0.493, 0.0001, 0.0001],
  ])
  b.grid(
    52,
    20,
    (u, v) => {
      const [x, y, r, w] = form(u)
      const [x1, y1] = form(u - 0.003)
      const [x2, y2] = form(u + 0.003)
      const a = Math.atan2(y2 - y1, x2 - x1)
      const groove = 1 + 0.037 * cos(8 * tau * v)
      return [x - sin(a) * r * cos(tau * v), y + cos(a) * r * cos(tau * v), w * sin(tau * v) * groove]
    },
    (u, v) => b.tint(b.mix('#43383e', '#744939', u), 1 + 0.162 * cos(8 * tau * v)),
    8,
    true
  )
}

// Respiratory slits lie directly on the flank. A dark furrow and a pale,
// flexible posterior lip open and contract together with each gill beat.
function gills(b, shape, s, small) {
  for (let j = 0; j < 5; j++) {
    const x = 1.402 - j * 0.091 - (small ? 0.075 : 0)
    const entry = 1.276 - j * 0.041
    const span = 0.946 + 0.054 * j
    const path = (offset) =>
      Array.from({ length: 14 }, (_, i) => {
        const f = i / 13
        return shape.at(x - 0.053 * sin(PI * f) + 0.027 * f + offset, entry + span * f, s, 0.004)
      })
    b.tube(path(0), (u) => 0.002 + 0.012 * sin(PI * u), '#201e24', 0, 7)
    b.rig((x, y, z, u) => [0.003, 0.006 * sin(PI * u), s * 0.013 * sin(PI * u), 0.394 * j])
    b.tube(
      path(-0.021),
      (u) => 0.002 + 0.012 * sin(PI * u),
      (u) => b.mix('#595566', '#cabda9', u),
      0,
      7
    )
    b.rig(null)
  }
}

// A short lower jaw with rows of three-cusped grasping teeth. Teeth,
// gums and dentary rotate together. The snout keeps its own upper contour.
function jaws(b, small) {
  const hinge = small ? 1.747 : 1.571
  const adjust = (x) => hinge + (x - 1.571) * (small ? 0.704 : 1)
  const stations = [
    [1.472, -0.162, -0.173, 0.13],
    [1.584, -0.129, -0.248, 0.233],
    [1.728, -0.102, -0.234, 0.243],
    [1.872, -0.079, -0.214, 0.218],
    [2.02, -0.071, -0.184, 0.154],
    [2.114, -0.066, -0.138, 0.089],
    [2.16, -0.078, -0.103, 0.003],
  ].map(([x, y, z, r]) => [adjust(x), y, z, r * (small ? 0.831 : 1)])
  b.rig(() => [0, 0, 0, -15])
  const jaw = body(b, stations, (u, v) => b.mix('#c5b692', '#732f24', clamp(1.201 * cos(tau * v))), 0, 37, 22)
  for (const s of sides) {
    const lip = (t) => jaw.at(adjust(1.644 + 0.477 * t), 0.561, s, 0.002)
    b.tube(
      Array.from({ length: 22 }, (_, i) => lip(i / 21)),
      (u) => 0.009 + 0.007 * sin(PI * u),
      '#7d5140',
      0,
      7
    )
    for (let j = 0; j < 11; j++) {
      const p = lip((j + 0.49) / 11)
      for (let k = -1; k <= 1; k++) {
        const h = (k === 0 ? 0.071 : 0.049) * (small ? 0.646 : 1) * (1 - 0.217 * (1 - j / 11))
        b.spike(
          [p[0] + k * 0.013, p[1], p[2]],
          [p[0] + k * 0.018 - 0.012, p[1] + h, p[2] - s * 0.01],
          k === 0 ? 0.014 : 0.007,
          '#ddc8a6',
          12
        )
      }
    }
  }
  b.rig(null)
  for (const s of sides) {
    b.tube(
      Array.from({ length: 19 }, (_, i) => {
        const u = i / 18
        return [
          adjust(1.648 + 0.46 * u),
          -0.101 + 0.052 * u - 0.004 * sin(PI * u),
          s * (0.128 - 0.037 * u * u) * (small ? 0.831 : 1),
        ]
      }),
      (u) => 0.018 * sin(PI * u) + 0.003,
      '#48261f',
      0,
      6
    )
    for (let i = 0; i < 9; i++) {
      const t = i / 9
      const z = s * (0.129 - 0.037 * t * t) * (small ? 0.831 : 1)
      const x = adjust(1.681 + 0.449 * t)
      const h = -0.083 + 0.046 * t
      b.spike([x, h, z], [x - 0.017, h - (small ? 0.045 : 0.065), z - s * 0.018], 0.013, '#efe2bc', 12)
    }
  }
}

function axialFins(b, small) {
  const { mix, tint } = b
  const pigment = (u, v, p) =>
    tint(
      mix('#737784', '#343b46', Math.min(1, 0.473 + 0.43 * p[1])),
      1 + 0.124 * cos(74 * v) + 0.071 * sin(33 * u)
    )
  caudal(
    b,
    small
      ? [
          [-0.604, -2.293, -2.276],
          [-0.527, -2.272, -2.14],
          [-0.32, -2.169, -1.886],
          [-0.021, -2.106, -1.533],
          [0.191, -2.122, -1.557],
          [0.452, -2.217, -1.838],
          [0.712, -2.344, -2.096],
          [0.878, -2.443, -2.341],
          [0.926, -2.471, -2.454],
        ]
      : [
          [-0.476, -2.247, -2.225],
          [-0.417, -2.21, -2.103],
          [-0.213, -2.082, -1.82],
          [-0.011, -2.087, -1.436],
          [0.268, -2.171, -1.708],
          [0.483, -2.344, -2.022],
          [0.673, -2.489, -2.331],
          [0.737, -2.517, -2.501],
        ],
    pigment,
    0.107
  )
  blade(
    b,
    [
      [0, -1.104, -0.416, 0.137, 0, 0.056],
      [0.128, -1.021, -0.494, 0.213, 0, 0.041],
      [0.474, -0.991, -0.686, 0.307, 0.004, 0.038],
      [0.901, -1.09, -0.988, 0.431, 0.01, 0.012],
      [1, -1.142, -1.133, 0.448, 0.011, 0.002],
    ],
    pigment,
    { wave: 0.039, n: 22, m: 20 }
  )
  for (const s of sides) {
    const stations = small
      ? [
          [0, 0.298, 0.906, -0.09, 0.208, 0.069],
          [0.239, 0.253, 0.931, -0.12, 0.365, 0.055],
          [0.584, 0.061, 0.64, -0.387, 0.625, 0.042],
          [0.913, -0.141, 0.023, -0.594, 0.826, 0.021],
          [1, -0.227, -0.214, -0.678, 0.876, 0.003],
        ]
      : [
          [0, 0.135, 1.052, -0.084, 0.224, 0.096],
          [0.176, 0.143, 0.992, -0.093, 0.427, 0.071],
          [0.51, -0.141, 0.625, -0.269, 0.863, 0.049],
          [0.794, -0.413, 0.018, -0.506, 1.193, 0.032],
          [0.966, -0.588, -0.484, -0.681, 1.342, 0.011],
          [1, -0.629, -0.617, -0.717, 1.359, 0.002],
        ]
    blade(b, stations, (u, v, p) => tint(pigment(u, v, p), 0.602 + 0.181 * sin(4 * u) + 0.149 * v), {
      s,
      kind: 0,
      wave: small ? 0.104 : 0.133,
      n: 33,
      m: 28,
    })
    blade(
      b,
      [
        [0, -0.666, -0.202, -0.181, 0.058, 0.036],
        [0.416, -0.658, -0.299, -0.247, 0.214, 0.033],
        [0.841, -0.754, -0.576, -0.289, 0.312, 0.018],
        [1, -0.814, -0.809, -0.304, 0.344, 0.001],
      ],
      pigment,
      { s, wave: 0.045, n: 14, m: 16, phase: 1.83 }
    )
  }
}

export function symmoriiform(id) {
  const small = id === 'falcatus'
  const b = builder()
  const { tint, mix, tube, eye, oval } = b
  const stations = [
    [-2.083, 0.172, 0.168, 0.004],
    [-1.989, 0.164, 0.022, 0.044],
    [-1.926, 0.191, -0.036, 0.075],
    [-1.733, 0.155, -0.086, 0.094],
    [-1.474, 0.128, -0.096, 0.116],
    [-1.18, 0.154, -0.116, 0.136],
    [-0.782, 0.188, -0.183, 0.172],
    [-0.067, 0.267, -0.261, 0.214],
    [0.486, 0.328, -0.331, 0.281],
    [0.876, 0.362, -0.319, 0.324],
    [1.241, 0.327, -0.274, 0.307],
    [1.473, 0.29, -0.249, 0.292],
  ]
  const shape = body(
    b,
    stations.concat(
      small
        ? [
            [1.724, 0.302, -0.226, 0.249],
            [1.896, 0.262, -0.141, 0.203],
            [2.094, 0.168, -0.062, 0.124],
            [2.178, 0.083, -0.046, 0.072],
            [2.225, 0.026, -0.021, 0.012],
          ]
        : [
            [1.637, 0.257, -0.164, 0.268],
            [1.878, 0.196, -0.094, 0.247],
            [2.086, 0.146, -0.069, 0.163],
            [2.234, 0.087, -0.015, 0.074],
            [2.302, 0.043, 0.019, 0.009],
          ]
    ),
    (u, v, p) => {
      const back = cos(v * tau)
      const mottles = 0.122 * cos(p[0] * 23 - 7 * back) + 0.087 * sin(p[0] * 43 + 41 * v)
      const field = mix(
        small ? '#818696' : '#616777',
        small ? '#314051' : '#29323e',
        clamp(0.463 + back * 0.68 + mottles)
      )
      const belly = mix(field, small ? '#d0c6ad' : '#b6a78c', clamp(-2.32 * back - 0.54 + mottles))
      return tint(belly, 0.951 + 0.166 * sin(58 * u + 15 * v) + 0.109 * cos(67 * p[1] - 7 * u))
    },
    0,
    83,
    44
  )
  for (const s of sides) {
    gills(b, shape, s, small)
    const e = shape.at(small ? 1.763 : 1.848, small ? 1.256 : 1.277, s, 0.014)
    const r = small ? 0.141 : 0.074
    eye(...e, r, small ? '#558463' : '#b4984c', s, {
      pupil: small ? 0.689 : 0.663,
      eyelid: small ? '#302f2c' : '#454448',
      deep: 0.513,
      elevation: 0.312,
      tilt: small ? 0.249 : 0.164,
    })
    const nose = shape.at(small ? 2.106 : 2.179, 1.75, s, 0.003)
    oval(...nose, 0.034, 0.017, 0.013, '#241d19', 0, 14, 0.417)
    const path = Array.from({ length: 52 }, (_, i) =>
      shape.at(-1.474 + i * 0.047, 1.274 + 0.094 * cos(i * 0.172), s, 0.003)
    )
    tube(path, 0.006, '#788087', 0, 5)
    for (let i = 1; i < path.length; i += 2) oval(...path[i], 0.009, 0.008, 0.008, '#2e3031', 0, 6)
    for (let i = 0; i < 7; i++) {
      const p = shape.at(2.006 + i * 0.031, 1.471 + 0.05 * sin(i * 0.76), s, 0.007)
      oval(...p, 0.006, 0.008, 0.008, '#302630', 0, 6)
    }
  }
  jaws(b, small)
  axialFins(b, small)
  if (small) sickle(b)
  else brush(b, shape)
  return b.geometry()
}
