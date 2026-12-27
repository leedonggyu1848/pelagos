import { strict as assert } from 'node:assert'
import { withdraw } from '../src/ecology/sessile.js'
import { ventFraction, mixingYield } from '../src/ecology/symbiosis.js'
import { vec } from '../src/geometry.js'
import { scenes, species, prey } from '../src/data.js'
import { trunkOverlap, clearanceFloor } from '../src/ecology/bodies.js'
import { impact, resolveMeals, filterContact } from '../src/ecology/contacts.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { Habitat, VENTS } from '../src/ecology/habitat.js'
import { Recording, HISTORY_SECONDS } from '../src/ecology/recording.js'
import { ribbonContact, segments, armSpan } from '../src/ecology/ribbons.js'
import { jetThrust, zooids } from '../src/ecology/salps.js'
import { senseShear } from '../src/ecology/antennules.js'
import { liftDeposit } from '../src/ecology/deposits.js'
import { MAX_PARTICLES } from '../src/ecology/food.js'
import { advanceThreads, catchSnow, LINKS } from '../src/ecology/filaments.js'
import { shedWakes, disturb, LIFETIME } from '../src/ecology/wakes.js'
import { profiles } from '../src/ecology/traits.js'
import { integrate, contactPass, nearPairs, prepareMotion } from '../src/ecology/steering.js'
import { senseRisk, senseHunting, resolveHunts, updateMouth } from '../src/ecology/encounters.js'
import { seabed } from '../src/terrain.js'
import { clearView, verticalFit } from '../src/ecology/camera.js'
import { Quaternion } from 'three'

function world(index, terrain = false) {
  const zone = scenes[index]
  const h = new Habitat(zone)
  if (terrain && !h.pelagic) {
    const m = seabed({}, index, h)
    m.geometry.dispose()
    m.material.dispose()
  }
  return new Ecosystem(zone, h)
}
function isolate(w, ...ids) {
  const selected = []
  for (const id of ids) {
    const a = w.animals.find((a) => a.id === id && !selected.includes(a))
    assert(a, id + ' missing')
    a.cooldown = 0
    a.satiety = 0.35
    a.yaw = 0
    updateMouth(a)
    selected.push(a)
  }
  w.animals = selected
  selected.forEach((a, i) => (a.slot = i))
  w.field.food = []
  return selected
}
{
  const w = world(5, true)
  const [worm] = isolate(w, 'riftia')
  const archive = new Recording(w)
  const run = (steps) => {
    for (let i = 0; i < steps; i++) {
      w.tick()
      archive.write()
    }
  }
  const v = ventFraction(w.habitat, worm.mouth)
  assert(v > 0.01 && v < 0.99 && mixingYield(v) > 0.25)
  assert.equal(ventFraction(w.habitat, vec(20, 2, -12)), 0)
  for (const f of [0, 1]) assert.equal(mixingYield(f), 0)
  const site = worm.p.clone()
  const height = worm.mouth.y
  run(94)
  const gain = worm.exchange
  assert(gain > 0.36 && worm.satiety > 0.35)
  withdraw(w, worm)
  run(37)
  const low = worm.satiety
  assert(worm.mouth.y < height - 0.46 && worm.exchange < 0.026 && worm.grip > 0.99)
  run(15)
  assert(worm.satiety < low)
  run(175)
  assert(worm.p.equals(site) && worm.grip < 0.04 && worm.exchange > 0.26)
  assert(archive.read(4.4).animals[0].exchange < 0.025)
  assert(archive.read(3).animals[0].exchange > 0.34)
  assert.equal(w.eaten, 0)
  console.log('Diffuse mixing, symbiotic nutrition, plume withdrawal and replay passed')
}
{
  const w = world(5, true)
  const [snail] = isolate(w, 'scalyfoot')
  const start = snail.p.clone()
  const food = w.field.add(snail.p.clone(), 'remains', 'offer')
  for (let i = 0; i < 9 * 30; i++) w.tick()
  assert(snail.exchange > 0.67 && snail.satiety > 0.351)
  assert(snail.p.distanceTo(start) > 0.049 && !food.gone && !snail.meals)
  w.habitat.vents = []
  for (let i = 0; i < 6 * 30; i++) w.tick()
  assert(snail.exchange < 0.001)
  console.log('Snail follows a diffuse gradient without swallowing nearby particles')
}
{
  const w = world(5, true)
  const [a] = isolate(w, 'pompeii')
  const root = a.p.clone()
  assert(root.y > w.habitat.height(root.x, root.z) + 1.6)
  let pumped = false
  for (let n = 0; n < 180; n++) {
    w.tick()
    if (a.grip > 0.22) pumped = true
  }
  assert(pumped && a.grip < 0.45)
  withdraw(w, a)
  for (let n = 0; n < 20; n++) w.tick()
  const floc = w.field.add(a.mouth.clone(), 'snow', 'ambient')
  resolveMeals(w)
  assert(a.grip > 0.92 && !floc.gone && a.p.equals(root))
  console.log('Chimney attachment, ventilation and closed gills passed')
}
{
  const index = scenes.findIndex((s) => s.slug === 'fall')
  const w = world(index, true)
  const [worm] = isolate(w, 'osedax')
  const stock = w.carcass
  const site = w.habitat.boneSites.get(worm.p.x + ',' + worm.p.z)
  assert(Math.abs(worm.p.y - site - worm.length * worm.profile.clearance) < 1e-6)
  const film = new Recording(w)
  const run = (steps) => {
    for (let i = 0; i < steps; i++) {
      w.tick()
      film.write()
    }
  }
  run(120)
  const debris = w.field.food.find((f) => f.origin === 'whale')
  assert(debris && stock.shed > 0 && stock.lipids < 1 && stock.lipids > 0.96)
  assert(worm.meals === 0 && worm.satiety > 0.35)
  const before = stock.tissue
  const offer = w.field.add(worm.mouth.clone(), 'remains', 'offer')
  // Deliberately call consume directly to test source accounting independently.
  const eater = new Ecosystem(w.zone).animals[0]
  w.field.consume(eater, offer)
  assert.equal(stock.tissue, before)
  w.field.consume(eater, debris)
  assert(!w.field.consume(eater, debris))
  assert(stock.tissue < before && stock.meals === 1)
  const remaining = stock.tissue
  run(150)
  assert(stock.tissue < remaining)
  assert(Math.abs(film.read(4).tissue - before) < 1e-5)
  const recorded = film.read(3.91).field.food.find((f) => f.serial === debris.serial)
  assert.equal(recorded.origin, 'whale')
  stock.tissue = 0
  const exhausted = stock.shed
  run(570)
  assert(stock.tissue === 0 && stock.shed === exhausted && stock.lipids > 0.9)
  console.log('Bone intersection, separate finite resource pools, consumption and replay passed')
}
function put(a, p) {
  a.p.copy(p)
  a.vel.setScalar(0)
  updateMouth(a)
}
{
  const w = world(scenes.findIndex((zone) => zone.slug === 'permian'))
  const [hunter, jet] = isolate(w, 'helicoprion', 'stenoconites')
  put(hunter, vec(-2.8, 0.34, 0))
  put(jet, vec(0, 0, 0))
  const jaw = hunter.mouth.clone()
  hunter.grip = -0.38
  updateMouth(hunter)
  assert(hunter.mouth.y < jaw.y - 0.118, 'Hunting contact must follow the hinged jaw')
  hunter.hunting = jet
  senseRisk(w)
  assert.equal(jet.flip, 0, 'Threat behind the tail must not trigger a reverse jet')
  jet.panic = 0
  jet.yaw = Math.PI
  updateMouth(jet)
  senseRisk(w)
  assert(jet.flip > 0)
  jet.action = 'flee'
  jet.steer.set(2, -1, 0)
  integrate(w, jet, STEP)
  assert(jet.vel.x > 0 && jet.vel.y < 0 && jet.pitch > 0, 'Escape jet should be opposite the head axis')
}
{
  const w = world(scenes.findIndex((zone) => zone.slug === 'permian'))
  const [crusher, shell] = isolate(w, 'janassa', 'neospirifer')
  const site = shell.p.clone()
  put(crusher, site.clone().add(vec(-1.47, 0.036, 0)))
  crusher.hunting = shell
  crusher.vel.x = 0.84
  nearPairs(w.animals, w.nearby)
  w.sense(0.1)
  assert(shell.hold > 0 && shell.danger === crusher, 'A shell should react to an approaching jaw')
  for (let i = 0; i < 9; i++) w.tick()
  assert(shell.grip > 0.61)
  put(crusher, site.clone().add(vec(-0.89, 0.067, 0)))
  crusher.strike = 0.57
  resolveHunts(w)
  assert(shell.swallow > 0 && crusher.feeding > 3.8, 'Crushing a closed shell takes extra time')
  shell.p.add(vec(1, 0.5, 1))
  w.arrive(shell)
  assert(shell.p.equals(site) && shell.yaw === shell.spawnYaw && shell.hold === 0 && shell.grip === 0)
  assert(shell.mouth.distanceTo(site) < shell.length * 0.36 && shell.generation === 2)
}
{
  const w = world(scenes.findIndex((zone) => zone.slug === 'permian'))
  const [a] = isolate(w, 'janassa')
  const p = a.p.clone()
  p.y = w.habitat.height(p.x, p.z) + 0.065
  const f = w.field.add(p, 'snow', 'offer')
  const id = f.serial
  const food = f.nutrition
  const bottom = p.y
  f.settled = true
  a.siltTravel = 0.319
  a.vel.x = 0.69
  w.field.step(STEP)
  assert(f.p.y > bottom && f.lift > 0 && !f.settled)
  assert(!liftDeposit(f, 1), 'A suspended floc should not get a second impulse')
  a.vel.x = 0
  w.habitat.current = 0
  for (let i = 0; i < 260; i++) w.field.step(STEP)
  assert(f.settled && f.lift === 0 && f.serial === id && f.nutrition === food && f.origin === 'offer')
  assert(!liftDeposit({ ...f, gone: true }, 1))
}
{
  const w = world(scenes.findIndex((zone) => zone.slug === 'edge'))
  const [fish, krill] = isolate(w, 'oarfish', 'krill')
  w.setPredation(false)
  for (let i = 0; i < 426; i++) w.tick()
  assert(fish.pitch > 1.31 && fish.axis.y > 0.95, 'Oarfish never became upright')
  assert(fish.mouth.y - fish.p.y > 0.441 * fish.length)
  assert(fish.p.y < 0.19 && fish.p.y > -1.812, 'Dorsal fin must control depth independently')
  krill.food = krill.returning = null
  krill.panic = krill.alarm = krill.warning = 0
  w.habitat.sun = 1
  prepareMotion(w, krill)
  const daylight = krill.goal.y
  w.habitat.sun = 0
  prepareMotion(w, krill)
  assert(krill.goal.y > daylight + 1.07, 'Krill layers should follow dusk')
}
{
  const w = world(scenes.findIndex((zone) => zone.slug === 'edge'))
  const [a] = isolate(w, 'copepod')
  put(a, vec())
  w.habitat.current = 2
  assert(!senseShear(w, a), 'Uniform flow alone cannot induce a jump')
  const wake = {
    owner: 2,
    p: vec(0.036, 0, -0.21 * a.length),
    v: vec(0.13, 0, 0),
    strength: 0.3,
    radius: 0.196,
    sign: 1,
    time: w.time,
  }
  w.wakes.push(wake)
  assert(senseShear(w, a))
  assert(a.alarmDirection.z > 0 && w.events[0].type === 'jump')
  assert(!senseShear(w, a) && w.events.length === 1, 'Refractory period must prevent repeated jumps')
  prepareMotion(w, a)
  const thrust = a.steer.length()
  w.time += 0.247
  prepareMotion(w, a)
  assert(a.steer.length() < 0.13 * thrust && a.mode === '관성 활주')
}
{
  const w = world(scenes.findIndex((zone) => zone.slug === 'edge'))
  const [a] = isolate(w, 'salp')
  a.phase = a.heartbeat = 0
  a.yaw = -0.68
  a.pitch = 0.34
  put(a, vec())
  const s = a.sieve
  s.previous.copy(s.frame)
  a.lastMouth.copy(a.mouth)
  const toWorld = (local) =>
    local.clone().divide(s.scale).applyQuaternion(s.frame.clone().invert()).add(a.mouth)
  const ingest = (i) => w.field.add(toWorld(s.ports[i].center), 'plankton', 'offer')
  const trailing = ingest(0),
    closed = ingest(1),
    other = ingest(3)
  const gap = w.field.add(
    toWorld(s.ports[0].center.clone().lerp(s.ports[2].center, 0.5)),
    'plankton',
    'offer'
  )
  // Both endpoints miss the trailing port. Its path crosses the aperture.
  const across = vec(0, 0, 2).divide(s.scale).applyQuaternion(s.frame.clone().invert())
  trailing.before.sub(across)
  trailing.p.add(across)
  assert(Math.abs(filterContact(a, trailing) - 0.25) < 0.001)
  resolveMeals(w)
  assert(trailing.gone && other.gone && !gap.gone && !closed.gone && a.meals === 2)
  a.heartbeat = Math.PI
  resolveMeals(w)
  assert(closed.gone && a.meals === 3, 'A port resumes filtering on its intake stroke')
  let maxRipple = 0
  for (let i = 0; i < 64; i++) {
    maxRipple = Math.max(maxRipple, Math.abs(1 - jetThrust((i * Math.PI) / 32)))
  }
  assert(jetThrust(0, [zooids[0]]) === 0 && maxRipple < 0.25)
}
{
  const w = world(scenes.findIndex((s) => s.slug === 'veil'))
  const a = w.animals[0]
  a.satiety = 0.24
  const points = a.arms.map((part) => part.current[14])
  const gap = points.reduce((p, q) => p.add(q), vec()).multiplyScalar(0.25)
  const food = (p) => ({ p, before: p, settled: false })
  assert.equal(
    ribbonContact(a, food(gap), impact),
    Infinity,
    'Gap between oral arms incorrectly captured food'
  )
  for (const p of points) assert(Number.isFinite(ribbonContact(a, food(p), impact)))
  const onEdge = points[2].clone().addScaledVector(a.arms[2].across[14], 0.97)
  assert(Number.isFinite(ribbonContact(a, food(onEdge), impact)), 'An outer frill missed food')
  w.field.food = []
  w.field.add(onEdge, 'plankton', 'offer')
  resolveMeals(w)
  assert.equal(w.events[0].type, 'snare')
  const film = new Recording(w)
  const origin = points[3].clone()
  for (let i = 0; i < 86; i++) {
    w.tick()
    film.write()
    for (const arm of a.arms)
      for (let j = 1; j <= segments; j++) {
        const stretch = (arm.current[j].distanceTo(arm.current[j - 1]) * segments * armSpan) / a.length
        assert(stretch < 4.377 * 1.1, 'Unbounded length of a ribbon link')
      }
  }
  const tip = points[3].clone()
  assert(tip.distanceTo(origin) > 0.034)
  const start = film.read(0)
  const arm = start.animals[0].arms[3]
  const shown = vec().lerpVectors(arm.previous[14], arm.current[14], start.alpha)
  assert(shown.distanceTo(origin) < 0.00001)
  const middle = film.read(STEP)
  assert.equal(middle.alpha, 0.5)
  assert(arm.previous[14].distanceTo(arm.current[14]) > 0.001)
  const end = film.read(film.latest)
  assert(vec().lerpVectors(arm.previous[14], arm.current[14], end.alpha).distanceTo(tip) < 0.00001)
  assert(points[3].equals(tip), 'Rewind altered a live oral arm')
  console.log('Four oral arms, edge contact, gap, stretch limit and replay passed')
}
{
  const h = new Habitat(scenes.find((zone) => zone.bed === 'lagoon'))
  const a = vec(-2, 0, 0),
    b = vec(2, 0, 0)
  assert(!h.occluded(a, b))
  h.addRock(0, -3, 0, 0.82, 3.36)
  assert(h.occluded(a, b), 'A tall outcrop was ignored above the old fixed horizon')
  assert(!h.occluded(vec(-2, 0.5, 0), vec(2, 0.5, 0)))
  assert(h.cameraFloor(0, 0) >= 0.36)
  clearView(h, a, b)
  assert(a.y > 0.62 && Math.abs(a.distanceTo(b) - 4) < 0.0001)
  const camera = { quaternion: new Quaternion() }
  const mesh = { quaternion: new Quaternion() }
  assert(verticalFit(camera, mesh, 0.16, 0.2, 0.394) < 0.7)
  camera.quaternion.setFromAxisAngle(vec(0, 0, 1), Math.PI / 2)
  assert(verticalFit(camera, mesh, 0.16, 0.2, 0.394) > 2, 'Long subjects can extend past the frame')
  const m = seabed({}, h.zone.index, h)
  let channel = 0,
    wall = 0
  for (let i = -6; i <= 6; i++) {
    channel += h.height(0, i)
    wall += Math.max(h.height(-5, i), h.height(5, i))
  }
  assert((wall - channel) / 13 > 0.45, 'Lost the relief beside the sand channel')
  m.geometry.dispose()
  m.material.dispose()
}
const tick = (w, seconds) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) w.tick()
}
{
  const w = world(2)
  const [a, b] = isolate(w, 'bothrio', 'bothrio')
  put(a, vec(0, -3.1, 0))
  put(b, vec(0, -3.03, 0.103))
  a.yaw = Math.PI * 0.5
  updateMouth(a)
  const initial = a.p.distanceTo(b.p)
  for (let i = 0; i < 8; i++) contactPass(w, STEP)
  assert(a.p.distanceTo(b.p) > initial + 0.25, 'Crossing bottom dwellers stayed entangled')
  const h = new Habitat(scenes[0])
  h.addRock(0.94, -3.2, 0.13, 0.37, 2.51)
  const fish = world(0).animals[0]
  fish.p.set(0, -2, 0.13)
  fish.axis.set(1, 0, 0)
  assert(clearanceFloor(h, fish) > -1, 'A long swimmer could pass head-first through a ledge')
}
{
  const w = world(scenes.find((s) => s.slug === 'carboniferous').index, true)
  const [lily, fish] = isolate(w, 'platycrinites', 'belantsea')
  const fixed = lily.p.clone()
  const record = new Recording(w)
  const advance = (n) => {
    for (let i = 0; i < n; i++) {
      w.tick()
      record.write()
    }
  }
  put(fish, lily.mouth.clone().add(vec(0.51, 0.128, 0.073)))
  fish.vel.set(-0.71, 0, 0)
  advance(16)
  assert(lily.grip > 0.951 && w.events.some((e) => e.type === 'retract' && e.b === fish))
  assert(lily.p.equals(fixed), 'A passing animal pulled the holdfast off the bed')
  const particle = w.field.add(lily.mouth.clone(), 'plankton', 'ambient')
  resolveMeals(w)
  assert(!particle.gone, 'A folded fan consumed a particle')
  particle.gone = true
  fish.respawn = 10
  advance(160)
  assert(lily.grip < 0.04 && lily.p.equals(fixed))
  const view = record.read(0.467)
  assert(view.animals[0].grip > 0.92 && view.animals[0].axis.y === 1)
  assert(Math.hypot(view.animals[0].leanX, view.animals[0].leanZ) > 0.001)
  const upstream = w.field.add(lily.mouth.clone(), 'plankton', 'ambient')
  resolveMeals(w)
  assert(upstream.gone && lily.meals === 1)
  assert(!lily.danger)
  console.log('Fixed holdfast, contact response, feeding interruption and recovery in replay passed')
}
// Only discard animals beyond both ranges. Preserve ordering to avoid
// rounding differences in the alignment and separation vector sums.
for (const zone of scenes) {
  const w = world(zone.index)
  for (let sample = 0; sample < 3; sample++) {
    nearPairs(w.animals, w.nearby)
    for (const a of w.animals) {
      const neighbors = w.animals.filter((b) => {
        if (a === b || a.respawn > 0 || b.respawn > 0) return false
        const distance = a.p.distanceTo(b.p)
        return (
          distance <= 0.52 * (a.length + b.length) + 0.46 || (a.shoal && a.id === b.id && distance <= 2.8)
        )
      })
      assert.deepEqual(
        w.nearby[a.slot].map((b) => b.slot),
        neighbors.map((b) => b.slot)
      )
    }
    w.animals.at(-1).respawn = sample === 0 ? 2 : 0
    tick(w, 0.1)
  }
}
assert.deepEqual(Object.keys(profiles).sort(), Object.keys(species).sort())
for (const profile of Object.values(profiles))
  if (!profile.anchored) assert(profile.cruise > 0 && profile.burst > profile.cruise)
{
  const w = world(0)
  const [a, b, c] = isolate(w, 'anomalocaris', 'pikaia', 'pikaia')
  a.hunting = b
  put(b, a.mouth.clone().add(vec(0.43, 0, 0)))
  put(c, b.p.clone().add(vec(1.72, 0, 0)))
  w.time = 5
  senseRisk(w)
  assert(b.panic > 0)
  assert(!c.danger && !c.warning)
  w.time += 0.1
  senseRisk(w)
  assert.equal(c.warning, 0, 'A whole school reacted instantly')
  w.time += 0.2
  senseRisk(w)
  assert(c.warning > 0 && !c.danger, 'A warning did not travel to the neighboring fish')
  assert.equal(w.stats.alerts, 1)
  assert.equal(w.events[0].type, 'school')
}
{
  const w = world(0)
  const [a, b] = isolate(w, 'anomalocaris', 'pikaia')
  a.hunting = b
  a.strike = 0.4
  put(b, a.p.clone().sub(vec(0.1, 0, 0)))
  resolveHunts(w)
  assert.equal(w.catches, 0, 'A predator captured prey behind its head')
  put(b, a.mouth.clone())
  a.strike = 0
  resolveHunts(w)
  assert.equal(w.catches, 0, 'A predator captured prey without striking')
  const before = b.generation
  a.strike = 0.4
  w.player = b
  resolveHunts(w)
  assert.equal(w.catches, 1, 'A piloted animal was incorrectly protected')
  assert(b.swallow > 0 && b.respawn >= 19 && b.respawn < 48)
  assert(a.satiety > 0.6 && a.feeding > 0 && a.cooldown > 0)
  assert(w.field.food.some((f) => f.kind === 'remains' && f.origin === 'hunt'))
  assert.equal(w.count, 1)
  const at = w.events.find((e) => e.type === 'capture')
  w.player = null
  w.setPredation(false)
  tick(w, 18)
  assert.equal(w.count, 1)
  tick(w, 31)
  assert.equal(w.count, 2)
  assert.equal(w.stats.arrivals, 1)
  assert.equal(b.generation, before + 1)
  assert.equal(w.catches, 1)
  assert.notEqual(w.resolve({ ...at, a: null }), b, 'A new generation inherited the old identity')
}
{
  const w = world(0)
  const [a, b] = isolate(w, 'anomalocaris', 'pikaia')
  put(a, vec(-3.2, -0.99, 0))
  put(b, vec(1.04, -1.45, 0))
  senseHunting(w, 0.1)
  assert.equal(a.hunting, b)
  w.habitat.addRock(0, -2.45, 0, 0.68, 1.94)
  assert(w.habitat.occluded(a.mouth, b.p))
  const last = a.observed.clone()
  senseHunting(w, 0.1)
  prepareMotion(w, a)
  assert.equal(a.action, 'search')
  assert(a.goal.distanceTo(last) < 0.2)
  for (let i = 0; i < 7; i++) senseHunting(w, 0.1)
  assert.equal(a.hunting, null)
  assert.equal(w.events.find((e) => e.type === 'escape').reason, 'cover')
  const eye = vec(-3, -1.72, 0),
    target = vec(1, -1.51, 0)
  const d = eye.distanceTo(target)
  clearView(w.habitat, eye, target)
  assert(eye.y > -0.52)
  assert(Math.abs(d - eye.distanceTo(target)) < 0.001)
}
{
  const w = world(5)
  const [a, b] = isolate(w, 'shrimp', 'shrimp')
  put(b, a.p.clone().add(vec(0.33, 0.08, 0.1)))
  const f = w.field.add(a.mouth.clone(), 'remains', 'offer')
  a.food = b.food = f
  const initial = b.satiety
  resolveMeals(w)
  assert.equal(w.stats.offered, 1)
  assert.equal(w.field.consumers.get(a.id), 1)
  assert.equal(w.stats.scavenged, 1)
  assert.equal(w.eaten, 1)
  assert(b.yieldTime > 0 && b.rival === a)
  assert.equal(w.events[0].type, 'compete')
  assert.equal(w.events[0].b, b)
  assert.equal(w.field.consume(b, f), false)
  assert.equal(b.satiety, initial)
  assert.equal(w.eaten, 1)
  for (let i = 0; i < 16; i++) w.field.patch(a.p, 'mixed', 18)
  assert.equal(w.field.food.length, MAX_PARTICLES)
  assert(w.field.food.every((f) => f.life > 0))
}
{
  const w = world(1)
  const [a] = isolate(w, 'aegirocassis')
  a.yaw = 1.23
  a.pitch = 0.46
  a.bank = 0.29
  put(a, vec(0, 0.28, 0))
  a.sieve.previous.copy(a.sieve.frame)
  a.lastMouth.copy(a.mouth)
  const local = (x, y = 0, z = 0) =>
    vec(x, y, z).divide(a.sieve.scale).applyQuaternion(a.sieve.frame.clone().invert()).add(a.mouth)
  const outside = w.field.add(local(0, 1.12), 'plankton', 'ambient')
  const settled = w.field.add(local(0, 0, 0.71), 'plankton', 'ambient')
  settled.settled = true
  const debris = w.field.add(local(0), 'remains', 'ambient')
  assert.equal(filterContact(a, outside), Infinity)
  assert.equal(filterContact(a, settled), Infinity)
  resolveMeals(w)
  assert(!outside.gone && !debris.gone && !settled.gone)
  const drifting = w.field.add(local(2), 'plankton', 'offer')
  drifting.before.copy(local(-2))
  assert(Math.abs(filterContact(a, drifting) - 0.25) < 1e-6)
  resolveMeals(w)
  assert.equal(a.meals, 1)
  assert.equal(w.events[0].type, 'filter')
  assert.equal(w.events[0].particle, drifting.serial)
  assert.equal(a.mode, '여과 섭식')
  assert.equal(w.field.consumers.get(a.id), 1)
  a.satiety = 0.98
  assert.equal(filterContact(a, drifting), Infinity)
  w.field.food = []
  a.satiety = 0.28
  a.feeding = 0
  const single = w.field.add(local(3, 0, 1.4), 'plankton', 'ambient')
  const cloud = w.field.add(local(3, 0, -1.4), 'plankton', 'ambient')
  for (let i = 0; i < 4; i++) w.field.add(local(3.2, 0.17 * i, -1.4), 'plankton', 'ambient')
  assert(w.field.concentration(cloud, a) > w.field.concentration(single, a))
  assert.notEqual(w.field.select(a), single)
  console.log('Oriented filter, particle sweep, satiety and food density passed')
}
{
  const w = world(4)
  const [angler, fish, jelly, vampire] = isolate(w, 'angler', 'lantern', 'crown', 'vampire')
  put(fish, angler.mouth.clone().add(vec(2.1, 0, 0)))
  put(jelly, vec(-3, 0, -3))
  senseHunting(w, 0.1)
  assert.equal(angler.lureTarget, fish)
  assert.equal(fish.enticed, angler)
  assert(!angler.hunting)
  put(fish, angler.bait.clone())
  senseHunting(w, 0.1)
  assert.equal(angler.hunting, fish)
  put(jelly, angler.mouth.clone().add(vec(0, 0.15, 0)))
  senseRisk(w)
  assert(jelly.flash > 0 && angler.warning > 0 && !angler.hunting)
  assert.equal(w.events.filter((e) => e.type === 'flash').length, 1)
  senseRisk(w)
  assert.equal(w.events.filter((e) => e.type === 'flash').length, 1)
  w.field.add(vampire.mouth.clone(), 'plankton', 'offer')
  assert.equal(w.field.select(vampire), null, 'Vampire squid targeted wrong food')
  const snow = w.field.add(vampire.mouth.clone(), 'snow', 'offer')
  assert.equal(w.field.select(vampire), snow)
  w.setPredation(false)
  assert(!angler.hunting && !fish.enticed)
}
{
  const w = world(3)
  const [a, b] = isolate(w, 'lantern', 'lantern')
  put(a, vec())
  put(b, vec(0, 0.01, 0))
  contactPass(w, STEP)
  assert(a.p.distanceTo(b.p) > 0.06)
  const h = w.habitat
  h.cycle = false
  h.setHour(12)
  prepareMotion(w, a)
  const base = a.goal.y
  h.setHour(0)
  prepareMotion(w, a)
  assert(a.goal.y > base + 0.9, 'No diel migration')
  assert.equal(h.clock, '00:00')
  for (let i = 0; i < 1440; i++) {
    h.setHour(i / 60)
    assert.equal(h.clock, String(Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0'))
  }
  h.current = 0
  assert(h.flow(vec()).length() === 0)
  const deep = world(5).habitat
  deep.current = 0
  assert.equal(deep.illumination, 0)
  const [x, z, tall] = VENTS[0]
  assert(deep.flow(vec(x, tall - 3.35, z)).y > 0.63)
}
console.log(
  'Passed contact, escape, alarm propagation, shelter, feeding, attraction, light, depth and generation tests'
)
{
  const a = world(4),
    b = world(4)
  const film = new Recording(a)
  for (let i = 0; i < (HISTORY_SECONDS + 8) / STEP; i++) {
    a.tick()
    film.write()
    b.tick()
    if (i % 19 === 0) film.read(Math.max(film.earliest, film.latest - 1.74))
  }
  assert.equal(film.latest - film.earliest, HISTORY_SECONDS)
  assert(!film.available({ time: 4 }))
  assert(film.available({ time: film.latest - 3 }))
  assert.equal(film.frames.length, 1 + 15 * HISTORY_SECONDS)
  const position = a.animals[0].p.clone()
  const scene = film.read(film.latest)
  assert(scene.animals[0].p.distanceTo(position) < 0.0001)
  const prev = film.read(film.latest - 2).animals[0]
  assert(prev.p.distanceTo(position) > 0.01)
  prev.mesh = { position: prev.p, visible: true }
  const points = Array.from({ length: 64 }, () => vec())
  const n = film.path(prev, film.latest - 2, points, 3.6)
  assert(n > 44 && n <= 56)
  for (const v of points.slice(0, n)) assert(Number.isFinite(v.sampleTime + v.length()))
  film.read(film.earliest + 0.314)
  film.read(film.latest)
  assert.deepEqual(
    a.animals.map((x) => x.p.toArray()),
    b.animals.map((x) => x.p.toArray())
  )
  assert.equal(a.catches, b.catches)
  assert.equal(a.rng(), b.rng())
  console.log('90-second history wraparound and replay independence passed')
}
{
  const w = world(4)
  const squid = w.animals.find((a) => a.id === 'vampire')
  tick(w, 3)
  for (const part of squid.strands.parts) {
    for (let i = 1; i <= LINKS; i++) {
      assert(Number.isFinite(part.current[i].length()))
      assert(part.current[i].distanceTo(part.current[i - 1]) <= (1.35 * squid.length) / LINKS)
    }
  }
  const initial = squid.strands.parts[0].current[LINKS].clone()
  const fake = { kind: 'snow', p: initial }
  assert(catchSnow(squid, fake))
  assert(!catchSnow(squid, fake), 'Material collected twice during ingestion')
  for (let i = 0; i < 23; i++) advanceThreads(w, squid, STEP)
  const tip = squid.strands.parts[0].current[LINKS]
  assert(tip.distanceTo(squid.p) < initial.distanceTo(squid.p))
  assert(!catchSnow(squid, { kind: 'plankton', p: tip }))
  console.log('Filament length, retraction and contact passed')
}
{
  const w = world(0)
  const [a] = isolate(w, 'anomalocaris')
  a.vel.set(2.5, 0, 0)
  shedWakes(w)
  assert.equal(w.wakes.length, 1)
  const wake = w.wakes[0]
  const sample = wake.p.clone().add(vec(0.38, 0.01, 0))
  const drift = disturb(w.wakes, 0.05, sample, vec())
  assert(drift.length() > 0.02 && Math.abs(drift.z) > 0.01)
  assert.equal(disturb(w.wakes, 0.05, sample, vec(), a).length(), 0)
  assert.equal(disturb(w.wakes, LIFETIME + 0.01, sample, vec()).length(), 0)
  assert.equal(disturb(w.wakes, 0.1, sample.clone().add(vec(12, 0, 0)), vec()).length(), 0)
  console.log('Transient wake locality, decay and no self-propulsion passed')
}
const unique = new Set(),
  seen = new Set()
for (const zone of scenes) {
  const w = world(zone.index, true)
  const n = w.count
  assert.equal(w.animals[0].id, zone.main)
  assert.deepEqual(new Set(w.animals.map((a) => a.id)), new Set(zone.list))
  for (const a of w.animals) {
    if (!a.low && !a.anchored) assert(a.p.y >= clearanceFloor(w.habitat, a), a.id + ' spawned inside a ledge')
    for (const b of w.animals) {
      if (a.slot < b.slot)
        assert(
          trunkOverlap(a, b, vec()) <= 0,
          zone.slug + ' starts with intersecting ' + a.id + ' ' + a.slot + ' / ' + b.id + ' ' + b.slot
        )
    }
  }
  let attacks = 0,
    minimum = n
  w.onEvent = (e) => {
    seen.add(e.type)
    if (e.type === 'capture') {
      attacks++
      assert(prey[e.a.id].includes(e.b.id))
      assert(e.a.mouth.distanceTo(e.b.p) < 1.15)
      assert(!e.a.hunting)
    }
    if (e.type === 'compete') {
      assert(e.a !== e.b && e.b.rival === e.a)
      assert(e.b.mouth.distanceTo(e.p) < 1.19)
    }
  }
  for (let i = 0; i < 190 / STEP; i++) {
    w.tick()
    if (i % 5) continue
    minimum = Math.min(minimum, w.count)
    assert.equal(w.count, n - w.catches + w.stats.arrivals)
    assert(w.events.length <= 384 && w.history.length <= 121 && w.effects.length <= 30)
    assert(w.field.food.length <= MAX_PARTICLES)
    for (const a of w.animals) {
      unique.add(a.id)
      assert(a.satiety >= 0 && a.satiety <= 1 && a.endurance >= 0 && a.endurance <= 1)
      assert(Number.isFinite(a.p.lengthSq() + a.vel.lengthSq() + a.heartbeat + a.yaw + a.pitch + a.bank))
      if (a.respawn <= 0 && !w.habitat.pelagic) assert(a.p.y >= w.habitat.height(a.p.x, a.p.z) - 0.04)
    }
  }
  assert.equal(w.catches, attacks)
  assert(attacks + w.stats.escapes > 0)
  assert(minimum > n * 0.6)
  console.log(
    zone.name,
    'food',
    w.eaten,
    'captures',
    attacks,
    'escapes',
    w.stats.escapes,
    'lowest count',
    minimum
  )
  w.setPredation(false)
  tick(w, 50)
  assert.equal(w.catches, attacks)
  assert.equal(w.count, n, 'No migration after last capture')
  assert(w.animals.every((a) => !a.hunting && !a.lureTarget))
}
for (const key of [
  'lure',
  'capture',
  'strike',
  'escape',
  'school',
  'compete',
  'scavenge',
  'collect',
  'graze',
  'flash',
  'arrive',
])
  assert(seen.has(key), key + ' was never observed')
assert.equal(unique.size, Object.keys(species).length)
console.log(scenes.length + ' sustained ecosystem tests passed')
