import { builder, sin, cos, PI, tau, vec } from '../geometry.js'
import { blade, body, caudal, clamp, shield, sides, profile } from './forms.js'

// A muscular, lobate fin with a narrow shoulder and a rounded fan of
// distal rays. Build the cross sections perpendicular to the long axis.
function lobe(b, side, start, end, width, phase) {
  const joint = vec(...start),
    tip = vec(...end)
  const axis = tip.clone().sub(joint).normalize()
  const transverse = vec(0, 0, 1).cross(axis).normalize()
  const normal = axis.clone().cross(transverse).normalize()
  const section = profile([
    [0, 0.473, 0.39],
    [0.139, 0.586, 0.42],
    [0.415, 0.793, 0.344],
    [0.603, 0.949, 0.302],
    [0.723, 1, 0.178],
    [0.885, 0.754, 0.084],
    [0.967, 0.419, 0.042],
    [0.988, 0.284, 0.032],
    [1, 0.006, 0.003],
  ])
  const sectionRadii = Array.from({ length: 37 }, (_, i) => section(i / 36))
  const point = vec()
  b.rig((x, y, z, u) => [0.122 * u, 0.159 * u, 0.123 * side * u, phase + 0.752 * u])
  b.grid(
    36,
    44,
    (u, v, i) => {
      const a = v * tau
      const [chord, thick] = sectionRadii[i]
      const ray = cos(33 * cos(a) + 0.54 * sin(8 * u))
      point
        .lerpVectors(joint, tip, u)
        .addScaledVector(transverse, width * (chord * cos(a) + 0.139 * sin(PI * u)))
        .addScaledVector(normal, width * thick * sin(a) * (1 + 0.132 * ray))
      return [point.x, point.y, point.z * side]
    },
    (u, v) => {
      const c = b.mix('#51452e', '#9b8654', 0.76 * sin(PI * u) + 0.22 * cos(3 * v * tau))
      const ray = cos(33 * cos(v * tau) + 0.54 * sin(8 * u))
      return b.tint(
        b.mix(c, '#685442', clamp(3.79 * (u - 0.61))),
        0.932 + 0.206 * ray + 0.19 * cos(46 * u - 18 * v)
      )
    },
    8,
    true
  )
  b.rig(null)
}

function spiracle(b, shape, s) {
  // Concentric raised lips around the dark recess, behind and above the eye.
  const layers = [
    [1.31, 0.019],
    [1.05, 0.051],
    [0.981, 0.067],
    [0.851, 0.063],
    [0.742, 0.035],
    [0, 0.026],
  ]
  b.grid(
    layers.length - 1,
    30,
    (u, v, i) => {
      const [r, h] = layers[i]
      const a = tau * v
      return shape.at(1.336 + 0.118 * r * cos(a), 0.715 + 0.205 * r * sin(a) + 0.083 * r * cos(a), s, h)
    },
    (u, v) => (u > 0.685 ? '#080900' : b.tint(u > 0.36 ? '#ad9455' : '#5e4e30', 1 + 0.092 * sin(v * 32))),
    8,
    true
  )
}

// A Devonian tetrapodomorph. The cranial plates, paired spiracles and
// pectoral lobes are independent surfaces, even in the anatomy viewer.
export function gogonasus() {
  const b = builder()
  const { mix, tint, eye, tube, rig, oval } = b
  const skin = (u, v, p) => {
    const d = cos(tau * v)
    const mottle = 0.434 + 0.272 * sin(p[0] * 9.47 + 1.74 * cos(24 * v)) + 0.163 * cos(p[0] * 16.43 - 18 * v)
    const flank = mix('#454622', '#978053', mottle)
    const back = mix(flank, '#41452e', clamp(0.32 + d * 0.52))
    const belly = mix(back, '#c2a989', clamp(-1.78 * d - 0.59))
    return tint(belly, 0.946 + 0.146 * cos(55 * u + 31 * v) + 0.077 * cos(111 * v))
  }
  const shape = body(
    b,
    [
      [-1.902, 0.038, -0.033, 0.06],
      [-1.773, 0.196, -0.196, 0.113],
      [-1.548, 0.246, -0.224, 0.153],
      [-1.294, 0.241, -0.207, 0.161],
      [-0.937, 0.299, -0.26, 0.183],
      [-0.461, 0.408, -0.328, 0.267],
      [0.154, 0.51, -0.422, 0.33],
      [0.664, 0.513, -0.445, 0.375],
      [1.046, 0.476, -0.416, 0.401],
      [1.281, 0.43, -0.273, 0.394],
      [1.494, 0.358, -0.162, 0.369],
      [1.752, 0.27, -0.121, 0.319],
      [2.017, 0.14, -0.091, 0.193],
      [2.166, 0.062, -0.077, 0.104],
      [2.213, -0.024, -0.048, 0.014],
    ],
    skin,
    28,
    94,
    46
  )
  const fin = (u, v) =>
    tint(
      mix('#554630', '#9d814a', clamp(0.893 * v + 0.22 * cos(4 * u))),
      0.967 + 0.236 * cos(126 * u + 1.26 * v)
    )
  caudal(
    b,
    [
      [-0.469, -2.143, -2.131],
      [-0.393, -2.291, -1.921],
      [-0.34, -2.326, -1.821],
      [-0.219, -2.361, -1.584],
      [0.003, -2.385, -1.57],
      [0.197, -2.333, -1.627],
      [0.371, -2.288, -1.853],
      [0.461, -2.171, -2.051],
      [0.47, -2.119, -2.118],
    ],
    fin,
    0.114
  )
  for (const [x, y, k] of [
    [-1.13, 0.211, 1],
    [-0.563, 0.32, 1],
    [-1.13, -0.194, -1],
  ]) {
    blade(
      b,
      [
        [0, x - 0.156, x + 0.339, y, 0, 0.059],
        [0.35, x - 0.191, x + 0.191, y + k * 0.154, 0.003, 0.043],
        [0.69, x - 0.233, x + 0.099, y + k * 0.229, 0.008, 0.026],
        [0.927, x - 0.237, x - 0.075, y + k * 0.278, 0.012, 0.014],
        [1, x - 0.193, x - 0.183, y + k * 0.289, 0.014, 0.002],
      ],
      (u, v) => tint(mix('#765c34', '#4d3c2d', u), 1 + 0.151 * cos(54 * v)),
      { spokes: 9, wave: 0.036 }
    )
  }
  // The jaw rotates at its hinge. Its upper edge continues to meet the
  // narrow snout as the mouth closes on a moving conodont.
  rig(() => [0, 0, 0, -14])
  const mandible = body(
    b,
    [
      [1.041, -0.262, -0.331, 0.24],
      [1.231, -0.153, -0.383, 0.368],
      [1.442, -0.103, -0.347, 0.363],
      [1.813, -0.057, -0.272, 0.301],
      [2.035, -0.054, -0.198, 0.182],
      [2.164, -0.053, -0.119, 0.093],
      [2.198, -0.051, -0.062, 0.016],
    ],
    (u, v) => mix('#baa172', '#4d321e', clamp(1.26 * cos(v * tau))),
    8,
    45,
    32
  )
  for (const s of sides) {
    for (let i = 0; i < 15; i++) {
      const x = 1.55 + i * 0.0416
      const pos = mandible.at(x, 0.579, s)
      b.spike(
        pos,
        [x - 0.008, pos[1] + 0.039 + 0.022 * sin(i * 5) ** 2, pos[2] * 0.982],
        0.017,
        '#e4c792',
        12
      )
    }
  }
  rig(null)
  for (const s of sides) {
    // Operculum, cheek and cranial roof plates overlap along bent seams.
    shield(
      b,
      shape,
      s,
      [
        [0.272, 0.916, 1.11],
        [0.612, 0.762, 1.121],
        [1.08, 0.813, 1.144],
        [1.449, 0.895, 1.208],
        [1.91, 1.013, 1.238],
        [2.401, 1.149, 1.196],
      ],
      '#665839',
      0.044
    )
    shield(
      b,
      shape,
      s,
      [
        [0.873, 1.115, 1.263],
        [1.189, 1.158, 1.431],
        [1.732, 1.222, 1.51],
        [2.086, 1.251, 1.487],
        [2.394, 1.26, 1.329],
      ],
      '#766441',
      0.037
    )
    shield(
      b,
      shape,
      s,
      [
        [0, 1.131, 1.738],
        [0.36, 1.109, 1.652],
        [0.631, 1.129, 1.489],
        [0.92, 1.142, 1.156],
      ],
      '#6c5b3a',
      0.021
    )
    shield(
      b,
      shape,
      s,
      [
        [0.038, 1.735, 2.191],
        [0.419, 1.631, 2.19],
        [0.888, 1.496, 2.196],
        [1.344, 1.46, 2.195],
        [1.693, 1.476, 2.171],
        [2.005, 1.527, 2.037],
        [2.245, 1.576, 1.586],
      ],
      '#73633e',
      0.026
    )
    spiracle(b, shape, s)
    const pt = shape.at(1.659, 1.309, s, 0.037)
    eye(...pt, 0.077, '#dba049', s, {
      eyelid: '#564226',
      pupil: 0.581,
      elevation: 0.364,
      deep: 0.52,
      tilt: 0.218,
    })
    oval(...shape.at(2.052, 1.13, s, 0.032), 0.032, 0.017, 0.012, '#291b0f', 8, 10, 0.171)
    const path = Array.from({ length: 28 }, (_, i) => {
      const x = 1.37 + i * 0.03
      return shape.on(x, -0.128 + 0.064 * (i / 27) + 0.012 * sin((PI * i) / 27), s, 0.011)
    })
    tube(path, (u) => 0.005 + 0.013 * sin(PI * u), '#291709', 0, 8)
    const seam = Array.from({ length: 48 }, (_, i) =>
      shape.at(-1.689 + i * 0.054, 1.334 + 0.15 * sin(0.087 * i), s, 0.005)
    )
    tube(seam, 0.009, '#a6864d', 8, 7)
    for (let i = 0; i < seam.length; i += 2) oval(...seam[i], 0.012, 0.014, 0.014, '#403417', 8, 7)
    lobe(b, s, [0.803, -0.128, 0.281], [0.021, -0.848, 0.92], 0.221, 1.11 + (s < 0 ? PI : 0))
    lobe(b, s, [-0.434, -0.216, 0.16], [-1.012, -0.601, 0.517], 0.135, 0.515 + (s > 0 ? PI : 0))
  }
  return b.geometry()
}
