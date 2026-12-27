import { builder, sin, cos, PI, tau } from '../geometry.js'
import { profile, sides, clamp } from './forms.js'

// Hallucigenia sparsa. The first three paired appendages are fine feelers.
// The last leg pair sits behind the final spine pair, not directly under it.
export function hallucigenia() {
  const b = builder()
  const { grid, oval, tube, spine, mix, tint, rig } = b
  // X, height of the centreline, radius of the soft annulated body.
  const measure = profile([
    [-2.24, -0.117, 0.002],
    [-2.19, -0.101, 0.096],
    [-2.05, -0.037, 0.172],
    [-1.86, 0.018, 0.205],
    [-1.22, 0.046, 0.223],
    [-0.46, 0.019, 0.217],
    [0.17, 0.004, 0.2],
    [0.72, -0.044, 0.154],
    [1.06, -0.068, 0.119],
    [1.36, -0.013, 0.095],
    [1.72, 0.143, 0.079],
    [2.01, 0.238, 0.077],
    [2.146, 0.228, 0.082],
    [2.219, 0.203, 0.064],
    [2.25, 0.189, 0.002],
  ])
  grid(
    296,
    36,
    (u, v) => {
      const x = -2.24 + 4.49 * u,
        t = tau * v
      const [y, r] = measure(x)
      const ring = cos(186 * x + 0.97 * sin(5 * t) + 0.16 * sin(111 * x))
      const radius = r * (1 + 0.016 * ring + 0.011 * cos(11 * t + 13 * x))
      return [x, y + radius * cos(t), radius * 0.95 * sin(t)]
    },
    (u, v, [x]) => {
      const h = cos(tau * v)
      const fold = cos(186 * x + 0.97 * sin(5 * tau * v))
      const skin = mix('#c89971', '#b16d64', clamp(0.51 + 0.52 * h))
      const band = cos((x + 0.06) * 16.18)
      return tint(skin, 1.02 + 0.09 * fold + 0.13 * band + 0.089 * cos(98 * x + 11 * v))
    },
    0,
    true
  )
  for (const s of sides) {
    // Walking lobopods. The shader lifts a foot only for the forward
    // half of its stroke. The same phase drives both claws at the tip.
    for (let k = 0; k < 7; k++) {
      const x = -1.917 + k * 0.396
      const y = measure(x)[0]
      const phase = k * 1.47 + (s === 1 ? 0 : PI)
      const rake = (k - 3) * 0.038 - 0.057
      const point = (t) => [
        x + rake * t - 0.043 * sin(PI * t),
        y * (1 - t) - 0.052 - 0.494 * t,
        s * (0.108 + 0.273 * t + 0.039 * sin(t * PI)),
      ]
      rig((x, y, z) => [0.14 * clamp((-y - 0.082) * 2.21), 0, 0, phase])
      const leg = Array.from({ length: 27 }, (_, i) => point(i / 26))
      tube(
        leg,
        (t) => (0.095 - 0.044 * t + 0.009 * sin(PI * t * 2)) * (1 + 0.054 * cos(tau * t * 12)),
        (u) => tint(mix('#aa6562', '#c39a68', u), 0.94 + 0.163 * cos(tau * u * 12)),
        0,
        14
      )
      const [tx, ty, tz] = point(1)
      oval(tx, ty + 0.012, tz, 0.056, 0.049, 0.056, '#b58656', 0, 11)
      for (const d of sides) {
        const tip = [tx + 0.057, ty - 0.109, tz + s * d * 0.031]
        spine(
          [
            [tx - 0.013, ty, tz + s * d * 0.032],
            [tx + 0.034, ty - 0.028, tz + s * d * 0.048],
            [tx + 0.068, ty - 0.074, tz + s * d * 0.045],
            tip,
          ],
          0.028,
          (u) => mix('#68452e', '#f3d696', u),
          12,
          11,
          7
        )
      }
      rig(null)
    }
    // Narrow anterior limbs sweep past the mouth.
    for (let k = 0; k < 3; k++) {
      const x = 0.853 + 0.266 * k
      const y = measure(x)[0]
      rig((x, y, z, u) => [0.074 * u, -0.027 * u, 0.087 * s * u, k * 1.9 + 1.9 * u + s])
      const path = []
      for (let i = 0; i <= 30; i++) {
        const t = i / 30
        path.push([
          x + 0.109 * t + 0.09 * sin(5.32 * t - 2.01) + 0.081,
          y - 0.014 - (0.627 - 0.037 * k) * (t + 0.028 * sin(t * tau)),
          s * (0.036 + (0.18 + 0.012 * k) * sin(2.22 * t) + 0.101 * t),
        ])
      }
      tube(
        path,
        (t) => 0.042 * (1 - t) ** 1.16 + 0.002,
        (u) => mix('#b16c5f', '#f3c598', u),
        0,
        11
      )
      rig(null)
    }
    // Each taper comes out through two concentric cuticular sheaths.
    for (let k = 0; k < 7; k++) {
      const x = -1.54 + 0.395 * k
      const [cy, r] = measure(x),
        y = cy + 0.73 * r
      const z = s * r * 0.349
      const reach = 0.88 + 0.097 * sin((k / 6) * PI) - 0.073 * (k === 6)
      const bend = 0.214 + (0.135 * k) / 6
      oval(x, y, z, 0.131, 0.103, 0.099, '#b37169', 0, 18, -0.12)
      oval(x, y + 0.037, z, 0.106, 0.099, 0.086, '#c98a69', 0, 15, -0.12)
      const path = Array.from({ length: 31 }, (_, i) => {
        const t = i / 30
        return [
          x - 0.113 * sin(t * PI) + bend * t * t,
          y + 0.064 + reach * (t - 0.079 * t * t * t),
          z + s * (0.198 * t + 0.024 * sin(t * PI)),
        ]
      })
      tube(
        path,
        (t) => 0.093 * (1 - t) ** 0.9 * (1 + 0.015 * sin(t * 141)) + 0.001,
        (u, v) =>
          tint(
            mix('#ae6f3b', '#fff5db', clamp(u * 1.38) ** 0.59),
            0.944 + 0.065 * sin(v * tau * 6) + 0.052 * cos(u * 76)
          ),
        12,
        13
      )
    }
    oval(2.122, 0.273, 0.059 * s, 0.022, 0.021, 0.015, '#372f26', 8, 15)
    oval(2.127, 0.276, 0.069 * s, 0.016, 0.016, 0.013, '#141217', 2, 15)
  }
  oval(2.233, 0.18, 0, 0.019, 0.028, 0.035, '#6b3532', 0, 16)
  oval(2.247, 0.179, 0, 0.009, 0.016, 0.026, '#351d1c', 0, 13)
  return b.geometry()
}
