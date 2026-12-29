import { vec, randomSource, sin, cos, tau } from '../geometry.js'
import { LIMIT } from './range.js'

// The initial substrate is laid out once. A bite clears one part of a
// colony. A fresh resource with a new serial can grow at that spot only
// after enough daylight has passed, even if a meal was lost at capacity.
export const MAX_MATS = 24
export function substrates(w) {
  if (!w.isLive) return []
  const grazers = w.animals.filter((a) => a.profile.foods.includes('film'))
  if (!grazers.length) return []
  const patches = []
  const rand = randomSource(837 + 11 * w.zone.index)
  const centers = grazers.slice(0, 6).map((a) => ({
    x: a.p.x + cos(a.yaw) * (a.length * 0.4 + 0.67),
    z: a.p.z - sin(a.yaw) * (a.length * 0.4 + 0.67),
  }))
  centers.push(...w.sites)
  for (let i = 0; i < MAX_MATS / 3; i++) {
    const origin = centers[i % centers.length]
    const angle = tau * rand()
    const cx = origin.x + (i >= centers.length ? 1.39 * cos(angle) : 0)
    const cz = origin.z + (i >= centers.length ? 1.39 * sin(angle) : 0)
    for (let j = 0; j < 3; j++) {
      const theta = angle + (j * tau) / 3
      const x = cx + 0.216 * cos(theta),
        z = cz + 0.216 * sin(theta)
      if (Math.max(Math.abs(x), Math.abs(z)) > LIMIT - 0.19) continue
      const y = w.habitat.height(x, z)
      if (w.habitat.nearRocks(x, z, 0.21).some((rock) => Math.hypot(x - rock.x, z - rock.z) < rock.r + 0.21))
        continue
      patches.push({ p: vec(x, y + 0.041, z), delay: 0, meal: null })
    }
  }
  return patches
}

export function growMats(field, growth, limit) {
  const sunlight = field.world.habitat.sun
  for (const patch of field.mats) {
    if (patch.meal) {
      if (!patch.meal.gone) continue
      patch.delay = 17 + patch.meal.size * 13
      patch.meal = null
    }
    patch.delay -= growth * sunlight
    if (patch.delay <= 0 && field.food.length < limit - 8) {
      const item = field.add(patch.p.clone(), 'film', 'substrate')
      item.settled = true
      patch.meal = item
    }
  }
}

// Vent epibionts are fuelled by chemicals, independently of daylight.
// A clump belongs to a particular tube. Its owner must extend the
// mouth tentacles to reach it and can lose the opportunity on withdrawal.
export function tubeColonies(w) {
  return w.animals
    .filter((a) => a.strategy === 'chimney')
    .map((a) => {
      const p = a.p.clone()
      p.x += cos(a.yaw) * a.length * 0.099
      p.z -= sin(a.yaw) * a.length * 0.099
      p.y += a.length * 0.299
      return { owner: a, p, delay: 3.6 + 0.79 * a.phase, meal: null }
    })
}

export function renewColonies(field, growth, limit) {
  for (const patch of field.colonies) {
    if (patch.meal) {
      if (!patch.meal.gone) continue
      patch.delay = 12.1 + patch.owner.instinct * 5.2
      patch.meal = null
    }
    patch.delay -= growth
    if (patch.delay > 0 || field.food.length >= limit - 8) continue
    const f = field.add(patch.p.clone(), 'microbes', 'tube')
    f.owner = patch.owner
    f.settled = true
    patch.meal = f
  }
}
