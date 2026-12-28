import { driftwood } from './timber.js'
import { sin, cos, tau } from '../geometry.js'
import { outcrop, sediment, fragments } from './geology.js'

// Scattered fallen slabs are exposed against the smooth, silty trough.
function boulder(ctx, x, z, r, h) {
  const { b, rng, habitat } = ctx
  const phase = rng() * tau
  const bed = habitat.ground(x, z)
  const stone = b.mix('#53616d', '#8a786b', rng() * 0.69)
  const tiltX = 0.43 * cos(phase)
  const tiltZ = 0.367 * sin(phase)
  const roof = (dx, dz) =>
    0.834 + tiltX * dx + tiltZ * dz + 0.057 * sin(7 * dx + phase) * cos(8 * dz) - 0.18 * Math.abs(dx * dz)
  const rim = (a) =>
    0.861 + 0.133 * sin(a * 4 + phase) + 0.071 * cos(3 * a - phase) + 0.057 * sin(7 * a + phase)
  habitat.addRock(x, bed - 0.147 * h, z, r, h, (dx, dz) => {
    if (Math.hypot(dx, dz) > rim(Math.atan2(dz, dx))) return 0
    return roof(dx, dz)
  })
  const levels = [
    [0, 0.03],
    [0.39, 0.02],
    [0.803, 0.01],
    [0.879, -0.02],
    [0.926, -0.12],
    [0.9, -0.274],
    [0.991, -0.347],
    [0.943, -0.41],
    [1.033, -0.502],
    [0.946, -0.686],
    [1, -0.754],
    [1.027, -2.33],
  ]
  b.rock(
    levels.length - 1,
    16,
    (_, v, i) => {
      const a = v * tau
      const [radius, dip] = levels[i]
      const d = radius * rim(a)
      const dx = d * cos(a),
        dz = d * sin(a)
      return [x + r * dx, bed + h * (roof(dx, dz) + dip - 0.147), z + r * dz]
    },
    (u, v) => b.tint(stone, (1.08 - 0.739 * u) * (0.863 + 0.256 * rng()) + 0.09 * cos(u * 31.462 + v * 2.1)),
    6,
    true
  )
}
export function trench(ctx) {
  const { rng } = ctx
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 34; i++) {
      const z = rng() * 17.2 - 10.516
      const x = (4.312 + 0.891 * sign + 0.072 * i + 0.363 * rng()) * sign
      const r = 0.27 + 1.22 * rng()
      const h = r * (0.26 + 0.98 * rng())
      boulder(ctx, x, z, r, h)
    }
  }
  for (const [x, z, r, h] of [
    [-2.93, -2.017, 0.541, 0.311],
    [3.698, -4.531, 1.136, 0.372],
    [-1.153, -6.91, 1.334, 0.534],
    [4.286, 1.066, 0.681, 0.59],
    [-3.561, 2.57, 0.831, 0.361],
    [-2.587, 3.207, 0.411, 0.216],
  ])
    outcrop(ctx, x, z, r, h, '#626b6e')
  driftwood(ctx)
  sediment(ctx, '#858a83', '#30353b', 184)
  fragments(ctx, 514, '#4b4f4b', false)
}
