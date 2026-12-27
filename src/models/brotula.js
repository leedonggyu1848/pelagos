import { builder, cos, sin, PI, tau } from '../geometry.js'
import { body, caudal, sides, blade, clamp } from './forms.js'

export function brotula() {
  const b = builder()
  const skin = (u, v, [x, y]) => {
    const rose = clamp(0.4 + 0.49 * sin(8.713 * x + 0.41 * y))
    const tone = b.mix('#8f7884', '#a894a6', rose)
    return b.mix(tone, '#dac49e', clamp(0.046 - 0.83 * y + 0.083 * cos(13.874 * x)))
  }
  const trunk = body(
    b,
    [
      [-2.251, 0.009, -0.008, 0.002],
      [-2.133, 0.054, -0.067, 0.038],
      [-1.804, 0.086, -0.108, 0.048],
      [-1.273, 0.129, -0.18, 0.073],
      [-0.864, 0.186, -0.228, 0.108],
      [-0.404, 0.232, -0.285, 0.142],
      [0.047, 0.296, -0.351, 0.198],
      [0.66, 0.373, -0.411, 0.248],
      [1.314, 0.414, -0.41, 0.269],
      [1.673, 0.398, -0.396, 0.255],
      [1.936, 0.352, -0.382, 0.225],
      [2.193, 0.226, -0.302, 0.151],
      [2.32, 0.047, -0.221, 0.089],
      [2.361, -0.079, -0.135, 0.036],
      [2.37, -0.103, -0.111, 0.001],
    ],
    skin,
    52,
    83,
    34
  )
  // Continuous low, soft dorsal and anal fins.
  const clear = (t, v) => b.mix('#9f888e', '#c7c6bc', v * 0.43 + 0.24 + 0.1 * cos(t * 137))
  caudal(
    b,
    [
      [-0.185, -2.358, -2.334],
      [-0.141, -2.427, -2.188],
      [-0.065, -2.453, -1.966],
      [0.046, -2.456, -1.921],
      [0.136, -2.409, -2.152],
      [0.161, -2.367, -2.347],
    ],
    clear,
    0.036
  )
  for (const s of sides) {
    const length = s > 0 ? 3.57 : 2.971
    const point = (u, v, q) => {
      const x = -2.262 + length * u
      const [center, height] = trunk.ring(x)
      const span = 0.057 * (1 - u) + 0.184 * sin(PI * u) ** 0.666
      return [
        x - 0.136 * v,
        center + s * (height * 0.894 + v * (span + 0.166 * height)),
        q * (0.016 + 0.022 * (1 - v)) * sin(PI * u) ** 0.4,
      ]
    }
    b.rig((x, y, z, t, v) => [0, 0, 0.051 * (0.5 + 0.5 * cos(tau * v)), 3.11 * x + 0.38 * s])
    b.sail(point, clear, 18, 75, 14)
    b.rig(null)
    // Lateral line, divided into short translucent pores.
    const line = Array.from({ length: 44 }, (_, j) => {
      const x = -2.116 + j * 0.079
      const [y, ry] = trunk.ring(x)
      return trunk.on(x, y + ry * 0.226, s, 0.004)
    })
    b.tube(line, 0.006, '#d4bead', 11, 5)
    for (const p of line) b.oval(...p, 0.014, 0.009, 0.008, '#c6b5ad', 11, 6)
    const cheek = Array.from({ length: 20 }, (_, i) => {
      const t = i / 19
      return trunk.at(1.388 - 0.081 * sin(PI * t) + 0.16 * t * t, 0.613 + 2.029 * t, s, 0.011)
    })
    b.rig((x, y, z, t) => [0, 0, 0.01 * s * sin(PI * t), 0.831])
    b.tube(cheek, (t) => 0.019 * sin(PI * t) + 0.002, '#5e464d', 11, 6)
    b.tube(
      cheek.map(([x, y, z]) => [x + 0.017, y, z]),
      (t) => 0.022 * sin(PI * t) + 0.002,
      '#bea285',
      11,
      6
    )
    b.rig(null)
    const [x, y, z] = trunk.on(1.989, 0.082, s)
    b.eye(x, y, z, 0.078, '#96755b', s, { pupil: 0.68, deep: 0.472, eyelid: '#958088' })
    b.oval(2.254, 0.068, s * 0.121, 0.019, 0.013, 0.012, '#41242a', 11, 10)
    const lip = (h) =>
      Array.from({ length: 16 }, (_, i) => {
        const t = i / 15
        const x = 1.994 + 0.354 * t
        return trunk.on(x, -0.242 + 0.142 * t + h * (0.014 + 0.026 * t), s, 0.009)
      })
    b.tube(lip(0), 0.016, '#542e32', 11, 7)
    for (const j of sides) {
      b.rig((x, y, z, u) => [0, 0.006 * j * u, 0, 0.82])
      b.tube(lip(j), (t) => 0.018 + 0.014 * t, '#c98f82', 11, 7)
    }
    b.rig(null)
    b.tube(
      [
        [2.338, -0.139, s * 0.062],
        [2.372, -0.131, s * 0.033],
        [2.379, -0.128, 0],
      ],
      0.026,
      '#b6857b',
      11,
      9
    )
    blade(
      b,
      [
        [0, 1.187, 1.269, -0.101, 0.206, 0.027],
        [0.29, 0.926, 1.264, -0.107, 0.32, 0.035],
        [0.58, 0.617, 1.157, -0.157, 0.439, 0.035],
        [0.85, 0.588, 1.013, -0.259, 0.517, 0.027],
        [1, 0.73, 0.752, -0.354, 0.588, 0.003],
      ],
      clear,
      { s, wave: 0.153, phase: 0.277, spokes: 13 }
    )
    for (const d of [0, 0.035]) {
      b.spine(
        [
          [1.269 + d, -0.33, 0.117 * s],
          [1.146, -0.435, s * (0.184 + d)],
          [0.963, -0.522, s * (0.199 + 2 * d)],
        ],
        0.023,
        '#d5b892',
        11
      )
    }
  }
  return b.geometry()
}
