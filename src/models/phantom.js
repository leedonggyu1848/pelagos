import { builder, vec, sin, cos, PI, tau } from '../geometry.js'
import { restPoint, armCount, segments, twistAt, widthAt } from '../ecology/ribbons.js'
import { clamp } from './forms.js'

function bell(b) {
  const umbrella = (t, a, inner) => {
    const sweep = t * 1.59
    const r = sin(sweep)
    const fringe = t ** 5
    const scallop = 0.036 * cos(16 * a + sin(a * 4)) - 0.011 * cos(49 * a)
    const ridges = 0.021 * sin(8 * a + 0.33 * t) + 0.013 * sin(32 * a + 8 * t)
    const x =
      1.273 +
      (inner ? 1.08 : 1.307) * cos(sweep) +
      fringe * (0.061 * sin(16 * a) + 0.039 * cos(33 * a + 1.21))
    const radius = r * ((inner ? 1.114 : 1.199) + ridges * r + scallop * fringe)
    const fold = a + 0.024 * sin(16 * a + 2 * t) * fringe
    return [x, radius * cos(fold), radius * sin(fold)]
  }
  const pigment = (u, v) => {
    const vein = Math.abs(cos(4 * tau * v + 0.286 * u))
    return b.mix(
      '#491428',
      '#aa4b4b',
      clamp(0.049 + 0.36 * u + 0.17 * vein ** 11 + 0.117 * sin(31 * tau * v) + 0.28 * u ** 14)
    )
  }
  b.rig((x, y, z, u) => {
    const w = clamp((2.58 - x) / 1.4)
    return [-0.157 * w, -0.142 * y * w, -0.142 * z * w, 0.293 + 0.306 * w]
  })
  b.grid(
    39,
    120,
    (t, v) => umbrella(t, v * tau, true),
    (t, v) => b.tint(pigment(t, v), 0.47),
    51,
    true
  )
  b.grid(
    4,
    120,
    (t, v) => {
      const outside = umbrella(1, v * tau, false)
      const inside = umbrella(1, v * tau, true)
      return [
        outside[0] - 0.039 * sin(t * PI),
        inside[1] * (1 - t) + outside[1] * t,
        inside[2] * (1 - t) + outside[2] * t,
      ]
    },
    (u, v) => b.tint(pigment(1, v), 1.01 + 0.291 * sin(PI * u)),
    51,
    true
  )
  b.grid(48, 144, (u, v) => umbrella(u, v * tau, false), pigment, 51, true)
  // Eight branching canals on the shadowed underside.
  for (let i = 0; i < 8; i++)
    for (const side of [-1, 1]) {
      const a = (i * tau) / 8
      b.tube(
        Array.from({ length: 22 }, (_, j) => {
          const t = j / 21
          const [x, y, z] = umbrella(0.171 + 0.79 * t, a + side * 0.148 * t * t, true)
          return [x - 0.01, y * 0.994, z * 0.994]
        }),
        (t) => 0.028 * (1.1 - t),
        '#8a313a',
        11,
        7
      )
    }
  b.rig(null)
  b.oval(1.793, 0, 0, 0.473, 0.486, 0.486, '#752735', 11, 34)
}

function oralArm(b, k) {
  const center = vec()
  const phase = k * 2.11
  b.rig(() => [0, 0, 0, -32 - k])
  b.grid(
    segments * 4,
    24,
    (u, v) => {
      restPoint(center, u, k)
      const a = tau * v
      const t = cos(a)
      const wave = sin(PI * u)
      const twist = twistAt(u, k)
      const frill = sin(35.2 * u + 0.843 * t + phase) + 0.387 * cos(74.5 * u - 1.372 * t)
      const r = widthAt(u) * (1 + 0.073 * frill)
      const fold = 0.065 * t * t * frill + 0.054 * sin(t * 5.379 + 7 * u + phase)
      const w = (sin(a) * (0.028 + 0.019 * wave) + fold) * Math.sqrt(1 - u ** 19)
      const y = r * t * cos(twist) - w * sin(twist)
      const z = r * t * sin(twist) + w * cos(twist)
      return [center.x + 0.045 * t * t * u ** 8 * (1 - u ** 19), center.y + y, center.z + z]
    },
    (u, v) => {
      const t = cos(tau * v)
      const edge = Math.abs(t) ** 11
      const streaks = 0.11 * sin(17.43 * t + 2.1 * u + phase) + 0.058 * cos(3 * u + 42.305 * t)
      return b.mix(
        '#581024',
        '#da6969',
        clamp(0.192 + 0.066 * k + streaks + edge * 0.367 + 0.054 * cos(17 * u))
      )
    },
    50,
    true
  )
  b.rig(null)
}

export function phantom() {
  const b = builder()
  for (let k = 0; k < armCount; k++) oralArm(b, k)
  bell(b)
  return b.geometry()
}
