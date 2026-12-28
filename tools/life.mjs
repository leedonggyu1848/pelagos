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
