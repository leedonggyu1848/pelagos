// Exercise the same shader inputs as a close-up. No GPU, wall clock or
// post-seek warm-up is required to recover a pose.
import assert from 'node:assert/strict'
import { Mesh, Object3D } from 'three'
import { scenes } from '../src/data.js'
import { vec } from '../src/geometry.js'
import { livingMaterial } from '../src/shaders.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { Recording } from '../src/ecology/recording.js'
import { attachPose, remember, pose } from '../src/ecology/visuals.js'
import { intakePose, freeParticle } from '../src/ecology/intake.js'
import { shellExperiment } from '../src/ecology/experiment.js'
import { Playback } from '../src/rendering/playback.js'

const world = (slug) => new Ecosystem(scenes.find((z) => z.slug === slug))
function model(a) {
  const mesh = (a.mesh = new Mesh(undefined, livingMaterial({}, 1, 0.52, 0)))
  mesh.scale.setScalar(a.length / 5.25)
  attachPose(a)
  return mesh.material.uniforms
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
console.log(
  'Live joint interpolation, midpoint transfers, generation cuts, slow playback, looping and seeking passed'
)
