import { builder, sin, cos, PI, tau, randomSource } from '../geometry.js'
import { body, clamp, cap, sides } from './forms.js'

// A broad cephalic shield, two independent sets of lateral flaps and
// suspension-feeding appendages distinguish this hurdiid radiodont.
export function aegirocassis() {
  const b = builder()
  const { grid, oval, tube, sail, rig, tint, mix } = b
  const rng = randomSource(481)
  const bronze = '#d3ad6c',
    slate = '#486e77',
    green = '#28535a',
    pale = '#d5c69c'
  const width = (x) => 0.128 + 0.466 * cap((x - 0.69) / 3.25)
  const center = (x) => 0.028 + 0.04 * cos(0.91 * x) + 0.095 * sin(1.32 * x)
  const top = (x) => width(x) * 0.71
  const bottom = '#908668'
  // Broad core with eleven imbricating trunk segments.
  grid(
    81,
    30,
    (u, v) => {
      const x = -2.544 + u * 4.04
      const wall = width(x) * (0.91 + 0.022 * cos(21 * x)) * Math.min(1, Math.sqrt(22 * u))
      return [x, center(x) + wall * 0.72 * cos(tau * v), wall * sin(tau * v)]
    },
    (u, v) => mix(green, bottom, clamp(-cos(tau * v) * 2)),
    8,
    true
  )
  for (let i = 0; i < 11; i++) {
    const t = i / 10,
      x = -2.31 + t * 3.14,
      r = width(x)
    grid(
      14,
      36,
      (u, v) => {
        const a = v * tau
        const pos = x + 0.424 * (u - 0.5) + 0.122 * cos(a)
        const depth = 0.92 + 0.13 * sin(u * PI) + 0.09 * Math.exp(-((u - 0.17) ** 2) * 110)
        const w = width(pos) * depth
        return [pos, center(pos) + 0.724 * w * cos(a), w * sin(a)]
      },
      (u, v) => {
        const angle = tau * v,
          h = cos(angle)
        const rim = 0.78 * Math.exp(-((u - 0.15) ** 2) * 299)
        const splotch = Math.max(0, sin(angle * 13 + sin(7 * u) + x) * cos(u * 11 + t))
        const tone = mix(mix(slate, green, u * 0.717), bronze, clamp(rim + 0.82 * splotch ** 3))
        return tint(mix(tone, bottom, clamp(-h * 2.35)), 0.74 + 0.53 * sin(PI * u))
      },
      8,
      true
    )
    for (const s of sides) {
      // Raised gill blades follow the dorsal plate.
      for (let n = 0; n < 6; n++) {
        const off = (n - 2.5) * 0.03
        const path = Array.from({ length: 9 }, (_, j) => {
          const h = 0.16 + j * 0.107
          const pos = x + off + 0.102 * cos(h)
          return [pos, center(pos) + top(pos) * cos(h) * 1.084, s * width(pos) * sin(h) * 1.075]
        })
        tube(path, 0.008, (u) => mix('#65857f', '#b0ae83', u), 8, 5)
      }
      // Alternating waves down two tiers. The larger lower paddles have
      // a longer sweep and span, the dorsal row is shorter and flatter.
      for (let tier = 0; tier < 2; tier++) {
        const lower = tier === 0
        const span = (0.47 + 0.63 * sin(PI * (0.068 + 0.777 * t))) * (lower ? 1 : 0.65)
        const phase = x * 2.98 + (lower ? 0 : 0.924)
        const tipHeight = lower ? -0.59 : 0.131
        rig((x, y, z, u) => [
          -0.055 * u,
          -span * (lower ? 0.147 : 0.066) * u ** 1.4,
          s * 0.064 * u,
          phase + 0.97 * u,
        ])
        const flap = (u, v, q) => {
          const chord = (0.197 * (1 - u) + 0.232 * Math.pow(sin(u * PI), 0.52)) * (v * 2 - 1)
          const beam = r * (lower ? 0.69 : 0.62) + span * u
          return [
            x - 0.063 + chord - 0.59 * span * u - 0.062 * u * u,
            center(x) +
              r * (lower ? -0.298 : 0.27) +
              tipHeight * span * u +
              0.071 * chord +
              0.028 * q * (1 - u ** 3),
            s * beam,
          ]
        }
        sail(
          flap,
          (u, v) => {
            const band = clamp(0.31 + 0.51 * sin(v * PI) - 0.26 * u)
            const panel = mix('#b6b391', lower ? '#4d7180' : '#3e616c', band)
            return tint(
              mix(panel, pale, clamp(0.45 * (2 * v - 1) ** 6 + 0.34 * u ** 6)),
              0.79 + 0.18 * u + 0.057 * sin(49 * v)
            )
          },
          18,
          15,
          16
        )
        const edge = Array.from({ length: 12 }, (_, i) => flap(i / 11, 0.953, 0.47))
        tube(edge, (t) => 0.014 * (1 - t * 0.78), pale, 12, 5)
      }
      rig(null)
    }
  }
  // Shield and its thin gold rim, broadest at the level of the eyes.
  const shield = body(
    b,
    [
      [0.543, 0.269, 0.257, 0.004],
      [0.71, 0.406, 0.116, 0.489],
      [1.044, 0.545, -0.067, 0.786],
      [1.382, 0.568, -0.118, 0.804],
      [1.992, 0.42, -0.148, 0.674],
      [2.427, 0.172, -0.138, 0.475],
      [2.556, 0.005, -0.115, 0.291],
      [2.608, -0.071, -0.082, 0.013],
    ],
    (u, v) => {
      const cosV = cos(tau * v)
      const rim = clamp(1 - Math.abs(cosV + 0.22) * 6)
      const spot = clamp(sin(65 * u + 4 * sin(tau * v)) * cos(39 * v + cos(13 * u)))
      return mix(mix(slate, '#709187', 0.79 * spot ** 1.95), bronze, clamp(0.144 + 0.82 * rim))
    },
    8,
    46,
    46
  )
  for (const s of sides) {
    const rim = Array.from({ length: 40 }, (_, i) => shield.at(0.625 + (1.979 * i) / 39, 1.831, s, 0.013))
    tube(rim, (t) => 0.021 * sin(PI * t) ** 0.49 + 0.003, bronze, 8, 7)
    oval(1.321, 0.112, 0.772 * s, 0.168, 0.157, 0.128, '#968460', 8, 28)
    oval(1.331, 0.119, 0.845 * s, 0.149, 0.142, 0.099, '#152b2c', 14, 32)
    // A proximal short plate and five long combs. Each plate carries a
    // pair of rows of tapering bristles. Bases articulate as a single fan.
    for (let k = -1; k < 5; k++) {
      const strength = k < 0 ? 0.287 : 1
      const x0 = 1.441 + k * 0.138
      const deep = (1.36 + 0.16 * sin((PI * k) / 4)) * strength
      const comb = (t, q = 0) => [
        x0 + 0.172 * sin(t * PI) - (0.39 + k * 0.051) * t * t + q,
        -0.068 - deep * t,
        s * (0.282 + 0.033 * k + 0.095 * sin(t * 2.34) - 0.164 * t * t),
      ]
      rig((x, y, z) => [0.098 * clamp(-y - 0.12), 0.032 * clamp(-y), s * 0.066 * clamp(-y), 1.24 - 0.676 * y])
      oval(x0, -0.156, s * (0.282 + 0.033 * k), 0.109, 0.149, 0.11, '#ab8242', 8, 15)
      const path = Array.from({ length: 22 }, (_, i) => comb(i / 21))
      tube(
        path,
        (t) => 0.05 * (1 - t * 0.913) + 0.003,
        (u, v) => tint(mix('#a27742', pale, u), 0.916 + 0.1 * cos(v * 7)),
        1,
        10
      )
      const rows = k < 0 ? 11 : 45
      for (let j = 0; j < rows; j++) {
        b.fringe(j + k + 1)
        const t = (j + 0.28) / rows
        const [x, y, z] = comb(t, 0.019)
        const span = 0.268 * (1 - 0.51 * t ** 3) * (0.85 + 0.184 * rng())
        for (const d of sides) {
          const dx = span * (k === 4 ? 0.92 : 0.484)
          const dz = s * d * span * (k === 4 ? 0.741 : 1.17)
          const points = [
            [x, y, z],
            [x + dx * 0.61, y - 0.031, z + dz * 0.43],
            [x + dx * 0.88, y - 0.073, z + dz * 0.79],
            [x + dx, y - 0.133, z + dz],
          ]
          tube(points, [0.009, 0.007, 0.004, 0.00089], (u) => mix('#d2a651', '#ffe3a3', u), 12, 5)
        }
      }
      b.detail()
      rig(null)
    }
  }
  // Ventral mouth tucked behind the bases of the paired filters.
  oval(1.19, -0.237, 0, 0.206, 0.091, 0.204, '#352c24', 0, 18)
  for (let j = 0; j < 20; j++) {
    const a = (tau * j) / 20
    b.spike(
      [1.19 + 0.173 * cos(a), -0.285, 0.173 * sin(a)],
      [1.19 + 0.09 * cos(a), -0.324, 0.09 * sin(a)],
      0.023,
      pale,
      12
    )
  }
  return b.geometry()
}
