import { cos, sin, PI, tau } from '../geometry.js'
import { fragments, sediment } from './geology.js'

// Fractured beds. Keep one family of nearly parallel joints across the
// slope. Use the radial intersection of the same worn rectangular block
// for the mesh silhouette and for the benthic contact map.
function slab({ b, rng, habitat }, x, z, r, h) {
  const angle = 0.419 + 0.167 * (rng() - 0.5),
    c = cos(angle),
    s = sin(angle)
  const phase = rng() * tau
  const y = habitat.ground(x, z) - 0.224 * h
  const ratio = 0.532 + 0.163 * rng()
  const edge = (t) => 0.018 * cos(t * 8 + phase) + 0.037 * cos(5 * t + phase) + 0.061 * sin(3 * t + phase)
  const corner = (u, v) => (Math.abs(u) ** 6 + Math.abs(v / ratio) ** 6) ** (1 / 6)
  const top = (u, v) => 1 - 0.084 * u + 0.074 * v + 0.036 * sin(3.5 * u + 2.681 * v + phase)
  const stone = b.mix('#4e4e5b', '#74726d', rng() * 0.83)
  habitat.addRock(x, y, z, r, h, (dx, dz) => {
    const u = dx * c + dz * s,
      v = dz * c - dx * s
    const d = corner(u, v) - edge(Math.atan2(v, u))
    return d > 1 ? 0 : top(u, v) * (1 - 0.11 * d ** 6)
  })
  const levels = [
    [0, 1],
    [0.27, 1],
    [0.416, 1],
    [0.639, 1],
    [0.79, 0.994],
    [0.908, 0.989],
    [0.971, 0.967],
    [1, 0.887],
    [0.987, 0.723],
    [0.954, 0.693],
    [0.943, 0.627],
    [0.974, 0.596],
    [0.998, 0.427],
    [0.942, 0.377],
    [0.963, 0.292],
    [0.982, 0.284],
    [1.01, 0.149],
    [0.992, -0.69],
  ]
  b.rock(
    levels.length - 1,
    41,
    (u, v, i) => {
      const [d, t] = levels[i],
        a = v * tau,
        dx = cos(a),
        dz = sin(a)
      const w = (d * (1 + edge(a))) / corner(dx, dz)
      return [x + w * r * (dx * c - dz * s), y + h * t * top(w * dx, w * dz), z + w * r * (dx * s + dz * c)]
    },
    (u, v) => {
      const stratum = 0.859 + 0.203 * cos(u * 39) + 0.097 * sin(u * 74 + 1.14 * cos(tau * v))
      return b.tint(b.mix(stone, '#262536', u ** 1.32), stratum * (0.773 + 0.381 * rng()))
    },
    6,
    true
  )
}

// Fan-shaped netted colonies. Tiny openings are resolved only when the
// projected fenestrules are large enough to avoid shimmering at distance.
export function colony({ b, rng, habitat }, x, z, height, angle) {
  const c = cos(angle),
    s = sin(angle)
  const y = habitat.height(x, z) - 0.096
  const curl = 0.177 + 0.228 * rng()
  const phase = rng() * tau
  const tint = ['#c27c55', '#d7b08b', '#c28d6c', '#cc9862'][Math.floor(rng() * 4)]
  const shape = (u, v) => {
    const a = (v - 0.5) * 1.59 + 0.041 * sin(v * 33 + u * 12)
    const edge = 1 + 0.068 * sin(v * 14 + phase) + 0.057 * sin(v * 31 + phase)
    const r = (0.079 + 0.921 * u) * height * edge
    const roll = sin(u * 1.2 + v * 3.346 + phase)
    const radius = r * (sin(a) + 0.109 * cos(phase + u * 1.1))
    const tilt = r * curl * (0.477 + 0.431 * roll + 0.342 * sin(21 * v + 3 * u))
    return [x + c * radius - s * tilt, y + r * cos(a), z + s * radius + c * tilt]
  }
  b.rig((x, y, z, u) => [0.017 * height * u ** 2, 0.004 * u, 0.006 * height * u, phase + 0.62 * u])
  b.grid(15, 26, shape, (u, v) => b.tint(tint, 0.23 + 1.161 * u ** 0.516 + 0.144 * cos(17 * v + u)), 7)
  b.rig(null)
  b.tube(
    [[x, y - 0.15, z], shape(0.091, 0.511), shape(0.242, 0.514)],
    [0.048 * height, 0.024 * height, 0.006],
    '#97614c',
    0,
    6
  )
}

export function ramp(ctx) {
  const { b, rng, habitat } = ctx
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = 5.26 - i * 2.233 + 0.33 * rng()
      const x = s * (5.43 + 0.512 * sin(z + s) + 0.35 * rng())
      const h = (s < 0 ? 1.294 : 0.747) * (0.79 + 1.073 * rng())
      slab(ctx, x, z, 1.417 + 0.826 * rng(), h)
      slab(ctx, x + s * 0.816, z + 0.417, 1.12 + 0.842 * rng(), h + 0.41 + 0.58 * rng())
      if (z < -0.53) slab(ctx, x - s * 0.612, z - 0.384, 1.17 + 0.59 * rng(), h * 0.481)
    }
  }
  for (let i = 0; i < 8; i++) {
    slab(ctx, -8.4 + i * 2.37, -7.483 + 0.397 * i + 0.33 * rng(), 1.244 + rng(), 0.769 + 0.539 * rng())
  }
  for (let i = 0; i < 18; i++) {
    const x = -3.732 + rng() * 7.24,
      z = -4.214 + rng() * 6.46
    if (habitat.zone.layout.some((a) => a.x != null && Math.hypot(a.x - x, a.z - z) < 1)) continue
    slab(ctx, x, z, 0.497 + 0.391 * rng(), 0.189 + 0.281 * rng())
  }
  for (let i = 0; i < 73; i++) {
    const x = (i % 2 ? 1 : -1) * (2.29 + rng() * 4.63)
    const z = -7.17 + rng() * 9.11
    const h = 0.311 + 0.67 * rng()
    const angle = (rng() - 0.5) * 2.79
    if (habitat.height(x, z) < habitat.ground(x, z) + 0.36 && z > -2.65) continue
    colony(ctx, x, z, h, angle)
    if (i % 3 === 0) colony(ctx, x + 0.27, z - 0.164, 0.744 * h, angle + 0.67)
  }
  // Detached, flattened flakes contrast with the pale rippled silt.
  sediment(ctx, '#b4a587', '#433942', 121)
  fragments(ctx, 517, '#715d52')
  for (let i = 0; i < 205; i++) {
    const x = 15.31 * rng() - 7.5,
      z = 11.16 * rng() - 7
    const y = habitat.height(x, z)
    if (y > habitat.ground(x, z) + 0.08) continue
    const r = 0.043 + 0.143 * rng()
    b.oval(x, y, z, r, 0.131 * r, 0.61 * r, '#625451', 6, 6, 0.07)
  }
}
