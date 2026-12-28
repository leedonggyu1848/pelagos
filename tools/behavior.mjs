import { displace, drawMouthWater, mouthWater } from '../src/feeding/water.js'
import { disturb } from '../src/ecology/wakes.js'
import { beginMeal } from '../src/ecology/handling.js'
import { mealForces, resistance } from '../src/feeding/load.js'
import { afterMiss, approachSpeed, prepareLunge } from '../src/feeding/pursuit.js'
import { startChase, resolveHunts } from '../src/ecology/encounters.js'
import { Object3D } from 'three'
import { vec } from '../src/geometry.js'
import { localMouth } from '../src/ecology/anatomy.js'
import { mouthImpact } from '../src/ecology/contacts.js'
import { intakePose } from '../src/ecology/intake.js'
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
      assert(p.feeding.pattern.span > 0 && p.feeding.pattern.pilotSpan > 0, id)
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
    { approach: 'missing' },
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

test('Mouth sweeps keep fast front contacts, reject cheeks and follow the heading and gape', () => {
  const a = { lastMouth: vec(), mouth: vec(), axis: vec(1, 0, 0), lastAxis: vec(1, 0, 0), grip: 0 }
  assert.equal(mouthImpact(a, vec(-0.65, 0, 0), null, 1), Infinity)
  assert.equal(mouthImpact(a, vec(0.2, 0, 0.82), null, 1), Infinity)
  assert(mouthImpact(a, vec(0.95, 0, 0), null, 1) <= 0)
  assert(Math.abs(mouthImpact(a, vec(-2, 0, 0), vec(2, 0, 0), 1) - 0.25) < 1e-8)
  a.axis.set(0, 1, 0)
  assert(mouthImpact(a, vec(0, 0.95, 0), null, 1) < 1)
  a.lastAxis.copy(a.axis)
  assert.equal(mouthImpact(a, vec(0.95, 0, 0), null, 1), Infinity)
  const width = () => profiles.shark.feeding.organ.aperture(a, { radius: 0.05 }, 1)
  assert.equal(mouthImpact(a, vec(0.81, 0.29, 0), null, 1, width()), Infinity)
  a.grip = -0.48
  assert(mouthImpact(a, vec(0.81, 0.29, 0), null, 1, width()) <= 0)
})

test('An intake starts with water momentum and ends at the moving lip, even when turning', () => {
  const w = new Ecosystem(scenes[0])
  const a = w.animals.find((x) => x.id === 'pikaia')
  a.mesh = new Object3D()
  a.mesh.position.copy(a.p)
  const f = w.field.add(a.mouth.clone(), 'plankton', 'offer')
  f.before.copy(f.p).z -= a.length * 0.02
  w.field.consume(a, f)
  const e = w.effects.find((x) => x.type === 'intake')
  const p = vec()
  const at = (u) => intakePose(w, e, e.time + u * e.span, 1, p)
  assert.equal(at(0), f.size)
  assert(p.distanceTo(f.p) < 1e-7)
  a.mesh.rotation.y = -0.52
  a.mesh.position.z += a.length * 0.09
  at(0.03)
  assert(p.z > f.p.z && p.distanceTo(f.p) < a.length * 0.015)
  at(0.7)
  const lip = localMouth(a, vec())
    .multiplyScalar(a.length)
    .applyQuaternion(a.mesh.quaternion)
    .add(a.mesh.position)
  assert(p.distanceTo(lip) < a.length * 0.052)
  assert.equal(at(1), 0)
})

test('Anticipation, retry geometry and a glancing escape obey the contact and nutrition gates', () => {
  const w = new Ecosystem(scenes[0])
  w.lab = true
  const a = w.animals[0],
    b = w.animals.find((x) => x.id === 'marrella')
  a.p.set(0, 0, 0)
  a.axis.set(1, 0, 0)
  a.lastAxis.copy(a.axis)
  a.mouth.set(1.2, 0, 0)
  a.lastMouth.copy(a.mouth)
  a.endurance = 1
  b.p.copy(a.mouth).x += 0.19
  startChase(w, a, b)
  for (let i = 0; i < 4; i++) prepareLunge(w, a, 1 / 30)
  settleBehavior(w, a)
  assert.equal(a.behavior.state, 'brace')
  assert(approachSpeed(w, a, 1) < 1)
  a.attempt = 1
  for (const [x, kind] of [
    [-1, 'arc'],
    [2, 'lead'],
    [0.1, 'brake'],
  ]) {
    b.p.copy(a.mouth).x += x
    afterMiss(w, a)
    assert.equal(a.retry.kind, kind)
    assert.equal(w.events[0].pursuit, a.pursuitId)
    const speed = approachSpeed(w, a, 1)
    if (kind === 'arc') assert.notEqual(a.goal.z, b.p.z)
    if (kind === 'lead') assert(speed > 1)
    if (kind === 'brake') assert(speed < 1)
  }
  strike(w, a, b, 0.61, 1.57)
  assert(!a.retry)
  afterMiss(w, a)
  assert.equal(a.retry.kind, 'end')
  const before = a.satiety
  b.p.copy(a.mouth).z += a.profile.feeding.organ.reach(a, b) * 0.85
  b.lastPosition.copy(b.p)
  b.panic = b.endurance = 1
  b.vel.set(0, 0, b.profile.burst)
  resolveHunts(w)
  assert.equal(w.events[0].type, 'slip')
  assert.equal(w.catches, 0)
  assert.equal(a.satiety, before)
  assert(!a.hunting && !a.handling && !b.respawn && a.release > 0)
})

test('A large catch transfers more momentum and its free tail stops before the final swallow', () => {
  const w = new Ecosystem(scenes.find((s) => s.slug === 'devonian'))
  w.lab = true
  const a = w.animals.find((x) => x.id === 'shark'),
    b = w.animals.find((x) => x.id === 'conodont')
  const film = new Recording(w)
  const take = (scale) => {
    a.vel.set(2, 0, 0)
    b.vel.set(-1, 0, 0.6)
    b.length = a.length * scale
    b.radius = a.radius * scale
    b.p.copy(a.mouth)
    beginMeal(w, a, b, 12)
    return a.vel.x
  }
  const light = take(0.1),
    heavy = take(0.7)
  assert(heavy < light && heavy > 0 && a.vel.z > 0)
  const h = a.handling
  assert(Math.abs(resistance(h, 0.04)) > 0.09)
  assert.equal(resistance(h, 0.87), 0)
  const samples = []
  for (let i = 1; i <= 30; i++) {
    w.time = ++w.ticks / 30
    b.swallow = Math.max(0, h.profile.span - w.time)
    mealForces(w, a, 1 / 30)
    film.write()
    samples.push([a.recoil, a.gullet, a.bolus])
  }
  const peak = (i) => samples.findIndex((row) => row[i] === Math.max(...samples.map((x) => x[i])))
  assert(peak(1) < peak(2))
  for (const tick of [5, 22, 3, 5]) {
    const v = film.read(tick / 30).animals[a.slot]
    for (const [index, key] of ['recoil', 'gullet', 'bolus'].entries())
      assert(Math.abs(v[key] - samples[tick - 1][index]) < 1 / 65534)
  }
  b.anchored = true
  take(0.38)
  assert.equal(resistance(a.handling, 0.04), 0)
})

test('A mouth pulse moves water, settled food and bystanders without moving its owner or duplicating resources', () => {
  const w = new Ecosystem(scenes[0])
  w.lab = true
  const a = w.animals[0]
  const p = vec(0, w.habitat.height(0, 0) + 0.11, 0)
  const e = w.emit('capture', a, null, { p })
  const m = e.water
  assert(m && !m.pull && m.bed != null)
  const near = p.clone().addScaledVector(m.axis, 0.3 * m.radius)
  const away = disturb([m], 0.2, near, vec())
  assert(away.dot(m.axis) > 0)
  assert.equal(disturb([m], 0.2, near, vec(), a).lengthSq(), 0)
  assert.equal(disturb([m], 0.2, vec(32, 0, 0), vec()).lengthSq(), 0)
  assert.equal(disturb([m], m.span + 0.01, near, vec()).lengthSq(), 0)
  const b = w.animals.find((x) => x.id === 'marrella')
  b.p.copy(p).x += 0.21
  const f = w.field.add(p.clone(), 'snow', 'ambient')
  f.settled = true
  const count = w.field.food.length,
    nutrition = f.nutrition
  displace(w, m)
  assert(!f.settled && f.lift > 0)
  assert.equal(w.field.food.length, count)
  assert.equal(f.nutrition, nutrition)
  assert(b.warning > 0)
  const dots = []
  const draw = () => {
    dots.length = 0
    drawMouthWater(m, 0.32, w.habitat, { put: (...row) => dots.push(row) })
    return dots.slice()
  }
  const first = draw()
  assert(first.length > 20 && first.flat().every(Number.isFinite))
  a.p.addScalar(3)
  a.axis.negate()
  assert.deepEqual(first, draw())
  const angler = new Ecosystem(scenes.find((z) => z.slug === 'midnight')).animals.find(
    (x) => x.id === 'angler'
  )
  const pull = mouthWater(w, { a: angler, p: vec(), type: 'strike', time: 0 })
  const point = vec().addScaledVector(pull.axis, pull.radius * 0.4)
  assert(disturb([pull], 0.13, point, vec()).dot(pull.axis) < 0)
  assert.equal(disturb([pull], 0.13, point.negate(), vec()).lengthSq(), 0)
})
