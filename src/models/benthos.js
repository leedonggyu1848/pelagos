import { builder, cos, sin, PI, tau, randomSource } from '../geometry.js'

const sides = [1, -1]
const cap = (x) => Math.sqrt(Math.max(0, 1 - x * x))

// Trilobites have a raised axial lobe separated by grooves from the two
// pleural fields. The cephalon projects past the first articulated segments.
export function trilobite() {
  const { grid, oval, tube, rig, leg, spine, mix, tint, geometry } = builder()
  const copper = '#62290c',
    high = '#ad5622',
    black = '#271007'
  const color = (u, v) => mix(black, copper, 0.56 + 0.25 * cos(v * 18.85) + 0.1 * sin(11 * u))
  const width = (x) => 0.32 + 0.625 * cap((x - 0.16) / 2.27)
  const axial = (v) =>
    0.168 * Math.exp(-((v * 3.94) ** 4)) - 0.055 * Math.exp(-(((Math.abs(v) - 0.306) * 13) ** 2))
  const segments = 12
  for (let j = 0; j < segments; j++) {
    const f = j / (segments - 1),
      x = -1.98 + 2.48 * f
    const w = width(x),
      h = 0.444 * w
    const shell = (u, v) => {
      const a = 2 * v - 1,
        z = Math.abs(a)
      const rim = z ** 5,
        lip = sin(u * PI) ** 0.69
      const breadth = w * (1.03 + 0.17 * rim + 0.042 * lip)
      return [
        x + (u - 0.5) * (0.334 - 0.314 * rim) - 0.126 * z ** 3 - 0.24 * rim + 0.035 * z,
        -0.032 + h * cap(a) + w * (axial(z) + 0.15 * lip) - 0.106 * rim + 0.092 * rim ** 4,
        breadth * a,
      ]
    }
    grid(
      13,
      58,
      shell,
      (u, v) => {
        const a = Math.abs(v * 2 - 1)
        const m = sin(u * PI)
        return tint(
          mix(color(u, v), high, 0.09 + 0.28 * u ** 5 + 0.56 * a ** 8),
          (0.29 + 0.73 * m ** 0.75) * (1 - 0.43 * Math.exp(-(((a - 0.3) * 20) ** 2)))
        )
      },
      8
    )
    oval(x, -0.055, 0, 0.226, h * 0.79, w * 0.94, black, 7, 16)
    for (const s of sides) {
      const point = (sign) =>
        Array.from({ length: 13 }, (_, i) =>
          shell(0.21 + 0.1 * sign, (1 + s * (0.35 + (0.635 * i) / 12)) * 0.5)
        )
      tube(
        point(1),
        (u) => 0.004 + 0.011 * (1 - u),
        (u) => mix(black, high, u * 0.91),
        8,
        6
      )
      leg([x - 0.071, -0.412, s * 0.93 * w], f * 12 + s * 1.47, (x, y, z, u) => u ** 1.4)
      tube(
        [
          [x, -0.22, 0.28 * s],
          [x + 0.117, -0.223, w * 0.52 * s],
          [x + 0.063, -0.29, s * 0.82 * w],
          [x - 0.071, -0.412, s * 0.93 * w],
        ],
        (u) => 0.057 * (1 - u ** 1.5) + 0.005,
        (v) => mix('#65402e', high, 0.54 * v),
        7,
        8,
        8
      )
      rig(null)
    }
  }
  // The broad horseshoe-shaped head carries compound eyes set in raised ridges.
  const head = (u, v) => {
    const a = 2 * v - 1,
      z = Math.abs(a)
    const edge = cap(a)
    return [
      0.71 - 0.28 * z ** 3 + 1.079 * edge * u - 0.212 * (1 - u) - 0.032 * u ** 4,
      0.014 +
        edge * (0.434 + 0.19 * axial(z)) * (0.8 + 0.28 * sin(PI * u)) * (1 - 0.84 * u ** 6) -
        0.078 * z ** 8,
      a * 1.028 * (1 - 0.09 * u),
    ]
  }
  grid(26, 62, head, (u, v) => mix(color(u, v), high, 0.38 * u ** 9 + 0.17 * sin(v * PI)), 8)
  const lip = Array.from({ length: 65 }, (_, i) => head(1, i / 64))
  tube(lip, 0.033, (u, v) => mix(black, high, 0.36 + 0.31 * cos(tau * v)), 8, 9)
  oval(1.055, -0.055, 0, 0.683, 0.322, 0.874, '#6c391f', 8, 36)
  grid(
    28,
    36,
    (u, v) => {
      const a = v * tau,
        w = 0.34 + 0.104 * sin(u * PI) - 0.112 * sin(u * PI * 1.73)
      return [
        0.463 + 1.136 * u,
        0.347 - 0.196 * u ** 2 + 0.242 * sin(u * PI) ** 0.68 * cos(a),
        w * sin(a) * (0.69 + 0.29 * sin(u * PI)),
      ]
    },
    (u, v) => tint(mix(copper, high, 0.064 + 0.17 * cos(tau * v)), 0.7 + 0.3 * sin(5.3 * u) ** 2),
    8,
    true
  )
  for (const s of sides) {
    const path = [
      [0.53, 0.4, s * 0.28],
      [1.018, 0.367, s * 0.285],
      [1.398, 0.316, s * 0.401],
      [1.595, 0.209, s * 0.29],
    ]
    tube(path, 0.029, black, 8, 8, 16)
    tube(
      path.map(([x, y, z]) => [x, y + 0.025, z + s * 0.059]),
      (u) => 0.049 * (1 - 0.43 * u),
      high,
      8,
      10,
      20
    )
    oval(1.083, 0.331, s * 0.669, 0.268, 0.098, 0.192, copper, 8, 24, 0.06)
    oval(1.119, 0.406, s * 0.676, 0.173, 0.117, 0.126, '#33221b', 14, 29, 0.07)
    spine(
      [
        [0.74, 0.047, s * 0.77],
        [0.362, -0.02, s * 1.08],
        [0.09, 0.054, s * 1.21],
      ],
      0.142,
      copper,
      8,
      16,
      11
    )
    rig((x, y, z, u) => [0.058 * u, 0.053 * u, 0.122 * u * s, u * 6 + 0.6 * s])
    const antenna = Array.from({ length: 42 }, (_, i) => {
      const t = i / 41
      return [1.383 + 1.47 * t, -0.019 - 0.075 * sin(PI * t) + 0.139 * t, s * (0.247 + 0.58 * t ** 1.91)]
    })
    tube(
      antenna,
      (u) => 0.04 * (1 - u ** 0.85) + 0.004,
      (u, v) => mix(black, high, 0.64 + 0.34 * cos(u * 129 + 0.35 * v)),
      7,
      8
    )
    rig(null)
    for (let k = 0; k < 5; k++) {
      rig((x, y, z, u) => [0.041 * u, 0.044 * u, 0.056 * u * s, k])
      spine(
        [
          [1.29 - 0.095 * k, -0.14, s * 0.22],
          [1.49 - 0.105 * k, -0.262, s * 0.362],
          [1.63 - 0.127 * k, -0.31, s * 0.48],
        ],
        0.057,
        high,
        7,
        9,
        7
      )
      rig(null)
    }
  }
  oval(-2.038, -0.018, 0, 0.328, 0.264, 0.35, copper, 8, 24)
  return geometry()
}

export function isopod() {
  const { grid, oval, tube, rig, spine, mix, tint, geometry } = builder()
  const plate = '#a493ae',
    rim = '#e3cfc0',
    seam = '#4f394e',
    underside = '#816673'
  const rng = randomSource(912)
  const tintPlate = (u, v) => mix(plate, rim, 0.083 + 0.28 * (1 - u) ** 7 + 0.06 * sin(13 * v))
  const width = (x) => 0.262 + 0.694 * cap((x - 0.024) / 2.168)
  const crest = (x) => 0.17 + 0.708 * cap((x + 0.018) / 1.996)
  // Pleon, pleotelson and seven overlapping thoracic plates.
  oval(-1.904, -0.011, 0, 0.48, 0.268, 0.65, underside, 8, 28)
  for (const s of sides) {
    for (let j = 0; j < 2; j++)
      oval(-1.923, -0.124, s * (0.41 + j * 0.216), 0.43, 0.139, 0.221, plate, 8, 22, 0.39)
  }
  const xRing = [-1.97, -1.811, -1.643, -1.473, -1.293, -1.104, -0.776, -0.441, -0.113, 0.228, 0.552, 0.896]
  for (const [i, x] of xRing.entries()) {
    const w = width(x),
      h = crest(x)
    const gap = i < 5 ? 0.192 : 0.369
    oval(x, -0.019, 0, gap * 0.975, 0.758 * h, 0.945 * w, seam, 0, 18)
    const platePoint = (u, v) => {
      const angle = PI * (v - 0.5) * 1.09
      const z = sin(angle),
        trailing = Math.abs(z) ** 3
      const x0 = x + gap * (u - 0.502) * 1.23 - 0.146 * trailing
      return [
        x0,
        0.003 + crest(x0) * cos(angle) * (0.99 + 0.035 * sin(PI * u)) + 0.037 * (1 - u),
        z * width(x0) * (1 + 0.035 * (1 - u) - 0.021 * u ** 3),
      ]
    }
    grid(
      13,
      32,
      platePoint,
      (u, v) => tint(tintPlate(u, v), 0.87 + 0.14 * sin(u * PI) + 0.08 * (1 - u) ** 6),
      8
    )
    const lip = Array.from({ length: 35 }, (_, j) => platePoint(0.044, j / 34))
    tube(lip, 0.016, rim, 8, 7)
    for (const s of sides) {
      // Separate coxal side shields form the second overlapping row.
      grid(
        11,
        18,
        (u, v) => {
          const r = gap * (0.76 * sin(PI * v) ** 0.62 + 0.963 * (1 - v) ** 0.36)
          return [
            x + (u - 0.5) * r - 0.335 * v - 0.011,
            0.11 - 0.509 * v + 0.091 * sin(u * PI),
            s * (0.946 * w + 0.12 * sin(v * PI) - 0.094 * v + 0.05 * sin(u * PI) - 0.054 * u),
          ]
        },
        (u, v) => tint(mix(plate, rim, 0.46 * v ** 6 + 0.32 * (1 - u) ** 7), 0.74 + 0.29 * sin(u * PI)),
        8
      )
    }
  }
  const legColors = [underside, plate, '#ab8d98', seam]
  for (const s of sides) {
    for (let i = 0; i < 7; i++) {
      const x = -1.13 + 0.354 * i,
        f = (i - 3) / 3
      const w = width(x)
      const spread = 0.361 * f
      const nodes = [
        [x, -0.129, s * w * 0.57],
        [x + 0.187, -0.276, s * w * 0.894],
        [x + spread + 0.086, -0.446, s * w * 1.12],
        [x + spread * 1.38 + 0.153, -0.637, s * w * 1.19],
        [x + spread * 1.45 + 0.197, -0.807, s * w * 1.109],
      ]
      const radii = [0.155, 0.134, 0.104, 0.066, 0.038]
      const phase = 1.65 * i + s * 1.7
      const sway = (x, y, z) => [
        0.159 * Math.max(0, -y - 0.19),
        0.094 * Math.max(0, -y - 0.2),
        s * 0.029,
        phase,
      ]
      rig(sway)
      for (let j = 0; j < 4; j++) {
        const a = nodes[j],
          b = nodes[j + 1]
        const mid = a.map((p, k) => (p + b[k]) * 0.5)
        tube(
          [a, mid, b],
          (u) => radii[j] * (0.785 + 0.25 * sin(PI * u) - 0.23 * u),
          (u) => mix(legColors[j], rim, 0.38 * (1 - u) ** 4 + 0.59 * u ** 6),
          8,
          12,
          6
        )
        oval(...nodes[j], radii[j] * 0.84, radii[j] * 0.72, radii[j] * 0.813, legColors[j], 8, 12)
      }
      const [dx, dy, dz] = nodes[4]
      spine(
        [nodes[4], [dx + 0.021, dy - 0.082, dz], [dx - 0.032, dy - 0.176, dz - 0.056 * s]],
        0.049,
        '#6a4345',
        12,
        8,
        8
      )
      rig(null)
    }
  }
  oval(1.29, -0.017, 0, 0.613, 0.535, 0.703, underside, 8, 33, 0.04)
  grid(
    22,
    34,
    (u, v) => {
      const a = PI * (v - 0.5)
      const x = 0.832 + (0.993 - 0.218 * sin(a) ** 2) * u
      return [
        x,
        0.036 + (0.827 - 0.487 * u ** 1.64) * cos(a) - 0.149 * u ** 3,
        sin(a) * (0.921 - 0.339 * u ** 2),
      ]
    },
    tintPlate,
    8
  )
  for (const s of sides) {
    oval(1.568, 0.114, s * 0.544, 0.187, 0.171, 0.122, seam, 8, 20)
    oval(1.602, 0.093, s * 0.588, 0.138, 0.127, 0.091, '#301f2b', 14, 28)
    for (let i = 0; i < 2; i++) {
      const k = 128 * rng()
      rig((x, y, z, u) => [0.046 * u, 0.176 * u, 0.078 * s * u, u * 4 + k])
      const path = [
        [1.68, 0.06, s * 0.395],
        [1.846, 0.007, s * 0.534],
        [2.01, 0.08 - i * 0.18, s * 0.604],
        [2.23, -0.088 + i * 0.204, s * 0.774],
        [i ? 2.69 : 2.46, i ? 0.168 : -0.53, s * 0.888],
      ]
      tube(
        path,
        (u) => 0.053 * (1 - u) ** 1.32 + 0.006,
        (u, v) => mix(plate, rim, 0.52 + 0.38 * sin(u * 114)),
        7,
        9,
        30
      )
    }
    rig(null)
    for (let j = 0; j < 4; j++) {
      const w = 0.136 + j * 0.057
      tube(
        [
          [1.4, -0.213, s * w],
          [1.8, -0.257, s * (w + 0.116)],
          [1.985 - 0.032 * j, -0.427, s * w],
          [1.908, -0.606, s * (w - 0.072)],
        ],
        (u) => 0.104 * (1 - u) + 0.008,
        (u) => mix(underside, rim, 0.65 * u),
        8,
        8,
        9
      )
    }
  }
  return geometry()
}
