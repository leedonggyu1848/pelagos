import { intent, settleBehavior, strike } from '../src/behavior/controller.js'
import { observation } from '../src/behavior/events.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { species, scenes } from '../src/data.js'
import { profiles, resources, tactics } from '../src/ecology/traits.js'
import { feedingProfile } from '../src/feeding/profile.js'
import { Ecosystem } from '../src/ecology/world.js'
import { Recording } from '../src/ecology/recording.js'
import { mealPhase } from '../src/feeding/timeline.js'
import { processing } from '../src/feeding/processing.js'

test('Each capability has a usable rig, prey, resource, and replay channel', () => {
  const seen = new Set()
  for (const zone of scenes) {
    const w = new Ecosystem(zone)
    const track = new Recording(w)
    for (const a of w.animals) {
      const { id, profile: p } = a
      if (seen.has(id)) continue
      seen.add(id)
      assert(tactics[p.strategy], id)
      assert(
        p.foods.every((k) => resources[k]),
        id
      )
      assert(
        (species[id].prey ?? []).every((k) => species[k]),
        id
      )
      assert(Number.isFinite(a.mouth.lengthSq()) && p.senses.sight > 0, id)
      assert(p.feeding.organ.reach(a, a) > 0, id)
      const fields = track.tracks[a.slot].names
      if (p.feeding.transfer === 'ventral') assert(fields.includes('chew'), id)
      if (p.strategy === 'pincer') assert(a.pincers.length === 2 && fields.includes('clawFold'), id)
      if (p.strategy === 'chain') assert(a.sieve.ports.length, id)
      if (p.strategy === 'veil') assert(a.arms.length, id)
      if (p.strategy === 'collector') assert(a.strands.parts.length, id)
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(profiles).sort())
})
test('Invalid species definitions fail at registration', () => {
  const check = (feeding) => feedingProfile({ ...species.shark, feeding })
  for (const feeding of [
    { oral: [1, 2, NaN] },
    { capture: 'missing' },
    { process: 'missing' },
    { rig: 'hinge' },
    { transfer: 'wrap' },
    { preference: { wood: 2 } },
  ])
    assert.throws(() => check(feeding), /shark:/)
})

test('One phase drives the jaws, ingestion edge and fragment strikes, including nonsequential seeks', () => {
  for (const profile of Object.values(processing)) {
    const h = { profile, prey: {}, phase: {} }
    let previous = 0
    for (let j = 0; j <= 120; j++) {
      h.prey.swallow = profile.span * (1 - j / 120)
      const sample = mealPhase(h)
      assert.equal(sample, mealPhase(h))
      assert(sample.fraction >= previous && sample.fraction <= 1)
      previous = sample.fraction
    }
    assert.equal(h.phase.hits, profile.strokes)
    assert.equal(h.phase.fraction, profile.strokes ? 1 : 0)
    h.prey.swallow = profile.span
    assert.equal(mealPhase(h).hits, 0)
  }
})

test('Hunt, miss, retry, interruption and generation-safe observation', () => {
  const w = new Ecosystem(scenes[0])
  const a = w.animals[0],
    b = w.animals.find((x) => x.id === 'marrella')
  const track = new Recording(w)
  const history = []
  w.onTransition = (actor, prev, next) => history.push(next)
  a.hunting = b
  a.pursuitId = 2
  settleBehavior(w, a)
  assert.equal(intent(w, a), 'hunt')
  strike(w, a, b, 0.3, 1)
  const event = w.events[0],
    snapshot = observation(w, a, { event, date: 123 })
  assert.equal(snapshot.target, b.id)
  assert.equal(snapshot.individual, '0:1')
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot)), snapshot)
  w.ticks = 1
  w.time = 1 / 30
  settleBehavior(w, a)
  track.write()
  a.strike = 0
  w.ticks++
  w.time = 2 / 30
  settleBehavior(w, a)
  track.write()
  a.warning = 1
  settleBehavior(w, a)
  settleBehavior(w, a)
  assert.deepEqual(history, ['approach', 'strike', 'retry', 'escape'])
  assert.equal(track.read(1 / 30).animals[0].behavior.state, 'strike')
  assert.equal(a.behavior.state, 'escape')
  w.arrive(a)
  assert.equal(observation(w, a, { event }), null)
  assert.equal(a.behavior.changes, 0)
  assert.equal(snapshot.date, 123)
})

test('Gaze acquires a target before rear curvature, then recovers through an S turn and replays', () => {
  const world = new Ecosystem(scenes.find((z) => z.slug === 'devonian'))
  const a = world.animals[0],
    b = world.animals.find((x) => x.id === 'shark')
  a.hunting = b
  a.yaw = 0
  b.p.copy(a.mouth).addScalar(1)
  const film = new Recording(world)
  a.yawRate = 2
  function step() {
    world.time = ++world.ticks / 30
    film.write()
  }
  step()
  assert(a.lookAcross > a.foreTurn && a.foreTurn > a.aftTurn)
  for (let j = 0; j < 11; j++) step()
  const at = a.aftTurn
  assert(at > 0.1 && at < a.foreTurn)
  a.yawRate = -2
  for (let j = 0; j < 3; j++) step()
  assert(a.aftTurn > 0 && a.foreTurn < 0)
  step()
  assert(Math.abs(film.read(12 / 30).animals[0].aftTurn - at) < 0.00001)
  a.generation++
  a.yawRate = 0
  step()
  assert.equal(a.aftTurn, 0)
})
