import { builder, sin, cos, PI, tau, randomSource } from '../geometry.js'
import { body, cap, clamp, profile, sides } from './forms.js'

// Thickened rims, pits and fine mottling carry across articulated pieces
// without painting an image of a carapace onto the animal.
const umber = '#471904',
  copper = '#98480e',
  honey = '#dd8120',
  cream = '#d38841'
export function eurypterus() {
  const b = builder()
  const { grid, oval, tube, rig, tint, mix, spine } = b
  const rng = randomSource(421)
  const curve = (x) => 0.068 * sin(x * 1.919) + 0.019 * x
  const shape = profile([
    [-2.148, 0.073, 0.052],
    [-2.054, 0.116, 0.085],
    [-1.83, 0.159, 0.098],
    [-1.5, 0.203, 0.124],
    [-1.064, 0.314, 0.151],
    [-0.724, 0.485, 0.188],
    [-0.238, 0.563, 0.223],
    [0.227, 0.633, 0.245],
    [0.634, 0.618, 0.254],
    [1.109, 0.51, 0.172],
  ])
  grid(
    62,
    38,
    (u, v) => {
      const x = -2.147 + 3.22 * u,
        [w, h] = shape(x)
      return [x, curve(x) + 0.886 * h * cos(tau * v), 0.921 * w * sin(tau * v)]
    },
    (u, v) => mix('#5d2716', '#955733', clamp(-cos(tau * v))),
    8,
    true
  )
  for (let i = 0; i < 12; i++) {
    // Each plate overlaps the one behind. Narrow posterior segments
    // articulate all the way to a pointed, fluted telson.
    const x = 0.871 - i * 0.256,
      [w, h] = shape(x)
    grid(
      16,
      46,
      (u, v) => {
        const a = tau * v
        const skew = 0.128 * cos(a) + 0.015 * cos(6 * a)
        const dx = (u - 0.5) * 0.352 + skew * (0.19 + w)
        const g =
          0.883 + 0.153 * sin(PI * (0.097 + 0.883 * u)) ** 0.64 + 0.062 * Math.exp(-((u - 0.14) ** 2) * 133)
        const [width, height] = shape(x + dx)
        return [x + dx, curve(x + dx) + height * g * cos(a) * (1 + 0.037 * cos(a * 7)), width * g * sin(a)]
      },
      (u, v) => {
        const back = Math.max(0, cos(v * tau))
        const band = clamp(1.05 - 3.6 * u)
        const spotting = 0.12 * cos(4.22 * i + 11 * u) * sin(81 * v + 2 * sin(31 * u))
        const plate = mix(copper, umber, clamp(0.487 - 0.392 * back + spotting + 0.263 * v))
        const color = mix(plate, honey, clamp(0.48 * band + 0.096 + spotting))
        const fold = 0.45 + 0.55 * clamp((u - 0.063) * 11)
        return tint(color, fold * (0.37 + 0.69 * sin(PI * u) ** 0.39 + 0.082 * cos(198 * v)))
      },
      8,
      true
    )
    if (i < 7) {
      // Paired ornament on the dorsal side and ventral lamellae.
      for (const s of sides) {
        for (let j = 0; j < 12; j++) {
          const a = 0.42 + 0.078 * j
          const px = x + 0.138 * w * cos(a) - 0.064
          const [width, height] = shape(px)
          const size = 0.009 + 0.008 * rng()
          oval(
            px,
            curve(px) + height * 1.044 * cos(a),
            s * width * 1.057 * sin(a),
            size,
            size * 0.81,
            size,
            '#b46116',
            8,
            6
          )
        }
        oval(
          x - 0.089,
          curve(x) - h * 0.816,
          s * w * 0.318,
          0.213,
          h * 0.251,
          w * 0.415,
          (u, v) => tint('#aa6b3d', 0.62 + 0.262 * cos(v * 56.55) + u * 0.34),
          1,
          16
        )
      }
    }
  }
  grid(
    31,
    18,
    (u, v) => {
      const x = -2.064 - 0.87 * u,
        a = v * tau
      const w = (0.084 * (1 - u) ** 1.18 + 0.007 * sin(PI * u) + 0.001) * (1 + 0.17 * cos(a * 4))
      return [x, curve(-2.087) + 0.092 * u * u + w * 0.846 * cos(a), w * sin(a)]
    },
    (u, v) => tint(mix(copper, '#723414', u), 0.76 + 0.246 * cos(v * tau * 4)),
    8,
    true
  )

  // Steep continuous anterior rim on a domed horseshoe-shaped prosoma.
  const skull = body(
    b,
    [
      [0.641, 0.219, 0.211, 0.085],
      [0.749, 0.306, -0.024, 0.565],
      [0.868, 0.353, -0.101, 0.652],
      [1.29, 0.392, -0.168, 0.71],
      [1.72, 0.357, -0.15, 0.637],
      [1.956, 0.254, -0.102, 0.51],
      [2.097, 0.136, -0.062, 0.321],
      [2.158, 0.057, 0.004, 0.139],
      [2.171, 0.04, 0.029, 0.013],
    ],
    (u, v, p) => {
      const flank = cos(v * tau)
      const belt = 0.61 * Math.exp(-((flank - 0.078) ** 2) * 172)
      const speck = 0.185 * cos(63 * u + 3 * sin(24 * v)) * cos(29 * v + 0.53 * sin(16 * u))
      const central = clamp(0.31 - Math.abs(p[2]) * 0.71)
      return tint(
        mix(mix(umber, copper, clamp(0.67 + speck + 0.18 * flank + central)), honey, belt),
        1.1 + 0.18 * cos(u * 24 + v * 5)
      )
    },
    8,
    57,
    56
  )
  for (const s of sides) {
    const path = Array.from({ length: 48 }, (_, j) => skull.at(0.787 + (1.373 * j) / 47, 1.516, s, 0.007))
    tube(path, (u) => 0.021 + 0.008 * sin(u * PI), lightBorder, 8, 8)
    function lightBorder(u, v) {
      return tint('#d68738', 0.91 + 0.24 * sin(201 * u) + 0.14 * cos(v * tau))
    }
    // Semilunar compound eyes and a much smaller median pair of ocelli.
    const socket = skull.at(1.708, 0.716, s, -0.024)
    const [ex, ey, ez] = socket
    oval(ex, ey, ez, 0.192, 0.113, 0.153, '#814021', 8, 25, -0.058)
    oval(ex + 0.018, ey + 0.023, ez + 0.015 * s, 0.159, 0.105, 0.129, '#331e12', 8, 27, -0.086)
    oval(ex + 0.029, ey + 0.044, ez + 0.031 * s, 0.144, 0.099, 0.117, '#251910', 14, 33, -0.127)
    for (let ridge = 0; ridge < 2; ridge++) {
      const pos = []
      for (let i = 0; i < 18; i++) {
        const x = 1.002 + (0.578 * i) / 17
        pos.push(skull.at(x, 0.427 + 0.125 * ridge - 0.113 * cos(i * 0.196), s, 0.01))
      }
      tube(pos, (t) => 0.012 * sin(PI * t) ** 0.45 + 0.003, '#8e4120', 1, 7)
    }
    oval(1.438, 0.392, 0.046 * s, 0.027, 0.025, 0.027, '#391e13', 2, 12)
    // Paired pincers on the underside of the oral opening.
    const grip = [
      [1.71, -0.076, 0.109 * s],
      [1.909, -0.201, 0.131 * s],
      [2.03, -0.231, 0.118 * s],
    ]
    tube(grip, [0.078, 0.057, 0.053], copper, 8, 11)
    for (const d of sides) {
      spine(
        [grip[2], [2.116, -0.257, s * (0.123 + 0.052 * d)], [2.169, -0.284, s * (0.116 + 0.021 * d)]],
        0.039,
        (u) => mix('#803a19', '#f4bf68', u),
        12,
        9,
        7
      )
    }
    for (let i = 0; i < 4; i++) walkingLeg(b, i, s)
    paddle(b, s)
  }
  oval(1.62, -0.177, 0, 0.219, 0.071, 0.14, '#4c2312', 1, 20)
  return b.geometry()
}

function walkingLeg(b, index, s) {
  // From the small anterior grasping legs to the longer, posterior
  // balancing pair, each limb tapers through a series of sclerotized joints.
  const { oval, tube, spine, tint, mix, rig } = b
  const x0 = 1.829 - index * 0.224
  const reachX = [0.65, 0.61, 0.424, -0.018][index]
  const reachZ = [0.17, 0.41, 0.728, 0.912][index]
  const path = (t) => [
    x0 + reachX * t + 0.114 * sin(PI * t),
    -0.113 - 0.13 * t - 0.296 * t ** 3 + 0.061 * sin(PI * t),
    s * (0.302 + reachZ * t + 0.162 * sin(PI * t)),
  ]
  const phase = index * 1.43 + s * 1.576
  rig((x, y, z) => {
    const swing = clamp((-y - 0.1) * 2.33)
    return [0.066 * swing, 0.064 * swing, 0.064 * s * swing, phase]
  })
  for (let j = 0; j < 6; j++) {
    const start = j / 6
    const r = 0.083 - 0.057 * start
    const p = path(start)
    oval(...p, r * 0.98, r, r, '#753617', 1, 10)
    const points = Array.from({ length: 6 }, (_, k) => path(start + k / 30))
    tube(
      points,
      (u) => r * (0.853 + 0.187 * sin(u * PI) - 0.19 * u),
      (u, v) => tint(mix(umber, copper, 0.31 + 0.62 * sin(PI * u)), 0.97 + 0.16 * sin(v * 19)),
      8,
      10
    )
    if (j >= 2 && index < 3) {
      for (const d of sides) {
        const [x, y, z] = path(start + 0.114)
        spine(
          [
            [x, y, z],
            [x + 0.04 * d, y - 0.062, z - 0.027 * s],
            [x + 0.071 * d, y - 0.132, z - 0.063 * s],
          ],
          0.016,
          (u) => mix(copper, honey, u),
          12,
          4,
          6
        )
      }
    }
  }
  const [x, y, z] = path(1)
  spine(
    [
      [x, y, z],
      [x - 0.041, y - 0.095, z - 0.031 * s],
      [x - 0.124, y - 0.14, z - 0.069 * s],
    ],
    0.027,
    honey,
    12,
    8,
    7
  )
  rig(null)
}

function paddle(b, s) {
  const { oval, tube, sail, rig, tint, mix } = b
  // A negative joint tag selects the paired oar rotation about its coxa.
  // The entire rigid blade rotates together, including the blade's edge.
  rig(() => [0, 0, 0, -12])
  const joints = [
    [0.978, -0.12, 0.452 * s],
    [0.865, -0.179, 0.727 * s],
    [0.691, -0.154, 0.92 * s],
    [0.528, -0.173, 1.07 * s],
    [0.351, -0.224, 1.193 * s],
    [0.228, -0.235, 1.223 * s],
  ]
  for (let i = 0; i < joints.length - 1; i++) {
    const [x, y, z] = joints[i]
    const next = joints[i + 1]
    const r = 0.142 - 0.012 * i
    oval(x, y, z, r * 0.953, r * 0.84, r * 0.939, umber, 8, 16)
    const path = Array.from({ length: 9 }, (_, j) => [
      x + ((next[0] - x) * j) / 8,
      y + ((next[1] - y) * j) / 8,
      z + ((next[2] - z) * j) / 8,
    ])
    tube(
      path,
      (u) => r * (0.82 + 0.21 * sin(u * PI)),
      (u) => mix(copper, cream, 0.34 * sin(PI * u)),
      8,
      14
    )
  }
  const point = (u, v, q) => {
    const w = 0.084 * (1 - u) + 0.236 * sin(PI * u) ** 0.816
    const dx = 0.28 - u * 1.374
    const stripe = 0.009 * sin(42 * u + 2 * v)
    return [
      dx,
      -0.242 - 0.148 * u + 0.082 * (v - 0.5) + (0.091 - 0.053 * u) * q * (1 - u * u) + stripe,
      s * (1.218 + 0.162 * sin(u * 2.36) + (v * 2 - 1) * w),
    ]
  }
  sail(
    point,
    (u, v) => {
      const dark = 0.499 * Math.exp(-((u - 0.778) ** 2) * 346) + 0.36 * (2 * v - 1) ** 4
      return tint(mix('#d37a2f', '#693116', clamp(dark + 0.26 * (1 - u))), 1 + 0.126 * cos(47 * u + 2 * v))
    },
    8,
    38,
    24
  )
  for (const side of [0, 1]) {
    const points = Array.from({ length: 30 }, (_, i) => point(i / 29, side, 0))
    tube(points, (t) => 0.016 * (1 - t * 0.52), cream, 8, 6)
  }
  rig(null)
}
