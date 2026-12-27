import { builder, cos, sin, PI, tau, randomSource } from './geometry.js'

const sides = [1, -1]
export function arthropod(id) {
  return id === 'shrimp' ? shrimp() : marrella()
}

function marrella() {
  const { grid, hull, oval, spine, tube, rig, mix, tint, geometry } = builder()
  const bronze = '#98693c',
    light = '#dbb577',
    shell = '#958377',
    pearl = '#ded9be',
    dark = '#503323'
  const rng = randomSource(117)
  hull(
    [
      [-1.67, -0.097, 0.011, 0.009],
      [-1.33, -0.05, 0.12, 0.109],
      [-0.68, -0.014, 0.183, 0.21],
      [0.26, 0.014, 0.23, 0.268],
      [0.561, 0.011, 0.244, 0.266],
      [0.84, -0.021, 0.194, 0.21],
      [1.03, 0.037, 0.034, 0.078],
    ],
    (u, v) => mix(dark, shell, 0.4 + 0.3 * cos(v * tau)),
    1
  )
  // The leaf-like head shield overhangs the eyes. Two pairs of spines
  // spring from different ridges and diverge in plan as well as elevation.
  function shield(u, v) {
    const a = 2 * v - 1,
      edge = Math.abs(a)
    const front = 1.097 - 0.196 * edge ** 2.1
    return [
      (-0.201 - 0.201 * edge) * (1 - u) + u * front,
      0.018 +
        0.286 * (1 - a * a) +
        0.051 * cos(PI * u) +
        0.072 * sin(PI * u * 1.37) -
        0.037 * u ** 3 +
        0.036 * edge * u +
        0.084 * edge ** 7,
      a * (0.695 - 0.408 * u + 0.116 * sin(PI * u)),
    ]
  }
  grid(
    30,
    48,
    shield,
    (u, v) => mix(mix(bronze, shell, 0.68 + 0.176 * sin(19 * v)), pearl, 0.53 * (2 * v - 1) ** 8 + 0.12 * u),
    8
  )
  for (const s of sides) {
    const rim = Array.from({ length: 31 }, (_, i) => shield(i / 30, 0.5 + s * 0.495))
    tube(rim, 0.018, light, 7, 7)
    for (const upper of [true, false]) {
      const ridge = (t, q) => {
        const y0 = upper ? 0.181 : 0.015
        const x0 = upper ? 0.51 : -0.073
        const sqrt = Math.sqrt(Math.max(0, 1 - t))
        return [
          x0 - (upper ? 2.99 : 2.152) * t + 0.153 * sin(PI * t),
          y0 + (upper ? 0.575 : 0.182) * sin(PI * t ** 0.64) - 0.442 * t * t + 0.083 * q * sqrt,
          s * ((upper ? 0.17 : 0.354) + 0.64 * t ** 0.72 + 0.167 * q * sqrt),
        ]
      }
      const point = (t, v) => {
        const k = (1 - t) ** 0.58 * (0.718 * Math.exp(-t * 14) + 0.166) * Math.min(1, t * 14 + 0.47)
        const p = ridge(t, 0)
        p[0] += k * 0.146 * cos(v * tau)
        p[1] += k * (0.269 * cos(tau * v) - 0.135 * sin(tau * v))
        p[2] += s * k * 0.255 * sin(v * tau)
        return p
      }
      grid(
        42,
        16,
        point,
        (u, v) => mix(mix(shell, bronze, u), light, 0.173 + 0.36 * sin(tau * v) ** 8),
        8,
        true
      )
      tube(
        Array.from({ length: 25 }, (_, i) => point(i / 24, 0.23)),
        (u) => 0.007 * (1 - u) ** 0.57,
        light,
        8,
        6
      )
    }
    oval(0.779, 0.083, s * 0.274, 0.115, 0.089, 0.077, dark, 7, 16)
    oval(0.808, 0.064, s * 0.317, 0.083, 0.076, 0.069, '#1b1314', 14, 19)
    for (let k = 0; k < 4; k++) {
      const a = 0.067 * k
      rig((x, y, z, u) => [0.02 * u, 0.057 * u, s * 0.017 * u, 4 * k])
      spine(
        [
          [0.823 - 0.054 * k, -0.03, s * (0.049 + a)],
          [1.027 - a, -0.066, s * (0.068 + a)],
          [1.093 - a, -0.137 - 0.022 * k, s * (0.124 + a)],
        ],
        0.062,
        light,
        8,
        7,
        7
      )
    }
    const path = [
      [0.882, 0.081, s * 0.124],
      [1.138, 0.035, s * 0.216],
      [1.829, -0.082, s * 0.456],
      [2.36, -0.39, s * 0.667],
      [2.619, -0.87, s * 0.823],
    ]
    rig((x, y, z, u) => [0.09 * u, 0.2 * u, s * 0.23 * u, u * 4 + 0.7 * s])
    tube(
      path,
      (u) => 0.038 * (1 - u ** 0.73) + 0.004,
      (u, v) => mix('#90260d', '#ec6d2c', 0.39 + 0.25 * cos(u * 144)),
      7,
      8,
      48
    )
    rig(null)
  }
  const first = -1.49
  for (let i = 0; i < 17; i++) {
    const f = i / 16,
      x = first + f * 2.13,
      w = 0.09 + 0.232 * f,
      h = 0.096 + 0.156 * f
    const tone = (u, v) => mix(shell, light, 0.18 + 0.28 * sin(tau * v * 2) + 0.43 * (1 - u) ** 4)
    grid(
      7,
      19,
      (u, v) => {
        const a = v * tau,
          k = 0.95 + 0.183 * sin(PI * u)
        return [x + 0.176 * (u - 0.5) - 0.079 * sin(a) ** 4, -0.033 + h * cos(a) * k, sin(a) * w * k]
      },
      tone,
      8,
      true
    )
    if (i % 2 === 0) {
      spine(
        [
          [x, 0.047 + h * 0.5, 0],
          [x - 0.18, h + 0.083, 0],
          [x - 0.332, h + 0.091, 0],
        ],
        0.088,
        bronze,
        7,
        7,
        7
      )
    }
    for (const s of sides) {
      const k = 0.492 + 0.5 * sin(PI * f * 0.926)
      const angle = (f - 0.704) * 1.63
      const phase = i * 0.78 + 0.49 * s
      const lean = Math.sin(angle) * 0.779
      const spread = 0.413 + k * 0.58 + rng() * 0.069
      function leg(t) {
        return [
          x + lean * t - 0.056 * sin(t * PI),
          -0.044 - 0.855 * k * t ** 1.42 + 0.055 * sin(t * PI),
          s * (w * 0.31 + spread * sin(t * 1.84) * 0.797),
        ]
      }
      rig((x, y, z) => [Math.max(0, -y) * 0.179, Math.max(0, -y) * 0.119, s * 0.048 * Math.abs(z), phase])
      tube(
        Array.from({ length: 13 }, (_, j) => leg(j / 12)),
        (t) => 0.066 * (1 - t) ** 0.71 + 0.004,
        (u, v) => tint(mix(bronze, pearl, 0.471 * u + 0.159), 0.93 + 0.144 * sin(u * 37)),
        7,
        7
      )
      for (let j = 0; j < 6; j++) {
        const [a, b, c] = leg(0.346 + 0.092 * j)
        spikeOrHair(a, b, c, j)
      }
      function spikeOrHair(a, b, c, index) {
        tube(
          [
            [a, b, c],
            [a - 0.084, b - 0.053, c + 0.013 * s],
            [a - 0.139, b - 0.131 + 0.012 * index, c - 0.012 * s],
          ],
          [0.009, 0.006, 0.0002],
          light,
          9,
          4
        )
      }
      if (i % 2 === 0) {
        spine(
          [
            [x, 0.017, s * w * 0.693],
            [x - 0.14, 0.012, s * w * 1.52],
            [x - 0.36, -0.073, s * (w + 0.392)],
          ],
          0.062,
          light,
          9,
          6,
          6
        )
      }
      rig(null)
    }
  }
  return geometry()
}

function shrimp() {
  const { grid, hull, oval, sail, spine, tube, rig, mix, tint, geometry } = builder()
  const scarlet = '#ac160d',
    cherry = '#720604',
    skin = '#ce3e22',
    pink = '#ec8e78',
    pale = '#ffe0c8'
  const rng = randomSource(334)
  const mottled = (u, v) =>
    mix(scarlet, cherry, 0.22 + 0.18 * sin(tau * v) * cos(u * 10) + 0.12 * cos(12 * u))
  const center = (x) => 0.121 - 0.204 * (x + 0.617) ** 2
  // Six abdominal tergites follow the curved abdomen. Each pleuron
  // overlaps the hinge of the next, leaving the pleopods free beneath it.
  for (let i = 0; i < 6; i++) {
    const u0 = i / 5,
      x = -1.843 + 1.623 * u0
    const h = 0.149 + 0.181 * sin(u0 * 1.901),
      w = 0.115 + 0.14 * sin(u0 * 1.776)
    const plate = (u, v) => {
      const a = v * tau
      const flap = Math.max(0, -cos(a))
      const dx = (u - 0.5) * 0.446 - 0.06 * flap
      const k = 0.94 + 0.092 * sin(PI * u)
      const px = x + dx
      return [px, center(px) + h * k * cos(a) - 0.067 * flap * sin(PI * u), k * w * sin(a)]
    }
    grid(
      15,
      26,
      plate,
      (u, v) =>
        tint(mix(mottled(u, v), pink, 0.47 * (1 - u) ** 11 + 0.22 * u ** 10), 0.931 + 0.241 * cos(v * tau)),
      1,
      true
    )
    tube(
      Array.from({ length: 25 }, (_, j) => plate(0.076, j / 24)),
      0.012,
      skin,
      7,
      6
    )
    for (const s of sides) {
      if (!i) continue
      const y = center(x) - 0.182
      oval(x - 0.041, y, s * w * 0.614, 0.153, 0.161, 0.101, scarlet, 1, 14, 0.245)
      rig((x, y, z, u) => [-0.13 * u, -0.053 * u, 0.048 * u * s, i * 0.91])
      for (let j = 0; j < 2; j++) {
        sail(
          (u, v, q) => {
            const r = sin(PI * u) ** 0.61
            return [
              x - 0.371 * u + 0.025 * sin(6 * u) + (v - 0.5) * 0.175 * r + j * 0.075,
              y - (0.611 - 0.086 * sin(i)) * u + 0.116 * j * u + 0.099 * sin(PI * u),
              s * (0.097 + 0.192 * u + 0.028 * q * r + 0.106 * j * u),
            ]
          },
          (u, v) => mix(skin, pink, 0.72 * u + 0.19),
          18,
          10,
          12
        )
      }
      rig(null)
    }
  }
  for (let k = -2; k <= 2; k++) {
    const n = Math.abs(k),
      s = k * 0.5
    rig((x, y, z, u) => [0.073 * u, 0.135 * u, s * 0.16 * u, 1.5])
    sail(
      (u, v, q) => {
        const r = sin(PI * u ** 1.39) ** 0.41
        return [
          -1.816 - (0.881 + 0.056 * n) * u - (v - 0.5) * 0.293 * r,
          -0.176 - (0.843 - 0.238 * n) * u + 0.061 * u ** 3 + 0.391 * (v - 0.5) * r + 0.034 * q * r,
          0.057 * s + s * 0.291 * u + 0.154 * (v - 0.5) * r,
        ]
      },
      (u, v) => mix(scarlet, pink, 0.183 + 0.47 * u ** 9 + 0.228 * cos(14 * v)),
      9,
      15,
      18
    )
    rig(null)
  }
  hull(
    [
      [-0.288, 0, 0.08, 0.124],
      [-0.152, 0.008, 0.289, 0.221],
      [0.073, 0.052, 0.305, 0.258],
      [0.452, 0.062, 0.329, 0.296],
      [0.782, 0.094, 0.302, 0.268],
      [1.129, 0.117, 0.256, 0.19],
      [1.369, 0.174, 0.149, 0.155],
      [1.517, 0.17, 0.076, 0.049],
    ],
    (u, v) => mix(mottled(u, v), skin, 0.3 * cos(v * tau) ** 8 + 0.266 * u ** 2),
    1,
    34
  )
  spine(
    [
      [0.678, 0.235, 0],
      [1.159, 0.333, 0],
      [1.682, 0.243, 0],
      [2.364, 0.341, 0],
    ],
    0.111,
    skin,
    7,
    26,
    12
  )
  for (let i = 0; i < 11; i++) {
    const t = i / 10
    const x = 1.029 + t * 0.977,
      y = 0.357 + 0.028 * sin(5.601 * t) - 0.107 * t
    spine(
      [
        [x, y - 0.063, 0],
        [x + 0.018, y + 0.017, 0],
        [x + 0.08, y + 0.073, 0],
      ],
      0.037,
      skin,
      7,
      6,
      7
    )
  }
  for (const s of sides) {
    tube(
      [
        [-0.031, 0.293, s * 0.158],
        [0.09, -0.132, s * 0.253],
        [0.586, -0.235, s * 0.235],
        [1.216, -0.084, s * 0.14],
        [1.35, 0.077, s * 0.111],
      ],
      0.011,
      pink,
      7,
      7,
      27
    )
    tube(
      [
        [0.36, 0.289, s * 0.144],
        [0.816, 0.346, s * 0.164],
        [1.29, 0.237, s * 0.16],
        [1.94, 0.234, s * 0.123],
      ],
      (u) => 0.025 * (1 - u) + 0.002,
      skin,
      7,
      7,
      19
    )
    oval(1.341, 0.215, s * 0.142, 0.143, 0.094, 0.101, skin, 8, 17)
    oval(1.407, 0.224, s * 0.203, 0.09, 0.084, 0.082, '#371013', 14, 22)
    for (let i = 0; i < 4; i++) {
      const x = 1.162 - 0.041 * i
      const y = 0.138 - 0.047 * i
      spine(
        [
          [x, y, s * 0.08],
          [1.522, y - 0.049, s * 0.164],
          [1.78 - 0.05 * i, y - 0.113, s * 0.274],
        ],
        0.06,
        pink,
        7,
        8,
        7
      )
    }
    for (let i = 0; i < 5; i++) {
      const t = i / 4,
        x = 0.908 * t + 0.011,
        y = -0.11 + 0.113 * t
      const z = 0.207 + 0.14 * t
      const l = 0.28 * t
      const pts = [
        [x, y, 0.131 * s],
        [x + 0.135, y - 0.229, z * s],
        [x + 0.337 + l, y - 0.38 + 0.183 * t, z * 1.413 * s],
        [x + 0.247 + l + 0.198 * t, y - 0.655 + 0.095 * t, z * 1.49 * s],
        [x - 0.114 + 0.898 * t, y - 0.982 + 0.251 * t, z * 1.342 * s],
      ]
      const phase = i * 0.928 + 0.663 * s
      rig((x, y, z) => [0.155 * Math.max(0, -y - 0.07), 0.058 * Math.abs(y), s * 0.046 * Math.abs(y), phase])
      for (let j = 0; j < 4; j++) {
        const r = 0.048 - 0.009 * j
        tube(
          [pts[j], pts[j + 1]],
          (u) => r * (1 - (j === 3 ? 0.991 : 0.127) * u),
          (u, v) => mix(skin, pink, 0.379 + 0.184 * cos(v * tau)),
          7,
          8,
          4
        )
        if (j < 3) oval(...pts[j + 1], r * 1.06, r * 1.02, r * 1.01, pink, 7, 10)
      }
      rig(null)
    }
    const antenna = [
      [
        [1.45, 0.125, 0.151],
        [1.83, 0.248, 0.174],
        [2.156, 0.618, 0.206],
        [1.711, 0.951, 0.237],
        [0.368, 1.062, 0.416],
      ],
      [
        [1.378, 0.152, 0.168],
        [1.962, 0.261, 0.254],
        [2.365, 0.473, 0.343],
        [2.626, 0.726, 0.437],
      ],
      [
        [1.422, 0.151, 0.141],
        [1.876, 0.116, 0.269],
        [2.259, -0.21, 0.466],
        [2.554, -0.902, 0.673],
      ],
      [
        [1.497, 0.18, 0.16],
        [1.905, 0.212, 0.214],
        [2.26, 0.152, 0.349],
        [2.502, 0.035, 0.433],
      ],
    ]
    if (s === 1)
      antenna.push([
        [1.314, 0.201, 0.152],
        [0.764, 0.353, 0.36],
        [-0.122, 0.513, 0.391],
        [-1.184, 0.727, 0.537],
        [-2.237, 0.654, 0.434],
      ])
    for (const path of antenna) {
      const phase = rng() * 6
      rig((x, y, z, u) => [0.088 * u, 0.113 * u, 0.198 * u * s, u * 4 + phase])
      tube(
        path.map(([x, y, z]) => [x, y, s * z]),
        (u) => 0.017 * (1 - u) ** 1.57 + 0.0026,
        (u) => mix(skin, pink, 0.12 + 0.58 * u),
        7,
        6,
        35
      )
    }
    rig(null)
  }
  return geometry()
}
