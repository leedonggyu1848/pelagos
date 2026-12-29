import assert from 'node:assert/strict'
import test from 'node:test'
import { scenes, prey } from '../src/data.js'
import { vec } from '../src/geometry.js'
import { seabed } from '../src/terrain.js'
import { Habitat } from '../src/ecology/habitat.js'
import { trunkOverlap } from '../src/ecology/bodies.js'
import { MAX_PARTICLES } from '../src/ecology/food.js'
import { isMeal } from '../src/ecology/meal-events.js'
import { INNER_LIMIT, LIMIT, OFFSHORE_COUNTS, groundCounts } from '../src/ecology/range.js'
import { Recording } from '../src/ecology/recording.js'
import { nearPairs } from '../src/ecology/steering.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'

const reach = ({ x, z }) => Math.max(Math.abs(x), Math.abs(z))

function terrain(zone) {
  const h = new Habitat(zone)
  if (!h.pelagic) {
    const mesh = seabed({}, zone.index, h)
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  return h
}

test('residents are opt-in and separate from the live population slider and guide', () => {
  const zone = scenes[0]
  assert.equal(Ecosystem.live(zone).count, 56)
  assert.equal(new Ecosystem(zone).offshore, 0)
  for (const offshore of [null, '16', -16, 1, 32.5, 64, NaN])
    assert.throws(() => Ecosystem.live(zone, undefined, { offshore }), RangeError)
  assert.throws(() => Ecosystem.live(zone, undefined, { population: 97, offshore: 48 }), RangeError)
  assert.throws(() => new Ecosystem(zone, undefined, 1, undefined, { offshore: 16 }), RangeError)
  assert.throws(() => new Ecosystem(zone, undefined, 1, 56, { offshore: 16, lab: true }), RangeError)
})

test('every offshore ground gains native animals without taking away inshore slots or scouts', () => {
  const normal = vec()
  assert.deepEqual(OFFSHORE_COUNTS, [0, 16, 32, 48])
  for (const zone of scenes) {
    const h = terrain(zone)
    for (const population of [12, 56, 96]) {
      const start = Ecosystem.live(zone, new Habitat(zone, h), { population })
      assert(start.animals.every((a) => !a.station))
      for (const offshore of OFFSHORE_COUNTS.slice(1)) {
        const w = Ecosystem.live(zone, new Habitat(zone, h), { population, offshore })
        assert.equal(w.count, population + offshore)
        assert.equal(w.history[0].alive, w.count)
        for (const a of start.animals) {
          const b = w.animals[a.slot]
          assert.equal(b.id, a.id)
          assert.equal(b.originalSlot, a.originalSlot)
          assert(b.p.equals(a.p))
          assert.equal(b.route?.site, a.route?.site)
          assert(!b.station)
        }
        const residents = w.animals.slice(population)
        assert.deepEqual(
          groundCounts(w.sites, w.animals, true),
          w.sites.map(() => offshore / w.sites.length)
        )
        for (const site of w.sites)
          assert.equal(residents.filter((a) => a.station === site.outer).length, offshore / w.sites.length)
        for (const a of residents) {
          const { p, station, radius } = a
          assert.equal(w.animals[a.slot], a)
          assert(zone.list.includes(a.id) && !a.anchored && !a.route && a.originalSlot == null)
          assert(reach(p) > INNER_LIMIT && reach(p) < LIMIT)
          assert(Math.hypot(p.x - station.x, p.z - station.z) < 4)
          if (prey[a.id]) assert(residents.some((b) => b.station === station && prey[a.id].includes(b.id)))
          for (const r of h.nearRocks(p.x, p.z, radius))
            assert(p.y - radius >= r.top || Math.hypot(r.x - p.x, r.z - p.z) >= r.r + radius)
          for (const b of w.animals) if (a !== b) assert(trunkOverlap(a, b, normal) < 0.001)
        }
      }
    }
  }
})

test('neighborhoods match the ordered full scan across boundaries, absences and arrivals', () => {
  const w = Ecosystem.live(scenes[0], undefined, { population: 96, offshore: 48 })
  const [head, next] = w.animals
  // Include a large hunter crossing a boundary and a schooling pair
  // right on a cell boundary. Move the same bodies across the whole grid.
  const [one, two] = w.animals.filter((a) => a.station && a.shoal)
  assert(one && two && one.id === two.id)
  for (const z of [-LIMIT, -31, 4, LIMIT]) {
    head.p.set(4.01, 0, z)
    next.p.set(1.3, 0.1, z)
    one.p.set(4 - 2.8, 0, z)
    two.p.set(4, 0, z)
    one.respawn = z === 4 ? 1 : 0
    nearPairs(w.animals, w.nearby, w.neighborCells)
    for (const a of w.animals) {
      const expected = w.animals.filter((b) => {
        if (a === b || a.respawn > 0 || b.respawn > 0) return false
        const d2 = a.p.distanceToSquared(b.p)
        return d2 <= (0.52 * (a.length + b.length) + 0.46) ** 2 || (a.shoal && a.id === b.id && d2 <= 7.84)
      })
      assert.deepEqual(
        w.nearby[a.slot].map((b) => b.slot),
        expected.map((b) => b.slot)
      )
    }
  }
})

test('a deferred offshore bloom waits for both particle space and natural food production', () => {
  const zone = scenes.find((z) => z.slug === 'edge')
  const w = Ecosystem.live(zone, undefined, { offshore: 32 })
  const f = w.field
  f.patch(w.animals[0].p, 'plankton', MAX_PARTICLES - f.food.length - 40, 'ambient')
  f.nextResident = 0
  f.step(STEP)
  assert.equal(f.residentIndex, 0)
  f.productivity = 0
  f.food.pop()
  f.step(STEP)
  assert.equal(f.residentIndex, 0)
  f.productivity = 1
  f.step(STEP)
  assert.equal(f.residentIndex, 1)
  assert.equal(f.bloomIndex, 0)
  assert(f.food.some(({ origin, p }) => origin === 'bloom' && reach(p) > INNER_LIMIT))
})

test('residents feed, hunt, move, appear in replays and return to their own ground', () => {
  const zone = scenes.find((z) => z.slug === 'cambrian')
  const w = Ecosystem.live(zone, terrain(zone), { population: 96, offshore: 48 })
  const recording = new Recording(w)
  const group = w.animals.slice(96)
  const actor = group.at(-1)
  const initial = actor.p.clone()
  const site = actor.station
  let meals = 0,
    hunts = 0
  w.onEvent = (event) => {
    if (!event.a?.station) return
    if (event.type === 'chase') hunts++
    if (isMeal(event) && event.type !== 'capture') meals++
  }
  w.field.productivity = 0
  for (let i = 0; i < 36 / STEP; i++) {
    if (i === 60) {
      assert.equal(w.field.residentIndex, 0)
      w.field.productivity = 1
    }
    w.tick()
    recording.write()
    assert(w.field.food.length <= MAX_PARTICLES)
  }
  assert(w.field.residentIndex >= w.sites.length)
  assert(hunts > 0 && meals > 0)
  assert(group.filter((a) => a.respawn <= 0 && reach(a.p) > INNER_LIMIT).length >= 36)
  assert(actor.p.distanceTo(initial) > 0.1)
  assert(recording.read(0).animals[actor.slot].p.distanceTo(initial) < 1e-5)
  assert(recording.read(w.time).animals[actor.slot].p.distanceTo(actor.p) < 1e-5)
  const generation = actor.generation
  actor.respawn = STEP / 2
  const count = w.count
  w.tick()
  assert.equal(w.count, count + 1)
  assert.equal(actor.generation, generation + 1)
  assert.equal(actor.station, site)
  assert(Math.hypot(site.x - actor.p.x, site.z - actor.p.z) < 4)
})
