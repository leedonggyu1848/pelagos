import { builder, randomSource, PI, tau, sin, cos } from '../geometry.js'
import { body, clamp, sides } from './forms.js'
import { jaws, needles } from './jaws.js'

export function angler() {
  const b = builder()
  const { mix, oval, tint, eye, tube, sail, geometry, spine, rig } = b
  const rand = randomSource(202610)
  const hide = '#100c18',
    plum = '#321b26',
    highlight = '#403248',
    fin = '#405869'
  const skin = (u, v, p) => {
    const d = cos(v * tau)
    return tint(
      mix(hide, plum, 0.423 - 0.202 * d + 0.328 * sin(p[0] * 7 + d * 5)),
      0.889 + 0.117 * cos(27 * v + u * 8)
    )
  }
  const back = body(
    b,
    [
      [-2.035, 0.171, 0.083, 0.051],
      [-1.769, 0.269, -0.119, 0.184],
      [-1.524, 0.341, -0.202, 0.282],
      [-1.304, 0.636, -0.531, 0.429],
      [-0.874, 0.938, -0.899, 0.704],
      [-0.48, 1.049, -1.087, 0.904],
      [0.041, 1.069, -1.188, 1.013],
      [0.309, 1.044, -1.206, 1.015],
    ],
    skin,
    1,
    64,
    52
  )
  const head = jaws(b, {
    x0: 0.309,
    y0: -0.081,
    w: 1.015,
    top: 1.044,
    bottom: -1.206,
    hinge: 0.882,
    corner: -0.472,
    upper: [1.697, 0.522],
    lower: [1.908, -0.585],
    arch: 0.092,
    chin: 0.143,
    base: plum,
    skin: hide,
    lip: '#472e37',
    thick: 0.059,
    kind: 1,
    muzzle: 0.63,
    jawCurve: 1.246,
    floorBow: 0.171,
  })
  needles(b, head, rand, true)
  // Thin, fan-shaped fins with corrugated webs and tapering structural rays.
  function fan(s) {
    const tail = s === 0
    const ribs = tail ? 12 : 15
    const edgeColor = tail ? '#6d9eac' : '#3b485f'
    function shape(u, v, q) {
      const a = (v - 0.5) * (tail ? 1.7 : 1.849)
      const ray = 0.625 + 0.375 * cos(v * tau * ribs)
      const t = u * (1 - u ** 5 * 0.047 * (1 - ray)) * (1 - u ** 5 * 0.131 * (2 * v - 1) ** 8)
      const tx = tail ? -1.684 : -0.154
      const x = tx - t * (tail ? 1.246 : 0.93) * cos(a) - 0.107 * u * sin(PI * u)
      const y =
        (tail ? 0.092 : -0.046) + sin(a) * (0.071 + t * (tail ? 0.988 : 0.55)) + 0.044 * u * sin(PI * v)
      const z =
        s * (1.026 + 0.382 * t - 0.16 * t ** 2 + 0.082 * sin(PI * u)) + 0.049 * q * (0.93 - 0.51 * u) * ray
      return [x, y, z]
    }
    const motion = (u) => [
      -0.044 * u,
      u * (tail ? 0.061 : 0.16),
      s * 0.138 * u,
      0.751 + s * 0.948 - 0.529 * u,
    ]
    rig((x, y, z, u) => motion(u))
    sail(
      shape,
      (u, v) => mix('#191728', edgeColor, 0.122 + 0.732 * u ** 1.143 + 0.123 * cos(v * ribs * tau)),
      9,
      19,
      56
    )
    for (let i = 0; i <= ribs; i++) {
      const t = i / ribs
      const line = Array.from({ length: 14 }, (_, j) => shape(j / 13, t, s || 1))
      tube(
        line,
        (u) => (tail ? 0.031 : 0.021) * (1 - u) ** 0.72 + 0.004,
        (u) => mix(hide, edgeColor, u),
        8,
        7
      )
    }
    rig(null)
  }
  fan(0)
  for (const s of sides) {
    const sidePoint = (u, v) => {
      const [x, y, z] = head.face(true, u, v)
      return [x, y, s * z]
    }
    const [x, y, z] = sidePoint(0.572, 0.24)
    oval(x - 0.042, y + 0.063, z - s * 0.018, 0.185, 0.172, 0.112, hide, 8, 26, 0.219)
    eye(x, y + 0.069, z + s * 0.052, 0.126, '#686775', s, {
      pupil: 0.752,
      deep: 0.707,
      eyelid: plum,
      tilt: 0.334,
    })
    const brow = Array.from({ length: 26 }, (_, i) => {
      const t = i / 25
      return [x - 0.31 + 0.571 * t, y + 0.069 + 0.157 * sin(PI * t), z + s * (-0.089 + 0.042 * cos(PI * t))]
    })
    tube(brow, (u) => 0.016 + 0.024 * sin(PI * u), plum, 8, 9)
    const groove = [
      [0.201, 0.626, 0.742 * s],
      [0.361, 0.361, 0.952 * s],
      [0.391, 0.066, 1.028 * s],
      [0.512, -0.291, 0.924 * s],
      [0.683, -0.591, 0.767 * s],
      [0.832, -0.833, 0.574 * s],
    ]
    tube(groove, (u) => 0.024 + 0.037 * sin(PI * u), '#120d18', 0, 10, 25)
    tube(
      groove.map(([x, y, z]) => [x - 0.051, y + 0.025, z + s * 0.02]),
      (u) => 0.036 + 0.017 * sin(PI * u),
      plum,
      8,
      10,
      22
    )
    oval(-0.136, -0.053, 0.952 * s, 0.196, 0.172, 0.117, hide, 8, 22)
    fan(s)
    for (let k = 0; k < 132; k++) {
      const x = 0.305 - rand() * 1.853
      const angle = (0.006 + 0.988 * rand()) * PI
      const pos = back.at(x, angle, s, -0.012)
      const size = 0.015 + 0.03 * rand() ** 2
      oval(...pos, size, size * 0.925, size * 0.696, mix(plum, hide, rand()), 1, 7)
    }
    for (let j = 0; j < 21; j++) {
      const u = 0.15 + 0.761 * rand(),
        v = 0.019 + rand() * 0.462
      const [x, y, z] = sidePoint(u, v)
      oval(x, y, z, 0.033, 0.036, 0.026, plum, 1, 7)
    }
    for (let i = 0; i < 10; i++) {
      const v = 0.071 + i * 0.041 + (rand() - 0.5) * 0.023
      const [a, c, d] = head.face(false, 0.728, v)
      rig(head.joint)
      spine(
        [
          [a, c, d * s],
          [a - 0.076, c - 0.115, d * s * 1.042],
          [a - 0.192, c - 0.249, d * s * 1.122],
        ],
        0.034,
        plum,
        1,
        7,
        7
      )
      rig(null)
    }
  }
  for (const direction of sides) {
    const total = direction === 1 ? 17 : 13
    for (let j = 0; j < total; j++) {
      const f = j / (total - 1)
      const x = -1.594 + 1.809 * f + 0.068 * rand()
      const a = (direction === 1 ? 0 : PI) + 0.417 * (rand() - 0.5)
      const [px, y, z] = back.at(x, a, 1, -0.028)
      const h = 0.047 + 0.195 * rand() ** 2 + 0.378 * Math.exp(-(((f - 0.318) * 9) ** 2))
      const k = rand() - 0.5
      rig((x, y, z, u) => [-0.041 * u, 0.033 * u, u * k * 0.19, k])
      spine(
        [
          [px, y, z],
          [px - 0.078, y + direction * h * 0.491, z + k * 0.154],
          [px - h * 0.929, y + direction * h * 0.761, z + 0.221 * k],
        ],
        0.048,
        (u, v) => mix(hide, fin, 0.089 + 0.716 * u),
        1,
        8,
        7
      )
      rig(null)
    }
  }
  // The same local excursion drives the light emitter and its translucent bulb.
  const lampRig = (t) => [0.112 * t, 0.146 * t, 0.147 * t, 2.42]
  const stalk = [
    [0.708, 0.896, 0],
    [0.951, 1.128, 0.011],
    [1.4, 1.482, 0.056],
    [1.98, 1.501, 0.087],
    [2.304, 1.343, 0.031],
    [2.418, 1.136, 0],
    [2.42, 1, 0],
  ]
  rig((x, y, z, u) => lampRig(u ** 1.701))
  tube(
    stalk,
    (u) => 0.024 + 0.064 * (1 - u) ** 9 + 0.022 * u ** 9,
    (u, v) => mix(hide, '#488086', u ** 3),
    1,
    17,
    62
  )
  rig(() => lampRig(1))
  oval(2.42, 1.095, 0, 0.103, 0.128, 0.09, '#467a80', 8, 24)
  oval(
    2.42,
    1,
    0,
    0.124,
    0.151,
    0.119,
    (u, v) => mix('#188ba4', '#cefefc', clamp(0.612 - 0.537 * cos(tau * v))),
    3,
    36
  )
  rig(null)
  return geometry()
}
