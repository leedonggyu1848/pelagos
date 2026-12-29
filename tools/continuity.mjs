// Ten simulated minutes per independent environment by default, with the same
// collision field, fixed tick, recording ring and animal counts as the app.
import { strict as assert } from 'node:assert'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { MAX_PARTICLES } from '../src/ecology/food.js'
import { DEFAULT_POPULATION } from '../src/ecology/range.js'
import { Recording } from '../src/ecology/recording.js'
import { scenes, prey } from '../src/data.js'
import { Habitat } from '../src/ecology/habitat.js'
import { seabed } from '../src/terrain.js'
const span = Number(process.argv[2] || 600)
const target = Number(process.argv[3] || DEFAULT_POPULATION)
const offshore = Number(process.env.RESIDENTS ?? 0)
const activity = {}
const totals = { seconds: 0, captures: 0, escapes: 0, meals: 0, chains: 0, reunions: 0, contests: 0 }
const slug = process.env.CONTINUITY_ZONE
const zones = slug ? scenes.filter((zone) => zone.slug === slug) : scenes
assert(zones.length, 'Unknown habitat: ' + slug)
for (const zone of zones) {
  const h = new Habitat(zone)
  if (!h.pelagic) {
    const m = seabed({}, zone.index, h)
    m.geometry.dispose()
    m.material.dispose()
  }
  const w = Ecosystem.live(zone, h, { population: target, offshore })
  const film = new Recording(w)
  const n = w.count
  assert.equal(n, target + offshore)
  let min = n,
    chains = 0,
    contests = 0
  const hunters = new Map(),
    caught = new Map(),
    consumed = new Set()
  w.onEvent = (e) => {
    activity[e.type] = (activity[e.type] || 0) + 1
    if (e.type === 'chase') hunters.set(e.pursuit, e.first)
    if (e.type === 'capture') {
      assert(prey[e.a.id].includes(e.b.id))
      assert(!caught.has(e.pursuit))
      assert.equal(e.first, hunters.get(e.pursuit))
      caught.set(e.pursuit, e.time)
    }
    if (e.type === 'compete') contests++
    if (e.type === 'scavenge' && e.pursuit) {
      assert(caught.has(e.pursuit) && caught.get(e.pursuit) <= w.time)
      assert(!consumed.has(e.particle))
      consumed.add(e.particle)
      chains++
    }
    if (e.type === 'rejoin') {
      assert(e.a.p.distanceTo(e.b.p) < 1.13 && e.a.id === e.b.id)
      assert(!e.b.panic && !e.a.panic)
    }
  }
  for (let i = 0; i < Math.round(span / STEP); i++) {
    w.tick()
    film.write()
    if (i % 30) continue
    const live = w.count
    min = Math.min(min, live)
    assert.equal(live, n - w.catches + w.stats.arrivals)
    assert(w.events.length <= 384 && w.history.length <= 121 && w.field.food.length <= MAX_PARTICLES)
    assert(w.social.pairs.size <= n / 2)
    for (const p of w.social.pairs) {
      assert.equal(p.lead.generation, p.one)
      assert.equal(p.mate.generation, p.two)
      assert.equal(p.lead.routine?.pair, p)
      assert.equal(p.mate.routine?.pair, p)
    }
    for (const a of w.animals) {
      assert(
        Number.isFinite(
          a.p.lengthSq() +
            a.mouth.lengthSq() +
            a.grip +
            a.chew +
            a.portion +
            a.fracture +
            a.vel.lengthSq() +
            a.endurance +
            a.strain +
            a.still +
            a.preen +
            a.flourish +
            a.life.ready +
            a.satiety
        )
      )
      assert(a.endurance >= 0 && a.endurance <= 1 && a.satiety >= 0 && a.satiety <= 1)
      assert(a.life.fatigue >= 0 && a.life.fatigue <= 1)
      assert(a.life.ready >= 0 && a.life.ready <= 1.25)
      if (a.routine?.pair) assert(w.social.pairs.has(a.routine.pair))
    }
    if (w.time > 100) {
      const f = film.read(film.latest - 61.23)
      assert(f.animals.every((a) => Number.isFinite(a.grip + a.p.x + a.heartbeat + a.flourish + a.still)))
    }
  }
  assert.equal(caught.size, w.catches)
  assert(min > n * 0.55)
  const result = {
    seconds: w.time,
    captures: w.catches,
    escapes: w.stats.escapes,
    meals: w.eaten,
    chains,
    reunions: w.stats.reunions,
    contests,
  }
  for (const key of Object.keys(totals)) totals[key] += result[key]
  console.log(zone.name, JSON.stringify({ ...result, min }))
}
console.log('aggregate', JSON.stringify(totals))
console.log('activity', JSON.stringify(activity))
