// Regression coverage for adjustable live dives and isolated feeding trials.
import assert from 'node:assert/strict'
import { scenes, species, prey } from '../src/data.js'
import { drawIn } from '../src/ecology/suction.js'
import { vec } from '../src/geometry.js'
import { Habitat } from '../src/ecology/habitat.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { seabed } from '../src/terrain.js'
import { MIN_POPULATION, MAX_POPULATION, LIMIT } from '../src/ecology/range.js'
import { Recording, HISTORY_SECONDS } from '../src/ecology/recording.js'
import { ObservationHistory, observationCsv } from '../src/ecology/export.js'
import { shellExperiment } from '../src/ecology/experiment.js'
import { resolveMeals } from '../src/ecology/contacts.js'
import { MAX_PARTICLES } from '../src/ecology/food.js'
import { trunkOverlap, clearanceFloor } from '../src/ecology/bodies.js'
import { recentMeals } from '../src/ecology/meal-events.js'
import {
  ago,
  descriptors,
  escapeCauses,
  eventContext,
  liveAction,
  outcome,
} from '../src/observation/captions.js'
import { bowWave } from '../src/ecology/antennules.js'
import { sensitivity, propagate } from '../src/ecology/pulse.js'
import { searchesForCarrion, swallowAmphipod } from '../src/ecology/benthic.js'
import { followOdor } from '../src/ecology/odor.js'
import { withdraw } from '../src/ecology/sessile.js'
import { updateMouth } from '../src/ecology/encounters.js'

function dive(slug, n = 56) {
  const zone = scenes.find((z) => z.slug === slug)
  return Ecosystem.live(zone, undefined, { population: n })
}

{
  // Replays group frequent bites. The CSV still needs every bite, including
  // ones paired with a contest or a lifted particle in the same tick.
  const w = dive('vents')
  const eater = w.animals.find((a) => a.id === 'isopod')
  const rival = w.animals.find((a) => a.id === 'kiwa')
  const history = (w.observations = new ObservationHistory())
  const forage = () => history.rows(w.time, descriptors, 'forage')
  w.time = 1
  w.emit('collect', eater, null, { kind: 'snow', particle: 41 })
  w.time = 2
  w.emit('collect', eater, null, { kind: 'snow', particle: 42 })
  w.emit('compete', eater, rival, { kind: 'snow', particle: 42 })
  w.emit('startle', rival, null)
  assert.equal(w.events.filter((e) => e.type === 'collect').length, 1)
  assert.equal(history.rows(w.time, descriptors, 'all').length, 4)
  assert.deepEqual(
    forage().map((e) => [e.type, e.particle]),
    [
      ['collect', 41],
      ['collect', 42],
      ['compete', 42],
    ]
  )
  const csv = observationCsv(w, forage(), descriptors, escapeCauses)
  eater.generation++
  eater.satiety = 0
  assert.equal(observationCsv(w, forage(), descriptors, escapeCauses), csv)
  assert.equal(csv.split('\r\n').filter((row) => row.endsWith('"42"')).length, 2)
  w.time = HISTORY_SECONDS + 1.5
  assert.deepEqual(
    forage().map((e) => e.particle),
    [42, 42]
  )
  w.time++
  assert.equal(forage().length, 0)
  assert.equal(new ObservationHistory().rows(0, descriptors, 'all').length, 0)
}

{
  const hunter = { id: 'anomalocaris', respawn: 0, mode: '추적 중' }
  const target = { id: 'marrella', respawn: 0, mode: '도피 중', danger: hunter }
  hunter.hunting = target
  assert.equal(liveAction(hunter), '마렐라를 추적 중')
  assert.equal(liveAction(target), '아노말로카리스에게서 도피 중')
  target.respawn = 2
  assert.equal(liveAction(hunter), '추적 중')
  assert.equal(ago(10, 9.6), '방금')
  assert.equal(ago(20, 9.6), '10초 전')
  for (const reason of Object.keys(escapeCauses)) {
    const escape = { type: 'escape', reason }
    assert(eventContext(escape, []), reason)
    assert.equal(outcome(escape, []), escapeCauses[reason])
  }
  const meal = { type: 'scavenge', time: 6, pursuit: 2, a: { id: 'trilobite' } }
  const other = { type: 'capture', time: 4.1, pursuit: 1, a: hunter }
  assert.equal(eventContext(meal, [other]), undefined)
  const same = { ...other, time: 3.5, pursuit: 2 }
  assert.match(eventContext(meal, [other, same]), /2\.5초/)
  assert.match(outcome(meal, [other, same]), /2\.5초/)
}

assert(!prey.anomalocaris.includes('trilobite'))
assert(!prey.viper.includes('shrimp'))
assert(!prey.grenadier.includes('kingcrab'))
assert.deepEqual(prey.helicoprion, ['stenoconites'])
assert.deepEqual(species.pompeii.foods, ['microbes'])
assert.deepEqual(species.barreleye.foods, ['jelly'])

for (const count of [MIN_POPULATION - 1, MAX_POPULATION + 1, NaN, 40.5])
  assert.throws(() => dive('cambrian', count), RangeError)
for (const zone of scenes) {
  const habitat = new Habitat(zone)
  if (!zone.pelagic) {
    const bed = seabed({}, zone.index, habitat)
    bed.geometry.dispose()
    bed.material.dispose()
  }
  const normal = vec()
  const baseline = new Ecosystem(zone, new Habitat(zone, habitat))
  assert.equal(baseline.routes.length, 0)
  for (let count = MIN_POPULATION; count <= MAX_POPULATION; count++) {
    const w = Ecosystem.live(zone, new Habitat(zone, habitat), { population: count })
    assert.equal(w.sites.length, 4)
    const migrants = w.animals.filter((a) => a.route)
    assert(migrants.length >= 3 && migrants.length < count, zone.slug + ' ' + count)
    assert(migrants.every((a) => !a.anchored && !a.low && !a.hero && !a.profile.passive))
    for (const route of w.routes) {
      assert.equal(route.members, migrants.filter((a) => a.route === route).length)
    }
    assert(migrants.every((a) => w.routes.includes(a.route)))
    assert.equal(w.count, count, zone.slug)
    assert.deepEqual(new Set(w.animals.map((a) => a.id)), new Set(zone.list))
    for (const [i, a] of w.animals.entries()) {
      assert.equal(a.slot, i)
      if (a.originalSlot != null) {
        const original = baseline.animals[a.originalSlot]
        assert.equal(original.id, a.id)
        assert.equal(original.length, a.length)
      }
    }
    if (count !== MAX_POPULATION) continue
    for (const site of w.sites) assert(w.animals.some((a) => a.site === site))
    for (const a of w.animals.filter((a) => a.site)) {
      const id = zone.slug + ' ' + a.id + ' #' + a.slot
      assert(Math.max(Math.abs(a.p.x), Math.abs(a.p.z)) <= LIMIT, id)
      assert(a.low || a.p.y >= clearanceFloor(habitat, a) - 1e-3, id)
      assert(!w.animals.some((b) => b !== a && trunkOverlap(a, b, normal) > 1e-6), id + ' initial overlap')
      assert(
        !habitat.rocks.some(
          (r) => a.p.y - a.radius < r.top && Math.hypot(a.p.x - r.x, a.p.z - r.z) < r.r + a.radius
        ),
        id + ' in rock'
      )
    }
    for (let t = 0; t < 15; t++) w.tick()
    assert(w.animals.every((a) => a.p.toArray().every(Number.isFinite)))
  }
}
console.log('All integer population targets, original slots, four outer sites and collision checks passed')

{
  const world = dive('cambrian', 12)
  const recording = new Recording(world)
  const before = JSON.stringify(world.animals.map((a) => [a.p, a.satiety, a.meals, a.generation]))
  const slip = shellExperiment(recording, 'slip')
  const crush = shellExperiment(recording, 'crush')
  const contact = (r, k) => r.world.events.find((e) => e.type === k)
  const a = contact(slip, 'slip'),
    b = contact(crush, 'capture')
  assert(a && b)
  assert.equal(a.time, b.time)
  assert.equal(a.b.id, 'trilobite')
  assert.equal(slip.world.catches, 0)
  assert.equal(slip.world.stats.escapes, 1)
  assert(!contact(slip, 'fracture'))
  assert.equal(a.b.respawn, 0)
  assert.equal(crush.world.catches, 1)
  const hits = crush.world.events.filter((e) => e.type === 'fracture').reverse()
  assert.equal(hits.length, 3)
  let last = 0
  for (const hit of hits) {
    assert.equal(hit.kind, 'shell')
    assert.equal(hit.pursuit, b.pursuit)
    const sample = crush.read(hit.time + STEP)
    const fraction = sample.animals[b.b.slot].fracture
    assert(fraction > last)
    last = fraction
    assert(sample.animals[b.a.slot].chew > 0)
  }
  assert.equal(world.catches, 0)
  assert.equal(world.time, 0)
  assert.equal(before, JSON.stringify(world.animals.map((a) => [a.p, a.satiety, a.meals, a.generation])))
  assert.equal(shellExperiment(new Recording(dive('vents'))), null)
  assert.throws(() => shellExperiment(recording, 'unrecognized'), RangeError)
  console.log('Paired shell trials, same contact, distinct outcomes and three timed fractures passed')
}

{
  const w = dive('vents')
  const tube = w.field.colonies[0],
    a = tube.owner
  a.grip = 1
  a.satiety = 0.32
  w.field.productivity = 0
  tube.delay = 0.01
  w.field.step(STEP)
  assert.equal(tube.meal, null)
  w.field.productivity = 1
  w.field.step(STEP)
  const clump = tube.meal
  assert(clump && !clump.gone)
  withdraw(w, a)
  resolveMeals(w)
  assert(!clump.gone)
  a.hold = a.grip = 0
  updateMouth(a)
  const f = w.field.add(a.mouth.clone(), 'snow', 'offer')
  resolveMeals(w)
  assert(clump.gone && !f.gone)
  assert.equal(a.meals, 1)
  assert(w.events.some((e) => e.type === 'scrape' && e.particle === clump.serial))
  w.field.step(STEP)
  assert(!tube.meal && tube.delay > 0)
  for (let i = 0; i < MAX_PARTICLES + 1; i++) w.field.add(a.mouth.clone(), 'snow', 'ambient')
  assert.equal(w.field.food.length, MAX_PARTICLES)
}

{
  const w = dive('midnight')
  const v = w.animals.find((a) => a.id === 'vampire')
  // Allow the wave to reach the moving arms and the pulse to cool down.
  const excite = (distance) => {
    assert(w.pulse(v.p.clone().addScaledVector(v.axis, distance * v.length)))
    for (let i = 0; i < 39; i++) w.tick()
  }
  excite(0.56)
  assert(v.flash > 0 && w.events.some((e) => e.origin === 'armTips'))
  assert(!w.events.some((e) => e.origin === 'mucus'))
  excite(0)
  const spray = w.events.find((e) => e.origin === 'mucus')
  assert.equal(spray.spray.length, 8)
  assert(spray.spray.every((s) => s.p.toArray().every(Number.isFinite)))
  excite(0)
  assert.equal(w.events.filter((e) => e.origin === 'mucus').length, 1)
}

{
  const w = dive('midnight')
  const a = w.animals.find((a) => a.id === 'angler')
  assert(w.pulse(a.p))
  assert(!w.pulse(a.p))
  w.time += STEP
  propagate(w)
  assert(a.display > 0 && w.events.some((e) => e.type === 'display' && e.a === a))
  const b = w.animals.find((a) => a.id === 'lantern')
  a.grip = -0.432
  a.strike = 0.515
  a.mouth.set(0, 0, 0)
  a.axis.set(1, 0, 0)
  const near = w.field.add(a.mouth.clone().addScaledVector(a.axis, a.length * 0.16), 'snow', 'ambient')
  const behind = w.field.add(a.mouth.clone().addScaledVector(a.axis, -a.length * 0.12), 'snow', 'ambient')
  drawIn(w, a, STEP)
  assert(near.p.equals(near.before), 'display must never draw in food')
  a.display = 0
  drawIn(w, a, STEP)
  assert(near.p.x < near.before.x && behind.p.equals(behind.before))
  b.pulseMemory = 0
  assert.equal(sensitivity(b, 1), 1)
  assert(sensitivity(b, 2) < 0.8)
  assert(sensitivity(b, 160) > 0.98)
}

{
  const w = dive('edge')
  w.field.patch(vec(0, 0, 0), 'plankton', 12)
  const cells = w.field.food.filter((f) => f.kind === 'phyto')
  assert.equal(cells.length, 4)
  assert(!species.lantern.foods.includes('phyto'))
  assert(!species.aegirocassis.foods.includes('phyto'))
  const krill = w.animals.find((a) => a.id === 'krill')
  krill.mouth.set(0, 0, 0)
  krill.satiety = 0
  w.field.food.length = 0
  const zoo = w.field.add(vec(0.21, 0, 0), 'plankton', 'ambient')
  const cell = w.field.add(vec(0.28, 0, 0), 'phyto', 'ambient')
  assert.equal(w.field.select(krill, false), cell)
  cell.gone = true
  assert.equal(w.field.select(krill, false), zoo)
  const a = w.animals.find((a) => a.id === 'copepod')
  assert(a.profile.foods.includes('phyto'))
  const hunter = w.animals.find((a) => a.id === 'oarfish')
  w.animals = [a, hunter]
  w.habitat.flow = (p, out) => out.setScalar(0)
  hunter.mouth.set(0, 0, 0)
  hunter.axis.set(1, 0, 0)
  hunter.vel.set(0.19, 0, 0)
  a.p.set(-0.28, 0, 0)
  assert(!bowWave(w, a))
  a.p.set(0.28, 0, 0)
  assert(bowWave(w, a))
  assert(a.alarmDirection.x > 0.95)
}
{
  const w = dive('fall')
  const fish = w.animals.filter((a) => a.id === 'grenadier').sort((a, b) => a.length - b.length)
  const small = fish[0],
    big = fish.at(-1)
  w.field.food = []
  w.habitat.flow = (p, out) => out.set(0.3, 0, 0)
  big.mouth.set(1, 0, 0)
  small.mouth.copy(big.mouth)
  for (const a of [small, big]) a.satiety = 0.27
  const carrion = w.field.add(vec(0, 0, 0), 'remains', 'ambient')
  assert(!searchesForCarrion(w, small))
  assert(searchesForCarrion(w, big))
  big.mouth.x = 5
  assert.equal(w.field.select(big), null)
  w.odor.drift(w, 0.1)
  w.odor.detect(w, big)
  assert(!big.odor)
  w.time = 15
  w.odor.drift(w, 15)
  w.odor.detect(w, big)
  assert(big.odor && big.odor.dir.x < 0)
  carrion.gone = true
  w.time += 0.5
  assert(followOdor(w, big) > 0)
  assert(Math.abs(big.p.z - big.goal.z) > 0.03)
  w.time += 24
  w.odor.drift(w, 24)
  w.odor.detect(w, big)
  assert.equal(w.odor.samples.length, 0)
  assert(!big.odor)
}
{
  const w = dive('hadal')
  const a = w.animals.find((a) => a.id === 'snailfish')
  const b = w.animals.find((a) => a.id === 'hirondellea')
  a.satiety = 0.15
  for (let i = 0; i < 3; i++) {
    swallowAmphipod(w, a, b)
    assert.equal(a.suctions, i + 1)
    assert(i === 2 ? a.cooldown > 12 : a.cooldown < 8)
    w.time += a.cooldown
  }
  swallowAmphipod(w, a, b)
  assert.equal(a.suctions, 1)
  const recording = {
    world: {
      events: [
        { type: 'collect', a, b, particle: 3 },
        { type: 'glean', a, b, particle: 3 },
        { type: 'collect', a, particle: 2 },
      ],
    },
    available: () => true,
    latest: 50,
  }
  recording.world.events.forEach((e) => (e.time = 42))
  assert.equal(recentMeals(recording, 5).length, 2)
  assert.equal(recentMeals(recording, 5, b.id).length, 1)
}
console.log(
  'Vents, scent tracking, suction bouts, disturbance recovery, prey detection and meal deduplication passed'
)
