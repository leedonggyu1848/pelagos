import assert from 'node:assert/strict'
import { scenes } from '../src/data.js'
import { Habitat } from '../src/ecology/habitat.js'
import { moveGrounds } from '../src/ecology/migration.js'
import { INNER_LIMIT, LIMIT } from '../src/ecology/range.js'
import { addBloom } from '../src/ecology/foraging.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { seabed } from '../src/terrain.js'

const reach = (p) => Math.max(Math.abs(p.x), Math.abs(p.z))
const zone = (slug) => scenes.find((z) => z.slug === slug)
assert((LIMIT / INNER_LIMIT) ** 2 >= 5 && (LIMIT / INNER_LIMIT) ** 2 < 5.1)

for (const slug of ['cambrian', 'hadal']) {
  const w = Ecosystem.live(zone(slug), undefined, { population: 96 })
  const other = Ecosystem.live(w.zone, new Habitat(w.zone, w.habitat))
  const before = structuredClone(other.sites)
  const visits = w.routes.map(() => new Set())
  const departures = []
  for (w.time = 0; w.time <= 1320; w.time += 0.5) {
    const last = w.routes.map(({ x, z }) => ({ x, z }))
    moveGrounds(w)
    for (const [i, route] of w.routes.entries()) {
      assert(Math.hypot(route.x - last[i].x, route.z - last[i].z) < 0.5, 'discontinuous route')
      assert(reach(route) < LIMIT - 3)
      if (w.habitat.trench) assert(Math.abs(route.x) < 4)
      if (reach(last[i]) <= INNER_LIMIT && reach(route) > INNER_LIMIT) departures.push(w.time)
      const { outer } = route.site
      if (!visits[i].has(outer) && Math.hypot(route.x - outer.x, route.z - outer.z) < 0.1) {
        visits[i].add(outer)
        w.field.bloomIndex = i
        const start = w.field.food.length
        addBloom(w.field)
        const bloom = w.field.food.slice(start)
        assert(bloom.length && bloom.every((f) => f.origin === 'bloom' && reach(f.p) > INNER_LIMIT))
      }
    }
  }
  for (const directions of visits) assert.equal(directions.size, w.sites.length)
  assert(departures.length >= 16 && new Set(departures).size === departures.length)
  assert.deepEqual(other.sites, before)
  assert(other.routes.every((r) => !r.active && r.x === r.site.x && r.z === r.site.z))
}

// Follow the same living individuals in an actual dive. A replacement
// spawned outside the old boundary cannot count as an outward visit.
for (const [slug, population] of [
  ['cambrian', 56],
  ['edge', 12],
]) {
  const habitat = new Habitat(zone(slug))
  if (!habitat.pelagic) {
    const bed = seabed({}, habitat.zone.index, habitat)
    bed.geometry.dispose()
    bed.material.dispose()
  }
  const w = Ecosystem.live(habitat.zone, habitat, { population })
  const visitors = new Set()
  const returns = new Set()
  let residents = 0
  for (let i = 0; i < Math.round(220 / STEP); ++i) {
    w.tick()
    if (i % Math.round(1 / STEP)) continue
    for (const a of w.animals) {
      if (a.respawn > 0 || a.captor || a.entering) continue
      assert(reach(a.p) <= LIMIT)
      if (reach(a.p) <= INNER_LIMIT) residents++
      if (!a.route || a.generation !== 1) continue
      if (reach(a.p) >= 24) visitors.add(a.slot)
      if (visitors.has(a.slot) && reach(a.p) <= INNER_LIMIT) returns.add(a.slot)
    }
  }
  assert(visitors.size >= 2 && returns.size, slug + ' needs outward and return passages')
  assert(residents > 220 * population * 0.6, slug + ' lost its resident community')
  console.log(slug, population, 'animals,', visitors.size, 'offshore visitors,', returns.size, 'returned')
}
