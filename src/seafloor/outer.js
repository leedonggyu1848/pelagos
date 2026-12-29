import { randomSource, cos, sin, tau } from '../geometry.js'
import { feedingGrounds } from '../ecology/range.js'
import { outcrop } from './geology.js'
import { rugose } from './gorge.js'
import { lily } from './meadow.js'
import { colony as tabulate } from './lagoon.js'
import { colony as fan } from './ramp.js'
import { bivalves } from './black-smokers.js'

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
  offshore(b, habitat, stone, decorate)
}

// Flank the route ends rather than blocking the way in. Low ridges
// alternate with taller stacks and windrows of small, loose stones.
// All of this shares the bed draw call and its visibility tiles.
function offshore(b, habitat, stone, decorate) {
  const rng = randomSource(73157 + habitat.zone.index)
  const ctx = { b, habitat, rng, segments: 14 }
  const ledges = []
  function ridge(cx, cz, direction, width = 1) {
    const high = rng() > 0.55
    const color = b.tint(stone, 0.72 + rng() * 0.53)
    for (let i = -2; i <= 2; i++) {
      const along = i * width * (1.07 + 0.62 * rng())
      const across = width * (0.34 * i * i - rng())
      const x = cx + along * cos(direction) - across * sin(direction)
      const z = cz + along * sin(direction) + across * cos(direction)
      const r = (0.59 + 0.88 * rng()) * width
      const h = 0.49 + (high ? 1.96 : 1.06) * (1 - Math.abs(i) * 0.27) * (0.41 + 0.59 * rng())
      outcrop(ctx, x, z, r, h, color, high || i % 2 === 0)
      if (i === 0 && high) ledges.push({ x, z })
      for (let j = 0; j < 4; j++) {
        const px = x + rng() * 4 - 2,
          pz = z + rng() * 4 - 2
        const s = 0.07 + rng() ** 2 * 0.27
        b.oval(
          px,
          habitat.ground(px, pz) + 0.018,
          pz,
          s,
          s * 0.57,
          s * 0.82,
          b.tint(color, 0.6 + rng() * 0.45),
          0,
          5
        )
      }
    }
  }

  if (habitat.trench) {
    for (const end of [-1, 1]) {
      for (const side of [-1, 1]) {
        ridge(4.1 * side, end * (21 + side), (-side * tau) / 4, 0.71)
        ridge(3.9 * side, end * (30 - side), (-side * tau) / 4, 0.67)
      }
    }
    return
  }

  for (const { x, z, outer } of feedingGrounds(habitat.zone)) {
    const angle = Math.atan2(outer.z, outer.x)
    ridge(outer.x + 3.5 * cos(angle), outer.z + 3.5 * sin(angle), angle + tau / 4)
    ridge((x + outer.x) / 2 - 3 * sin(angle), (z + outer.z) / 2 + 3 * cos(angle), angle)
  }
  for (let i = 0; i < 4; i++) {
    const angle = (i * tau) / 4
    for (const [radius, offset] of [
      [21, -9],
      [24, 2],
      [31, -5],
      [31, 12],
    ]) {
      const along = radius + 3 * rng() - 1.5,
        across = offset + 5 * rng() - 2.5
      ridge(along * cos(angle) - across * sin(angle), along * sin(angle) + across * cos(angle), rng() * tau)
    }
  }

  // Attach to the finished relief so neighbouring rocks cannot bury
  // a colony. Keep the water column and the scavengers' plain open.
  for (const { x, z } of ledges) {
    const h = 0.52 + 0.61 * rng()
    switch (habitat.zone.bed) {
      case 'lagoon':
        tabulate(ctx, x, z, h)
        break
      case 'gorge':
        rugose(ctx, x, z, h, true)
        break
      case 'meadow':
        lily(ctx, x, z, h, '#ce8a5d')
        break
      case 'ramp':
        fan(ctx, x, z, h, rng() * tau)
        break
      case 'vents':
        bivalves(ctx, x, z)
        break
      case 'reef':
        decorate?.(x, habitat.height(x, z) - 0.1, z)
        break
    }
  }
}
