import { randomSource, cos, sin, tau } from '../geometry.js'
import { feedingGrounds } from '../ecology/range.js'
import { outcrop } from './geology.js'

// A broken rim shelters each feeding ground. Place the tall end away
// from the central reef, leaving a gap on the inward side for passage.
export function outerReefs(b, habitat, decorate) {
  const zone = habitat.zone
  const rng = randomSource(94031 + zone.index)
  const ctx = { b, habitat, rng }
  const stone = zone.deep ? '#4b5261' : zone.bed === 'gorge' ? '#865f42' : '#867959'
  for (const site of feedingGrounds(zone)) {
    const azimuth = Math.atan2(site.z, site.x)
    for (let i = -4; i <= 4; ++i) {
      const a = azimuth + i * 0.37 + 0.14 * rng()
      const distance = 3.35 + 1.5 * rng()
      const x = site.x + distance * cos(a)
      const z = site.z + distance * sin(a)
      if (Math.max(Math.abs(x), Math.abs(z)) < 10.9 || (habitat.trench && Math.abs(x) > 5)) continue
      const r = 0.48 + rng() * 1.06
      const h = (0.35 + 0.93 * rng()) * r
      outcrop(ctx, x, z, r, h, stone, zone.bed !== 'reef')
      for (let j = 0; j < 9; j++) {
        const px = x + (rng() - 0.5) * 4.6,
          pz = z + (rng() - 0.5) * 4.6
        const s = 0.038 + rng() ** 3 * 0.23
        b.oval(
          px,
          habitat.ground(px, pz) + 0.034,
          pz,
          s,
          0.69 * s,
          s * 0.84,
          b.tint(stone, 0.53 + rng() * 0.43),
          0,
          6
        )
      }
      if (decorate) decorate(x, habitat.ground(x, z) + 0.78 * h, z)
    }
  }
}
