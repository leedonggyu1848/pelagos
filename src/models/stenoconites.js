import { builder, sin, cos, PI, tau } from '../geometry.js'
import { body, sides, clamp, cap } from './forms.js'

// The taper follows the internal phragmocone and rostrum. Fins and
// soft anatomy are an illustrative belemnoid reconstruction.
export function stenoconites() {
  const b = builder()
  const mantle = (u, v, [x, y, z]) => {
    const dark = b.mix('#a24020', '#7f2d1b', clamp(2 * y))
    const warm = b.mix(dark, '#ff9755', clamp(0.59 - y * 2.76))
    const mottled = 0.88 + 0.27 * sin(x * 22 + 2 * y + 6 * z) * sin(x * 14 + 23 * z)
    return b.tint(b.mix(warm, '#f8d7af', clamp(-y * 6.21 - 0.51)), mottled)
  }
  b.rig((x, y, z, u) => [0, y * 0.076 * u, z * 0.076 * u, 0.64 + 1.337 * u])
  body(
    b,
    [
      [-2.66, -0.015, -0.017, 0.001],
      [-2.48, 0.006, -0.033, 0.02],
      [-1.615, 0.106, -0.134, 0.108],
      [-0.886, 0.194, -0.205, 0.185],
      [-0.053, 0.279, -0.267, 0.252],
      [0.567, 0.342, -0.336, 0.31],
      [0.908, 0.38, -0.311, 0.325],
      [1.048, 0.353, -0.267, 0.284],
      [1.096, 0.324, -0.206, 0.238],
      [1.113, 0.069, 0.053, 0.019],
    ],
    mantle,
    34,
    82,
    38
  )
  for (const s of sides) {
    b.rig((x, y, z, u, v) => [0, 0.137 * u ** 1.31, 0.036 * s * u, 4.31 * cos(tau * v) + u + 1.67])
    b.sail(
      (u, v, q) => {
        const shape = cap(u ** 1.21)
        const x = -0.48 - 0.254 * u + shape * ((v - 0.483) * 0.863 - 0.128 * u)
        return [x, 0.017 + 0.081 * u + 0.04 * u * sin(4.89 * v) + 0.036 * q * shape, s * (0.064 + u * 0.619)]
      },
      (u, v) => b.tint(b.mix('#af4224', '#ebbc83', u), 1 + 0.178 * cos(v * 26)),
      9,
      23,
      21
    )
  }
  b.rig(null)
  const head = body(
    b,
    [
      [0.866, 0.236, -0.196, 0.193],
      [1.196, 0.239, -0.168, 0.222],
      [1.318, 0.232, -0.193, 0.274],
      [1.488, 0.209, -0.167, 0.229],
      [1.71, 0.157, -0.116, 0.153],
      [1.849, 0.026, 0.019, 0.007],
    ],
    mantle,
    34,
    33,
    25
  )
  for (const s of sides) {
    b.oval(1.327, 0.008, 0.217 * s, 0.219, 0.229, 0.156, mantle, 34, 26)
    b.eye(1.363, 0.021, s * 0.321, 0.162, '#649fbb', s, {
      pupil: 0.667,
      eyelid: '#844538',
      elevation: 0.04,
      tilt: 0.104,
    })
    b.oval(...head.on(1.611, 0.109, s), 0.038, 0.024, 0.02, '#d99164', 34, 12)
    const collar = Array.from({ length: 18 }, (_, i) => [
      1.066 + 0.021 * cos(i * 0.31),
      0.029 + 0.314 * cos((PI * i) / 17),
      s * 0.278 * sin((PI * i) / 17),
    ])
    b.tube(collar, 0.009, '#fff2ce', 11, 6)
  }
  // The funnel is hollow. Its lip flexes with mantle contraction.
  b.rig((x, y, z, u) => [0.008 * u, 0.026 * u, 0.006 * u, 2.164])
  const nozzle = [
    [0.864, -0.177, 0.121],
    [1.062, -0.244, 0.103],
    [1.155, -0.35, 0.067],
    [1.16, -0.364, 0.068],
    [1.17, -0.382, 0.07],
    [1.17, -0.382, 0.053],
    [1.135, -0.323, 0.048],
    [1.111, -0.302, 0.001],
  ]
  b.grid(
    nozzle.length - 1,
    18,
    (u, v, i) => {
      const [x, y, r] = nozzle[i]
      return [x + 0.818 * cos(tau * v) * r, y + 0.576 * cos(tau * v) * r, r * sin(tau * v)]
    },
    (u) => (u > 0.79 ? '#301815' : b.mix('#a55a40', '#f5dbbd', u)),
    11,
    true
  )
  b.rig(null)
  b.oval(1.695, 0.036, 0, 0.157, 0.093, 0.091, '#25120d', 12, 14)
  for (let i = 0; i < 10; i++) {
    const theta = (tau * (i + 0.33)) / 10
    const cy = cos(theta),
      sz = sin(theta)
    const len = 0.69 + 0.164 * sin(4.59 * i + 0.67)
    const center = (u) => {
      const d = 0.083 + 0.382 * u ** 1.219 + 0.026 * cos(i * 0.987 + u * 6.51) * u
      return [
        1.542 + len * u,
        0.031 + d * cy + 0.052 * u * sin(8.4 * u + i) + 0.096 * cy * sin(PI * u),
        d * sz + 0.063 * u * cos(i + 10 * u),
      ]
    }
    b.rig((x, y, z, u) => [
      0.033 * u * u,
      0.143 * sin(theta + 0.212) * u ** 1.41,
      0.138 * cy * u ** 1.501,
      i * 1.796 - 4.88 * u,
    ])
    const path = Array.from({ length: 30 }, (_, j) => center(j / 29))
    b.tube(
      path,
      (u) => 0.003 + 0.062 * (1 - u) ** 1.312,
      (u, v) => b.mix('#a5331c', '#efac71', clamp(u + v * 0.281)),
      34,
      9
    )
    // Minute hooks line the inner surface of each arm.
    for (let j = 0; j < 7; j++) {
      const u = 0.258 + 0.069 * j
      const [x, y, z] = center(u)
      const r = 0.055 * (1 - u)
      b.rig(() => [
        0.033 * u * u,
        0.143 * sin(theta + 0.212) * u ** 1.41,
        0.138 * cy * u ** 1.501,
        i * 1.796 - 4.88 * u,
      ])
      b.spike(
        [x, y - cy * r * 0.79, z - sz * r * 0.79],
        [x - 0.025, y - 1.816 * cy * r, z - 1.816 * sz * r],
        r * 0.298,
        '#f3dba6',
        12
      )
    }
  }
  return b.geometry()
}
