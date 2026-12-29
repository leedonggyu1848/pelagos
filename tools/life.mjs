import { vec } from '../src/geometry.js'
import { Object3D, Scene } from 'three'
import { repertoire } from '../src/behavior/repertoire.js'
import { scenes, species } from '../src/data.js'
import { restThreshold } from '../src/behavior/maintenance.js'
import { shellPose } from '../src/rendering/exuviae.js'
import { Morsels } from '../src/rendering/morsels.js'
import { WaterParticles } from '../src/ecology/visuals.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Habitat } from '../src/ecology/habitat.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { seabed } from '../src/terrain.js'
import { Recording } from '../src/ecology/recording.js'
import { tank } from '../src/lab/tank.js'
import { profiles } from '../src/ecology/traits.js'
import { releasePellet, ventPosition } from '../src/behavior/digestion.js'
import { freeParticle } from '../src/ecology/intake.js'

test('Devonian predators can meet in a live dive before hunger rules out a display', () => {
  const zone = scenes.find((z) => z.slug === 'devonian')
  const habitat = new Habitat(zone)
  const bed = seabed({}, zone.index, habitat)
  bed.geometry.dispose()
  bed.material.dispose()
  for (const [population, hunt, seconds, expected] of [
    [96, true, 35, ['gogonasus/court', 'shark/court']],
    [44, true, 22, ['dunkleo/territory']],
    [18, false, 12, ['gogonasus/territory']],
  ]) {
    const w = Ecosystem.live(zone, new Habitat(zone, habitat), { population })
    w.hunt = hunt
    const pending = new Set(expected)
    w.onActivity = (e) => {
      if (!pending.delete(e.subject + '/' + e.type)) return
      assert.notEqual(e.a, e.b)
      assert.equal(e.subject, e.partner)
      assert(e.a.routine.pair === e.b.routine.pair)
      assert(!e.a.danger && !e.b.danger)
    }
    for (let i = 0; i < seconds / STEP && pending.size; i++) w.tick()
    assert.deepEqual([...pending], [], 'Missing displays at population ' + population)
  }
})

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
test('Pellets appear on the release tick in both render passes, including between full frames', () => {
  for (const tick of [5, 6]) {
    const w = fixture('birkenia', 'egest')
    const tape = new Recording(w)
    advance(w, tick - 1, tape)
    w.tick()
    assert(releasePellet(w, w.animals[0]))
    const pellet = w.field.food.find((f) => f.origin === 'pellet')
    const released = w.time
    const start = pellet.p.clone()
    tape.write()
    advance(w, 1, tape)
    const end = pellet.p.clone()
    advance(w, 3, tape)
    const at = (time) => tape.read(time).field.food.filter((f) => f.serial === pellet.serial)
    assert.equal(at(released - STEP / 2).length, 0)
    assert.equal(at(released).length, 1)
    assert(at(released)[0].p.distanceTo(start) < 1e-5)
    if (tick % 2) {
      assert(at(released + STEP / 2)[0].p.distanceTo(start.clone().lerp(end, 0.5)) < 1e-5)
    }
    assert.equal(at(released + STEP).length, 1)
    assert.equal(at(released - STEP / 2).length, 0)
    assert(!freeParticle(pellet, released - STEP / 2, 0.5, vec()))
    assert(freeParticle(pellet, released, 1, vec()))
  }
})
test('A sinking pellet stays solid in the live view and in replay without a second glowing point', () => {
  const w = fixture('birkenia', 'egest')
  const tape = new Recording(w)
  advance(w, 44, tape)
  const models = new Morsels(new Scene(), {})
  const dots = new WaterParticles({})
  for (const frame of [w, tape.read(w.time - 0.1)]) {
    const pellet = frame.field.food.find((f) => f.origin === 'pellet')
    assert(pellet)
    const focus = { mesh: { position: pellet.p } }
    const view = { field: { food: [pellet] }, effects: [], animals: [] }
    for (const close of [false, true]) {
      models.update(view, w.time, 1, focus, close)
      dots.update(view, w.time, false, close ? focus : null)
      assert.equal(models.meshes.get('pellet')?.count, 1)
      assert.equal(dots.index, 0)
    }
  }
})
test('The isolated tank preserves positions beyond the fixed field guide camera', () => {
  const w = fixture('pikaia', 'sleep', '', { z: 7 })
  const a = w.animals[0]
  advance(w, 15)
  assert(a.p.z > 6.4, 'The reference panorama clipped the lab swimmer')
  assert.equal(a.routine.kind, 'sleep')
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

test('A bottom crawler clears the open husk while it is still visible, then the husk settles', () => {
  const w = fixture('trilobite', 'molt')
  const a = w.animals[0]
  const mesh = new Object3D()
  mesh.geometry = { boundingBox: { min: vec(-2, -1, -1), max: vec(2, 1, 1) } }
  for (let i = 0; i < 150 && !w.events.some((e) => e.type === 'molt'); i++) w.tick()
  const e = w.events.find((e) => e.type === 'molt')
  assert(e?.husk.low)
  const at = (age) => shellPose(e, e.time + age, w.habitat, mesh)
  at(0)
  assert(mesh.position.distanceTo(e.p) < 0.13 * a.length)
  advance(w, 39)
  assert(at(1.3) > 0.8)
  assert(mesh.position.distanceTo(a.p) > 0.55 * a.length)
  const resting = mesh.position.clone()
  at(1.95)
  assert(mesh.position.distanceTo(resting) < 0.06 * a.length)
  assert(mesh.position.y >= w.habitat.height(mesh.position.x, mesh.position.z))
})

test('One courtship episode drives both swimmers, replays their separate signals and releases both', () => {
  for (const [id, style] of [
    ['pikaia', 'orbit'],
    ['lantern', 'glow'],
    ['hirondellea', 'parallel'],
    ['kiwa', 'claws'],
  ]) {
    const w = fixture(id, 'court', id)
    const [a, b] = w.animals
    const tape = new Recording(w)
    assert.equal(a.routine.pair, b.routine.pair)
    assert.equal(a.routine.pair.style, style)
    assert.equal(a.routine.partner, b)
    assert.equal(b.routine.partner, a)
    let signal = false
    for (let tick = 0; tick < 450 && w.social.pairs.size; tick++) {
      advance(w, 1, tape)
      if (a.flourish > 0.45 && Math.abs(a.flourish - b.flourish) > 0.2 && !signal) {
        assert.equal(a.behavior.state, 'court')
        assert.equal(b.behavior.state, 'court')
        const replay = tape.read(w.time - 2 * STEP)
        assert(replay.animals[0].flourish > 0 && replay.animals[1].flourish > 0)
        assert.equal(replay.animals[1].behavior.state, 'court')
        signal = true
      }
    }
    assert(signal, id)
    assert.equal(w.social.pairs.size, 0)
    assert(!a.routine?.pair && !b.routine?.pair && !a.flourish && !b.flourish)
    assert.equal(w.events.filter((e) => e.type === 'pair').length, 1, id)
    assert.equal(w.events.find((e) => e.type === 'court').b, b)
  }
})

test('Accepted partners establish a shared heading from parallel and head-on starts', () => {
  for (const [id, profile] of Object.entries(profiles)) {
    if (!profile.life.court) continue
    for (const turn of [0, Math.PI]) {
      const w = fixture(id, 'court', id, {
        x: -2,
        y: 0,
        dx: 2.28,
        dy: -0.2,
        turn,
        seed: 737,
        satiety: 0.62,
        endurance: 0.9,
        fatigue: 0.68,
      })
      const [a, b] = w.animals
      const headings = []
      for (let i = 0; i < 450 && w.social.pairs.size; i++) {
        w.tick()
        if (a.routine?.kind === 'pair') headings.push(a.axis.dot(b.axis))
      }
      const last = headings.slice(-30)
      assert.equal(last.length, 30, id)
      assert(last.reduce((sum, dot) => sum + dot, 0) / last.length > 0.5, id + ' turn ' + turn)
    }
  }
})

test('Territorial neighbours turn to face one another before signalling, then part', () => {
  for (const [id, profile] of Object.entries(profiles)) {
    if (!profile.life.territorial) continue
    const w = fixture(id, 'territory', id, {
      x: -2,
      y: 0,
      dx: 3.5,
      dy: -0.4,
      seed: 737,
      satiety: 0.3,
      endurance: 1,
      fatigue: 0.12,
    })
    const [a, b] = w.animals
    let facing = -1
    let closest = Infinity
    let signal = 0
    let count = 0
    w.onActivity = (e) => {
      if (e.type !== 'territory') return
      count++
      const toward = vec().subVectors(b.p, a.p).setY(0).normalize()
      assert(a.axis.dot(toward) > 0.6 && b.axis.dot(toward) < -0.6, id)
    }
    for (let i = 0; i < 450 && w.social.pairs.size; i++) {
      w.tick()
      if (a.routine?.kind !== 'territory') continue
      facing = Math.max(facing, -a.axis.dot(b.axis))
      closest = Math.min(closest, a.p.distanceTo(b.p))
      signal = Math.max(signal, Math.min(a.flourish, b.flourish))
    }
    assert.equal(count, 1, id)
    assert.equal(w.social.pairs.size, 0, id)
    assert(facing > 0.7 && signal > 0.35, id)
    assert(a.p.distanceTo(b.p) > closest + 0.02, id)
  }
})

test('Declining, competition and territory use exclusive endings, danger and replacement clear both partners', () => {
  for (const [id, kind] of [
    ['pikaia', 'refuse'],
    ['pikaia', 'interrupt'],
    ['kiwa', 'territory'],
  ]) {
    const w = fixture(id, kind, id)
    advance(w, 300)
    assert(w.events.some((e) => e.type === kind))
    assert(!w.events.some((e) => e.type === 'pair'))
    assert.equal(w.social.pairs.size, 0)
  }
  for (const interrupt of [
    (w, b) => {
      b.panic = 1
    },
    (w, b) => w.arrive(b),
    (w, b) => {
      w.player = b
    },
  ]) {
    const w = fixture('pikaia', 'court', 'pikaia')
    const [a, b] = w.animals
    advance(w, 48)
    assert.equal(w.social.pairs.size, 1)
    interrupt(w, b)
    advance(w, 1)
    assert.equal(w.social.pairs.size, 0)
    assert(!a.routine?.pair && !b.routine?.pair && !a.flourish && !b.flourish)
    assert(!w.events.some((e) => e.type === 'pair'))
  }
})

test('In a free dive, two eligible nearby animals initiate a display once and respect its cooldown', () => {
  const w = fixture('pikaia', 'free', 'pikaia')
  for (const a of w.animals) {
    a.life.courtAfter = 0
    a.life.fatigue = 0.16
    a.endurance = 1
    a.satiety = 0.71
  }
  advance(w, 4)
  assert.equal(w.social.pairs.size, 1)
  advance(w, 400)
  assert.equal(w.events.filter((e) => e.type === 'court').length, 1)
  assert(w.animals.every((a) => a.life.courtAfter > w.time))
  assert.equal(w.social.pairs.size, 0)
})

test('Changing life traits uses shared motions and catches invalid records at registration', () => {
  const make = (life) => repertoire({ ...species.pikaia, id: 'visitor', life })
  assert.equal(make({ court: 'glow' }).court, 'glow')
  assert.equal(make({ exoskeleton: true }).molt, true)
  assert.equal(make({}).court, null)
  for (const invalid of [{ court: 'unknown' }, { terratorial: true }, { sleep: 'true' }, { groom: 'glow' }]) {
    assert.throws(() => make(invalid), /visitor:/)
  }
  assert.throws(() => repertoire({ ...species.riftia, life: { court: 'orbit' } }), /attached/)
})
