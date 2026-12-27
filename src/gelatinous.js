import { builder, PI, tau, sin, cos, randomSource } from './geometry.js'
import { body, sides } from './models/forms.js'
import { comb, atolla } from './models/jellies.js'

export function gelatinous(id) {
  if (id === 'comb') return comb()
  if (id === 'crown') return atolla()
  return vampire()
}

function vampire() {
  const b = builder()
  const { oval, sail, rig, tube, grid, geometry, spine, mix, tint, eye } = b
  const rand = randomSource(711)
  const wine = '#73162b',
    red = '#a12e3b',
    dark = '#380e19',
    inside = '#af4252'
  const mantle = body(
    b,
    [
      [-1.729, 1.131, 1.119, 0.003],
      [-1.524, 1.181, 0.746, 0.249],
      [-1.149, 1.169, 0.309, 0.429],
      [-0.821, 1.051, -0.058, 0.56],
      [-0.63, 0.844, -0.209, 0.567],
      [-0.354, 0.614, -0.291, 0.454],
      [-0.122, 0.314, -0.303, 0.291],
      [0.044, -0.031, -0.127, 0.079],
    ],
    (u, v) => mix('#4d1020', wine, 0.319 + 0.226 * cos(3 * tau * v) + 0.223 * sin(PI * u)),
    11,
    46,
    40
  )
  for (const s of sides) {
    rig((x, y, z, u) => [-0.105 * u, 0.274 * u ** 1.224, s * 0.07 * u, u * 1.18])
    sail(
      (u, v, q) => {
        const width = 0.437 * sin(PI * u ** 1.356) ** 0.461 + 0.102 * (1 - u)
        return [
          -1.196 - 0.167 * u + (v - 0.5) * width * 1.74,
          0.831 +
            0.203 * u -
            0.716 * (v - 0.5) * width +
            q * (0.123 + 0.063 * (1 - u)) * (1 - u ** 5) +
            0.089 * sin(PI * u),
          s * (0.267 + 0.808 * u + 0.032 * q * (1 - u)),
        ]
      },
      (u, v) => mix('#431122', '#b03c44', 0.372 + 0.326 * u + 0.082 * sin(v * 21)),
      11,
      28,
      30
    )
    rig(null)
    const [x, y, z] = mantle.on(-0.586, 0.314, s, -0.017)
    oval(x - 0.018, y + 0.009, z - s * 0.069, 0.317, 0.278, 0.213, wine, 11, 26, -0.121)
    eye(x + 0.039, y - 0.017, z + s * 0.038, 0.15, '#169dda', s, {
      pupil: 0.616,
      deep: 0.586,
      eyelid: '#701831',
      tilt: 0.31,
    })
    const ridge = Array.from({ length: 25 }, (_, i) => {
      const t = i / 24
      return [x + 0.291 * cos(t * PI), y + 0.24 * sin(t * PI) - 0.024, s * (0.446 + 0.089 * sin(t * PI))]
    })
    tube(ridge, (u) => 0.018 + 0.044 * sin(PI * u), wine, 11, 9)
    for (let i = 0; i < 86; i++) {
      const t = rand()
      const p = mantle.at(-1.507 + 0.881 * t, 0.33 + rand() * 2.23, s, 0.003)
      const r = 0.004 + 0.012 * rand()
      oval(...p, r, r, r * 0.697, mix('#c5946a', red, rand()), 11, 6)
    }
  }

  // The web is aligned along a descending axis, with one flexible ridge
  // per arm, two rows of cirri and a scalloped, curled trailing edge.
  const spread = (u, v, inset = 0) => {
    const a = tau * v
    const rib = (0.5 + 0.5 * cos(a * 8)) ** 4
    const chord = 1 - (0.5 - 0.5 * cos(a * 8)) ** 0.36
    const reach = u * (1.641 + 0.566 * chord * u ** 2)
    const beam =
      0.329 + 0.961 * u ** 1.184 + 0.102 * sqrtSin(u) + 0.109 * chord * u ** 0.7 + 0.053 * rib - 0.057 * inset
    const r = beam - 0.125 * chord * u ** 11
    const y = r * cos(a)
    return [
      -0.481 + 0.869 * reach + y * 0.488,
      0.191 - 0.562 * reach + y * 0.824 - 0.109 * u ** 2 + 0.078 * sin(3 * a + 0.6) * u ** 2,
      r * sin(a),
    ]
  }
  function sqrtSin(u) {
    return Math.sqrt(Math.max(0, sin(PI * u)))
  }
  const wave = (u, v) => [-0.081 * u, 0.165 * u, 0.078 * u, v * tau * 2.0 + 2.714 * u]
  rig((x, y, z, u, v) => wave(u, v))
  grid(
    34,
    160,
    (u, v) => spread(u, v),
    (u, v) => {
      const a = tau * v
      const rib = (0.5 + 0.5 * cos(8 * a)) ** 3
      return tint(
        mix(mix(dark, inside, 0.128 + 0.738 * u ** 1.97), wine, rib),
        0.786 + 0.168 * cos(a * 64 + u * 2.87) ** 2
      )
    },
    11,
    true
  )
  for (let i = 0; i < 8; i++) {
    const v = i / 8,
      a = v * tau
    const size = 0.066 + 0.014 * rand()
    const radius = (u) => size * (1 - u) ** 0.781 * Math.sqrt(Math.min(1, u * 8)) + 0.005
    rig((x, y, z, u) => wave(u, v))
    tube(
      Array.from({ length: 29 }, (_, j) => spread(j / 28, v, 0.373)),
      radius,
      (u) => mix(wine, '#aa4139', 0.052 + 0.617 * u),
      11,
      12
    )
    for (let j = 0; j < 17; j++) {
      const u = 0.174 + j * 0.049
      const [x, y, z] = spread(u, v, 0.457)
      const len = 0.101 * (1 - 0.443 * u)
      rig(() => wave(u, v))
      for (const s of sides) {
        const offset = radius(u) * s * 0.884
        const start = [x - 0.419 * sin(a) * offset, y - 0.821 * sin(a) * offset, z + cos(a) * offset]
        const end = [
          start[0] + len * (0.936 - 0.61 * cos(a)),
          start[1] - len * (0.45 + 0.884 * cos(a)),
          start[2] - 0.087 * sin(a) * (1 - u),
        ]
        spine([start, end], 0.019 * (1 - 0.53 * u), '#da9a72', 12, 2, 5)
      }
    }
  }
  rig(null)
  return geometry()
}
