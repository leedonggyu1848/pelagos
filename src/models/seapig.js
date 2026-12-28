import { builder, cos, sin, PI, tau, vec } from '../geometry.js'
import { body, sides, clamp } from './forms.js'

// The podia and papillae are hydraulic extensions of the body wall.
// Draw the sediment-filled gut before the translucent coat.
export function seapig() {
  const b = builder()
  b.tube(
    [
      [1.844, -0.312, 0],
      [1.449, -0.117, 0.01],
      [0.441, 0.12, 0.157],
      [-0.759, 0.045, 0.227],
      [-1.203, -0.042, 0.05],
      [-1.096, 0.14, -0.217],
      [-0.04, 0.238, -0.206],
      [0.678, 0.174, -0.157],
      [0.77, -0.057, 0.064],
      [0.321, -0.173, 0.181],
      [-0.68, -0.194, -0.115],
      [-1.45, -0.201, -0.06],
      [-1.983, -0.185, 0],
    ],
    (u) => 0.081 + 0.057 * sin(PI * u) + 0.016 * cos(68 * u),
    (u) => b.mix('#b74242', '#ae6c35', u),
    55,
    14,
    116
  )
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = 0.426 - 0.287 * i
      b.tube(
        [
          [x, 0.132, 0.066 * s],
          [x - 0.091, 0.303, 0.157 * s],
          [x - 0.567, 0.279, 0.254 * s],
          [x - 0.612, 0.152, 0.34 * s],
        ],
        (u) => 0.058 * sin(PI * u) ** 0.4 + 0.016,
        '#f28b70',
        55,
        8,
        14
      )
    }
  }
  const skin = (u, v, [x, y, z]) => {
    const ridge = cos(11 * x + 1.15 * y + 0.237 * sin(4 * z))
    return b.tint(
      b.mix('#e59188', '#ffd0c6', clamp(0.431 + y * 0.634 + 0.085 * sin(3 * x))),
      0.963 + 0.061 * ridge + 0.022 * cos(v * 5 * tau)
    )
  }
  const shape = body(
    b,
    [
      [-2.091, -0.168, -0.184, 0.015],
      [-2.035, 0.046, -0.278, 0.187],
      [-1.754, 0.314, -0.344, 0.371],
      [-1.347, 0.493, -0.412, 0.501],
      [-0.938, 0.581, -0.461, 0.589],
      [-0.082, 0.634, -0.483, 0.688],
      [0.623, 0.677, -0.407, 0.654],
      [1.141, 0.628, -0.362, 0.528],
      [1.521, 0.466, -0.373, 0.384],
      [1.778, 0.274, -0.385, 0.283],
      [1.913, 0.013, -0.337, 0.171],
      [1.923, -0.187, -0.239, 0.076],
    ],
    skin,
    70,
    96,
    52
  )
  for (const s of sides) {
    // Four long dorsal papillae and two vestigial posterior papillae.
    for (const [x, h, reach] of [
      [1.274, 0.529, 0.713],
      [0.046, 0.566, 0.93],
      [-1.08, 0.281, 0.324],
    ]) {
      const p = shape.at(x, 0.572, s, -0.129)
      b.rig((x, y, z, u) => [u * 0.113, 0.029 * u, s * u * 0.058, 1.8 * u + x * 0.7])
      b.tube(
        [
          p,
          [x, p[1] + h * 0.516, p[2] * 1.16],
          [x - reach * 0.195, p[1] + h, p[2] + 0.228 * s],
          [x - 0.57 * reach, p[1] + h + 0.058, p[2] + 0.393 * s],
          [x - reach, p[1] + h - 0.322 * h, p[2] + 0.474 * s],
        ],
        (u) => (0.064 + 0.213 * (1 - u) ** 7) * (1 - u) ** 0.62,
        skin,
        72,
        12,
        26
      )
      b.rig(null)
    }
    // The feet flex outwards, plant, then swing forwards one at a time.
    for (let i = 0; i < 7; i++) {
      const x = -1.611 + i * 0.476,
        p = shape.at(x, 2.213, s, -0.111),
        foot = x + 0.056 * x - 0.045
      const phase = i * 1.729 + s * 1.534
      const z = p[2] + s * (0.312 + 0.072 * cos(x * 2.58))
      b.leg([foot, -1.138, z], phase, (x, y) => clamp((-y - 0.258) / 0.76))
      b.tube(
        [
          p,
          [x, -0.446, p[2] + s * 0.203],
          [x + 0.039 * x, -0.653, z - 0.076 * s],
          [foot, -1.013, z],
          [foot, -1.091, z],
          [foot, -1.114, z],
          [foot, -1.138, z],
        ],
        (u) =>
          0.077 +
          0.123 * (1 - u) ** 3 +
          0.045 * Math.exp(-(((u - 0.835) / 0.112) ** 2)) -
          0.067 * clamp((u - 0.933) * 15),
        skin,
        71,
        14,
        24
      )
      b.rig(null)
    }
  }
  b.oval(1.796, -0.289, 0, 0.244, 0.181, 0.241, '#d07967', 11, 20, -0.649)
  // Ten feeding tentacles, each ending in a small hand of digits.
  const tips = []
  for (let i = 0; i < 10; i++) {
    const t = (i * tau) / 10,
      x = 1.816 + 0.151 * cos(t),
      z = 0.211 * sin(t)
    const y = -0.299 + 0.092 * cos(t)
    const dx = 0.069 + 0.313 * cos(t),
      dz = 0.146 * sin(t)
    const tip = [x + dx, y - 0.484 + 0.118 * cos(t), z + dz]
    tips.push(vec(tip[0] - 0.029, tip[1] - 0.131, tip[2]))
    b.rig((x, y, z, u) => [0.072 * cos(t) * u, 0.046 * u, 0.057 * u * sin(t), t])
    b.tube(
      [
        [x - 0.069, y + 0.083, z * 0.78],
        [x + 0.032, y - 0.05, z],
        [x + 0.127 + 0.072 * cos(t), y - 0.187, z + 0.089 * sin(t)],
        tip,
      ],
      (u) => 0.089 - 0.054 * u,
      skin,
      11,
      10,
      12
    )
    b.rig(() => [0.072 * cos(t), 0.046, 0.057 * sin(t), t])
    for (let f = -1; f <= 1; f++)
      b.spine(
        [
          tip,
          [tip[0] + 0.058 * f, tip[1] - 0.074, tip[2] + 0.039 * f],
          [tip[0] + 0.073 * f - 0.029, tip[1] - 0.131, tip[2] + 0.047 * f],
        ],
        0.024,
        '#fcb7a1',
        11,
        6,
        6
      )
    b.rig(null)
  }
  const geometry = b.geometry()
  geometry.userData.tentacles = { tips, mouth: vec(1.796, -0.289, 0) }
  return geometry
}
