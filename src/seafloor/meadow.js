import { sin, cos, PI, tau } from '../geometry.js'
import { fragments, outcrop, sediment } from './geology.js'

// Simpler, distant stalks behind the individually tracked specimens.
// Each feather is one curved ribbon. The material cuts pinnules out of
// its edge, avoiding thousands of very small triangular branches.
export function lily({ b, rng, habitat }, x, z, h, tone) {
  const y = habitat.height(x, z) - 0.106
  const phase = x * 0.736 + z * 0.219 + 1.412 * rng()
  const lean = h * (rng() - 0.43) * 0.53
  const along = h * (rng() - 0.5) * 0.21
  const base = (u) => [x + lean * u * u + 0.035 * h * sin(PI * u), y + h * u, z + along * u]
  b.rig((px, py) => {
    const t = Math.max(0, (py - y) / h)
    return [0.074 * h * t * t, 0.014 * h * t, 0.032 * h * t, phase + 0.87 * t]
  })
  b.tube(
    Array.from({ length: 15 }, (_, i) => base(i / 14)),
    (u) => h * (0.012 + 0.007 * u * u + 0.0014 * cos(7 * tau * u)),
    (u) => b.tint(tone, 0.41 + 0.284 * u + 0.116 * cos(7 * tau * u)),
    0,
    5
  )
  const [cx, cy, cz] = base(1)
  b.grid(
    5,
    8,
    (u, v) => {
      const r = h * (0.019 + 0.049 * sin(u * PI * 0.717))
      return [cx + r * cos(v * tau), cy + h * (0.111 * u - 0.044), cz + r * sin(v * tau)]
    },
    (u, v) => b.tint(tone, 0.782 + 0.164 * cos(tau * 4 * v) + 0.054 * u),
    0,
    true
  )
  const offset = tau * rng()
  for (let j = 0; j < 10; j++) {
    const a = offset + (j * tau) / 10
    const len = h * (0.326 + rng() * 0.193)
    const dx = cos(a),
      dz = sin(a)
    const curl = 0.81 + rng() * 0.47
    const spread = 0.33 + 0.21 * rng()
    b.grid(
      11,
      4,
      (u, v) => {
        const bend = Math.max(0, (u - 0.714) / 0.286)
        const radius = h * 0.037 + len * (u * curl + 0.121 * sin(PI * bend))
        const width = len * (v - 0.5) * (0.091 + 0.078 * sin(u * PI)) * (1 - 0.81 * bend)
        const rise = h * 0.044 + len * (spread * u + 0.144 * sin(PI * u) - 0.136 * bend * bend)
        const fold = 0.039 * len * cos(v * PI)
        return [cx + dx * radius - dz * width, cy + rise + fold, cz + dz * radius + dx * width]
      },
      (u, v) => b.tint(tone, 1.487 + 0.671 * u + 0.351 * cos(18 * v * tau)),
      5
    )
  }
  b.rig(null)
}

function stemDebris({ b, rng, habitat }) {
  for (let i = 0; i < 112; i++) {
    const x = 15 * rng() - 7.5,
      z = 12 * rng() - 6
    const ground = habitat.ground(x, z)
    if (habitat.height(x, z) > ground + 0.1) continue
    const r = 0.028 + 0.052 * rng()
    b.grid(
      5,
      10,
      (u, v, j) => {
        const radius = r * [0.98, 1, 0.91, 0.32, 0.242, 0.247][j]
        const m = [0, 0.257, 0.432, 0.39, 0.317, 0.062][j]
        return [
          x + radius * cos(v * tau),
          ground + 0.024 + m * r + 0.22 * radius * sin(v * tau),
          z + radius * sin(v * tau),
        ]
      },
      (u) => (u < 0.722 ? '#c7a778' : '#5c452d'),
      0,
      true
    )
  }
}
export function meadow(ctx) {
  const { rng, b } = ctx
  const sites = []
  for (const s of [-1, 1]) {
    for (let j = 0; j < 13; j++) {
      const x = s * (4.468 + rng() * 2.171)
      const z = -9 + 1.29 * j + 0.39 * rng()
      const r = 0.72 + 1.362 * rng()
      outcrop(ctx, x, z, r, 0.423 + 0.973 * rng(), '#817a64')
      outcrop(ctx, x - s * r * 0.74, z - 0.37, r * 0.523, 0.328 + 0.526 * rng(), '#918269', false)
      if (z < 4.6) sites.push([x, z, r])
    }
    for (let j = 0; j < 4; j++) sites.push([s * (j + 0.7) * 1.13, -6.879 - 2.61 * rng(), 0.916])
  }
  sediment(ctx, '#d2be98', '#436574', 117)
  fragments(ctx, 367, '#c1ad83')
  stemDebris(ctx)
  for (const [x, z, r] of sites) {
    const tone = ['#e4974f', '#ca8457', '#87504d', '#cc973f', '#e0be86', '#734459'][Math.floor(rng() * 6)]
    for (let j = 0; j < 4; j++) {
      const px = x + r * (rng() - 0.5) * 1.42
      const pz = z + r * (rng() - 0.5) * 1.3
      const h = (0.478 + 1.181 * rng()) * (z > 1 ? 0.76 : 1)
      lily(ctx, px, pz, h, b.tint(tone, 0.83 + 0.327 * rng()))
    }
  }
}
