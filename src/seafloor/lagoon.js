import { cos, sin, tau, PI } from '../geometry.js'
import { outcrop, sediment, fragments } from './geology.js'

// Low stromatoporoid mounds and groups of tabulate corals colonise the
// terrace margins, leaving a broad rippled sand channel between them.
export function colony(ctx, x, z, size) {
  const { b, habitat, rng } = ctx
  const y = habitat.height(x, z) - 0.072
  const rings = 2
  const d = 0.089 * size
  const c = b.mix('#8c6240', '#c78b56', rng())
  for (let i = -rings; i <= rings; i++)
    for (let j = -rings; j <= rings; j++) {
      if (Math.abs(i + j) > rings) continue
      const px = x + d * (i + j * 0.5),
        pz = z + d * j * 0.866
      const h = size * (0.153 + 0.099 * rng() - 0.029 * Math.max(Math.abs(i), Math.abs(j)))
      const points = [
        [0, 0.63],
        [0.83, 0.61],
        [1, 0.581],
        [1, 0.435],
        [0.76, 0.4],
        [0.722, 0],
      ]
      b.grid(
        5,
        6,
        (u, v, m) => {
          const [t, w] = points[m],
            a = v * tau + PI / 6
          return [px + w * d * cos(a), y + t * h, pz + w * d * sin(a)]
        },
        (u) => (u > 0.61 ? '#4c3022' : u > 0.32 ? '#e6ba7e' : c),
        0,
        true
      )
    }
}
export function lagoon(ctx) {
  const { rng, habitat } = ctx
  for (let i = 0; i < 22; i++) {
    const x = (i % 2 === 0 ? 1 : -1) * (4.05 + 0.66 * sin(i * 2.35) + rng() * 2.74)
    const z = -8.4 + 1.74 * Math.floor(i * 0.5) + 0.48 * rng()
    const r = 1.14 + 1.267 * rng()
    const h = (0.35 + 0.927 * rng()) * (z > 2 ? 0.64 : 1)
    outcrop(ctx, x, z, r, h, '#696d56')
    for (let j = 0; j < 5; j++) {
      const angle = tau * rng()
      const reach = r * (0.53 + 1.14 * rng())
      const px = x + cos(angle) * reach,
        pz = z + sin(angle) * reach
      outcrop(ctx, px, pz, 0.221 + 0.533 * rng(), 0.19 + 0.369 * rng(), j % 2 ? '#72724d' : '#706445', false)
    }
    for (let j = 0; j < 3; j++) {
      const px = x + 0.72 * (rng() - 0.5),
        pz = z + 0.71 * (rng() - 0.5)
      const span = 0.21 + 0.41 * rng()
      const y = habitat.height(px, pz) - 0.063
      const h = span * (0.399 + 0.359 * rng())
      habitat.addRock(px, y, pz, span, h)
      ctx.b.rock(
        9,
        24,
        (u, v) => {
          const t = u * PI * 0.571,
            a = v * tau
          const radius = span * sin(t) * (1 + 0.073 * sin(a * 5 + u * 6) + 0.045 * rng())
          return [px + cos(a) * radius, y + h * (cos(t) + 0.079 * rng()), pz + sin(a) * radius]
        },
        (u, v) => ctx.b.tint('#878657', 0.57 + 0.53 * rng() + 0.08 * sin(v * 119)),
        3,
        true
      )
    }
    colony(ctx, x + 0.57 * r, z + 0.252 * r, 1.42 + rng() * 0.762)
  }
  sediment(ctx, '#dcc397', '#5b7356')
  fragments(ctx, 550, '#ac9568')
}
