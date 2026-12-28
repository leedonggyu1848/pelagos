import { builder, randomSource, PI, tau, sin, cos } from '../geometry.js'
import { body, blade, caudal, sides, clamp } from './forms.js'
import { hinges, jaws, needles, jawRig, chin } from './jaws.js'

export function luminousFish(id) {
  const viper = id === 'viper'
  const b = builder()
  const { mix, tint, tube, eye, oval, grid, geometry } = b
  const rand = randomSource(127)
  const stations = viper
    ? [
        [-2.067, 0.051, 0.032, 0.007],
        [-1.832, 0.106, -0.087, 0.07],
        [-1.423, 0.124, -0.102, 0.091],
        [-0.954, 0.169, -0.126, 0.117],
        [-0.302, 0.25, -0.165, 0.145],
        [0.306, 0.303, -0.247, 0.184],
        [0.874, 0.334, -0.251, 0.206],
        [1.259, 0.346, -0.236, 0.237],
      ]
    : [
        [-2.021, -0.021, -0.023, 0.013],
        [-1.737, 0.069, -0.109, 0.117],
        [-1.406, 0.117, -0.125, 0.112],
        [-0.869, 0.221, -0.19, 0.164],
        [-0.413, 0.32, -0.237, 0.202],
        [0.304, 0.451, -0.369, 0.273],
        [0.897, 0.502, -0.491, 0.317],
        [1.322, 0.441, -0.46, 0.336],
        [1.72, 0.329, -0.327, 0.285],
        [2.075, 0.181, -0.155, 0.201],
        [2.241, 0.057, 0.011, 0.049],
      ]
  const side = '#232a38',
    mid = viper ? '#3a393f' : '#465364'
  const skin = (u, v, p) => {
    const a = cos(tau * v)
    const strip = clamp((a - 0.08) * 2.98)
    const yBelly = clamp((-a - 0.461) * 2.1)
    const c = mix('#101420', mid, 0.27 + 0.68 * strip + 0.136 * yBelly)
    return mix(
      c,
      '#9faebd',
      (0.05 + (viper ? 0.14 : 0.32) * strip) * (0.381 + 0.48 * sin(p[0] * 39.138 + a) ** 2)
    )
  }
  const shape = body(b, stations, skin, 10, 116, 48)
  const fins = (u, v) =>
    mix('#172030', viper ? '#9bb9c6' : '#7499ab', 0.134 + 0.476 * (1 - v) + 0.163 * (0.5 + 0.5 * sin(u * 28)))
  caudal(
    b,
    [
      [-0.472, -2.607, -2.607],
      [-0.438, -2.621, -2.35],
      [-0.276, -2.399, -2.023],
      [-0.067, -2.268, -1.684],
      [0.043, -2.26, -1.646],
      [0.271, -2.381, -2.049],
      [0.437, -2.552, -2.284],
      [0.482, -2.609, -2.496],
      [0.491, -2.557, -2.557],
    ],
    fins,
    0.113
  )
  // The dorsal and ventral fins are ray supported, folded at their base.
  blade(
    b,
    [
      [0, -0.606, 0.274, viper ? 0.181 : 0.271, 0, 0.078],
      [0.225, -0.512, 0.109, viper ? 0.271 : 0.391, 0, 0.057],
      [0.43, -0.562, -0.036, viper ? 0.392 : 0.532, 0, 0.031],
      [0.777, -0.507, -0.212, viper ? 0.593 : 0.699, 0, 0.017],
      [1, -0.423, -0.423, viper ? 0.711 : 0.847, 0, 0],
    ],
    fins,
    { spokes: 10 }
  )
  blade(
    b,
    [
      [0, -1.413, -0.863, 0.088, 0, 0.036],
      [0.59, -1.292, -1.018, 0.174, 0, 0.018],
      [1, -1.179, -1.179, 0.227, 0, 0],
    ],
    fins,
    { n: 10, m: 14 }
  )
  blade(
    b,
    [
      [0, -0.723, -0.117, -0.094, 0, 0.054],
      [0.31, -0.664, -0.252, -0.211, 0, 0.041],
      [0.764, -0.702, -0.44, -0.439, 0, 0.024],
      [1, -0.614, -0.614, -0.514, 0, 0],
    ],
    fins,
    { n: 16, m: 19, spokes: 6 }
  )
  for (const s of sides) {
    const seam = Array.from({ length: 65 }, (_, i) => {
      const x = -1.817 + (3.055 * i) / 64
      return shape.at(x, 1.596 - (0.281 * i) / 64, s, 0.004)
    })
    tube(seam, 0.009, '#14192a', 8, 6)
    for (const lower of [true, false]) {
      const n = lower ? 21 : 15
      for (let i = 0; i < n; i++) {
        if (!lower && viper && i > 7) continue
        const u = i / (n - 1)
        const t = (lower ? 2.251 - 0.104 * sin(7 * u) : 1.458 - 0.423 * u) + 0.022 * rand()
        const x = -1.853 + u * 3.081
        const p = shape.at(x, t, s, 0.005)
        const gain = 0.386 + 0.339 * rand() + 0.306 * sin(u * PI)
        const r = (viper ? 0.043 : 0.068) * gain
        grid(
          6,
          12,
          (u, v) => {
            const [x, y, z] = p
            return [
              x + r * u * cos(tau * v),
              y + r * u * sin(tau * v),
              z + s * r * (0.348 * (1 - u * u) + 0.057),
            ]
          },
          '#19dafa',
          23,
          true
        )
      }
    }
    for (let j = 0; j < 3; j++) {
      const line = Array.from({ length: 25 }, (_, i) => {
        const u = i / 24
        const x = (viper ? 1.17 : 1.523) - 0.141 * sin(PI * u) + j * 0.07
        return shape.at(x, 0.582 + 1.786 * u, s, 0.02 * (j + 1))
      })
      tube(line, (u) => 0.011 + 0.027 * sin(u * PI) ** 0.69, j === 1 ? '#554b56' : '#141522', 8, 9)
    }
    if (viper) {
      blade(
        b,
        [
          [0, 0.855, 1.245, -0.173, 0.152, 0.031],
          [0.46, 0.562, 0.98, -0.248, 0.3, 0.016],
          [1, 0.407, 0.407, -0.313, 0.451, 0],
        ],
        fins,
        { s, wave: 0.062, n: 13, m: 13 }
      )
    } else {
      blade(
        b,
        [
          [0, 1.158, 1.5, -0.236, 0.231, 0.056],
          [0.31, 0.968, 1.366, -0.211, 0.427, 0.041],
          [0.792, 0.698, 0.899, -0.168, 0.537, 0.024],
          [1, 0.59, 0.59, -0.141, 0.592, 0],
        ],
        fins,
        { s, wave: 0.104, n: 16, m: 17, spokes: 6 }
      )
      blade(
        b,
        [
          [0, 0.633, 1.218, -0.297, 0.157, 0.038],
          [0.584, 0.487, 0.869, -0.571, 0.259, 0.023],
          [1, 0.45, 0.45, -0.729, 0.34, 0],
        ],
        fins,
        { s, wave: 0.088, n: 14, m: 14 }
      )
      // Pupil, reflective blue iris and a dark annular orbital socket.
      oval(...shape.on(1.776, 0.089, s, -0.054), 0.239, 0.231, 0.093, side, 8, 22)
      eye(...shape.on(1.794, 0.092, s, 0.011), 0.174, '#46bfda', s, {
        pupil: 0.612,
        deep: 0.462,
        tilt: 0.317,
        eyelid: '#373441',
      })
      const path = Array.from({ length: 22 }, (_, i) => {
        const t = i / 21
        return shape.on(1.769 + 0.432 * t, -0.211 + 0.202 * t, s, 0.012)
      })
      tube(path, (u) => 0.021 + 0.022 * sin(u * PI), '#161322', 0, 9)
      b.rig(jawRig)
      const lower = path.map(([x, y, z]) => [x, y - 0.042, z])
      if (s > 0) chin(b, lower, '#6f6267', 0.073)
      tube(lower, (u) => 0.034 + 0.021 * sin(u * PI), '#6f6267', 8, 10)
      b.rig(null)
    }
  }
  if (viper) {
    const mouth = jaws(b, {
      x0: 1.259,
      ...hinges.viper,
      y0: 0.055,
      top: 0.346,
      bottom: -0.236,
      w: 0.237,
      upper: [2.241, 0.181],
      lower: [2.147, -0.429],
      arch: 0.112,
      chin: 0.047,
      skin: '#132139',
      base: '#454557',
      lip: '#645657',
      thick: 0.039,
      jawCurve: 0.832,
      muzzle: 1.319,
      floorBow: -0.01,
    })
    needles(b, mouth, rand, false)
    for (const s of sides) {
      const [x, y, z] = mouth.face(true, 0.649, 0.23)
      oval(x - 0.042, y - 0.005, s * (z - 0.044), 0.168, 0.147, 0.111, '#25202a', 8, 20)
      eye(x - 0.02, y + 0.022, s * (z + 0.021), 0.117, '#728e96', s, {
        eyelid: '#39333e',
        pupil: 0.713,
        deep: 0.69,
        tilt: 0.312,
      })
      const [a, c, d] = mouth.face(true, 0.88, 0.3)
      oval(a, c, s * d, 0.037, 0.021, 0.024, '#1c1820', 8, 10)
    }
  }
  return geometry()
}
