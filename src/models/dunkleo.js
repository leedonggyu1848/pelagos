import { builder, PI, tau, sin, cos } from '../geometry.js'
import { body, blade, caudal, sides, shield, clamp, profile } from './forms.js'
import { jaws } from './jaws.js'

export function dunkleo() {
  const b = builder()
  const { mix, tint, tube, grid, eye, spine, rig, geometry } = b
  const back = '#30414a',
    lower = '#5e5543',
    plate = '#685f56',
    ochre = '#826c52',
    ivory = '#e8d2a0'
  const pigment = (u, v, p) => {
    const d = cos(tau * v)
    const bars = 0.5 + 0.5 * sin(16 * p[0] + d * 2.56 + 0.36 * sin(p[0] * 21))
    const tone = mix(back, lower, 0.099 + 0.65 * clamp(-d))
    return tint(tone, 0.751 + 0.431 * bars + 0.092 * cos(28 * v + 11 * p[0]))
  }
  const trunk = body(
    b,
    [
      [-2.096, 0.064, 0.037, 0.04],
      [-1.911, 0.226, -0.162, 0.142],
      [-1.636, 0.244, -0.223, 0.207],
      [-1.204, 0.377, -0.359, 0.306],
      [-0.686, 0.613, -0.564, 0.512],
      [-0.026, 0.796, -0.746, 0.674],
      [0.338, 0.848, -0.783, 0.753],
      [0.642, 0.818, -0.778, 0.75],
    ],
    pigment,
    7,
    74,
    48
  )
  const tailPaint = (u, v) => mix('#293641', '#7b7769', 0.182 + 0.163 * (1 - v) + 0.137 * sin(6 * v + 11 * u))
  caudal(
    b,
    [
      [-0.786, -2.638, -2.638],
      [-0.721, -2.63, -2.447],
      [-0.401, -2.503, -2.002],
      [-0.174, -2.475, -1.654],
      [0.075, -2.506, -1.547],
      [0.341, -2.599, -1.912],
      [0.581, -2.76, -2.239],
      [0.706, -2.882, -2.428],
      [0.739, -2.839, -2.754],
    ],
    tailPaint,
    0.144
  )
  blade(
    b,
    [
      [0, -1.051, 0.371, 0.499, 0, 0.101],
      [0.345, -0.871, 0.016, 0.732, 0, 0.074],
      [0.651, -0.747, -0.298, 0.958, 0, 0.053],
      [0.785, -0.971, -0.437, 1.029, 0, 0.046],
      [0.958, -0.881, -0.582, 1.079, 0, 0.021],
      [1, -0.743, -0.743, 1.081, 0, 0],
    ],
    tailPaint
  )
  blade(
    b,
    [
      [0, -1.11, -0.344, -0.31, 0, 0.064],
      [0.623, -0.965, -0.716, -0.543, 0, 0.039],
      [1, -1.101, -1.101, -0.673, 0, 0],
    ],
    tailPaint,
    { n: 12, m: 14 }
  )
  const mouth = jaws(b, {
    x0: 0.642,
    hinge: 1.35,
    y0: 0.02,
    corner: -0.187,
    top: 0.818,
    bottom: -0.778,
    w: 0.75,
    upper: [2.098, 0.266],
    lower: [1.956, -0.578],
    arch: 0.184,
    chin: 0.238,
    jawCurve: 0.782,
    muzzle: 1.416,
    floorBow: -0.069,
    skin: '#41382f',
    base: plate,
    lip: ochre,
    thick: 0.061,
  })
  // Overlapping, bevelled cranial shields follow the actual surface from
  // the dorsal midline to the cheek and border the rim of the mouth.
  for (const s of sides) {
    shield(
      b,
      trunk,
      s,
      [
        [0, 0.115, 0.648],
        [0.756, 0.106, 0.647],
        [1.271, 0.25, 0.65],
        [1.653, 0.471, 0.641],
        [1.846, 0.622, 0.634],
      ],
      '#71675b',
      0.069
    )
    shield(
      b,
      trunk,
      s,
      [
        [0, -0.015, 0.108],
        [0.776, -0.051, 0.12],
        [1.249, 0.099, 0.25],
        [1.426, 0.205, 0.319],
        [1.538, 0.32, 0.339],
      ],
      '#4c433d',
      0.049
    )
    const point = (u, v, offset = 0) => {
      const [x, y, z] = mouth.face(true, u, v)
      return [x + offset * 0.24, y + offset * sin(v * PI), s * (z + offset * cos(PI * v))]
    }
    function armor(stations, c) {
      const at = profile(stations)
      const end = stations.at(-1)[0],
        start = stations[0][0]
      const patch = (u, v) => {
        const t = start + v * (end - start)
        const [a, d] = at(t)
        const h =
          0.04 * Math.sqrt(clamp(Math.min(u, v, 1 - u, 1 - v) * 18)) + 0.022 * sin(PI * u) * sin(PI * v)
        return point(a + (d - a) * u, t, 0.011 + h)
      }
      grid(
        24,
        28,
        patch,
        (u, v) => tint(c, 0.531 + 0.53 * clamp(Math.min(u, v, 1 - u, 1 - v) * 18) + 0.081 * cos(v * 13)),
        8
      )
      tube(
        Array.from({ length: 26 }, (_, i) => patch(0.006, i / 25)),
        0.011,
        '#32251e',
        8,
        6
      )
    }
    armor(
      [
        [0.003, 0.009, 0.157],
        [0.109, 0.007, 0.37],
        [0.234, 0.001, 0.308],
        [0.35, 0, 0.413],
        [0.5, 0, 0.426],
      ],
      '#746353'
    )
    armor(
      [
        [0.164, 0.349, 0.353],
        [0.212, 0.314, 0.576],
        [0.301, 0.344, 0.736],
        [0.417, 0.438, 0.918],
        [0.5, 0.438, 0.959],
      ],
      '#6b635a'
    )
    armor(
      [
        [0.009, 0.179, 0.51],
        [0.05, 0.271, 0.927],
        [0.127, 0.377, 0.926],
        [0.241, 0.658, 0.963],
        [0.352, 0.845, 0.954],
        [0.402, 0.917, 0.951],
      ],
      '#73675b'
    )
    const e = point(0.703, 0.241, 0.124)
    eye(...e, 0.078, '#a97642', s, { deep: 0.55, pupil: 0.666, eyelid: '#695b4c', tilt: 0.46 })
    const brow = Array.from({ length: 23 }, (_, i) =>
      point(0.379 + (0.501 * i) / 22, 0.17 + (0.148 * i) / 22 + 0.084 * sin((i * PI) / 22), 0.114)
    )
    tube(brow, (u) => 0.009 + 0.027 * sin(PI * u) ** 0.65, plate, 8, 9)
    const hinge = Array.from({ length: 27 }, (_, j) => {
      const [x, y, z] = mouth.face(false, 0.591 - (0.14 * j) / 26, j / 52)
      return [x, y - 0.021 * sin((PI * j) / 52), s * (z + 0.024 * cos((PI * j) / 52))]
    })
    rig(mouth.joint)
    tube(hinge, 0.018, '#30231d', 8, 8)
    rig(null)
    // Bladed jaw plates, with a projecting anterior cutting corner and no rows of teeth.
    for (const up of [true, false]) {
      if (!up) rig(mouth.joint)
      const knife = (u, v) => {
        const span = 0.073 + 0.427 * v
        const [x, y, z] = mouth.edge(up, span)
        const longest = Math.exp(-(((v - 0.819) * 8.9) ** 2))
        const shorter = Math.exp(-(((v - 0.38) * 6.7) ** 2))
        const h = 0.061 + 0.213 * longest + 0.173 * shorter + 0.044 * v
        return [
          x + (0.051 + 0.046 * v) * sin(u * PI) - 0.024 * u,
          y + (up ? -1 : 1) * (u * h - 0.023),
          s * (z + 0.038 * (1 - u) + 0.012 * sin(PI * v)),
        ]
      }
      grid(
        16,
        42,
        knife,
        (u, v) => mix('#716252', ivory, 0.156 + 0.683 * u ** 1.86 + 0.062 * sin(66 * v)),
        12
      )
      const a = up ? -1 : 1
      const [x, y, z] = knife(0, 0.834)
      spine(
        [
          [x - 0.064, y + a * 0.031, z],
          [x + 0.021, y + a * 0.115, z * 0.89],
          [x + 0.044, y + a * 0.226, z * 0.699],
          [x - 0.007, y + a * 0.321, z * 0.44],
        ],
        0.083,
        (u) => mix('#908472', ivory, u),
        12,
        16,
        14
      )
      rig(null)
    }
    // Cushion the fin root where it meets the trailing edge of the shield.
    b.oval(
      0.404,
      -0.314,
      0.626 * s,
      0.414,
      0.158,
      0.173,
      (u, v) => mix('#302e2e', '#74695a', 0.266 + 0.35 * cos(v * tau)),
      8,
      30,
      0.076
    )
    blade(
      b,
      [
        [0, 0.069, 0.862, -0.236, 0.484, 0.156],
        [0.21, 0.005, 0.761, -0.369, 0.733, 0.112],
        [0.481, -0.223, 0.597, -0.555, 1.017, 0.069],
        [0.842, -0.54, 0.027, -0.796, 1.264, 0.029],
        [0.965, -0.677, -0.361, -0.863, 1.376, 0.013],
        [1, -0.679, -0.679, -0.864, 1.393, 0],
      ],
      (u, v) => mix('#333b45', '#917e65', 0.182 + 0.38 * v + 0.206 * u),
      { kind: 8, s, wave: 0.094 }
    )
    blade(
      b,
      [
        [0, 0.109, 0.826, -0.555, 0.169, 0.091],
        [0.691, 0.112, 0.521, -0.87, 0.341, 0.038],
        [1, 0.054, 0.054, -0.961, 0.446, 0],
      ],
      tailPaint,
      { s, wave: 0.07, n: 16, m: 15 }
    )
  }
  return geometry()
}
