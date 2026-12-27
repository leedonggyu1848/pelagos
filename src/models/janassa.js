import { builder, cos, sin, PI, tau } from '../geometry.js'
import { body, caudal, blade, clamp, profile, sides, cap } from './forms.js'

// A dorsoventrally compressed petalodont. The broad paired fins and
// the raised eyes can be seen most clearly from above the sea floor.
export function janassa() {
  const b = builder()
  const skin = (u, v, [x, y, z]) => {
    const streak = sin(7.1 * x + 3 * cos(z * 4.7 - 0.21) - 2.68 * z)
    const mask = clamp(
      0.613 + 0.349 * streak + 0.265 * sin(4.31 * z + 7.223 * x) - 0.213 * cos(46 * z + 13 * x)
    )
    const back = b.mix('#3b2d29', '#a26d3f', mask)
    return b.mix('#c29c6f', back, clamp(0.86 + y * 7.14))
  }
  const shape = body(
    b,
    [
      [-2.13, 0.021, 0.003, 0.023],
      [-1.982, 0.034, -0.019, 0.046],
      [-1.241, 0.063, -0.038, 0.068],
      [-0.961, 0.091, -0.071, 0.093],
      [-0.584, 0.133, -0.116, 0.243],
      [-0.191, 0.192, -0.157, 0.364],
      [0.341, 0.258, -0.184, 0.481],
      [0.981, 0.303, -0.216, 0.547],
      [1.453, 0.264, -0.202, 0.519],
      [1.724, 0.199, -0.171, 0.42],
      [1.906, 0.151, -0.058, 0.365],
      [2.127, 0.08, -0.033, 0.178],
      [2.167, 0.026, 0.019, 0.021],
    ],
    skin,
    38,
    85,
    38
  )
  const wing = profile([
    [0, -0.631, 1.836, 0.018, 0.172],
    [0.22, -0.862, 1.608, 0.009, 0.132],
    [0.471, -0.932, 1.172, 0.017, 0.078],
    [0.662, -0.746, 0.81, -0.027, 0.05],
    [0.897, -0.503, 0.326, -0.063, 0.025],
    [0.969, -0.345, 0.091, -0.068, 0.014],
    [1, -0.139, -0.138, -0.051, 0.001],
  ])
  for (const s of sides) {
    // The leading edge lifts first. Motion reaches the margin with
    // a phase delay and then runs backwards across the disc.
    b.rig((x, y, z, u) => [0.018 * u, 0.216 * u ** 1.63, 0.076 * u * s, 2.889 * x - 1.224 * u])
    b.grid(
      53,
      62,
      (u, v) => {
        const [a, c, y, r] = wing(u)
        const w = 0.5 + 0.5 * cos(tau * v),
          x = a + (c - a) * w
        const margin = 0.041 * u * sin(14 * x - 3.814 * u)
        const rib = sin(49 * w + 3.481 * u)
        const h = y + margin + r * sin(tau * v) * (1 + 0.174 * rib * u) * (0.853 + 0.371 * w)
        return [x, h, s * (0.039 + u * 1.712)]
      },
      (u, v, p) => {
        const underside = clamp(0.54 - 2.14 * sin(tau * v))
        const ventral = b.mix('#e3c897', '#986841', u)
        const tone = b.mix(skin(u, v, p), ventral, underside)
        return b.tint(tone, 0.971 + 0.122 * sin(PI * 52 * cos(tau * v)))
      },
      38,
      true
    )
    b.rig(null)
    const dome = shape.at(1.594, 0.667, s, 0.017)
    b.oval(...dome, 0.184, 0.122, 0.132, skin, 38, 24)
    b.eye(1.622, dome[1] + 0.067, s * 0.34, 0.085, '#aa773a', s, {
      elevation: 0.88,
      eyelid: '#784f2b',
      pupil: 0.684,
      tilt: 0.293,
    })
    // Paired pits behind the eyes and a raised rim to each opening.
    const ring = Array.from({ length: 23 }, (_, j) =>
      shape.at(1.379 + 0.062 * cos((j * tau) / 22), 0.827 + 0.119 * sin((j * tau) / 22), s, 0.018)
    )
    b.tube(ring, 0.012, '#846142', 38, 6)
    b.oval(...shape.at(1.379, 0.827, s, 0.015), 0.065, 0.019, 0.043, '#19150f', 0, 14)
    const nostril = shape.at(1.945, 2.337, s, 0.009)
    b.oval(...nostril, 0.037, 0.016, 0.031, '#332116', 0, 12, -0.41)
    for (let j = 0; j < 5; j++) {
      const arc = Array.from({ length: 14 }, (_, i) => {
        const t = i / 13
        return shape.at(0.961 + j * 0.073 + 0.048 * sin(t * PI), 2.087 + t * 0.589, s, 0.006)
      })
      b.tube(arc, (u) => 0.002 + 0.009 * sin(PI * u), '#291717', 8, 5)
    }
    // Low pelvic fins give way to the narrow caudal peduncle.
    blade(
      b,
      [
        [0, -0.327, -0.837, 0.03, 0.011, 0.058],
        [0.371, -0.563, -0.991, 0.001, 0.232, 0.033],
        [0.796, -0.64, -0.888, -0.051, 0.411, 0.021],
        [1, -0.737, -0.741, -0.052, 0.496, 0.001],
      ],
      skin,
      { s, wave: 0.036, kind: 38, n: 18, m: 16 }
    )
  }
  for (let i = -3; i <= 3; i++) {
    const f = i / 3
    b.oval(
      2.036 - 0.117 * f * f,
      -0.035 - 0.017 * f * f,
      i * 0.066,
      0.044,
      0.021,
      0.034,
      '#ddc190',
      12,
      12,
      -0.126
    )
  }
  b.rig(() => [0, 0, 0, -24])
  body(
    b,
    [
      [1.432, -0.111, -0.125, 0.172],
      [1.636, -0.085, -0.211, 0.346],
      [1.91, -0.107, -0.208, 0.286],
      [2.061, -0.067, -0.172, 0.173],
      [2.128, -0.092, -0.113, 0.015],
    ],
    (u, v) => b.mix('#e3ba89', '#643523', clamp(2.81 * cos(tau * v) - 1.18)),
    38,
    26,
    18
  )
  for (let i = -3; i <= 3; i++) {
    const f = i / 3
    const x = 2.079 - 0.112 * f * f
    b.oval(x, -0.074 - 0.031 * f * f, 0.069 * i, 0.069, 0.033, 0.046, '#ead9aa', 12, 10, 0.258)
  }
  b.rig(null)
  for (const [x, k] of [
    [-1.06, 0.929],
    [-1.512, 0.747],
  ]) {
    blade(
      b,
      [
        [0, x + 0.125, x - 0.182, 0.033, 0, 0.031],
        [0.471, x - 0.012, x - 0.145, 0.163 * k, 0, 0.019],
        [0.801, x - 0.102, x - 0.148, 0.273 * k, 0, 0.009],
        [1, x - 0.15, x - 0.156, 0.306 * k, 0, 0.001],
      ],
      skin,
      { n: 14, m: 16, kind: 38 }
    )
  }
  caudal(
    b,
    [
      [-0.14, -2.339, -2.338],
      [-0.084, -2.311, -2.169],
      [-0.013, -2.276, -1.912],
      [0.072, -2.341, -1.933],
      [0.161, -2.406, -2.159],
      [0.219, -2.39, -2.387],
    ],
    skin,
    0.031
  )
  return b.geometry()
}
