import { builder, sin, cos, PI, tau, vec, randomSource } from '../geometry.js'
import { body, sides, clamp } from './forms.js'

export function elpidia() {
  const b = builder(),
    rng = randomSource(7571)
  const skin = (u, v, [x, y, z]) => {
    const band = cos(20.42 * x + 0.89 * sin(7 * y + 0.427 * z))
    const cheek = 0.148 * sin(17 * x - 6 * z)
    const dye = b.mix('#ebb487', '#9d7791', clamp(0.48 + y * 0.92 + cheek))
    return b.tint(dye, 0.915 + 0.092 * band + 0.08 * cos(v * 24.04 + u * 11.23))
  }
  const shape = body(
    b,
    [
      [-2.011, -0.146, -0.154, 0.013],
      [-1.961, 0.009, -0.226, 0.111],
      [-1.646, 0.292, -0.253, 0.37],
      [-1.206, 0.486, -0.291, 0.564],
      [-0.541, 0.568, -0.317, 0.614],
      [0.216, 0.591, -0.313, 0.631],
      [0.986, 0.539, -0.293, 0.601],
      [1.457, 0.388, -0.323, 0.45],
      [1.82, 0.081, -0.344, 0.219],
      [1.894, -0.097, -0.286, 0.105],
      [1.898, -0.196, -0.203, 0.005],
    ],
    skin,
    83,
    94,
    52
  )
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = -1.147 + i * 0.741
      const p = shape.at(x, 0.489, s, -0.129)
      const h = 0.677 - 0.109 * Math.abs(x) + 0.047 * s
      const tip = x - 0.241 - 0.047 * cos(i * 5.477)
      b.rig((x, y, z, u) => [u * 0.041, 0.017 * u, s * 0.026 * u, u * 1.14 + 1.441 * x])
      b.tube(
        [
          p,
          [x, p[1] + 0.224, p[2] + s * 0.043],
          [x - 0.077, p[1] + h * 0.683, p[2] + s * 0.091],
          [tip, p[1] + h, p[2] + s * 0.172],
        ],
        (u) => 0.161 * (1 - u) ** 0.781 + 0.127 * (1 - u) ** 6 + 0.006,
        (u, v, p) => b.mix(skin(u, v, p), '#f3c0cc', u),
        83,
        14,
        16
      )
      b.rig(null)
      const ankle = shape.at(x + 0.047, 2.331, s, -0.141)
      const sign = i < 2 ? -1 : 1
      const z = s * (0.587 - 0.023 * x * x)
      const swing = PI * (i % 2) + s * 1.586 - 0.244 * i
      // The rounded pad bears weight just behind the tapered tip.
      b.leg([x + sign * 0.138, -0.812, z + 0.154 * s], swing, (x, y, z, u) => Math.min(1, u / 0.82))
      b.tube(
        [
          ankle,
          [x, -0.286, z],
          [x - 0.013 * sign, -0.541, z + 0.046 * s],
          [x + sign * 0.121, -0.742, z + 0.136 * s],
          [x + sign * 0.199, -0.791, z + 0.211 * s],
        ],
        (u) => 0.115 * (1 - u * u) ** 0.72 + 0.126 * (1 - u) ** 7 + 0.004,
        (u, v, p) => b.mix(skin(u, v, p), '#ffdeb9', u),
        84,
        15,
        20
      )
      b.rig(null)
    }
    // Thin rows of pearl-coloured tubercles follow the actual curved surface.
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 22; j++) {
        const x = -1.809 + 0.162 * j + 0.093 * rng()
        const t = 0.16 + i * 0.266 + 0.121 * rng()
        const r = 0.009 + 0.022 * rng() ** 2
        b.detail((i + j) % 2 ? 'near' : 'mid')
        b.oval(...shape.at(x, t, s, 0.004), r * 0.811, r, r, '#e1bcc3', 11, 6, 0.513 * sin(x))
      }
    b.detail()
  }
  b.oval(1.716, -0.259, 0, 0.194, 0.083, 0.173, '#bc775f', 11, 17, 0.659)
  const tips = []
  for (let j = 0; j < 10; j++) {
    const t = (j * tau) / 10,
      x = 1.741 + 0.138 * cos(t),
      y = -0.216 + 0.081 * cos(t),
      z = 0.134 * sin(t)
    const tip = vec(x + 0.016, y - 0.369, z * 1.779)
    tips.push(tip)
    b.rig((x, y, z, u) => [0.066 * u * cos(t), 0.035 * u, 0.069 * u * sin(t), t])
    b.tube(
      [
        [x, y, z],
        [x + 0.091, y - 0.127, z * 1.487],
        [x + 0.159, y - 0.262, z * 1.92],
        [x + 0.097, y - 0.338, z * 1.876],
        tip.toArray(),
      ],
      (u) => 0.049 * (1 - u) ** 0.55 + 0.009 * sin(PI * u) ** 2,
      '#facc9d',
      11,
      9,
      11
    )
    b.rig(null)
  }
  const geometry = b.geometry()
  geometry.userData.tentacles = { tips, mouth: vec(1.716, -0.259, 0) }
  return geometry
}
