import { sin, cos, PI, tau } from '../geometry.js'
import { fragments, outcrop, sediment } from './geology.js'

// A curved rugose corallite. Radial septa converge on a central pit
// inside the flared rim. Some carry a crown of soft, flexible tentacles.
export function rugose({ b, rng, habitat }, x, z, h, live) {
  const y = habitat.height(x, z) - 0.172
  const angle = rng() * tau
  const dx = 0.36 * h * cos(angle),
    dz = 0.36 * h * sin(angle)
  const r = h * (0.157 + 0.118 * rng())
  const bands = [
    [0, 0.21],
    [0.23, 0.497],
    [0.46, 0.639],
    [0.64, 0.685],
    [0.86, 0.939],
    [1, 1],
    [1, 0.864],
    [0.916, 0.633],
    [0.873, 0.223],
    [0.784, 0.001],
  ]
  const paint = b.mix('#9b4931', '#ada076', rng())
  b.grid(
    bands.length - 1,
    32,
    (u, v, i) => {
      const [k, width] = bands[i]
      const j = v * tau
      const w = r * width * (1 + 0.091 * cos(16 * j) + 0.041 * cos(5 * j))
      const t = Math.sin(k * PI * 0.5)
      return [x + dx * t + cos(j) * w, y + h * k + 0.07 * r * cos(5 * j), z + dz * t + sin(j) * w]
    },
    (u, v) => {
      const colour = u < 0.474 ? paint : u < 0.71 ? '#f0cc94' : u < 0.849 ? '#b87042' : '#613624'
      return b.tint(colour, (0.71 + 0.268 * cos(v * 16 * tau)) * (0.61 + 0.639 * sin(u * 2.27)))
    },
    0,
    true
  )
  if (!live) return
  for (let j = 0; j < 16; j++) {
    const a = (j * tau) / 16
    const w = 0.72 + 0.238 * rng()
    b.rig((px, py, pz, u) => [0.164 * h * u, 0.023 * h * u, 0.062 * h * u, x + z + 0.369 * cos(a) + 0.73 * u])
    b.tube(
      Array.from({ length: 6 }, (_, i) => {
        const k = i * 0.2
        const span = r * (0.44 + 0.96 * k * k + 0.23 * sin(k * PI))
        return [
          x + dx + cos(a) * span,
          y + h * (0.88 + w * (0.33 * k + 0.11 * sin(PI * k))),
          z + dz + sin(a) * span,
        ]
      }),
      (u) => r * (0.091 - 0.078 * u),
      (u) => b.mix('#e07f4c', '#f6d198', u),
      1,
      4
    )
  }
  b.rig(null)
}

function cap({ b, habitat, rng }, x, z, r, flat) {
  const y = habitat.height(x, z) - 0.138
  const phase = rng() * tau
  const tone = flat ? b.mix('#bc693f', '#953623', rng()) : b.mix('#93653e', '#80814c', rng())
  const height = r * (flat ? 0.319 : 0.735)
  habitat.addRock(x, y, z, r, height)
  b.rock(
    11,
    22,
    (u, v) => {
      const a = tau * v
      const t = u * PI * 0.809
      const w = r * sin(t) * (1 + 0.081 * cos(7 * a + phase) + 0.044 * cos(3 * a - phase) + 0.031 * rng())
      return [
        x + w * cos(a),
        y + height * (cos(t) + 0.074 * sin(5 * a + 2 * t) * u + 0.24 * (flat ? sin(t) : 0)),
        z + w * sin(a),
      ]
    },
    (u, v) => b.tint(tone, 0.347 + 0.85 * (1 - u) + 0.126 * sin(43 * u + 6 * sin(v * 6.28)) + 0.147 * rng()),
    flat ? 4 : 3,
    true
  )
}

export function gorge(ctx) {
  const { rng } = ctx
  const sites = []
  for (const side of [-1, 1]) {
    for (let j = 0; j < 11; j++) {
      const z = -8.25 + j * 1.52 + 0.413 * rng()
      const x = side * (4.35 + 0.67 * cos(0.876 * z) + 0.744 * rng())
      const r = 1.36 + 0.744 * rng()
      const tall = z > 1 ? 0.698 : 1
      const h = tall * (1.39 + 1.3 * rng())
      outcrop(ctx, x, z, r, h, '#936e53')
      for (let i = 0; i < 3; i++) {
        const px = x + side * (rng() - 0.67) * 2.86
        const pz = z + (rng() - 0.5) * 1.77
        outcrop(
          ctx,
          px,
          pz,
          0.65 + 0.746 * rng(),
          h * (0.21 + 0.654 * rng()),
          i === 1 ? '#8b7c58' : '#745842',
          i !== 2
        )
      }
      sites.push([x, z, side, r])
    }
  }
  for (const [x, z, s, r] of sites) {
    for (let j = 0; j < 4; j++) {
      const px = x - s * r * (0.727 - 0.866 * rng())
      const pz = z + (0.5 - rng()) * r
      cap(ctx, px, pz, 0.385 + 0.497 * rng(), j % 2 === 0)
    }
    for (let j = 0; j < 3; j++) {
      const px = x - s * r * (0.403 + 0.393 * rng())
      const pz = z + (0.5 - rng()) * 1.25
      rugose(ctx, px, pz, 0.413 + 0.523 * rng(), j === 0)
    }
  }
  sediment(ctx, '#cbb791', '#493c2c', 124)
  fragments(ctx, 467, '#ab876b')
}
