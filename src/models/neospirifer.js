import { builder, cos, sin, PI, tau } from '../geometry.js'
import { clamp, sides } from './forms.js'

// The hinge runs along X and the commissure opens towards +Z. Each of
// the two valves has an exterior, a pearly interior and a bevelled rim.
// The transverse fold meets the other valve even as the gape closes.
function shell(b, side) {
  const kind = side > 0 ? 35 : 36
  const shape = (u, v, lining) => {
    const a = (v - 0.5) * PI
    const lobe = Math.max(0, cos(a)),
      x = 1.982 * sin(a)
    const keel = Math.exp(-x * x * 3.4)
    const scallop = sin(53 * a + 0.21 * sin(a * 12)) * 0.72 + 0.28 * cos(99 * a)
    const arch = sin(PI * u) ** 0.81 * (0.63 + 0.37 * (1 - u)) * lobe ** 0.884
    const sculpture = 0.027 * scallop + 0.039 * cos(a * 15 + 0.51 * sin(4 * a)) + 0.015 * sin(92 * u)
    const thickness = 0.072 * lining * clamp(3.5 * u)
    const depth = side > 0 ? 0.659 : 1.021
    const base = 0.048 + 0.152 * keel - 0.035 * cos(a * 8)
    const fluting = (0.09 + lining * 0.91) * (0.031 + 0.969 * sin(1.467 * u)) * sculpture
    const rim = (1.869 + 0.369 * keel + 0.169 * cos(a * 2)) * lobe ** 1.31
    const point = [
      x * (1 - (1 - u) ** 1.62),
      u * base + side * (0.016 + arch * depth + fluting * lobe ** 0.371 + thickness),
      -0.784 + u * (rim + 0.019 * scallop * lobe) - 0.143 * (1 - u) * sin(PI * u),
    ]
    // The resting geometry is open so occlusion and view fitting see
    // the actual aperture. Pose 23 closes it by the same angle.
    if (side > 0) {
      const [, y, z] = point,
        a = 0.135
      point[1] = y * cos(a) + (z + 0.784) * sin(a)
      point[2] = (z + 0.784) * cos(a) - y * sin(a) - 0.784
    }
    return point
  }
  const rib = (u, v) => {
    const a = (v - 0.5) * PI
    const bands =
      0.5 + 0.32 * cos(14 * PI * u + 0.29 * cos(26 * a)) + 0.194 * cos(41 * u + 0.114 * sin(21 * a))
    const calcite = b.mix('#633022', '#daa459', clamp(bands))
    const pigment = b.mix(calcite, '#ead9ae', clamp((u - 0.813) * 5.846))
    return b.tint(
      pigment,
      0.873 + 0.262 * sin(53 * a + 0.21 * sin(a * 12)) + 0.135 * cos(15 * a) + 0.116 * sin(92 * u)
    )
  }
  b.grid(37, 135, (u, v) => shape(u, v, 1), rib, kind)
  b.grid(
    23,
    76,
    (u, v) => shape(u, v, 0),
    (u, v) => b.tint(b.mix('#652319', '#cf8462', u * 0.811), 0.866 + 0.096 * sin(35 * PI * v)),
    kind
  )
  b.grid(
    3,
    135,
    (u, v) => shape(1, v, u),
    (u, v) => b.mix('#af7051', rib(1, v), u),
    kind
  )
  for (const v of [0, 1]) b.grid(21, 3, (u, s) => shape(u, v, s), '#975338', kind)
}
function spiralia(b, s) {
  const coil = (u) => {
    const a = tau * (u * 4.31 - 0.165)
    const r = 0.437 * (1 - 0.92 * u)
    return [
      s * (0.183 + 1.166 * u),
      -0.031 + 0.046 * (1 - u) + r * sin(a),
      0.275 - 0.478 * u + r * 1.18 * cos(a),
    ]
  }
  const path = Array.from({ length: 136 }, (_, i) => coil(i / 135))
  b.tube(
    path,
    (u) => 0.047 - 0.027 * u,
    (u, v) => b.mix('#f6d496', '#d49052', 0.34 - 0.33 * cos(tau * v)),
    37,
    8
  )
  // Paired rows of soft feeding filaments on the spiral supports.
  for (let i = 1; i < 93; i++) {
    const u = i / 93
    const [x, y, z] = coil(u)
    const a = tau * (u * 4.31 - 0.165)
    const l = 0.162 - 0.084 * u
    const tip = [x - s * l * 0.332, y + sin(a) * l, z + cos(a) * l]
    b.rig((x, y, z, u) => [s * 0.02 * u, 0.012 * u, 0.016 * u, i * 0.268])
    b.tube(
      [[x, y, z], [x - 0.005 * s, y + 0.641 * sin(a) * l, z + 0.64 * cos(a) * l], tip],
      [0.013, 0.011, 0.004],
      '#ffdc9a',
      37,
      4
    )
  }
  b.rig(null)
}
export function neospirifer() {
  const b = builder()
  shell(b, 1)
  shell(b, -1)
  b.oval(0, -0.05, -0.478, 0.577, 0.243, 0.317, '#974c30', 37, 20)
  for (const side of sides) {
    spiralia(b, side)
    b.tube(
      [
        [0, 0, -0.554],
        [0.671 * side, -0.014, -0.693],
        [1.459 * side, 0.066, -0.733],
        [1.973 * side, 0.047, -0.786],
      ],
      (u) => 0.013 + 0.167 * (1 - u) ** 0.86,
      '#ad6638',
      36,
      11,
      24
    )
    b.oval(0.268 * side, 0.068, -0.588, 0.124, 0.226, 0.144, '#e4965a', 37, 17)
    b.oval(0.175 * side, -0.244, -0.384, 0.131, 0.199, 0.209, '#cb7344', 37, 16)
  }
  for (let i = 0; i < 73; i++) {
    const x = -1.017 + 2.034 * (i / 72)
    const z = 0.338 + 0.639 * (1 - x * x)
    b.rig((x, y, z, u) => [0.014 * u, 0.063 * u, 0.039 * u, i * 0.162])
    b.tube(
      [
        [x, 0.02, z],
        [x * 1.059, 0.052, z + 0.144],
        [x * 1.112, 0.104 + 0.21 * (1 - x * x), z + 0.316],
      ],
      [0.011, 0.014, 0.004],
      i % 2 ? '#eabb88' : '#ae6d44',
      37,
      4
    )
  }
  return b.geometry()
}
