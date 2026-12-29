// Exercise the same shader inputs as a close-up. No GPU, wall clock or
// post-seek warm-up is required to recover a pose.
import assert from 'node:assert/strict'
import { Mesh, Object3D } from 'three'
import { scenes } from '../src/data.js'
import { Ocean } from '../src/engine.js'
import { vec } from '../src/geometry.js'
import { livingMaterial } from '../src/shaders.js'
import { modelFor } from '../src/models/library.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { moveJoints } from '../src/ecology/anatomy.js'
import { Recording } from '../src/ecology/recording.js'
import { advanceStroke, reverseSpan } from '../src/ecology/propulsion.js'
import { attachPose, remember, pose } from '../src/ecology/visuals.js'
import { drawSediment } from '../src/ecology/sediment.js'
import { drawTips } from '../src/ecology/arm-light.js'
import { intakePose, freeParticle } from '../src/ecology/intake.js'
import { LINKS, advanceThreads, catchSnow } from '../src/ecology/filaments.js'
import { advanceArms } from '../src/ecology/ribbons.js'
import { chainLength, zooids } from '../src/ecology/salps.js'
import { shellExperiment } from '../src/ecology/experiment.js'
import { Playback } from '../src/rendering/playback.js'

const world = (slug) => new Ecosystem(scenes.find((z) => z.slug === slug))

// One slow 4× frame can span many physics ticks. Keep every recorded
// sample and exactly the same final interpolation interval as single steps.
{
  function dive() {
    const w = Ecosystem.live(scenes[0], undefined, { population: 96, offshore: 48 })
    for (const a of w.animals) a.previous = { p: a.p.clone() }
    return Object.assign(Object.create(Ocean.prototype), {
      world: w,
      zone: w.zone,
      habitat: w.habitat,
      animals: w.animals,
      recording: new Recording(w),
      speed: 4,
      accumulator: 0,
      running: true,
      ocean: { current: { value: 1 }, time: {}, tissue: {}, tide: {}, daylight: {} },
      dive: { sample() {} },
    })
  }
  const fast = dive()
  const reference = dive()
  for (const ticks of [1, 4, 15, 3, 7]) {
    fast.step((STEP * ticks) / fast.speed)
    for (let i = 0; i < ticks; i++) reference.advanceTick()
    assert.equal(fast.world.ticks, reference.world.ticks)
    for (const a of fast.animals) assert.deepEqual(a.previous, reference.animals[a.slot].previous)
  }
  for (let i = 0; i <= reference.recording.last; i++)
    assert.deepEqual(fast.recording.frames[i].body, reference.recording.frames[i].body)
}

// The first step of a short meal starts near the neutral jaw, and
// missing a shell closes the graspers from the exact contact pose.
{
  const w = world('cambrian')
  const a = w.animals.find((v) => v.id === 'trilobite')
  w.field.consume(a, w.field.add(a.mouth.clone(), 'snow', 'offer'))
  a.bite -= STEP
  moveJoints(a, STEP)
  assert(a.grip > 0 && a.grip < 0.19, 'Particle pickup started mid-bite')
  const film = shellExperiment({ world: w }, 'slip')
  const event = film.world.events.find((e) => e.type === 'slip')
  const grip = (i) => film.read(event.time + i * STEP).animals[event.a.slot].grip
  assert(grip(0) < -0.3 && grip(8) > 0.5 && grip(19) < -0.16)
  for (let i = 1; i < 29; i++) assert(Math.abs(grip(i) - grip(i - 1)) < 0.18)
}

// Board, hide or leave on an odd tick. The host and passenger links,
// movement label and body must change together, even when seeking back.
for (const [slug, id, hostId] of [
  ['fall', 'kingcrab', 'seapig'],
  ['veil', 'brotula', 'phantom'],
]) {
  const w = world(slug)
  const a = w.animals.find((v) => v.id === id)
  const host = w.animals.find((v) => v.id === hostId)
  const ride = id === 'kingcrab'
  const link = ride ? 'carrier' : 'host'
  const sheltered = ride ? 'riding' : 'hiddenAmongArms'
  a[link] = host
  a[sheltered] = false
  const film = new Recording(w)
  for (let i = 1; i <= 4; i++) {
    w.ticks = i
    w.time = i * STEP
    a[sheltered] = i <= 2
    a.mode = i <= 2 ? 'shelter' : 'leave'
    if (i > 2) a[link] = null
    film.write()
  }
  for (const tick of [0.99, 1, 3, 2.99, 4, 1.5, 0]) {
    const list = film.read(tick * STEP).animals
    const r = list[a.slot],
      other = list[host.slot]
    assert.equal(r[sheltered], tick >= 1 && tick < 3)
    assert(r[link] === (tick < 3 ? other : null))
    if (tick >= 1) assert.equal(r.mode, tick < 3 ? 'shelter' : 'leave')
    if (ride) assert.equal(other.passenger === r, r.riding)
  }
}

function model(a) {
  const mesh = (a.mesh = new Mesh(undefined, livingMaterial({}, 0.52, 0)))
  mesh.scale.setScalar(a.length / 5.25)
  attachPose(a)
  return mesh.material.uniforms
}

// Probe, lift and stir at the same place after seeking. A crab carried
// above the bottom, and legs in mid-swing, must not produce new silt.
for (const [zone, id] of [
  ['fall', 'seapig'],
  ['hadal', 'elpidia'],
  ['fall', 'kingcrab'],
]) {
  const w = world(zone)
  const a = w.animals.find((v) => v.id === id)
  w.habitat.height = () => 0
  a.p.set(0, a.profile.clearance * a.length + 0.025, 0)
  a.lastPosition.copy(a.p)
  a.yaw = a.bank = a.pitch = a.entering = 0
  a.vel.set(0.12, 0, 0)
  a.riding = false
  const film = new Recording(w)
  const r = film.objects[a.slot]
  const geometry = modelFor(id)
  const { min, max } = geometry.boundingBox
  const ring = geometry.userData.tentacles
  const u = model(r)
  r.mesh.userData.full = geometry
  r.scale = a.length / (max.x - min.x)
  if (ring) {
    const f = w.field.add(vec(a.profile.reach * a.length, 0.035, 0), 'snow', 'offer')
    f.settled = true
    w.field.consume(a, f)
  }
  const e = w.effects.find((x) => x.type === 'intake')
  for (let i = 1; i <= 20; i++) {
    w.time = i * STEP
    w.ticks = i
    a.lastPosition.copy(a.p)
    a.p.addScaledVector(a.vel, STEP)
    a.bite = Math.max(0, a.bite - STEP)
    moveJoints(a, STEP)
    film.write()
  }
  const sample = (tick) => {
    const time = tick * STEP
    const view = film.read(time)
    pose(r, view.alpha, time, view.habitat)
    const p = vec()
    if (ring) {
      assert(intakePose(view, e, time, view.alpha, p) > 0)
      assert(p.y >= 0)
      if (tick === 0) assert(p.distanceTo(e.p) < 1e-6)
      if (tick === 12)
        assert(
          p.distanceTo(
            ring.mouth.clone().multiplyScalar(r.scale).applyQuaternion(r.mesh.quaternion).add(r.mesh.position)
          ) < 1e-6
        )
    }
    const silt = []
    const dots = { put: (...v) => silt.push(...v) }
    drawSediment(r, view.habitat, time, dots)
    assert(silt.length && silt.every(Number.isFinite))
    const size = silt.length
    if (!ring) r.riding = true
    else for (let j = 0; j < r.gait.feet.length; j++) u.feet.value[j * 3 + 1] += (0.24 * a.length) / r.scale
    drawSediment(r, view.habitat, time, dots)
    assert.equal(silt.length, size)
    return [...p, ...silt]
  }
  const before = sample(4.5)
  sample(12)
  sample(0)
  assert.deepEqual(sample(4.5), before)
}

// The same morsel in mid-water and on the bottom should elicit
// different braking and head angles. Replay the instant *after* the
// claim, when the food target has already been released.
for (const id of ['saca', 'loganellia', 'belantsea', 'alicella', 'hirondellea']) {
  const w = world(scenes.find((z) => z.list.includes(id)).slug)
  const a = w.animals.find((x) => x.id === id)
  const film = new Recording(w)
  const r = film.objects[a.slot]
  model(a)
  model(r)
  a.p.set(0, 0.39 * a.length, 0)
  a.yaw = a.pitch = a.bank = a.yawRate = 0
  a.mouth.set(a.profile.reach, 0.39 + a.profile.offset, 0).multiplyScalar(a.length)
  a.steer.set(a.profile.cruise, 0, 0)
  a.vel.copy(a.steer)
  a.action = 'forage'
  const f = (a.food = w.field.add(a.mouth.clone(), 'snow', 'offer'))
  f.p.y = 0.052 * a.length
  const bed = { height: () => 0 }
  let brake, live
  for (let i = 1; i <= 34; i++) {
    w.time = STEP * i
    w.ticks = i
    if (i === 7) f.settled = true
    if (i === 13) w.field.consume(a, f)
    a.bite = Math.max(0, a.bite - STEP)
    film.write()
    if (i === 6) {
      assert.equal(a.dip, 0)
      brake = a.stroke.z
    }
    if (i === 13) {
      assert.equal(a.food, null)
      assert(a.dip > 0.17 && a.stroke.z > brake)
      pose(a, 1, w.time, bed)
      live = a.mesh.rotation.z
      pose(a, 1, w.time, { height: () => 0.365 * a.length })
      assert(a.mesh.rotation.z - live > 0.16, id + ' did not avoid the ledge')
    }
  }
  assert(a.dip < 0.035, id + ' did not recover')
  for (const i of [13, 6, 34, 13]) {
    const view = film.read(i * STEP)
    pose(r, view.alpha, i * STEP, bed)
    if (i === 13) assert(Math.abs(r.mesh.rotation.z - live) < 1e-6)
  }
  const e = w.effects.find((x) => x.type === 'intake' && x.particle === f.serial)
  assert(e.fromBed)
  const point = vec()
  for (let i = 0; i < 31; i++) {
    const t = e.time + (i * STEP) / 2
    const view = film.read(t)
    pose(r, view.alpha, t, bed)
    assert(intakePose({ ...view, habitat: bed }, e, t, view.alpha, point) > 0)
    if (!i) assert(point.distanceTo(f.p) < 1e-6)
    assert(point.y >= 0, id + ' carried food through the bottom')
  }
}

for (const [zone, id] of [
  ['edge', 'salp'],
  ['midnight', 'vampire'],
  ['veil', 'phantom'],
]) {
  const w = world(zone)
  const a = w.animals.find((x) => x.id === id)
  if (a.arms) advanceArms(w, a, STEP)
  if (a.strands) advanceThreads(w, a, STEP)
  const anchor = a.arms?.[1].current[12] ?? a.strands?.parts[0].current[LINKS] ?? a.mouth
  const f = w.field.add(anchor.clone(), a.sieve ? 'plankton' : 'snow', 'offer')
  const film = new Recording(w),
    r = film.objects[a.slot],
    u = model(r)
  w.time = STEP
  w.ticks = 1
  if (a.strands) assert(catchSnow(a, f))
  w.field.consume(a, f, 0, a.sieve ? 3 : undefined)
  const e = w.effects.find((x) => x.particle === f.serial)
  assert(e && e.type === 'intake')
  film.write()
  for (let i = 2; i <= 46; i++) {
    w.time = i * STEP
    w.ticks = i
    a.heartbeat += 0.072
    if (a.strands) advanceThreads(w, a, STEP)
    if (a.arms) advanceArms(w, a, STEP)
    film.write()
  }
  function sample(t) {
    const at = e.time + t * e.span
    const view = film.read(at)
    const p = vec()
    pose(r, view.alpha, at)
    assert(intakePose(view, e, at, view.alpha, p) > 0)
    return p
  }
  assert(sample(0).distanceTo(e.p) < 1e-6)
  const early = sample(0.2)
  if (a.strands) {
    assert.equal(e.thread, 0)
    const part = r.strands.parts[0]
    const target = vec().lerpVectors(part.previous[e.joint], part.current[e.joint], film.preview.alpha)
    assert(early.distanceTo(target) < 1e-6)
  } else if (a.sieve) {
    const local = r.mesh.worldToLocal(sample(0.31)).multiplyScalar((r.mesh.scale.x * chainLength) / r.length)
    assert(Math.abs(local.x - zooids[3].x - 0.495) < 0.013 && Math.abs(local.y - zooids[3].y) < 0.06)
  } else assert.equal(e.arm, 1)
  let last = sample(0)
  for (let i = 1; i < 120; i++) {
    const p = sample(i / 120)
    assert(last.distanceTo(p) < 0.14 * r.length, id + ' intake discontinuity')
    last = p
  }
  assert(early.distanceTo(sample(0.2)) < 1e-6)
  assert(Number.isFinite(u.brace.value))
}
console.log('Separate salp inlets, oral arms and filament transfers follow the recorded contact on seek')

// The first flash is a discrete event. A bright arm must not anticipate
// the pulse or leave the first cloud behind when seeking to an odd tick.
{
  const w = world('midnight')
  const a = w.animals.find((x) => x.id === 'vampire')
  const film = new Recording(w)
  const r = film.objects[a.slot]
  const { min, max } = modelFor(a.id).boundingBox
  for (const actor of [a, r]) {
    model(actor)
    actor.scale = actor.length / (max.x - min.x)
  }
  const tips = (actor, time, alpha) => {
    pose(actor, alpha, time, w.habitat)
    const dots = []
    drawTips(actor, time, { put: (x, y, z) => dots.push(vec(x, y, z)) })
    return dots
  }
  remember(a)
  w.pulse(a.p)
  w.tick()
  film.write()
  assert.equal(tips(a, STEP * 0.9, 0.9).length, 0)
  const light = tips(a, STEP, 1)
  assert.equal(light.length, 16)
  const mucus = w.effects.find((e) => e.origin === 'mucus')
  mucus.spray.forEach(({ p }, i) => assert(p.distanceTo(light[2 * i]) < a.length * 0.001))
  w.tick()
  film.write()
  for (const tick of [1, 0.9, 1]) {
    const view = film.read(tick * STEP)
    const dots = tips(r, tick * STEP, view.alpha)
    assert.equal(dots.length, tick === 1 ? light.length : 0)
    dots.forEach((p, i) => assert(p.distanceTo(light[i]) < 1e-5))
  }
}

{
  const w = world('cambrian')
  const a = w.animals[0]
  const u = model(a)
  a.vel.set(0.2 * a.profile.burst, 0, 0)
  a.yawRate = -0.6
  remember(a)
  a.vel.multiplyScalar(3)
  a.grip = 0.8
  a.yawRate = 0.6
  a.chew = 0.72
  pose(a, 0.25, STEP * 0.25, w.habitat)
  assert.equal(u.bite.value, 0.2)
  assert.equal(u.chew.value, 0.18)
  assert(Math.abs(u.drive.value - 0.3) < 1e-6)
  assert(Math.abs(u.curve.value + 0.3) < 1e-6)
  assert.equal(a.grip, 0.8)
}
{
  const w = world('cambrian')
  const a = w.animals.find((x) => x.id === 'pikaia')
  const b = w.animals.find((x) => x.id === 'marrella')
  const f = w.field.add(a.mouth.clone(), 'plankton', 'offer')
  a.vel.setScalar(0)
  b.vel.setScalar(0)
  const film = new Recording(w)
  const r = film.objects[a.slot]
  model(r)
  w.ticks = 1
  w.time = STEP
  f.p.x += 0.08
  w.field.consume(a, f)
  assert(freeParticle(f, 0.5 * STEP, 0.5, vec()))
  assert(!freeParticle(f, STEP, 1, vec()))
  a.vel.x = 0.79
  a.grip = 0.43
  film.write()
  w.ticks = 2
  w.time = STEP * 2
  a.vel.x = 0.51
  b.vel.z = 0.46
  a.grip = 0.62
  film.write()
  const sample = (t) => film.read(t * STEP)
  assert(sample(0.99).field.food.some((x) => x.serial === f.serial))
  assert(!sample(0.99).effects.some((e) => e.particle === f.serial))
  const view = sample(1)
  const event = view.effects.find((e) => e.particle === f.serial)
  assert(event && !view.field.food.some((x) => x.serial === f.serial))
  pose(r, view.alpha, STEP)
  const point = vec()
  assert(intakePose(view, event, STEP, view.alpha, point) > 0 && point.distanceTo(f.p) < 1e-6)
  assert(Math.abs(r.vel.x - 0.79) < 1e-6 && Math.abs(r.grip - 0.43) < 1e-6)
  assert(Math.abs(view.animals[b.slot].vel.z - 0.23) < 1e-6)
  assert(Math.abs(sample(1.5).animals[a.slot].vel.x - 0.65) < 1e-6)
  assert(Math.abs(sample(0.5).animals[a.slot].grip - 0.215) < 1e-6)
  const before = b.p.clone()
  b.generation++
  b.p.x += 20
  w.ticks = 4
  w.time = STEP * 4
  film.write()
  assert(sample(3.99).animals[b.slot].p.distanceTo(before) < 1e-5)
  assert(sample(4).animals[b.slot].p.distanceTo(b.p) < 1e-5)
}
{
  const film = shellExperiment({ world: world('cambrian') }, 'slip')
  const e = film.world.events.find((x) => x.type === 'slip')
  const observer = { camera: new Object3D(), controls: { target: vec() }, ocean: { current: { value: 1 } } }
  const play = new Playback(observer, e, true, film)
  const jaw = model(play.actor),
    toes = model(play.other)
  const read = (dt) => {
    const view = play.sample(dt)
    for (const a of [play.actor, play.other]) pose(a, view.alpha, play.at, view.habitat)
    return [
      jaw.drive.value,
      jaw.bite.value,
      ...jaw.curl.value,
      ...toes.feet.value,
      ...play.other.mesh.position,
    ]
  }
  const at = e.time + 1.81
  play.playing = false
  play.at = at
  const expected = read(0)
  for (const rate of [0.25, 0.5, 1]) {
    play.rate = rate
    play.at = at - rate
    play.playing = true
    let sample
    for (let i = 0; i < 60; i++) sample = read(1 / 60)
    assert(sample.every((v, i) => Math.abs(v - expected[i]) < 1e-6))
    play.loop = true
    play.at = play.end
    read(1 / 60)
    assert.equal(play.at, play.loopStart)
    play.at = at
    play.playing = false
    assert.deepEqual(read(0.1), expected)
  }
}
for (const id of ['shrimp', 'krill', 'glass', 'stenoconites', 'copepod']) {
  const w = world(scenes.find((z) => z.list.includes(id)).slug)
  const a = w.animals.find((x) => x.id === id)
  const film = new Recording(w)
  const span = reverseSpan(a)
  a.action = 'flee'
  a.startled = STEP
  a.steer.set(-a.profile.burst, 0, 0)
  const samples = []
  for (let i = 1; i <= 24; i++) {
    w.ticks = i
    w.time = i * STEP
    a.flip = Math.max(0, span - (i - 1) * STEP)
    a.panic = 1
    a.vel.lerp(a.steer, 0.19)
    if (i * STEP > 0.44 && id === 'copepod') a.action = 'cruise'
    film.write()
    samples.push([a.flip, a.stroke.w])
  }
  const peek = (i) => film.read(STEP * i).animals[a.slot]
  assert(peek(0.99).flip === 0)
  for (const i of [4, 1, 3, 22, 2, 10, 24]) {
    const r = peek(i)
    const [timer, kick] = samples[i - 1]
    assert(Math.abs(r.flip - timer) < 1e-6, id + ' reverse timer')
    assert(Math.abs(r.stroke.w - kick) < 0.0021, id + ' escape stroke')
  }
  assert(samples[0][1] > 0.2 && Math.max(...samples.map((s) => s[1])) > 0.93 && samples.at(-1)[1] === 0, id)
  a.steer.set(a.profile.burst, 0, 0)
  a.vel.copy(a.steer)
  advanceStroke(a, w.time, STEP)
  assert.equal(a.stroke.w, 0, id + ' folded during forward swimming')
}
{
  const w = world('cambrian')
  const a = w.animals[0]
  new Recording(w)
  a.stream.set(0.53, 0, 0.12)
  a.vel.copy(a.stream)
  a.steer.setScalar(0)
  a.yawRate = 0
  const steps = (n) => {
    for (let i = 0; i < n; i++) advanceStroke(a, i * STEP, STEP)
  }
  steps(60)
  assert(a.stroke.x < 0.02, 'Passive drift generated thrust')
  a.steer.set(a.profile.burst, 0, 0)
  steps(2)
  assert(a.stroke.x > 0.5 && a.stroke.x > a.stroke.y, 'Stroke did not lead the body')
  a.vel.add(a.steer)
  steps(30)
  a.release = 0.9
  a.steer.setScalar(0)
  steps(4)
  assert(a.stroke.x < 0.39 && a.stroke.y > a.stroke.x && a.stroke.z > 0.61, 'No trailing deceleration')
}
console.log(
  'Live interpolation, contact timing, slow playback, drift, acceleration, braking and escape strokes passed'
)
