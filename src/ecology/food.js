import { vec, cos, sin } from '../geometry.js'
import { stirBed } from './deposits.js'
import { resources } from './traits.js'
import { clamp } from './habitat.js'

export const MAX_PARTICLES = 144
// Spatially distributed resources. Each particle is edible only once; selection
// is separate from ingestion so two foragers can approach the same patch.
export class FoodField {
  constructor(world) {
    this.world = world
    this.mobileBed = world.animals.some((a) => a.profile.stir)
    this.food = []
    this.serial = 0
    this.nextPatch = 6.8
    this.nextBloom = 3.8
    this.nextFloc = 16.4
    this.fall = 0
    this.dropped = 0
    this.woodChips = world.habitat.woodSites ? 48 : 0
    this.nextChip = 0.8
    this.ambient = 0
    this.consumers = new Map()
    const { zone } = world
    for (let n = 0; n < 18; n++) {
      const x = -5 + world.rng() * 10,
        z = -5.7 + world.rng() * 7.4
      const kind = n % 3 ? 'snow' : 'plankton'
      const y = n < 5 && !world.habitat.pelagic ? world.habitat.height(x, z) + 0.09 : world.rng() * 4 - 1.6
      this.add(vec(x, y, z), kind, 'ambient')
    }
  }
  add(p, kind, origin) {
    const { food, world } = this
    if (food.length >= MAX_PARTICLES) {
      const old = food.findIndex((f) => f.origin !== 'offer' && f.kind !== 'remains')
      const index = old < 0 ? 0 : old
      food[index].gone = true
      food.splice(index, 1)
    }
    const spec = resources[kind],
      size = 0.76 + world.rng() * 0.52
    const item = {
      serial: ++this.serial,
      kind,
      origin,
      p,
      before: p.clone(),
      size,
      life: spec.life * (0.85 + 0.3 * world.rng()),
      phase: world.rng() * 6.28,
      settled: false,
      lift: 0,
      gone: false,
      age: 0,
      advection: vec(),
      pursuers: 0,
      nutrition: spec.nutrition * size,
      sink: spec.sink * size,
    }
    food.push(item)
    return item
  }
  patch(center, kind, count, origin = 'offer', pursuit = 0) {
    const { world } = this
    const r = world.rng
    for (let i = 0; i < count; i++) {
      const type = kind === 'mixed' ? (i % 4 === 0 ? 'remains' : i % 4 === 1 ? 'snow' : 'plankton') : kind
      const spread = type === 'remains' ? 0.36 : type === 'snow' ? 0.81 : 0.66
      const p = center
        .clone()
        .add(vec((r() - 0.5) * spread * 2, (r() - 0.25) * spread, (r() - 0.5) * spread * 1.7))
      p.y = Math.max(p.y, world.habitat.height(p.x, p.z) + 0.09)
      this.add(p, type, origin).pursuit = pursuit
    }
    if (origin === 'offer') {
      this.dropped += count
      world.emit('feed', null, null, { kind, p: center })
    }
  }
  // Filter feeders favour concentrations directly ahead. Recompute
  // locally, as a cloud can disperse or be eaten by several competitors.
  concentration(item, animal) {
    let weight = 1
    for (const f of this.food) {
      if (f === item || f.gone || f.settled || f.kind !== item.kind) continue
      const d2 = f.p.distanceToSquared(item.p)
      if (d2 < 1.44) weight += 0.59 * (1 - d2 / 1.44)
    }
    const { axis, p } = animal
    const ahead = axis.dot(item.p) - axis.dot(p)
    return weight * clamp(0.67 + 0.33 * ahead, 0.37, 1.23)
  }
  consume(a, f) {
    if (!f || f.gone) return false
    f.gone = true
    a.satiety = clamp(a.satiety + f.nutrition, 0, 1)
    a.feeding = a.sieve ? 0.29 : 0.67 + this.world.rng() * 0.44
    if (a.strategy === 'knot' && f.kind === 'remains') a.feeding = 4.91
    a.bite = 0.37
    a.meals++
    a.food = null
    const w = this.world
    w.eaten++
    if (f.origin === 'whale') w.carcass.scavenge()
    if (f.origin === 'offer') {
      w.stats.offered++
      this.consumers.set(a.id, 1 + (this.consumers.get(a.id) || 0))
    } else this.ambient++
    if (f.kind === 'remains') w.stats.scavenged++
    const tag =
      f.kind === 'wood'
        ? 'wood'
        : a.arms
          ? 'snare'
          : a.sieve
            ? 'filter'
            : f.kind === 'remains'
              ? 'scavenge'
              : f.kind === 'snow'
                ? 'collect'
                : 'graze'
    w.emit(tag, a, null, { kind: f.kind, origin: f.origin, pursuit: f.pursuit, particle: f.serial, p: f.p })
    // An actual contest requires two foragers at the same particle.
    // A more distant animal simply redirects when it next samples the field.
    let rival = null,
      closest = 1.18
    for (const b of w.animals) {
      if (b === a || b.respawn > 0 || b.food !== f) continue
      const d = b.mouth.distanceTo(f.p)
      b.food = null
      if (d >= closest) continue
      closest = d
      rival = b
    }
    if (rival) {
      // Yield space momentarily and look for a new patch. No second meal.
      rival.rival = a
      rival.yieldTime = rival.low ? 0.91 : 0.55
      rival.alarmDirection.subVectors(rival.p, a.p).normalize()
      w.emit('compete', a, rival, { kind: f.kind, p: f.p, pursuit: f.pursuit, particle: f.serial })
    }
    return true
  }
  step(dt) {
    const w = this.world,
      habitat = w.habitat,
      t = w.time,
      zone = w.zone
    // Small, patchy zooplankton aggregations drift across the observation
    // volume. Their average depth follows the dusk ascent in the twilight zone.
    w.carcass?.release(this, dt)
    // A finite stock at the broken ends, owned by this run. Never evict
    // an offered meal or a prey fragment to make room for a wood chip.
    if (this.woodChips && (this.nextChip -= dt) <= 0 && this.food.length < MAX_PARTICLES - 4) {
      const sites = habitat.woodSites
      const p = sites[this.woodChips % sites.length].clone()
      p.x += (w.rng() - 0.5) * 0.237
      p.z += (w.rng() - 0.5) * 0.251
      p.y = Math.max(p.y + 0.146, habitat.height(p.x, p.z) + 0.084)
      const f = this.add(p, 'wood', 'wood')
      f.lift = 0.573
      this.woodChips--
      this.nextChip = 6.66 + 2.86 * w.rng()
    }
    this.nextBloom -= dt
    if (this.nextBloom <= 0) {
      const r = w.rng
      this.nextBloom = zone.deepFloor ? 10 + r() * 8 : 5.8 + r() * 6
      const layer = zone.pelagic ? (1 - habitat.sun) * 1.78 - 0.9 : 0
      const center = vec(-5.4 + r() * 9.5, layer + 2.61 * r() - 1.25, -6.1 + r() * 7.63)
      this.patch(center, 'plankton', zone.deepFloor ? 4 : 6, 'ambient')
    }
    // Small, loose aggregates from the microbial mats can enter the
    // boundary flow. They remain ordinary edible, settling particles.
    if (habitat.vents.length && (this.nextFloc -= dt) <= 0) {
      const source = habitat.vents[Math.floor(w.rng() * habitat.vents.length)]
      const [x, z, high] = source
      const bearing = w.rng() * 6.283
      const centre = vec(x + cos(bearing) * 0.58, -3.42 + high - 0.28, z + sin(bearing) * 0.58)
      this.patch(centre, 'snow', 4, 'ambient')
      this.nextFloc = 8.6 + w.rng() * 6.5
    }
    this.nextPatch -= dt
    if (this.nextPatch <= 0) {
      const r = w.rng
      this.nextPatch = 5 + r() * 6
      const kind = zone.deepFloor || r() < (zone.deep ? 0.63 : 0.39) ? 'snow' : 'plankton'
      const origin = vec(-5 + r() * 8.5, kind === 'snow' ? 2.8 : r() * 2.4 - 0.45, -5 + r() * 6)
      this.patch(origin, kind, kind === 'plankton' ? 6 : 4, 'ambient')
    }
    // Sinking organic matter arrives from outside the modeled water column.
    if (!habitat.pelagic && this.fall <= 0) {
      this.fall = zone.deepFloor ? 24 + w.rng() * 9 : 32 + w.rng() * 16
      const side = w.rng() < 0.5 ? -1 : 1
      const x = side * (1.22 + 1.31 * w.rng()),
        z = -1 - w.rng() * 2
      this.patch(vec(x, 2.85, z), zone.deepFloor ? 'remains' : 'snow', 3, 'ambient')
    }
    this.fall -= dt
    if (this.mobileBed) stirBed(this, dt, MAX_PARTICLES)
    for (let i = this.food.length - 1; i >= 0; i--) {
      const f = this.food[i]
      f.age += dt
      f.life -= dt
      if (
        f.gone ||
        f.life <= 0 ||
        Math.abs(f.p.x) > 11 ||
        Math.abs(f.p.z) > 12 ||
        f.p.y < -6 ||
        f.p.y > 5.5
      ) {
        f.gone = true
        this.food.splice(i, 1)
        continue
      }
      const p = f.p,
        phase = f.phase
      f.before.copy(p)
      habitat.flow(p, f.advection)
      if (f.settled) {
        p.addScaledVector(f.advection, dt * 0.064)
      } else {
        p.addScaledVector(f.advection, dt)
        p.y -= f.sink * dt
        if (f.lift > 0) {
          p.y += f.lift * dt
          f.lift = f.lift > 0.003 ? f.lift * Math.exp(-2.67 * dt) : 0
        }
        p.x += sin(2.6 * t + phase) * 0.051 * dt
        p.z += cos(t * 1.71 + phase) * 0.047 * dt
        if (f.kind === 'plankton') p.y += dt * (0.037 + 0.104 * sin(phase + t * 0.65))
      }
      const floor = habitat.height(p.x, p.z) + resources[f.kind].radius + 0.033
      if (p.y <= floor + 0.006) {
        p.y = floor
        if (!f.settled && f.kind === 'remains') w.emit('fall', null, null, { p, kind: f.kind })
        f.settled = true
        f.lift = 0
      } else if (p.y > floor + 0.045) f.settled = false
    }
  }
  select(a, reserve = true) {
    const { world } = this
    if (!a.profile.foods.length || a.satiety > 0.93 || a.feeding > 0) return null
    let chosen = null,
      best = Infinity
    const keen = clamp((0.84 + 0.07 * a.instinct - a.satiety) / 0.42, 0, 1)
    const range = 3.17 + 1.33 * Math.max(0, 0.5 - a.satiety)
    for (const f of this.food) {
      if (f.gone || !a.profile.foods.includes(f.kind)) continue
      if (a.strategy === 'deposit' && !f.settled) continue
      const deltaY = f.p.y - a.p.y
      if (a.low && deltaY > 0.74) continue
      if (f.settled && (a.shoal || a.profile.passive || a.sieve)) continue
      const odor = f.kind === 'remains'
      // A satiated animal stops leaving its group for distant meals. A nearby
      // concentrated food drop can still attract it. Individual thresholds vary.
      const sense = a.low ? 5.8 : a.profile.passive ? 2.21 : odor ? 5.1 : f.origin === 'offer' ? 6.1 : range
      const max = f.origin === 'offer' ? sense * (0.61 + 0.39 * keen) : sense * (0.08 + 0.92 * keen)
      const d2 = f.p.distanceToSquared(a.mouth)
      if (d2 > max * max) continue
      const dx = a.p.x - f.p.x,
        dz = a.p.z - f.p.z
      const downstream = (dx * f.advection.x + dz * f.advection.z) / Math.sqrt(d2 + 0.05)
      // A fresh carcass is only visible up close. Its odor spreads
      // gradually, carried farther downstream than against the current.
      if (odor && d2 > 2.2) {
        const spreading = 0.51 * Math.sqrt(f.age) + Math.max(0, downstream) * f.age * 1.3
        if (d2 > (1.43 + spreading) ** 2) continue
      }
      const scent = odor ? clamp(1.51 + downstream * 2.5, 0.68, 2.5) : 1
      const access = (f.origin === 'offer' ? 1.39 : 1) * scent * (a.food === f ? 1.67 : 1)
      const patch = a.strategy === 'browse' && f.settled ? 2.79 : 1
      const density = a.sieve || a.profile.harvest ? this.concentration(f, a) : patch
      const cost = ((d2 + 0.05) * (1 + 0.16 * f.pursuers)) / (access * density)
      if (cost >= best || (!a.low && world.habitat.occluded(a.mouth, f.p))) continue
      chosen = f
      best = cost
    }
    if (chosen && reserve) chosen.pursuers++
    return chosen
  }
}
