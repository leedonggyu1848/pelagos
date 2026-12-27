import { builder, sin, cos, PI, tau } from '../geometry.js'
import { body, blade, cap, clamp, shield, sides } from './forms.js'

const lipstick = '#c61d2b'
// Long leading rays and the two pelvic rays trail in the flow. The
// expanded flags have a twisted, blade-like cross section at the tips.
function streamer(b, start, length, rise, s, phase, amplitude) {
  const [x, y, z] = start
  b.rig((x, y, z, u) => [
    0.046 * u * u,
    0.133 * amplitude * u ** 1.572,
    0.184 * amplitude * u ** 1.388,
    phase + 4.217 * u,
  ])
  b.grid(
    57,
    8,
    (u, v) => {
      const t = tau * v
      const blade = cap(clamp((u - 0.907) / 0.093, -1, 1)) ** 1.37
      const width = 0.006 + 0.008 * (1 - u) + 0.036 * blade
      const fall = u ** 2.75
      const tilt = 0.43 + 0.55 * sin(3.48 * u + phase)
      const r = cos(t) * width,
        q = sin(t) * width * 0.329
      const curve = 1.79 * u - 0.79 * u * u
      return [
        x - length * u ** 1.31 + 0.123 * u * sin(6 * u + phase),
        y + rise * (curve + 0.036 * sin(11 * u) * u) + cos(tilt) * r - sin(tilt) * q - 0.182 * fall,
        z + s * u * (0.124 + 0.128 * sin(phase + 0.87 * u)) + cos(tilt) * q + sin(tilt) * r,
      ]
    },
    (u, v) => b.tint(b.mix('#e94a30', '#a90824', u), 1 + 0.316 * sin(tau * v)),
    40,
    true
  )
  b.rig(null)
}

function ribbon(b, shape) {
  // The broad membrane between the fine red rays waves from head
  // towards tail independently of the slower lateral body wave.
  b.rig((x, y, z, u, v) => {
    const lift = 0.5 + 0.5 * cos(tau * v)
    return [0.011 * lift, 0.024 * lift, 0.099 * lift, 9.274 * x + 1.039 * lift]
  })
  b.grid(
    361,
    16,
    (u, v) => {
      const x = -3.563 + 6.756 * u
      const [y, h] = shape.ring(x)
      const reach = 0.5 + 0.5 * cos(tau * v)
      const radius = (0.006 + 0.021 * u) * sin(tau * v)
      const high = (0.039 + 0.103 * u ** 0.51 + 0.043 * u * sin(8 * u)) * clamp(34 * u)
      return [x - (0.031 + 0.033 * u) * reach, y + h - 0.018 + reach * high, radius]
    },
    (u, v) =>
      b.tint(b.mix('#bc1a38', '#f4654e', 0.5 + 0.5 * cos(tau * v)), 0.847 + 0.329 * cos(2 * PI * 133 * u)),
    40,
    true
  )
  b.rig(null)
  // More widely spaced supports at the crown, with long trailing flags.
  for (let j = 0; j < 9; j++) {
    const f = j / 8,
      x = 3.308 - 0.041 * j
    const [y, h] = shape.ring(x)
    const r = 0.367 + 0.891 * (1 - f) + 0.154 * sin(f * PI)
    streamer(
      b,
      [x, y + h - 0.032, 0.028 * sin(j * 2.128)],
      1.51 + 1.949 * (1 - f) + 0.147 * cos(12 * f),
      r,
      j % 2 ? 1 : -1,
      0.368 * j + 0.36,
      1.118 - 0.312 * f
    )
  }
}

export function oarfish() {
  const b = builder()
  const shape = body(
    b,
    [
      [-3.587, -0.164, -0.167, 0.001],
      [-3.38, -0.126, -0.174, 0.014],
      [-3.024, -0.101, -0.205, 0.027],
      [-2.697, -0.084, -0.239, 0.04],
      [-1.922, 0.051, -0.267, 0.057],
      [-1.34, 0.116, -0.273, 0.069],
      [-0.607, 0.184, -0.286, 0.077],
      [0.616, 0.26, -0.291, 0.085],
      [1.387, 0.303, -0.326, 0.109],
      [2.172, 0.331, -0.342, 0.152],
      [2.714, 0.334, -0.331, 0.178],
      [2.946, 0.321, -0.293, 0.185],
      [3.117, 0.29, -0.267, 0.198],
      [3.337, 0.239, -0.226, 0.182],
      [3.472, 0.145, -0.126, 0.137],
      [3.551, 0.097, 0.006, 0.081],
      [3.572, 0.079, 0.066, 0.003],
    ],
    (u, v, [x, y]) => {
      const h = cos(tau * v)
      const bars = cos(x * 13.621 - 4.881 * y + 0.916 * sin(3.88 * x)) * 0.5 + 0.5
      const band = bars ** 3.11 * (0.691 + 0.309 * cos(x * 27.3 + y * 4))
      const silver = b.mix('#becbd9', '#8f94a5', clamp(h * 2.51 - 0.818))
      const area = clamp((2.714 - x) * 7.54) * clamp((x + 3.58) * 1.428)
      return b.mix(silver, '#132b3c', clamp((band + 0.112 * cos(y * 25)) * area * (0.79 + 0.139 * h)))
    },
    39,
    213,
    31
  )
  ribbon(b, shape)
  for (const s of sides) {
    b.rig((x, y, z) => [0.003, 0.002, s * 0.016 * clamp((3.167 - x) * 4.183), 0.623])
    shield(
      b,
      shape,
      s,
      [
        [0.483, 3.051, 3.117],
        [0.806, 2.971, 3.128],
        [1.479, 2.81, 3.021],
        [1.991, 2.838, 3.019],
        [2.436, 2.981, 3.122],
        [2.711, 3.023, 3.134],
      ],
      '#a6a5ac',
      0.024
    )
    b.rig(null)
    shield(
      b,
      shape,
      s,
      [
        [0.252, 3.14, 3.192],
        [0.684, 3.126, 3.367],
        [1.166, 3.045, 3.451],
        [1.888, 3.045, 3.457],
        [2.509, 3.135, 3.348],
        [2.82, 3.16, 3.25],
      ],
      '#c1bbbd',
      0.021
    )
    b.eye(...shape.on(3.277, 0.089, s, 0.031), 0.103, '#b5c3c9', s, {
      pupil: 0.768,
      eyelid: '#513d43',
      tilt: 0.223,
      deep: 0.453,
      elevation: 0.14,
    })
    b.oval(...shape.at(3.451, 1.228, s, 0.019), 0.018, 0.011, 0.009, '#493235', 0, 12)
    const mouth = [
      [3.571, 0.064, 0.013 * s],
      [3.513, 0.004, 0.095 * s],
      [3.434, -0.049, 0.157 * s],
      [3.416, -0.078, 0.153 * s],
    ]
    b.tube(mouth, 0.015, '#421a23', 0, 9, 18)
    b.rig((x, y, z, u) => [0.029 * (1 - u), -0.041 * (1 - u), 0, 0.165])
    b.tube(
      mouth.map(([x, y, z]) => [x + 0.008, y - 0.019, z]),
      (u) => 0.023 - 0.009 * u,
      '#d99986',
      0,
      8,
      14
    )
    b.rig(null)
    blade(
      b,
      [
        [0, 2.826, 2.726, -0.145, 0.112, 0.031],
        [0.314, 2.71, 2.642, -0.104, 0.284, 0.019],
        [0.856, 2.514, 2.427, -0.036, 0.409, 0.011],
        [1, 2.392, 2.386, -0.048, 0.437, 0.001],
      ],
      (u, v) => b.mix('#b04c50', '#e6a987', v),
      { s, wave: 0.086, n: 18, m: 13, spokes: 5 }
    )
    streamer(
      b,
      [2.849, -0.267, 0.058 * s],
      1.343 + 0.124 * s,
      -0.656 - 0.133 * s,
      s,
      2.161 + 0.361 * s,
      0.819
    )
    const path = Array.from({ length: 67 }, (_, i) =>
      shape.at(-3.294 + 0.09 * i, 2.13 + 0.324 * sin(i * 0.055), s, 0.002)
    )
    b.tube(path, 0.005, '#e5deda', 39, 4)
  }
  // No anal fin. The membrane narrows to a free filament at the tail.
  b.rig((x, y, z, u) => [0, 0.039 * u, 0.018 * u, 0.61 + 2 * u])
  b.spine(
    [
      [-3.459, -0.126, 0],
      [-3.599, -0.152, 0],
      [-3.692, -0.171, 0],
      [-3.785, -0.264, 0],
    ],
    0.018,
    lipstick,
    40,
    18,
    7
  )
  return b.geometry()
}
