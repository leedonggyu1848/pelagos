import { vec } from '../src/geometry.js'
import { Object3D } from 'three'
import { restThreshold } from '../src/behavior/maintenance.js'
import { shellPose } from '../src/rendering/exuviae.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scenes } from '../src/data.js'
import { Habitat } from '../src/ecology/habitat.js'
import { STEP } from '../src/ecology/world.js'
import { Recording } from '../src/ecology/recording.js'
import { tank } from '../src/lab/tank.js'
import { ventPosition } from '../src/behavior/digestion.js'

const fixture = (id, task = 'free', other = '', extra = {}) => {
  const zone = scenes.find((z) => z.list.includes(id) && (!other || z.list.includes(other)))
  return tank(zone, new Habitat(zone), {
    id,
    task,
    other,
    x: -1,
    y: 1,
    z: 0,
    dx: 1,
    dy: 0,
    dz: 0,
    yaw: 0,
    turn: 0,
    seed: 3232,
    satiety: 0.61,
    endurance: 0.94,
    fatigue: 0.24,
    ...extra,
  })
}
const advance = (w, n, track) => {
  for (let i = 0; i < n; i++) {
    w.tick()
    track?.write()
  }
}
test('Digestion follows a real meal, emits once at the vent, sinks and recycles at a loss', () => {
  const w = fixture('shrimp', 'particle', 'shrimp', { food: 'snow', dx: 5 })
  const [a, b] = w.animals
  const f = a.food
  const tape = new Recording(w)
  advance(w, 2, tape)
  assert(f.gone && a.life.gut.length === 1)
  const ready = a.life.gut[0].at
  assert(ready > 6)
  advance(w, Math.floor((ready - w.time) / STEP), tape)
  assert.equal(w.stats.egestions, 0)
  for (let tick = 0; tick < 120 && !w.stats.egestions; tick++) advance(w, 1, tape)
  assert.equal(w.stats.egestions, 1)
  const pellet = w.field.food.find((x) => x.origin === 'pellet')
  assert(pellet && pellet.nutrition < f.nutrition * 0.13)
  const event = w.events.find((e) => e.type === 'egest')
  assert.equal(event.particle, pellet.serial)
  assert(event.p.distanceTo(ventPosition(w, a)) < a.length * 0.17)
  assert(!w.field.consume(b, pellet))
  const y = pellet.p.y
  advance(w, 60, tape)
  assert(pellet.p.y < y)
  assert(!w.field.consume(a, pellet))
  assert(w.field.consume(b, pellet))
  assert(!b.life.gut.length)
  assert(!w.field.consume(b, pellet))
  const episode = tape.read(event.time + 0.1)
  assert(episode.field.food.some((x) => x.origin === 'pellet'))
  const actor = episode.animals[a.slot]
  assert(actor.strain > 0.16 && actor.behavior.state === 'egest')
  assert.equal(w.stats.egestions, 1)
  assert.equal(
    tape.read(event.time - 0.1).field.food.some((x) => x.origin === 'pellet'),
    false
  )
})
test('Threats interrupt a routine and incoming generations start with a fresh gut and temperament', () => {
  const w = fixture('pikaia', 'egest')
  const a = w.animals[0],
    traits = a.life.traits
  a.panic = 1
  advance(w, 9)
  assert(!a.routine && a.life.ready > 0)
  assert.equal(w.stats.egestions, 0)
  w.arrive(a)
  assert(!a.routine && !a.life.ready && !a.life.gut.length)
  assert.notDeepEqual(a.life.traits, traits)
  assert.deepEqual(fixture('pikaia').animals[0].life.traits, traits)
})

test('Darkness lowers the glide threshold, a wave interrupts sleep, and rest recovers in replay', () => {
  const w = fixture('pikaia')
  const a = w.animals[0]
  w.habitat.cycle = false
  w.habitat.setHour(12)
  const day = restThreshold(w, a)
  w.habitat.setHour(0)
  assert(restThreshold(w, a) < day)
  a.life.sleepAfter = 0
  a.life.fatigue = 0.92
  const tape = new Recording(w)
  advance(w, 45, tape)
  assert.equal(a.routine.kind, 'sleep')
  assert(a.still > 0.89 && a.life.fatigue < 0.85)
  w.pulse(a.p)
  advance(w, 12, tape)
  assert(!a.routine && a.panic > 0)
  assert(w.events.some((e) => e.type === 'wake' && e.reason === 'danger'))
  assert(tape.read(1).animals[0].still > 0.8)
  assert(tape.read(1.8).animals[0].still < 0.14)
  assert.equal(tape.read(1).animals[0].behavior.state, 'sleep')
})
test('Grooming alternates sides, a shed cuticle separates once and survives backwards seeking', () => {
  const w = fixture('shrimp', 'groom')
  const tape = new Recording(w)
  advance(w, 110, tape)
  const preen = Array.from({ length: 40 }, (_, i) => tape.read(i / 12).animals[0].preen)
  assert(Math.max(...preen) > 0.5 && Math.min(...preen) < -0.5)
  const molt = fixture('shrimp', 'molt')
  const film = new Recording(molt)
  advance(molt, 190, film)
  const sheds = molt.events.filter((e) => e.type === 'molt')
  assert.equal(sheds.length, 1)
  const e = sheds[0]
  const mesh = new Object3D()
  mesh.geometry = { boundingBox: { min: vec(-2, -1, -1), max: vec(2, 1, 1) } }
  const at = (age) => {
    const f = film.read(e.time + age)
    assert(f.effects.includes(e))
    const opacity = shellPose(e, e.time + age, f.habitat, mesh)
    return [opacity, ...mesh.position.toArray(), ...mesh.scale.toArray()]
  }
  const early = at(0.46)
  const late = at(1.5)
  assert.deepEqual(early, at(0.46))
  assert(late[2] < early[2] && late[5] < early[5])
  assert.equal(shellPose(e, e.time + 3, molt.habitat, mesh), 0)
  assert.equal(w.catches + molt.catches, 0)
})
