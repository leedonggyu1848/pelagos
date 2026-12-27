import { builder, cos, sin, PI, tau } from '../geometry.js'
import { body, caudal, clamp, profile, sides } from './forms.js'

// A deep-bodied petalodont with a beak made of triangular tooth plates.
// The flexible pectoral lobes drive it with a travelling dorso-ventral beat.
export function belantsea() {
  const b = builder()
  const { tint, mix, eye, oval, tube, rig } = b
  const shape = body(
    b,
    [
      [-1.727, 0.033, -0.023, 0.007],
      [-1.592, 0.134, -0.121, 0.067],
      [-1.34, 0.253, -0.206, 0.129],
      [-0.886, 0.49, -0.547, 0.264],
      [-0.256, 0.722, -0.777, 0.44],
      [0.112, 0.781, -0.793, 0.482],
      [0.648, 0.694, -0.688, 0.462],
      [1.075, 0.574, -0.478, 0.398],
      [1.434, 0.431, -0.287, 0.307],
      [1.678, 0.292, -0.116, 0.214],
      [1.804, 0.151, -0.037, 0.142],
      [1.873, 0.084, 0.021, 0.039],
    ],
    (u, v, p) => {
      const t = cos(tau * v)
      const marks = 0.33 + 0.147 * sin(14 * p[0] + 2 * sin(32 * v)) + 0.18 * cos(69 * u + 32 * v)
      const pigment = mix('#8e3e1a', '#cf8540', clamp(marks - 0.282 * t))
      return tint(
        mix(pigment, '#d8af78', clamp(-2.03 * t - 0.783)),
        0.88 + 0.182 * sin(61 * v + 55 * u) + 0.172 * cos(45 * u)
      )
    },
    29,
    89,
    46
  )
  const fins = (u, v) => tint(mix('#84361a', '#c67636', 0.546 * v + 0.32 * u), 0.982 + 0.212 * sin(75 * v))
  caudal(
    b,
    [
      [-0.421, -2.003, -1.988],
      [-0.31, -1.961, -1.774],
      [-0.189, -1.93, -1.569],
      [0.006, -1.906, -1.433],
      [0.187, -1.914, -1.598],
      [0.311, -1.975, -1.811],
      [0.403, -2.047, -2.034],
    ],
    fins,
    0.064
  )
  // A continuous low dorsal web on the arched back and a shorter anal web.
  for (const [k, start, end, height] of [
    [1, -1.424, 1.362, 0.264],
    [-1, -1.416, -0.584, 0.197],
  ]) {
    rig((x, y, z, u) => [0, 0, k * 0.052 * u, -x * 2.31])
    b.sail(
      (u, v, q) => {
        const x = start + v * (end - start)
        const [y, r] = shape.ring(x)
        const span = sin(PI * v) ** 0.734
        const pleat = 1 + 0.027 * sin(136 * v + 2 * u)
        return [
          x - 0.231 * u * span,
          y + k * (r - 0.044 + height * u * span * pleat),
          0.056 * span * q * (1 - 0.82 * u),
        ]
      },
      fins,
      9,
      14,
      k > 0 ? 112 : 38
    )
    rig(null)
  }
  const wing = profile([
    [0, -0.411, 0.83, -0.06, 0.319, 0.136],
    [0.253, -0.733, 0.804, -0.14, 0.521, 0.122],
    [0.562, -0.876, 0.538, -0.341, 0.745, 0.081],
    [0.866, -0.699, -0.076, -0.804, 0.921, 0.041],
    [0.966, -0.598, -0.384, -1.013, 0.939, 0.022],
    [1, -0.519, -0.504, -1.053, 0.94, 0.002],
  ])
  for (const s of sides) {
    rig((x, y, z, u) => [0.059 * u, 0.229 * u * u, 0.204 * s * u, u * 1.733 - 0.768 * x])
    b.sail(
      (u, v, q) => {
        const [left, right, y, z, r] = wing(u)
        const scallop = 1 + 0.12 * sin(67 * v + u)
        return [left + (right - left) * v, y + 0.051 * sin(PI * v) - r * 0.589 * q, s * (z + r * q * scallop)]
      },
      (u, v) =>
        tint(
          mix('#9c4c28', '#d79052', clamp(0.29 * u + 0.41 * v)),
          0.697 + 0.313 * u + 0.191 * cos(57 * v + 0.55 * u)
        ),
      29,
      34,
      38
    )
    rig(null)
    const point = shape.at(1.466, 0.976, s, 0.008)
    eye(...point, 0.083, '#f2b544', s, {
      elevation: 0.525,
      tilt: 0.247,
      deep: 0.422,
      pupil: 0.632,
      eyelid: '#874625',
    })
    oval(...shape.at(1.686, 1.129, s, 0.008), 0.026, 0.022, 0.011, '#4d2b23', 8, 14)
    // Pale corrugated throat and gill folds.
    for (let j = 0; j < 12; j++) {
      const x = 1.359 - 0.064 * j
      const path = Array.from({ length: 17 }, (_, i) =>
        shape.at(x - 0.054 * sin((PI * i) / 16), 1.751 + (0.434 * j) / 12 + (0.904 * i) / 16, s, 0.002)
      )
      tube(
        path,
        (u) => 0.014 * sin(PI * u) + 0.0016,
        (u) => mix(j < 5 ? '#66371a' : '#99633b', '#d6b887', u),
        0,
        6
      )
    }
    tube(
      [shape.at(1.527, 2.369, s), [1.679, -0.074, 0.197 * s], [1.751, -0.04, 0.153 * s]],
      0.014,
      '#4a261e',
      0,
      7,
      14
    )
  }
  const plate = (u, v) => tint(mix('#ae8960', '#f2d89c', u * 0.912), 0.94 + 0.073 * cos(44 * v))
  // The inner surfaces of the opposing teeth remain visible during a bite.
  body(
    b,
    [
      [1.626, 0.147, -0.091, 0.156],
      [1.709, 0.189, -0.019, 0.21],
      [1.843, 0.147, 0.011, 0.174],
      [1.919, 0.075, -0.023, 0.129],
      [1.949, 0.006, -0.084, 0.071],
      [1.96, -0.064, -0.083, 0.007],
    ],
    plate,
    12,
    28,
    28
  )
  rig(() => [0, 0, 0, -17])
  body(
    b,
    [
      [1.507, -0.098, -0.139, 0.181],
      [1.618, -0.041, -0.197, 0.187],
      [1.735, -0.02, -0.167, 0.184],
      [1.858, -0.048, -0.134, 0.128],
      [1.916, -0.056, -0.074, 0.007],
    ],
    plate,
    12,
    26,
    26
  )
  rig(null)
  return b.geometry()
}
