import { builder, sin, cos, PI, tau } from '../geometry.js'
import { body, blade, caudal, sides, clamp } from './forms.js'

// Each barrel has a dark retina, a flared upper chamber and a convex
// green lens. A single joint turns all these parts about the base.
function telescope(b, s) {
  const cx = 1.422,
    cy = -0.092,
    cz = s * 0.211
  b.rig(() => [0, 0, 0, -28])
  const outline = [
    [-0.097, 0.045, '#152328'],
    [-0.058, 0.129, '#354c50'],
    [0.008, 0.17, '#2c4141'],
    [0.066, 0.158, '#5c7b6a'],
    [0.163, 0.171, '#89a17e'],
    [0.236, 0.185, '#99af80'],
    [0.296, 0.191, '#a8ba82'],
    [0.312, 0.19, '#6d8435'],
    [0.331, 0.194, '#879938'],
    [0.342, 0.186, '#bfce78'],
  ]
  function ring(h, r, a) {
    return [cx + r * cos(a), cy + h, cz + r * sin(a)]
  }
  b.grid(
    outline.length - 1,
    36,
    (t, v, i) => ring(outline[i][0], outline[i][1], tau * v),
    (u, v) => b.tint(outline[Math.round(u * (outline.length - 1))][2], 0.94 + 0.086 * cos(24 * tau * v)),
    11,
    true
  )
  b.grid(
    24,
    44,
    (u, v) => {
      const a = u * PI * 0.5
      return ring(0.337 + 0.173 * sin(a), 0.185 * cos(a), tau * v)
    },
    (u, v) => b.mix('#7f9d2a', '#173319', clamp(0.086 + 0.966 * u + 0.046 * cos(tau * 29 * v))),
    44,
    true
  )
  // Subtle arborization on the outside of each tubular eye. Keep
  // the branches attached to the turning chamber, not the head.
  for (let j = 0; j < 9; j++) {
    const a = (tau * j) / 9
    for (let k = -1; k < 2; k++) {
      const path = []
      for (let i = 0; i <= 8; i++) {
        const t = (k ? 0.46 : 0) + (i / 8) * (k ? 0.47 : 0.94)
        path.push(
          ring(0.05 + t * 0.242, 0.159 + 0.035 * t, a + 0.127 * sin(6.5 * t + j) + k * (t - 0.46) * 0.42)
        )
      }
      b.tube(path, (t) => (k ? 0.0022 : 0.0037) * (1.08 - t), '#685242', 11, 4)
    }
  }
  for (const h of [0.282, 0.323, 0.345]) {
    b.tube(
      Array.from({ length: 41 }, (_, i) => ring(h, 0.19, (tau * i) / 40)),
      0.0046,
      h < 0.3 ? '#4a6129' : '#e4ee8d',
      13,
      5
    )
  }
  b.rig(null)
}

export function barreleye() {
  const b = builder()
  const skin = (u, v, [x, y, z]) => {
    const back = clamp(y * 0.672 + 0.536 + 0.051 * sin(x * 8.56 + z * 5))
    const color = b.mix('#403638', '#211e26', back)
    return b.tint(color, 1.08 + 0.087 * cos(x * 22.7 + 8 * y))
  }
  const flesh = body(
    b,
    [
      [-1.713, 0.13, -0.161, 0.009],
      [-1.528, 0.211, -0.204, 0.099],
      [-1.268, 0.283, -0.305, 0.171],
      [-0.725, 0.514, -0.567, 0.305],
      [-0.059, 0.697, -0.763, 0.472],
      [0.485, 0.777, -0.857, 0.582],
      [0.802, 0.788, -0.891, 0.612],
      [1.016, 0.609, -0.888, 0.607],
      [1.164, 0.233, -0.856, 0.569],
      [1.324, -0.047, -0.811, 0.544],
      [1.653, -0.135, -0.735, 0.496],
      [1.906, -0.077, -0.641, 0.391],
      [2.115, -0.065, -0.544, 0.259],
      [2.271, -0.157, -0.438, 0.152],
      [2.337, -0.267, -0.35, 0.051],
      [2.36, -0.297, -0.301, 0.003],
    ],
    skin,
    0,
    88,
    52
  )

  // Large rounded fins move slowly to hold station below prey.
  const ray = (t, v) => b.mix('#594d4c', '#a9a399', clamp(0.13 + 0.72 * t + 0.093 * cos(36 * PI * v)))
  caudal(
    b,
    [
      [-0.823, -2.343, -2.322],
      [-0.756, -2.407, -2.114],
      [-0.56, -2.346, -1.853],
      [-0.236, -2.221, -1.522],
      [0, -2.183, -1.358],
      [0.241, -2.245, -1.547],
      [0.573, -2.362, -1.988],
      [0.751, -2.378, -2.227],
      [0.795, -2.342, -2.337],
    ],
    (t, v) => b.mix('#a79f9b', '#423d42', v),
    0.067
  )
  blade(
    b,
    [
      [0, -1.251, -0.047, 0.286, 0, 0.038],
      [0.33, -1.334, -0.089, 0.617, 0, 0.044],
      [0.67, -1.373, -0.413, 0.964, 0, 0.028],
      [0.94, -1.248, -0.847, 1.163, 0, 0.014],
      [1, -1.114, -1.073, 1.194, 0, 0.003],
    ],
    ray,
    { wave: 0.061, spokes: 11 }
  )
  blade(
    b,
    [
      [0, -1.272, -0.107, -0.251, 0, 0.034],
      [0.36, -1.369, -0.15, -0.524, 0, 0.044],
      [0.846, -1.211, -0.697, -0.838, 0, 0.022],
      [1, -1.079, -1.057, -0.906, 0, 0.003],
    ],
    ray,
    { wave: 0.065, phase: 1.21, spokes: 8 }
  )

  for (const s of sides) {
    // Slit behind the cheek and leading edge of the pectoral girdle.
    const gill = Array.from({ length: 24 }, (_, i) => {
      const t = i / 23
      return flesh.at(0.944 - 0.238 * sin(PI * t), 0.421 + 2.31 * t, s, 0.008)
    })
    b.rig((x, y, z, u) => [0, 0, s * 0.019 * sin(PI * u), 1.937])
    b.tube(gill, (t) => 0.021 * sin(PI * t) + 0.001, '#13121b', 11, 8)
    b.tube(
      gill.map(([x, y, z]) => [x + 0.03, y, z]),
      (t) => 0.031 * sin(PI * t) + 0.001,
      '#43363b',
      11,
      8
    )
    b.rig(null)
    blade(
      b,
      [
        [0, 0.559, 0.636, -0.248, 0.474, 0.06],
        [0.14, 0.324, 0.683, -0.229, 0.591, 0.048],
        [0.44, -0.116, 0.324, -0.274, 0.769, 0.039],
        [0.768, -0.498, 0.147, -0.491, 0.964, 0.022],
        [0.922, -0.497, -0.048, -0.662, 1.031, 0.016],
        [1, -0.296, -0.261, -0.778, 1.052, 0.002],
      ],
      ray,
      { s, wave: 0.164, phase: 0.642, spokes: 14, n: 27, m: 24 }
    )
    blade(
      b,
      [
        [0, -0.735, -0.292, -0.512, 0.112, 0.042],
        [0.775, -0.964, -0.602, -0.827, 0.268, 0.022],
        [1, -0.817, -0.811, -0.916, 0.331, 0.002],
      ],
      ray,
      { s, wave: 0.066, phase: 0.27, spokes: 6 }
    )

    // The little dark paired openings above the mouth are olfactory
    // rosettes, separated from the two real eyes inside the shield.
    const [x, y, z] = flesh.on(2.076, -0.184, s)
    b.oval(x, y, z, 0.102, 0.081, 0.064, '#645253', 11, 21, 0.204)
    b.oval(x + 0.019, y + 0.005, z + s * 0.041, 0.074, 0.062, 0.033, '#19151a', 11, 21, 0.204)
    b.oval(x + 0.029, y + 0.009, z + s * 0.049, 0.049, 0.043, 0.029, '#080508', 0, 18)
    // Recessed neural tissue sits under the crown behind the eyes.
    b.oval(1.044, 0.161, s * 0.115, 0.2, 0.256, 0.201, '#544b46', 11, 22, 0.218)
    b.tube(
      [
        [0.938, 0.278, s * 0.361],
        [1.071, 0.106, s * 0.379],
        [1.18, -0.054, s * 0.227],
        [1.422, -0.104, s * 0.211],
      ],
      0.031,
      '#a3866c',
      11,
      8,
      12
    )
    telescope(b, s)
  }
  // Single continuous lip across the midline without an open tube end.
  const lip = (h) =>
    Array.from({ length: 29 }, (_, i) => {
      const angle = (PI * i) / 28
      const t = sin(angle)
      return [2.173 + 0.18 * t, -0.343 + 0.054 * t + h * (0.004 + 0.029 * t), 0.201 * cos(angle)]
    })
  b.tube(lip(0), 0.033, '#160d13', 11, 9)
  for (const s of sides) {
    b.rig((x, y, z, u) => [0, s * 0.009 * sin(PI * u), 0, 0.97])
    b.tube(lip(s), (t) => 0.005 + 0.031 * sin(PI * t), '#84665c', 11, 12)
  }
  b.rig(null)
  // Closed transparent interface, drawn after the eyes. The lower half
  // intersects the cheeks so the crown meets the opaque skin seamlessly.
  body(
    b,
    [
      [0.552, 0.401, 0.076, 0.14],
      [0.846, 0.813, -0.031, 0.432],
      [1.017, 0.842, -0.198, 0.536],
      [1.261, 0.831, -0.319, 0.565],
      [1.547, 0.776, -0.297, 0.531],
      [1.798, 0.637, -0.241, 0.473],
      [2.022, 0.389, -0.174, 0.364],
      [2.146, 0.176, -0.154, 0.266],
      [2.245, -0.078, -0.181, 0.116],
      [2.262, -0.159, -0.163, 0.008],
    ],
    (t, v) => b.mix('#617a81', '#c3d9dd', clamp(0.22 + 0.39 * cos(v * tau) + t * 0.312)),
    43,
    58,
    54
  )
  return b.geometry()
}
