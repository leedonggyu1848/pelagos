import { builder, sin, cos, PI, tau, randomSource } from '../geometry.js'
import { sides, cap, clamp } from './forms.js'

// Wiwaxia has a bare sole, an overlapping coat of sclerites and two
// longitudinal rows of much longer blades. The scales have thickness at
// their rachis and close along a very thin, slightly paler edge.
export function wiwaxia() {
  const b = builder()
  const { grid, oval, tube, sail, mix, tint, rig } = b
  const rng = randomSource(508)
  const arch = (x) => cap(x / 1.92)
  const height = (x) => 0.98 * arch(x)
  // A soft, gently ruffled muscular foot, with waves travelling posteriorly.
  rig((x, y, z) => [0.022, 0.024, 0.012 * z, x * 7.4])
  grid(
    91,
    44,
    (u, v) => {
      const t = tau * v,
        x = -1.884 * cos(PI * u),
        r = sin(PI * u)
      const wave = 1 + 0.018 * cos(45 * x + 2 * sin(t))
      return [x, -0.116 + r * 0.203 * cos(t) * wave, 0.959 * r * sin(t) * wave]
    },
    (u, v) => tint(mix('#deb98a', '#745048', clamp(0.54 + cos(v * tau))), 1 + 0.13 * cos(u * 108)),
    0,
    true
  )
  for (const s of sides) {
    const path = []
    for (let n = 0; n <= 50; n++) {
      const a = (PI * n) / 50
      path.push([-1.81 * cos(a), -0.207 + 0.009 * sin(28 * a), s * 0.869 * sin(a)])
    }
    tube(path, 0.022, '#dbaf73', 0, 7)
  }
  // Two transverse rows, each with a central tooth and a fan of
  // separate scoop-shaped lateral teeth on a flexible membrane.
  oval(1.421, -0.253, 0, 0.181, 0.041, 0.192, '#674036', 0, 16)
  for (let row = 0; row < 2; row++) {
    const x = 1.376 + 0.092 * row
    b.spine(
      [
        [x, -0.266, 0],
        [x - 0.017, -0.322, 0],
        [x - 0.057, -0.337, 0],
      ],
      0.026,
      '#ffe1a2',
      12,
      6,
      5
    )
    for (const s of sides)
      for (let i = 0; i < 10; i++) {
        b.fringe(i)
        const z = s * (0.023 + 0.015 * i)
        const root = x + 0.049 * (i / 10) ** 2
        const h = -0.333 + 0.003 * i
        sail(
          (u, v, q) => [
            root - 0.052 * u * u + 0.006 * q + 0.006 * (2 * v - 1) ** 2,
            -0.269 + (h + 0.269) * sin(1.57 * u),
            z * (1 - 0.134 * u) + (v - 0.5) * 0.015 * (0.47 + sin(PI * u)),
          ],
          (u) => mix('#ba764b', '#ffeac1', u),
          12,
          6,
          4
        )
      }
    b.detail()
  }
  rig(null)
  grid(
    51,
    40,
    (u, v) => {
      const x = -1.92 * cos(PI * u),
        a = tau * v
      const h = cos(a)
      return [x, -0.047 + height(x) * h * (h > 0 ? 1 : 0.128), arch(x) * sin(a)]
    },
    '#553830',
    8,
    true
  )

  function scale(s, x, theta, length, width) {
    const root = arch(x)
    const tone = mix('#a46e3c', '#397b7d', 0.19 + 0.67 * rng())
    const rain = 0.74 + rng() * 0.42
    const tilt = (0.329 + 0.043 * rng()) * (1 - 0.67 * (theta / 1.3) ** 3)
    const drag = (0.47 + 0.12 * sin(theta)) * (0.8 + 0.28 * rng())
    sail(
      (u, v, q) => {
        // Sections are perpendicular to the local arch. Let their tips peel
        // away from the skin and sweep down past the next row of roots.
        const span = (2 * v - 1) * width * Math.pow(Math.max(0, sin(PI * u)), 0.65) * (1.18 - 0.47 * u)
        const axis = x - length * u + span * drag
        const angle = theta + tilt * u + span / Math.max(0.714, root)
        const r =
          Math.max(arch(axis), root * 0.41) +
          (0.238 * u - 0.062) * (0.55 + 0.45 * root) +
          0.031 * q * Math.pow(sin(PI * u), 0.69) * (1 + 0.219 * cos(10 * PI * v))
        return [axis, -0.011 + 0.997 * r * cos(angle) - 0.029 * u, r * sin(angle) * s]
      },
      (u, v) => {
        const ridge = cos(PI * 12 * v + 0.86 * sin(3 * u))
        const edge = clamp((Math.abs(2 * v - 1) - 0.74) * 3.32 + Math.max(0, u - 0.67) * 1.91)
        const colour = mix(tone, '#c8a472', edge)
        return tint(colour, (0.38 + 0.79 * u + 0.217 * ridge) * rain)
      },
      25,
      12,
      14
    )
  }
  for (const s of sides) {
    for (let row = 0; row < 5; row++) {
      const theta = -0.099 + row * 0.328
      const n = 9 + row
      for (let i = 0; i < n; i++) {
        const t = (i + 0.45 * (row % 2)) / (n - 0.54)
        const x = -1.39 + 3.25 * t
        const stretch = 0.41 + 0.59 * arch(x)
        scale(s, x, theta + 0.033 * rng(), (0.64 + 0.063 * rng()) * stretch, (0.21 + 0.033 * rng()) * stretch)
      }
    }
    // A fringe of shorter, radial sclerites rounds the anterior end.
    for (let i = 0; i < 10; i++) {
      const t = (i + 0.27) * 0.154
      const x = 1.63 + 0.186 * sin(2 * t)
      const base = arch(x)
      sail(
        (u, v, q) => {
          const arc = t + 0.321 * (v - 0.5) * sin(PI * u)
          const radius = base * (1.061 - 0.976 * u * u) + 0.049 * q * sin(PI * u)
          return [
            x + (1.971 - x) * sin(1.57 * u),
            -0.076 + 0.996 * radius * cos(arc) - 0.039 * u,
            s * radius * sin(arc),
          ]
        },
        (u, v) => tint(mix('#75614f', '#766341', u), 0.93 + 0.17 * sin(32 * v)),
        25,
        9,
        10
      )
    }
    for (let i = 0; i < 8; i++) {
      const x = -1.315 + 0.377 * i
      const y = height(x) * 0.778
      const z = 0.558 * arch(x)
      const reach = 0.855 + 0.245 * sin((PI * i) / 7) + 0.034 * rng()
      const h = 0.564 + 0.234 * sin((PI * i) / 7)
      const point = (u, v, q) => {
        const w = (0.127 - 0.109 * u) * (1 - u * u * u)
        return [
          x - reach * (0.49 * u + 0.51 * u * u) + (0.5 - v) * w * 2,
          y + h * (1.27 * u - 0.27 * u * u) + w * (0.5 - v) * u * 0.648,
          s * (z + 0.247 * u + 0.39 * w * q),
        ]
      }
      oval(x, y, s * z, 0.109, 0.097, 0.097, '#866145', 8, 15)
      sail(
        point,
        (u, v) => {
          const light = 0.53 + 0.25 * cos(11 * v) + 0.41 * u + 0.29 * sin(33 * v)
          return tint(mix('#412521', '#946c4f', 0.37 * u), light)
        },
        8,
        18,
        14
      )
      for (const edge of [0.076, 0.956]) {
        const path = Array.from({ length: 16 }, (_, i) => point(i / 15, edge, 0.427))
        tube(path, (u) => 0.009 * (1 - u) + 0.001, '#b18961', 12, 5)
      }
    }
  }
  return b.geometry()
}
