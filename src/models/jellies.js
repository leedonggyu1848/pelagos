import { builder, randomSource, PI, tau, sin, cos } from '../geometry.js'
import { clamp } from './forms.js'

export function comb() {
  const { grid, tube, rig, oval, geometry, mix, tint } = builder()
  const berry = '#a40431',
    ruby = '#e12a44',
    sapphire = '#2d5773'
  const motion = (x, y, z) => [0.048 * x, 0.055 * y, 0.052 * z, y * 0.978]
  rig(motion)
  const shape = (u, v, scale = 1) => {
    const a = tau * v + 0.447 * cos(PI * u)
    const w = sin(PI * u) ** 0.944 * (0.968 + 0.228 * cos(PI * u) + 0.051 * sin(PI * u * 2.613))
    const r = scale * w * (0.994 + 0.047 * cos(v * tau * 8))
    return [r * cos(a), -1.236 * cos(PI * u), r * sin(a)]
  }
  // Dark-red gut, looped gastric canals and their fine cross-connections
  // are enclosed by the refractive-looking outer lobes.
  oval(
    -0.07,
    -0.315,
    0,
    0.435,
    0.814,
    0.463,
    (u, v) => mix('#61011f', '#950022', 0.35 + 0.33 * sin(21 * u)),
    11,
    42,
    -0.314
  )
  oval(0.171, 0.246, 0.063, 0.314, 0.598, 0.294, '#91001f', 11, 32, -0.404)
  for (let i = 0; i < 8; i++) {
    const v = i / 8
    const canal = Array.from({ length: 41 }, (_, j) =>
      shape(j / 40, v, 0.567 + 0.263 * sin((j * PI) / 40) ** 0.9)
    )
    tube(
      canal,
      (u) => 0.023 + 0.029 * sin(u * PI) ** 2,
      (u, q) => mix(berry, '#f3546e', 0.156 + 0.166 * cos(9 * q)),
      11,
      10
    )
    const curve = Array.from({ length: 28 }, (_, j) => {
      const f = j / 27
      return shape(0.149 + 0.661 * f, v + 0.139 * sin(8 * f) * f, 0.569 + 0.187 * sin(11 * f))
    })
    tube(curve, (u) => 0.021 * sin(PI * u) ** 0.7 + 0.003, berry, 11, 7)
  }
  grid(
    50,
    88,
    (u, v) => shape(u, v, 0.898),
    (u, v) => mix('#680429', berry, 0.27 + 0.257 * sin(tau * v * 7)),
    17,
    true
  )
  for (let i = 0; i < 48; i++) {
    const v = i / 48
    const strand = Array.from({ length: 34 }, (_, j) => shape(j / 33, v + 0.009 * sin(j * 0.94 + i), 0.937))
    tube(strand, (u) => 0.0029 * sin(PI * u) ** 0.61 + 0.001, '#ac254b', 17, 5)
  }
  grid(
    54,
    128,
    (u, v) => shape(u, v),
    (u, v) => {
      const r = (0.5 + 0.5 * cos(tau * v * 8)) ** 4
      const h = mix('#521132', sapphire, 0.176 + 0.331 * u + 0.246 * r)
      return tint(mix(h, ruby, 0.277 + 0.215 * cos(v * tau * 16)), 0.572 + 0.298 * u)
    },
    4,
    true
  )
  for (let i = 0; i < 8; i++) {
    const v = i / 8
    for (let k = -1; k <= 1; k++) {
      const path = Array.from({ length: 106 }, (_, j) => {
        const u = 0.039 + (0.93 * j) / 105
        return shape(u, v + 0.0053 * k, 1.013)
      })
      tube(
        path,
        (u) => (k === 0 ? 0.023 : 0.009) * sin(PI * u) ** 0.63 + 0.0026,
        k ? '#9abcc6' : '#ffffff',
        k ? 17 : 5,
        8
      )
    }
  }
  rig(null)
  return geometry()
}

export function atolla() {
  const b = builder()
  const { oval, tube, rig, grid, mix, tint, geometry } = b
  const rand = randomSource(716)
  const red = '#bf0c16',
    rim = '#c62a22',
    gold = '#f87027'
  const motion = (x, y, z) => [0.117 * x, 0.137 * y, 0.117 * z, 1.654 * y]
  const top = (u, v) => {
    const a = v * tau
    const k = sin(0.546 * PI * u)
    const r = (0.928 + 0.025 * cos(26 * a) * u ** 4) * k
    return [cos(a) * r, 0.272 + 0.44 * cos(0.546 * PI * u) + 0.044 * (1 - u) ** 4, sin(a) * r]
  }
  rig(motion)
  oval(0, 0.354, 0, 0.692, 0.217, 0.692, '#82061b', 11, 38)
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    oval(0.324 * cos(a), 0.284, 0.324 * sin(a), 0.116, 0.118, 0.12, '#af1026', 11, 16)
  }
  const count = 26
  for (let j = 0; j < count; j++) {
    const path = Array.from({ length: 30 }, (_, i) => top(0.059 + (0.931 * i) / 29, j / count))
    tube(
      path,
      (u) => 0.002 + 0.007 * sin(PI * u),
      (u) => mix(red, gold, 0.159 + 0.471 * u ** 5),
      11,
      6
    )
  }
  grid(
    33,
    156,
    top,
    (u, v) =>
      tint(mix('#790018', red, 0.287 + 0.494 * u ** 3 + 0.168 * cos(tau * v * 26)), 1.122 + 0.431 * u ** 5),
    4,
    true
  )
  const ring = (r, y) =>
    Array.from({ length: 145 }, (_, j) => [r * cos((j * tau) / 144), y, r * sin((j * tau) / 144)])
  tube(ring(0.879, 0.213), 0.07, red, 11, 12)
  tube(ring(0.903, 0.24), 0.019, rim, 6, 8)
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count,
      x = cos(a),
      z = sin(a)
    rig(motion)
    // Translucent marginal lappets wrap around the crown.
    grid(
      11,
      16,
      (u, v) => {
        const r = 0.847 + 0.14 * sin(PI * u) ** 0.821
        const t = a + 0.139 * cos(v * tau) * sin(PI * u) ** 0.459
        return [cos(t) * r, 0.137 + 0.239 * u + 0.031 * sin(tau * v), sin(t) * r]
      },
      (u, v) => mix('#730a23', '#e2512a', 0.31 + 0.193 * cos(tau * v) + 0.154 * sin(u * 18)),
      4,
      true
    )
    const crest = Array.from({ length: 16 }, (_, j) => {
      const t = j / 15
      const r = 0.926 + 0.061 * sin(PI * t)
      return [x * r, 0.156 + 0.253 * t, z * r]
    })
    tube(
      crest,
      (u) => 0.013 + 0.028 * sin(PI * u),
      (u) => mix(rim, gold, 0.453 - 0.311 * u),
      6,
      10
    )
    oval(0.916 * x, 0.227, 0.916 * z, 0.058, 0.048, 0.057, '#df4a31', 6, 13)
    const tendrilCount = i % 3 === 0 ? 1 : 2
    for (let k = 0; k < tendrilCount; k++) {
      const long = i === 6 && k === 0
      const phi = a + k * 0.119
      const phase = rand() * tau
      const l = long ? 1.829 : 0.821 + 0.626 * rand()
      const reach = 0.249 + 0.159 * rand()
      const path = Array.from({ length: long ? 59 : 36 }, (_, j) => {
        const t = j / (long ? 58 : 35)
        const r = 0.864 + reach * sin(PI * t * 0.943) - 0.203 * t ** 1.5
        if (long)
          return [
            0.094 + 0.54 * sin(t * 5.671) * sin(PI * t * 0.827) + 0.251 * sin(t * 9.11 + 2.616) * t,
            0.154 - l * t + 0.039 * sin(11.92 * t) * t,
            0.861 - 0.44 * t + 0.097 * sin(8.25 * t),
          ]
        return [
          cos(phi) * r + 0.084 * t + 0.061 * sin(10.591 * t + phase) * t,
          0.162 - l * t + 0.026 * t * sin(7 * t + phase),
          sin(phi) * r + 0.084 * t * cos(10.7 * t + phase),
        ]
      })
      rig((x, y, z, u) => [
        0.113 * x * (1 - u) + 0.138 * u,
        0.028 + 0.017 * u,
        0.113 * z * (1 - u) + 0.133 * u,
        // Match the rim at the root. The contraction travels to the free end.
        0.271 - (2.68 + phase * 0.35) * u,
      ])
      tube(
        path,
        (u) => (long ? 0.024 : 0.0145) * (1 - u) ** 0.737 + 0.0019,
        (u, v) => mix('#8a1526', '#d84528', 0.438 + 0.203 * sin(tau * v)),
        11,
        7
      )
    }
  }
  rig(null)
  return geometry()
}
