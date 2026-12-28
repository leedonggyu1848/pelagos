// Assert contact arbitration and the anatomical link between the 3D model
// and the interaction solver independently of camera position and frame rate.
import { strict as assert } from 'node:assert'
import { attend, companionMotion, seekRide, ridingPoint, carry } from '../src/ecology/companions.js'
import { relations, relatedAnimal, sameIndividual } from '../src/ecology/relations.js'
import { trunkOverlap } from '../src/ecology/bodies.js'
import { cloudAt, inkBlocked, ejectInk } from '../src/ecology/ink.js'
import { drawGlow } from '../src/ecology/gossamer.js'
import { adaptLight, silhouette, downwelling } from '../src/ecology/counterlight.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { scenes } from '../src/data.js'
import { vec } from '../src/geometry.js'
import { senseHunting, senseRisk, choosePrey, resolveHunts, updateMouth } from '../src/ecology/encounters.js'
import { impact, resolveMeals } from '../src/ecology/contacts.js'
import { intakePose } from '../src/ecology/intake.js'
import { Medusae } from '../src/ecology/medusae.js'
import { Matrix4, Object3D } from 'three'
import { formationPace, rejoin, regroupSpeed, rememberThreat } from '../src/ecology/reunion.js'
import {
  moveJoints,
  orientation,
  drive,
  lureTip,
  ingest,
  localMouth,
  INGESTION_TIME,
} from '../src/ecology/anatomy.js'
import { modelFor } from '../src/models/library.js'
import { drawIn } from '../src/ecology/suction.js'
import { fitRays, rayTips, perch } from '../src/ecology/stilts.js'
import { knotMap, knotPath } from '../src/models/knot.js'
import { Recording } from '../src/ecology/recording.js'

function few(index, ...names) {
  const w = new Ecosystem(scenes[index])
  const list = []
  for (const name of names) {
    const a = w.animals.find((b) => b.id === name && !list.includes(b))
    a.slot = list.length
    list.push(a)
    a.vel.setScalar(0)
    a.cooldown = 0
    a.yaw = a.pitch = a.bank = 0
    a.p.setScalar(0)
    updateMouth(a)
  }
  w.animals = list
  w.field.food = []
  return w
}
{
  const w = few(0, 'opabinia', 'marrella')
  const [a, b] = w.animals
  a.strike = 0.45
  a.hunting = b
  a.grip = -0.38
  updateMouth(a)
  b.p.copy(a.mouth)
  b.lastPosition.copy(b.p)
  a.lastMouth.copy(a.mouth)
  resolveHunts(w)
  assert.equal(w.catches, 1)
  const at = vec()
  for (let i = 0; i <= 14; i++) {
    w.time = STEP * i
    b.swallow = a.handling.profile.span - w.time
    a.yaw = 0.6 * w.time
    moveJoints(a, STEP)
    updateMouth(a, w.time)
    ingest(b, w)
    localMouth(a, at)
    if (i === 0) assert(at.x > 0.54)
    if (i >= 10) assert(at.distanceTo(vec(0.215, -0.055, 0)) < 0.001)
    assert(b.p.distanceTo(a.mouth) < 0.59 * b.length, 'Probe lost its catch in transit')
  }
  assert(Math.abs(b.cut) > 0.96)
  console.log('Opabinia carries Marrella from extended claw to ventral mouth while turning')
}
{
  const reversed = { 사냥감: '천적', 천적: '사냥감', 은신처: '숨는 생물', '숨는 생물': '은신처' }
  for (const zone of scenes) {
    for (const id of zone.list) {
      for (const [role, ids] of relations(zone, id)) {
        for (const other of ids) {
          assert(zone.list.includes(other))
          const opposite = relations(zone, other).find(([key]) => key === reversed[role])
          assert(opposite?.[1].includes(id))
        }
      }
    }
  }
  assert.deepEqual(relations(scenes[2], 'shark'), [
    ['사냥감', ['conodont']],
    ['천적', ['dunkleo']],
  ])
  const w = few(0, 'anomalocaris', 'marrella', 'marrella')
  const [hunter, first, second] = w.animals
  const pick = () => relatedAnimal(w.animals, hunter, 'marrella')
  second.p.set(0, 0, 2)
  assert.equal(pick(), first)
  hunter.hunting = second
  assert.equal(pick(), second)
  const visit = { animal: second, generation: second.generation }
  assert(sameIndividual(visit))
  second.respawn = 28
  assert(!sameIndividual(visit))
  assert.equal(pick(), first)
  first.respawn = 10
  assert.equal(pick(), undefined)
  second.respawn = 0
  second.generation++
  assert(!sameIndividual(visit))
  console.log('Two-way feeding and shelter links, partner priority and generation safety passed')
}
// Both sampled endpoints are clear. The relative motion can still pass
// through a particle or an animal between 30 Hz simulation ticks.
assert.equal(impact(vec(2, 0, 0), vec(), vec(-2, 0, 0), vec(), 1), 0.25)
assert.equal(impact(vec(1, 0, 0), vec(-1, 0, 0), vec(-1, 0, 0), vec(1, 0, 0), 1), 0.25)
assert.equal(impact(vec(2, 1.01, 0), vec(), vec(-2, 1.01, 0), vec(), 1), Infinity)
assert.equal(impact(vec(2, 1, 0), vec(), vec(-2, 1, 0), vec(), 1), 0.5)
assert.equal(impact(vec(-2, 0, 0), vec(), vec(-3, 0, 0), vec(), 1), Infinity)
assert.equal(impact(vec(2, 0, 0), vec(), vec(1.01, 0, 0), vec(), 1), Infinity)
{
  const w = few(0, 'anomalocaris', 'pikaia')
  const [hunter, victim] = w.animals
  hunter.lastPosition.copy(hunter.p)
  hunter.lastMouth.copy(hunter.mouth)
  hunter.hunting = victim
  hunter.strike = 0.3
  victim.lastPosition.copy(hunter.mouth).z -= 1.1
  victim.p.copy(hunter.mouth).z += 1.1
  resolveHunts(w)
  assert.equal(w.catches, 1)
}
for (const reverse of [true, false]) {
  const w = few(5, 'shrimp', 'shrimp')
  const [slow, fast] = w.animals
  if (reverse) w.animals.reverse()
  const f = w.field.add(vec(), 'remains', 'offer')
  slow.food = fast.food = f
  slow.lastMouth.set(0.4, 0, 0)
  slow.mouth.set(0.211, 0, 0)
  fast.lastMouth.set(-0.264, 0, 0)
  fast.mouth.set(-0.133, 0, 0)
  resolveMeals(w)
  assert.equal(w.eaten, 1)
  assert.equal(fast.meals, 1)
  assert.equal(slow.rival, fast)
  assert.equal(slow.meals, 0)
}
assert(Math.abs(impact(vec(0.5, 0, 0), vec(), vec(1.5, 0, 0), vec(), 1) - 0.5) < 1e-6)
{
  const w = few(4, 'angler')
  const [a] = w.animals
  const { min, max } = modelFor(a.id).boundingBox
  for (let i = 0; i < 40; i++) {
    a.yaw = i * 0.17
    a.bank = 0.3 * Math.sin(i)
    a.pitch = 0.42 * Math.cos(i)
    a.p.set(0.2, -0.1, 0.3)
    a.heartbeat = i * 0.48
    a.vel.set(0.75, 0, 0.26)
    updateMouth(a, i * STEP)
    const point = lureTip(vec(), a.phase + a.heartbeat, drive(a))
      .multiplyScalar(a.length / (max.x - min.x))
      .applyEuler(orientation(a, i * STEP, a.yaw, a.pitch, a.bank))
      .add(a.p)
    assert(a.bait.distanceTo(point) < a.length * 0.002)
  }
}
{
  const w = few(5, 'dumbo', 'shrimp')
  const [a, b] = w.animals
  a.hunting = b
  a.strike = 0.8
  b.p.copy(a.p).y += 0.061
  resolveHunts(w)
  assert.equal(w.catches, 0)
  b.p.copy(a.mouth)
  b.lastPosition.copy(b.p)
  resolveHunts(w)
  assert.equal(w.catches, 0, 'A free-swimming shrimp cannot be pinned against the seabed')
  a.p.y = w.habitat.height(a.p.x, a.p.z) + 0.37 * a.length
  updateMouth(a)
  a.lastMouth.copy(a.mouth)
  b.p.copy(a.mouth)
  b.lastPosition.copy(b.p)
  resolveHunts(w)
  assert.equal(w.catches, 1)
}
{
  const w = few(0, 'anomalocaris', 'pikaia')
  const [a, b] = w.animals
  a.p.set(0, -1.12, 0)
  updateMouth(a)
  b.p.copy(a.mouth)
  a.hunting = b
  a.strike = 0.6
  w.habitat.addRock(0.98, -2.4, 0, 0.32, 2.21)
  resolveHunts(w)
  assert.equal(w.catches, 0, 'Captured prey through an obstruction')
}
{
  const w = few(0, 'anomalocaris', 'pikaia')
  const [a, b] = w.animals
  const film = new Recording(w)
  b.p.copy(a.mouth)
  a.hunting = b
  a.strike = 0.61
  w.time = 1 / 15
  w.ticks = 2
  resolveHunts(w)
  film.write()
  const before = film.read(0.048).animals[1]
  assert.equal(before.respawn, 0)
  assert.equal(before.swallow, 0, 'A prey animal shrank before contact')
  const after = film.read(1 / 15).animals[1]
  assert(Math.abs(after.swallow - INGESTION_TIME) < 0.0001)
  assert(after.respawn > 0)
}
{
  const w = few(3, 'lantern', 'lantern', 'lantern')
  const [a, b, c] = w.animals
  b.p.x = 2.05
  c.p.x = 1.55
  c.panic = 0.6
  rememberThreat(w, a, vec(-1, 0, 0))
  rejoin(w, a)
  assert.equal(a.returning, b)
  const sprint = regroupSpeed(w, a)
  b.p.x = 1.14
  assert(regroupSpeed(w, a) < sprint, 'Kept sprinting into the school')
  b.p.x = 1.02
  rejoin(w, a)
  assert.equal(w.stats.reunions, 1)
  const center = vec(),
    flow = vec(a.profile.cruise, 0, 0)
  const pace = (x, z, r) => {
    a.p.set(x, 0, z)
    a.yawRate = r
    return formationPace(a, center, flow, r)
  }
  assert(pace(0, -1, 1) < pace(0, 1, 1))
  assert.equal(pace(0, -1, 1), pace(0, 1, -1))
  assert(pace(-1, 0, 0) > pace(1, 0, 0))
  flow.setScalar(0)
  assert.equal(pace(0, -1, 1), 1)
  assert.equal(w.events.at(0).type, 'rejoin')
  rejoin(w, a)
  assert.equal(w.stats.reunions, 1)
}
console.log(
  'Contact order, animated lure, capture direction and occlusion, replay timing and school reunion passed'
)

{
  const w = few(
    scenes.findIndex((s) => s.slug === 'twilight'),
    'barreleye',
    'copepod'
  )
  const [a, b] = w.animals
  const record = new Recording(w)
  b.p.set(1.34, -0.76, 0)
  assert.equal(choosePrey(w, a), null, 'Do not acquire targets below when scanning upwards')
  b.p.set(0.317 * a.length, 1.795, 0)
  assert.equal(choosePrey(w, a), b)
  a.hunting = b
  a.observed.copy(b.p)
  function track() {
    for (let i = 0; i < 16; i++) {
      moveJoints(a, STEP)
      w.time = ++w.ticks * STEP
      record.write()
    }
  }
  track()
  assert(a.gaze < 0.1)
  a.observed.set(1.81, 0.264, 0)
  track()
  const t = w.time
  assert(a.gaze > 1.16)
  const forward = a.gaze
  a.pitch = -0.41
  updateMouth(a)
  track()
  assert(a.gaze < forward - 0.327, 'Body attitude must affect lens rotation')
  a.hunting = null
  track()
  assert(a.gaze < 0.42)
  assert(Math.abs(record.read(t).animals[0].gaze - forward) < 0.0001)
  assert(a.gaze < 0.42, 'Replay must not rotate the eyes in the live scene')
  updateMouth(a, w.time)
  const jelly = w.field.add(a.mouth.clone().add(vec(0.2, 0.04, 0)), 'jelly', 'offer')
  jelly.size = 1.23
  const swarm = new Medusae({})
  const before = new Matrix4(),
    after = new Matrix4()
  a.mesh = new Object3D()
  a.mesh.quaternion.setFromEuler(orientation(a, w.time, a.yaw, a.pitch, a.bank))
  swarm.update(w, w.time, a)
  swarm.mesh.getMatrixAt(0, before)
  assert(w.field.consume(a, jelly))
  swarm.update(w, w.time, a)
  assert.equal(swarm.mesh.count, 1)
  swarm.mesh.getMatrixAt(0, after)
  assert(before.equals(after), 'Jelly changed size, phase or position on contact')
  moveJoints(a, STEP)
  assert(a.grip < -0.16)
  swarm.update(w, w.time + 0.24, a)
  swarm.mesh.getMatrixAt(0, after)
  assert(vec().setFromMatrixPosition(after).distanceTo(a.mouth) < 0.001)
  assert(Math.abs(vec().setFromMatrixScale(after).x - 0.098 * jelly.size) < 0.001)
  swarm.update(w, w.time + 0.44, a)
  assert.equal(swarm.mesh.count, 0)
  console.log('Barreleye gaze, posture, prey continuity through oral contact and replay passed')
}

{
  const w = few(
    scenes.findIndex((s) => s.slug === 'twilight'),
    'viper',
    'hatchet'
  )
  const [hunter, b] = w.animals
  const h = w.habitat
  b.p.copy(hunter.mouth).add(vec(0.781, 2.203, 0))
  b.radiance = 0
  assert.equal(choosePrey(w, hunter), b)
  for (let i = 0; i < 90; i++) adaptLight(h, b, STEP)
  assert(Math.abs(b.radiance - downwelling(h, b.p)) < 0.01)
  assert.equal(choosePrey(w, hunter), null, 'Counterillumination hides a target seen from beneath')
  assert.equal(silhouette(h, b, 0), 1, 'Side view does not see the ventral beam')
  b.p.copy(hunter.mouth).add(vec(2.32, 0, 0))
  assert.equal(choosePrey(w, hunter), b)
  h.cycle = false
  h.setHour(0)
  assert(silhouette(h, b, 1) > 1, 'Transient glow stands out in darkness')
  adaptLight(h, b, STEP)
  assert(b.radiance > 0.47)
  for (let i = 0; i < 75; i++) adaptLight(h, b, STEP)
  assert(b.radiance < 0.006)
  console.log('Counterillumination, directional camouflage and adaptation lag passed')
}

{
  const w = few(
    scenes.findIndex((s) => s.slug === 'twilight'),
    'tomopteris',
    'viper'
  )
  const [a, b] = w.animals
  a.p.copy(b.mouth).add(vec(0.547, 0, 0))
  const record = new Recording(w)
  w.tick()
  record.write()
  const spray = w.effects.find((e) => e.type === 'spray')
  assert(spray && a.flash > 0 && a.panic > 0)
  assert.equal(spray.b, b)
  assert(spray.p.equals(a.p))
  w.tick()
  record.write()
  const before = record.read(spray.time - STEP * 0.25)
  assert(!before.effects.includes(spray) && before.animals[a.slot].flash === 0)
  const at = record.read(spray.time)
  assert(at.effects.includes(spray) && at.animals[a.slot].flash > 0)
  assert(at.animals[a.slot].p.distanceTo(spray.p) < 1e-5)
  const glow = (e, t) => {
    const points = []
    drawGlow(e, t, { put: (...row) => points.push(row) })
    return points
  }
  const dots = glow(spray, spray.time + 0.57)
  assert(dots.length > 20 && dots.every((row) => row.every(Number.isFinite) && row[6] < 0))
  assert.notDeepEqual(glow(spray, spray.time), dots)
  assert.equal(glow(spray, spray.time + 2.36).length, 0)
  senseRisk(w)
  assert.equal(w.events.filter((e) => e.type === 'spray').length, 1)
  a.p.addScalar(5)
  w.habitat.current = 0
  const replay = record.read(spray.time).effects.find((e) => e.type === 'spray')
  assert.deepEqual(glow(replay, spray.time + 0.57), dots)
  console.log('Displaced luminescent secretion, flash cooldown and replay passed')
}

{
  const w = few(
    scenes.findIndex((s) => s.slug === 'midnight'),
    'pelican',
    'shrimp'
  )
  const [a, b] = w.animals
  b.p.copy(a.mouth)
  a.hunting = b
  a.strike = 0.81
  const y = a.mouth.y
  resolveHunts(w)
  assert.equal(w.catches, 0, 'Closed gulper jaw should not ingest prey')
  for (let i = 0; i < 12; i++) moveJoints(a, STEP)
  updateMouth(a)
  assert(a.mouth.y < y - 0.18 && a.grip > 0.91 && a.inflation > 0.496)
  b.p.copy(a.mouth)
  resolveHunts(w)
  assert.equal(w.catches, 1)
  for (let i = 0; i < 12; i++) {
    w.tickVitals(a, STEP)
    moveJoints(a, STEP)
  }
  assert(a.grip < 0.16 && a.inflation > 0.847, 'Pharynx must remain expanded after closing')
  const film = new Recording(w)
  for (let i = 0; i < 52; i++) {
    w.tickVitals(a, STEP)
    moveJoints(a, STEP)
  }
  assert(a.inflation < 0.21)
  assert(film.read(0).animals[0].inflation > 0.847)
  console.log('Gulper jaw, capture gate, delayed drainage and replay passed')
}

{
  const w = few(4, 'pelican', 'glass')
  const [a, b] = w.animals
  b.p.copy(a.mouth).add(vec(1.123, 0, 0))
  b.yaw = Math.PI
  updateMouth(b)
  a.hunting = b
  a.pursuitId = 15
  a.satiety = 0.35
  w.time = 0.5
  senseRisk(w)
  const e = w.effects.find((e) => e.type === 'ink')
  assert(e && e.pursuit === 15 && b.flip > 0)
  w.time += 0.24
  const c = vec(),
    r = cloudAt(e, w.time, c)
  assert(r > 0)
  assert(inkBlocked(w, a.mouth, b.p))
  assert(!inkBlocked(w, a.mouth.clone().add(vec(0, 2, 0)), b.p.clone().add(vec(0, 2, 0))))
  assert(!inkBlocked(w, a.mouth, a.mouth.clone().add(vec(-2, 0, 0))))
  assert(!inkBlocked(w, c, c.clone().add(vec(0.09, 0, 0))))
  for (let i = 0; i < 7; i++) {
    senseHunting(w, 0.1)
    w.time += 0.1
  }
  assert(!a.hunting && w.events.some((e) => e.type === 'escape' && e.reason === 'ink'))
  assert.equal(choosePrey(w, a), null)
  ejectInk(w, b, a)
  assert.equal(w.effects.filter((e) => e.type === 'ink').length, 1)
  w.time += 2
  assert(!inkBlocked(w, a.mouth, b.p))
  assert.equal(choosePrey(w, a), b)
  console.log('Moving ink optical depth, brief occlusion, pursuit loss and recovery passed')
}

{
  const w = few(
    scenes.findIndex((s) => s.slug === 'veil'),
    'phantom',
    'brotula',
    'pelican'
  )
  const [host, a, hunter] = w.animals
  a.p.copy(host.bell)
  assert(trunkOverlap(host, a, vec()) > 0, 'A companion cannot swim through the bell')
  a.p.setScalar(0)
  for (const part of host.arms) a.p.addScaledVector(part.current[12], 0.25)
  assert(trunkOverlap(host, a, vec()) < 0, 'Brotula should be able to enter the gap')
  hunter.mouth.copy(a.p).add(vec(-1.371, 0, 0))
  assert.equal(choosePrey(w, hunter), a)
  hunter.hunting = a
  attend(w, a)
  assert.equal(a.host, host)
  assert.equal(w.events[0].type, 'shelter')
  assert.equal(choosePrey(w, hunter), null)
  for (let i = 0; i < 5; i++) senseHunting(w, 0.1)
  assert(!hunter.hunting && w.events[0].reason === 'shelter')
  hunter.mouth.copy(a.p).add(vec(-0.51, 0, 0))
  assert.equal(choosePrey(w, hunter), a, 'Very close predators can still detect a sheltered fish')
  a.p.y += 3.1
  attend(w, a)
  assert(!a.hiddenAmongArms)
  a.panic = 1
  companionMotion(w, a)
  assert(a.goal.distanceTo(host.p) < 2.17 && a.action === 'flee')
  // Cross an arm segment boundary. Sub-tick travel of the target
  // should remain proportional to the time step, also during a visit.
  a.phase = 0
  for (const panic of [0, 1]) {
    a.panic = panic
    const last = vec()
    for (let tick = 0; tick < 900; tick++) {
      w.time = tick * STEP
      companionMotion(w, a)
      if (tick) assert(a.goal.distanceTo(last) < 0.14, 'Brotula skipped a segment')
      last.copy(a.goal)
    }
  }
  console.log('Brotula host recognition, shelter, pursuit break and bell collision passed')
}

{
  const w = few(5, 'kiwa')
  const [a] = w.animals
  const g = modelFor(a.id)
  assert(Math.abs(g.boundingBox.getSize(vec()).x - 4.849) < 0.002)
  a.satiety = 0.32
  a.lastPosition.copy(a.p)
  a.lastMouth.copy(a.mouth)
  for (const p of a.pincers) p.previous.copy(p.tip)
  // The shell can pass over a particle without sweeping it into a claw.
  const under = w.field.add(a.p.clone(), 'remains', 'ambient')
  a.food = under
  resolveMeals(w)
  assert(!under.gone && a.meals === 0)
  for (const p of a.pincers) {
    const f = w.field.add(p.tip.clone(), 'remains', 'ambient')
    a.food = f
    a.feeding = 0
    resolveMeals(w)
    assert(f.gone)
    assert.equal(a.claw, p.side)
    assert.equal(w.effects.at(-1).claw, p.side)
  }
  assert(a.meals === 2 && w.stats.scavenged === 2)
  a.grip = 1
  updateMouth(a)
  for (const p of a.pincers) {
    if (p.side === a.claw) assert(p.tip.x < p.previous.x - 0.124 && p.tip.y > p.previous.y + 0.121)
    else assert(p.tip.distanceTo(p.previous) < 1e-6, 'The free claw left its supporting position')
  }
  const film = new Recording(w)
  assert.equal(film.read(0).animals[0].claw, a.claw)
  const event = w.effects.at(-1)
  a.mesh = new Object3D()
  a.mesh.position.copy(a.p)
  const point = vec()
  for (const t of [0.09, 0.24, 0.4, 0.61]) {
    a.bite = 0.72 - t
    moveJoints(a, STEP)
    updateMouth(a, t)
    orientation(a, t, a.yaw, a.pitch, a.bank, a.mesh.rotation)
    assert(intakePose(w, event, t, 1, point) > 0)
    if (t < 0.44) assert(point.distanceTo(a.pincers[1].tip) < 0.001, 'Morsel left the dactyl early')
    else assert(point.distanceTo(a.p) < a.length * 0.11, 'Morsel missed the mouthparts')
  }
  console.log('Left and right claw contacts, arm lift and missed particle passed')
}

{
  const curve = knotPath(),
    points = curve.getSpacedPoints(250)
  assert(Math.abs(curve.getLength() - 7.486) < 0.013)
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 25; j < points.length; j++) assert(points[i].distanceTo(points[j]) > 0.275)
  }
  const { data, width } = knotMap().image
  for (let i = 0; i < width; i++) {
    const axis = vec().fromArray(data, (i + width) * 4),
      up = vec().fromArray(data, (i + width * 2) * 4)
    assert(Math.abs(axis.dot(up)) < 1e-5 && Math.abs(up.length() - 1) < 1e-5)
  }
  const w = few(
    scenes.findIndex((s) => s.slug === 'fall'),
    'hagfish'
  )
  const a = w.animals[0]
  w.field.consume(a, w.field.add(a.mouth.clone(), 'remains', 'whale'))
  const film = new Recording(w)
  for (let i = 0; i < 160; i++) {
    w.tick()
    film.write()
  }
  assert.equal(film.read(2.5).animals[0].grip, 1)
  assert.equal(a.grip, 0)
  console.log('Hagfish knot length, crossing clearance, parallel transport and replay passed')
}

{
  const w = few(
    scenes.findIndex((s) => s.slug === 'fall'),
    'seapig'
  )
  const a = w.animals[0]
  a.lastPosition.copy(a.p)
  a.lastMouth.copy(a.mouth)
  const high = w.field.add(a.mouth.clone(), 'snow', 'ambient')
  a.food = high
  resolveMeals(w)
  assert(!high.gone)
  const under = w.field.add(a.p.clone(), 'snow', 'ambient')
  under.settled = true
  a.food = under
  resolveMeals(w)
  assert(!under.gone)
  high.settled = true
  a.food = high
  resolveMeals(w)
  assert(high.gone)
  console.log('Deposit feeder requires oral contact with a settled particle')
}

{
  const w = few(
    scenes.findIndex((s) => s.slug === 'fall'),
    'seapig',
    'kingcrab',
    'kingcrab',
    'grenadier'
  )
  const [host, a, other, hunter] = w.animals
  hunter.mouth.copy(a.p).x -= 0.736
  a.p.z = 1
  seekRide(w, a)
  assert(!a.riding && a.carrier === host)
  const point = ridingPoint(vec(), host)
  a.p.copy(point)
  other.p.copy(point)
  seekRide(w, a)
  seekRide(w, other)
  assert(a.riding && !other.riding && host.passenger === a)
  assert.notEqual(choosePrey(w, hunter), a)
  const film = new Recording(w)
  host.p.x += 0.019
  for (let i = 0; i < 6; i++) carry(w, a, STEP)
  assert(a.p.distanceTo(ridingPoint(point, host)) < 0.001)
  w.player = a
  seekRide(w, a)
  assert(!a.riding && !host.passenger)
  const replay = film.read(0).animals
  assert(replay[1].riding && replay[1].carrier === replay[0] && replay[0].passenger === replay[1])
  w.player = null
  const height = w.habitat.height
  w.habitat.height = () => -0.01
  seekRide(w, a)
  assert(!a.riding)
  w.habitat.height = height
  seekRide(w, a)
  assert(a.riding)
  a.satiety = 0.145
  w.field.add(a.p.clone(), 'snow', 'ambient')
  seekRide(w, a)
  assert(!a.carrier && !host.passenger)
  console.log(
    'Juvenile crab boarding distance, capacity, clearance, feeding release and recorded host passed'
  )
}

{
  const w = few(
    scenes.findIndex((s) => s.slug === 'fall'),
    'tripod',
    'shrimp'
  )
  const [a, b] = w.animals
  const bed = { height: (x, z) => -3.37 + 0.16 * x + 0.055 * z }
  const shape = modelFor(a.id)
  const scale = a.length / shape.boundingBox.getSize(vec()).x
  a.p.y = -3.37 + scale * 3.612
  for (let i = 0; i < 56; i++) {
    const rot = orientation(a, i * 0.1, i * 0.233, 0.11 * Math.cos(0.51 * i), 0.12 * Math.sin(i))
    const lift = fitRays(bed, a.p, rot, scale, vec())
    for (let j = 0; j < 3; j++) {
      const tip = vec(...rayTips[j])
      tip.y += lift.getComponent(j)
      tip.multiplyScalar(scale).applyEuler(rot).add(a.p)
      assert(Math.abs(tip.y + 0.026 - bed.height(tip.x, tip.z)) < 0.0001)
    }
  }
  w.habitat.flow = (p, out) => out.set(0.35, 0, 0.071)
  for (let i = 0; i < 245; i++) perch(w, a, STEP)
  updateMouth(a)
  assert(a.axis.dot(a.stream) < -0.351)
  b.p.copy(a.mouth).addScaledVector(a.axis, 2.33)
  assert.equal(choosePrey(w, a), null)
  b.p.copy(a.mouth).addScaledVector(a.axis, 0.78)
  assert.equal(choosePrey(w, a), b)
  a.hunting = b
  moveJoints(a, 0.4)
  assert(a.grip > 0.959)
  console.log('Tripod foot contact on slopes, current alignment, short range and ray folding passed')
}

{
  const w = few(
    scenes.findIndex((s) => s.slug === 'hadal'),
    'snailfish',
    'hirondellea'
  )
  const [a, b] = w.animals
  a.hunting = b
  a.strike = 0.276
  a.grip = 1
  updateMouth(a)
  a.lastMouth.copy(a.mouth)
  b.p.copy(a.mouth).addScaledVector(a.axis, 0.568)
  b.lastPosition.copy(b.p)
  const side = w.field.add(a.mouth.clone().add(vec(0, 0.163, 0)), 'snow', 'ambient')
  const back = w.field.add(a.mouth.clone().addScaledVector(a.axis, -0.126), 'snow', 'ambient')
  const near = w.field.add(a.mouth.clone().addScaledVector(a.axis, 0.547), 'snow', 'ambient')
  const far = w.field.add(a.mouth.clone().addScaledVector(a.axis, 1.321), 'snow', 'ambient')
  const bed = w.field.add(near.p.clone(), 'snow', 'ambient')
  bed.settled = true
  w.habitat.addRock(a.mouth.x + 0.25, a.mouth.y - 0.19, 0, 0.095, 0.67)
  drawIn(w, a, STEP)
  assert(near.p.equals(near.before) && b.lastPosition.equals(b.p))
  w.habitat.rocks.length = 0
  drawIn(w, a, STEP)
  assert(b.p.distanceTo(a.mouth) < 0.501 && near.p.x < near.before.x)
  for (const f of [side, back, far, bed]) assert(f.p.equals(f.before))
  resolveHunts(w)
  assert.equal(w.catches, 0)
  drawIn(w, a, STEP)
  drawIn(w, a, STEP)
  a.grip = 0.14
  resolveHunts(w)
  assert.equal(w.catches, 0)
  a.grip = 0.824
  resolveHunts(w)
  assert.equal(w.catches, 1)
  console.log('Short suction cone, occlusion, particle and prey advection, open jaw gate passed')
}
