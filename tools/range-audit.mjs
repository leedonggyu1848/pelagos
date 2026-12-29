// Use the same script and VM on both revisions. Visits are sampled, not
// interpolated between observations or inferred from spawn positions.
import assert from 'node:assert/strict'
import { scenes, prey } from '../src/data.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { Habitat } from '../src/ecology/habitat.js'
import { LIMIT, MAX_POPULATION, MIN_POPULATION } from '../src/ecology/range.js'
import { seabed } from '../src/terrain.js'

const seconds = Number(process.argv[2] ?? 240)
const population = Number(process.argv[3] ?? 56)
const seeds = Number(process.argv[4] ?? 2)
const residents = Number(process.env.RESIDENTS ?? 0)
const zones = scenes.filter((z) => !process.argv[5] || process.argv[5].split(',').includes(z.slug))
assert(zones.length && [seconds, seeds].every((x) => Number.isSafeInteger(x) && x > 0))
assert(Number.isSafeInteger(population) && population >= MIN_POPULATION && population <= MAX_POPULATION)
// Keep the comparison boundaries fixed even when the live limit changes.
const inner = 16
const offshore = 24

for (const zone of zones) {
  const terrain = new Habitat(zone)
  if (!terrain.pelagic) {
    const m = seabed({}, zone.index, terrain)
    m.geometry.dispose()
    m.material.dispose()
  }
  for (let i = 0; i < seeds; i++) {
    const seed = 77813 + zone.index + i * 103
    const w = Ecosystem.live(zone, new Habitat(zone, terrain), { population, seed, offshore: residents })
    assert.equal(w.count, population + residents)
    const cells = new Set(),
      reached = new Set(),
      returned = new Set()
    let samples = 0,
      near = 0,
      company = 0,
      isolated = 0,
      outside = 0,
      outsideCompany = 0,
      occupied = 0,
      local = 0,
      core = 0,
      chases = 0,
      farChases = 0,
      farCatches = 0,
      food = 0,
      predators = 0,
      opportunities = 0
    const distance = (a) => Math.max(Math.abs(a.p.x), Math.abs(a.p.z))
    w.onEvent = (e) => {
      if (e.type === 'chase') {
        chases++
        if (distance(e.a) > inner) farChases++
      }
      if (e.type === 'capture' && distance(e.a) > inner) farCatches++
    }
    for (let t = 1; t <= Math.round(seconds / STEP); t++) {
      w.tick()
      if (t % Math.round(1 / STEP)) continue
      const active = w.animals.filter((a) => a.respawn <= 0 && !a.captor && !a.entering)
      for (const a of active) {
        const { x, y, z } = a.p
        assert(Number.isFinite(x + y + z) && distance(a) <= LIMIT + 1e-5, zone.slug + ' ' + a.id)
        // 2.8 is the schooling range. The map's feeding ground radius is 4.
        let neighbors = 0,
          possible = false
        for (const b of active) {
          if (a === b) continue
          const d = a.p.distanceToSquared(b.p)
          if (d <= 2.8 ** 2) near++
          if (d <= 16) {
            neighbors++
            if (prey[a.id]?.includes(b.id)) possible = true
          }
        }
        samples++
        company += neighbors
        if (!neighbors) isolated++
        if (prey[a.id]) predators++
        if (possible) opportunities++
        if (distance(a) > inner) {
          outside++
          outsideCompany += neighbors
          if (a.station) local++
        }
        if (a.generation !== 1 || a.anchored) continue
        cells.add(Math.floor(x / 2) + ',' + Math.floor(z / 2))
        // A resident was born offshore. It has not made the outward leg.
        if (a.station) continue
        if (distance(a) >= offshore) reached.add(a.slot)
        if (distance(a) <= inner && reached.has(a.slot)) returned.add(a.slot)
      }
      for (const { outer } of w.sites)
        if (active.some(({ p }) => (p.x - outer.x) ** 2 + (p.z - outer.z) ** 2 <= 16)) occupied++
      core += active.filter((a) => distance(a) <= 8).length
      food += w.field.food.length
    }
    console.log(
      JSON.stringify({
        zone: zone.slug,
        population,
        residents,
        seconds,
        seed,
        near: near / samples,
        neighbors: company / samples,
        isolated: isolated / samples,
        core: core / seconds,
        preyNearby: opportunities / Math.max(predators, 1),
        cells: cells.size,
        outside: outside / seconds,
        outsideNeighbors: outside ? outsideCompany / outside : null,
        occupiedSites: occupied / seconds,
        residentsOutside: local / seconds,
        reached: reached.size,
        returned: returned.size,
        chases,
        farChases,
        catches: w.catches,
        farCatches,
        meals: w.eaten,
        food: food / seconds,
      })
    )
  }
}
