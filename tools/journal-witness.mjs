import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Object3D, Sprite, Texture } from 'three'
import { WitnessScene } from '../src/journal/scene.js'
import { descriptors } from '../src/observation/captions.js'
import { FieldObserver } from '../src/journal/tracker.js'
import { inFrame } from '../src/journal/sight.js'
import { topics, recordable, ongoing, noteText } from '../src/journal/notes.js'
import { senseRisk, startChase } from '../src/ecology/encounters.js'
import { keyOf } from '../src/behavior/events.js'
import { Ecosystem } from '../src/ecology/world.js'
import { scenes, species, prey } from '../src/data.js'
import { profiles } from '../src/ecology/traits.js'

function fixture() {
  const world = Ecosystem.live(scenes[0])
  const camera = new PerspectiveCamera(45, 1.6, 0.1, 100)
  camera.position.z = 6
  camera.updateMatrixWorld()
  const animals = world.animals.filter((a) => a.id === 'pikaia').slice(0, 2)
  for (const a of animals) {
    a.mesh = new Object3D()
    a.length = 1
    a.radius = 0.135
  }
  animals[1].mesh.position.x = 1
  const o = { world, animals, camera, habitat: { occluded: () => false } }
  const observer = new FieldObserver()
  const screen = (masks) => inFrame(o, 960, 600, masks)
  const scan = (time, rows = screen()) => {
    world.time = time * 0.001
    return observer.scan(o, rows, time, time + 1000)
  }
  return { o, w: world, a: animals[0], b: animals[1], scan, screen, observer }
}

test('Frame bounds, foreground, cliff, fade, size and panel masks gate discoveries', () => {
  const { o, a, b, screen } = fixture()
  assert.deepEqual(
    screen().map((row) => row.a),
    [a, b]
  )
  b.mesh.position.set(0, 0, 1)
  assert.deepEqual(
    screen().map((row) => row.a),
    [b]
  )
  b.mesh.visible = false
  assert.deepEqual(
    screen().map((row) => row.a),
    [a]
  )
  assert.equal(screen([{ left: 450, top: 270, right: 960, bottom: 500 }]).length, 0)
  o.habitat.occluded = () => true
  assert.equal(screen().length, 0)
  o.habitat.occluded = () => false
  a.entering = 1.32
  assert.equal(screen().length, 0)
  a.entering = 0
  for (const pos of [
    [8, 0, 0],
    [0, 6, 0],
    [0, 0, 8],
    [0, 0, -16],
  ]) {
    a.mesh.position.set(...pos)
    assert.equal(screen().length, 0)
  }
  a.mesh.position.set(0, 0, 0)
  a.length = 0.092
  a.radius = 0.01
  assert.equal(screen().length, 0)
})
test('Sustained live viewing counts a species once and does not unlock events from offscreen, prior generations or a gap', () => {
  const { w, a, b, scan, screen, observer, o } = fixture()
  w.emit('escape', a, b)
  assert.deepEqual(scan(0), [])
  assert.deepEqual(scan(270), [])
  const first = scan(530)
  assert.equal(first.length, 1)
  assert.equal(first[0].point.species, 'pikaia')
  assert.equal(first[0].moments.length, 0)
  w.emit('court', a, b)
  const witnessed = scan(700)
  assert.equal(witnessed[0].moments[0].behavior, 'court')
  assert(!witnessed[0].encounter)
  b.mesh.visible = false
  w.emit('pair', a, b)
  assert.deepEqual(scan(815), [])
  const old = screen()
  w.emit('escape', a, b)
  a.generation++
  assert.deepEqual(scan(900), [])
  assert.equal(observer.shutter(o, old, a), null)
  scan(1200, [])
  w.emit('molt', a)
  scan(1450)
  assert.deepEqual(scan(1950), [])
  assert.deepEqual(scan(2500), [])
  w.emit('escape', a, b)
  assert.deepEqual(scan(3400), [])
  scan(25000)
  assert.equal(scan(25500)[0].encounter, true)
})
test('Replays, loading, experiments, reference worlds and development tanks have no journal access', () => {
  for (const set of [
    (o) => (o.replay = {}),
    (o) => (o.preparing = {}),
    (o) => (o.world.lab = true),
    (o) => (o.world.isLive = false),
    (o) => (o.world.experiment = 'shell'),
  ]) {
    const { o, a, observer, screen, scan } = fixture()
    const rows = screen()
    scan(0)
    set(o)
    assert.equal(screen().length, 0)
    assert.deepEqual(scan(530, rows), [])
    assert.equal(observer.shutter(o, rows, a), null)
  }
})
test('Shutter pins the individual, simulated environment and real time, including short visible events and ongoing actions', () => {
  const { o, w, a, b, observer, screen, scan } = fixture()
  scan(0)
  scan(320)
  scan(590)
  w.emit('escape', a, b)
  scan(680)
  a.mesh.position.y = 0.75
  const shot = observer.shutter(o, screen(), a, 4242)
  assert.equal(shot.point.date, 4242)
  assert.equal(shot.point.individual, keyOf(a))
  assert.equal(shot.point.depth, w.zone.depth - 0.7)
  assert.equal(shot.point.temperature, w.zone.temp)
  assert.equal(shot.point.simulationTime, w.time)
  assert.equal(shot.moments[0].behavior, 'escape')
  a.routine = { kind: 'sleep' }
  a.mode = '수면 중'
  assert.equal(scan(1150)[0].moments[0].behavior, 'sleep')
  const sleeping = observer.shutter(o, screen(), a)
  assert.equal(sleeping.moments.length, 1)
  assert.equal(sleeping.moments[0].behavior, 'sleep')
  assert.notEqual(shot.point.mode, a.mode)
  for (const [kind, flag] of [
    ['molt', 'shed'],
    ['egest', 'released'],
  ]) {
    a.routine = { kind }
    assert.equal(ongoing(a), null)
    a.routine[flag] = true
    assert.equal(ongoing(a), kind)
  }
  a.routine = { kind: 'court', pair: {}, partner: b }
  assert.equal(ongoing(a, new Set([a])), null)
  assert.equal(ongoing(a, new Set([a, b])), 'court')
})
test('A meal by an off-screen shoalmate cannot suppress the subject’s own action before the shutter', () => {
  const { o, w, a, b, scan, screen, observer } = fixture()
  b.mesh.visible = false
  scan(0)
  scan(500)
  w.emit('graze', b, null, { kind: 'plankton', origin: 'ambient' })
  w.emit('graze', a, null, { kind: 'plankton', origin: 'offer' })
  assert.equal(w.events.length, 1, 'The public timeline still groups rapid repeats')
  assert.equal(w.events[0].a, b)
  const photo = observer.shutter(o, screen(), a, 2010)
  assert.equal(photo.moments[0]?.behavior, 'graze')
  assert.equal(photo.moments[0].origin, 'offer')
  const [sighting] = scan(620)
  assert.equal(sighting.moments[0].individual, keyOf(a))
  assert.equal(sighting.moments[0].origin, 'offer')
  assert.deepEqual(scan(730), [])
  observer.reset()
  w.emit('molt', a)
  assert.deepEqual(scan(810), [])
  assert.deepEqual(scan(1320), [])
})
test('A fleeing lanternfish can reveal its flash once per pursuit, including a mid-flash photo', () => {
  const world = Ecosystem.live(scenes.find((s) => s.slug === 'midnight'))
  const a = world.animals.find((b) => b.id === 'angler')
  const fish = world.animals.find((b) => b.id === 'lantern')
  for (const b of world.animals) b.respawn = b === a || b === fish ? 0 : 10
  a.mouth.set(0, 0, 0)
  fish.p.set(0.28, 0, 0)
  startChase(world, a, fish)
  senseRisk(world)
  assert(fish.panic > 0 && fish.flash === 0)
  const observer = new FieldObserver()
  const rows = [{ a: fish, key: keyOf(fish) }]
  observer.scan({ world }, rows, 0)
  a.strike = 0.4
  world.time += 0.1
  senseRisk(world)
  assert(fish.flash > 0)
  const photo = observer.shutter({ world }, rows, fish)
  assert.equal(photo.moments[0].behavior, 'flash')
  assert.match(noteText(photo.moments[0]), /발광기가/)
  observer.scan({ world }, rows, 110)
  fish.flash = 0
  senseRisk(world)
  assert.equal(fish.flash, 0)
  const seen = observer.scan({ world }, rows, 510)
  assert.equal(seen[0].moments.find((m) => m.behavior === 'flash').origin, 'evasion')
})

test('Suggested notes match the 63 species repertoires', () => {
  assert.equal(Object.keys(topics).length, Object.keys(species).length)
  for (const [id, kinds] of Object.entries(topics)) {
    const p = profiles[id]
    assert(kinds.length > 0 && kinds.every(recordable), id)
    if (kinds.includes('capture')) assert(prey[id]?.length)
    if (kinds.includes('egest')) assert(p.life.vent)
    if (kinds.includes('molt')) assert(p.life.molt)
    if (kinds.includes('sleep')) assert(p.life.sleep)
    if (kinds.includes('court')) assert(p.life.court)
    if (kinds.includes('territory')) assert(p.life.territorial)
    if (kinds.includes('startle')) assert(!p.anchored && !p.passive)
  }
})

test('Journal simulations cover every species checklist and recordable action, including out-of-order seeks', () => {
  const ocean = {
    zone: scenes[0],
    ocean: { noiseTex: { value: null } },
    assets: { get: () => ({ texture: new Texture() }) },
    dive: {
      glowAt: (mesh) => {
        const lamp = new Sprite()
        mesh.add(lamp)
        return lamp
      },
    },
  }
  const extras = {
    pikaia: ['pair', 'refuse', 'interrupt', 'wake', 'school', 'rejoin', 'escape', 'evade'],
    trilobite: ['rest', 'groom', 'glean'],
    shark: ['rub', 'chase', 'miss', 'strike'],
    anomalocaris: ['slip'],
    angler: ['lure'],
    dunkleo: ['fracture'],
    isopod: ['scent', 'joinFeed', 'rediscover', 'compete'],
  }
  const tested = new Set()
  for (const [id, kinds] of Object.entries(topics)) {
    const zone = scenes.find((z) => z.list.includes(id)).slug
    for (const behavior of [...kinds, ...(extras[id] ?? [])]) {
      const sample = Object.freeze({
        species: id,
        behavior,
        zone,
        target: ['escape', 'evade'].includes(behavior) ? 'anomalocaris' : null,
      })
      const clip = new WitnessScene(ocean, sample)
      const pose = (t) => {
        clip.dots.index = 0
        clip.action(t)
        const values = clip.actors.flatMap(({ mesh, u }) => [
          ...mesh.position,
          ...mesh.quaternion,
          mesh.scale.x,
          u.cycle.value,
          u.bite.value,
          ...u.activity.value,
          u.shine.value,
        ])
        assert(values.every(Number.isFinite), id + ' ' + behavior)
        assert(clip.dots.data.array.subarray(0, clip.dots.index).every(Number.isFinite))
        return values
      }
      const active = pose(2.7)
      const [subject, other] = clip.actors
      if (behavior === 'flash') assert(subject.u.alarm.value > 0)
      if (behavior === 'display' || behavior === 'retract') assert(Math.abs(subject.u.bite.value) > 0.4)
      if (behavior === 'court') assert.equal(other.id, id)
      if (behavior === 'egest' || behavior === 'spray') assert(clip.dots.index > 0)
      if (behavior === 'capture') {
        assert(prey[id].includes(other.id))
        assert(other.mesh.visible)
      }
      assert.notDeepEqual(pose(0), active)
      pose(3.7)
      pose(5.9)
      if (behavior === 'capture') assert(!other.mesh.visible)
      if (behavior === 'slip') assert(other.mesh.visible)
      assert.deepEqual(pose(2.7), active)
      tested.add(behavior)
      clip.dispose()
    }
  }
  assert.deepEqual(tested, new Set([...Object.keys(descriptors), 'fracture'].filter(recordable)))
})
