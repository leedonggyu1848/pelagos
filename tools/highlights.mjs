import assert from 'node:assert/strict'
import { scenes, linkedScene } from '../src/data.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { Recording } from '../src/ecology/recording.js'
import { Habitat } from '../src/ecology/habitat.js'
import { handlingProfile } from '../src/ecology/handling.js'
import {
  highlights,
  mealHighlights,
  referenceSeed,
  referenceRun,
  matchingEvent,
} from '../src/ecology/highlights.js'
import { seabed } from '../src/terrain.js'
import { Mesh, PerspectiveCamera, Vector3 } from 'three'
import { modelFor } from '../src/models/library.js'
import { frameSubject, updateCamera } from '../src/rendering/view.js'

const summary = (w) => ({
  time: w.time,
  cycle: w.habitat.cycle,
  day: w.habitat.dayPhase,
  flow: w.habitat.current,
  wakes: w.wakes.map((w) => w.time),
  events: w.events.map((e) => [e.type, e.time, e.first, e.second]),
  animals: w.animals.map((a) => [a.slot, a.satiety, a.mode, ...a.p.toArray()]),
  food: w.field.food.map((f) => [f.serial, f.kind, ...f.p.toArray()]),
  tissue: w.carcass?.tissue,
  wood: w.field.woodChips,
})

function checkCatch(track, e) {
  const { span, cut, strokes } = handlingProfile(e.a, e.b)
  if (strokes && e.a.id !== 'anomalocaris') {
    let previous = track.read(e.time).animals[e.a.slot].grip
    let closures = 0
    for (let k = 1; k * STEP <= span; k++) {
      const grip = track.read(e.time + k * STEP).animals[e.a.slot].grip
      assert(Math.abs(grip - previous) < 0.34, e.a.id + ' jaw snapped between samples')
      if (grip > 0.52 && previous <= 0.52) closures++
      previous = grip
    }
    assert.equal(closures, strokes, e.a.id + ' lost a tooth stroke')
  }
  const read = (t) => {
    const prey = track.read(e.time + t * span).animals[e.b.slot]
    return [prey.heartbeat, prey.yaw, prey.cut, prey.portion, prey.swallow, ...prey.p.toArray()]
  }
  const start = read(0.09),
    early = read(0.31),
    late = read(0.69),
    end = read(0.91)
  assert.deepEqual(read(0.31), early, 'Seeking changed the held animal')
  assert(start.every(Number.isFinite) && end.every(Number.isFinite))
  assert(start[4] > 0 && start[3] === 1 && start[2] === 0, 'Prey disappeared before transfer')
  if (e.b.anchored || e.b.id === 'stenoconites') {
    assert.equal(end[0], start[0], 'A shell should follow the jaw without swimming')
    if (e.b.anchored) assert(Math.abs(late[1] - start[1]) < 0.4, 'Shell spun free of the jaw')
  } else {
    const residual = early[0] - start[0]
    assert(residual > 0 && end[0] - late[0] < residual, e.b.id + ' lost its decaying stroke')
    if (!cut) assert(late[3] === 1 && Math.abs(late[2]) > 0, 'Whole prey should enter from the captured end')
  }
  if (!e.b.anchored) assert(Math.abs(end[2]) > Math.abs(early[2]))
}
// At boarding, the visible gap runs between the carrier's rows of feet.
// Scrubbing and playing forward should both keep the camera in that gap.
function checkBoardingView(track, event) {
  const actor = track.objects[event.a.slot]
  const other = track.objects[event.b.slot]
  const { zone, habitat } = track.world
  for (const a of [actor, other]) {
    const geometry = modelFor(a.id)
    const { min, max } = geometry.boundingBox
    a.mesh = new Mesh(geometry)
    a.mesh.scale.setScalar(a.length / (max.x - min.x))
  }
  for (const aspect of [1.6, 320 / 568]) {
    const camera = new PerspectiveCamera(
      (360 / Math.PI) * Math.atan(0.394 * Math.max(1, 1.1 / aspect)),
      aspect
    )
    const controls = { target: new Vector3(), update() {} }
    const replay = { event, actor, other, recording: track, playing: true }
    const ocean = { camera, controls, habitat, zone, replay, fixedViewport: true }
    for (let i = -6; i <= 6; i++) {
      const { alpha } = track.read(event.time + i * STEP)
      for (const a of [actor, other]) {
        a.mesh.position.lerpVectors(a.previous.p, a.p, alpha)
        a.mesh.rotation.y = a.yaw
      }
      if (i === -6 || i === 0) frameSubject(ocean, actor, other)
      updateCamera(ocean, STEP)
      const eye = camera.position
      const direction = eye.clone().sub(controls.target).normalize()
      assert(direction.dot(other.axis) < -0.93, 'Carrier feet block the boarding angle')
      assert(eye.y > habitat.cameraFloor(eye.x, eye.z) + 0.1, 'Boarding view clips the bed')
      camera.updateMatrixWorld()
      const p = actor.mesh.position.clone().project(camera)
      assert(Math.abs(p.x) < 0.6 && Math.abs(p.y) < 0.6 && Math.abs(p.z) < 1)
    }
  }
}
let checked = 0,
  meals = 0
for (const zone of scenes) {
  const habitat = new Habitat(zone)
  if (!zone.pelagic) seabed({}, zone.index, habitat)
  const world = new Ecosystem(zone, habitat)
  const live = new Recording(world)
  world.hunt = false
  world.habitat.cycle = false
  world.habitat.setHour(23)
  world.habitat.current = 0.27
  for (let i = 0; i < 155; i++) {
    world.tick()
    live.write()
  }
  const initial = summary(world)
  if (zone.slug === 'hadal') {
    assert.equal(await referenceRun(live, () => false), null)
    assert(initial.wood > 0 && initial.wood < 48)
  }
  const track = await referenceRun(live)
  // A shared encounter link must show a distinct approach, lunge and
  // contact, with the remains still traceable to the same pursuit.
  if (zone.slug === 'cambrian') {
    const catchEvent = matchingEvent(track, { id: 'anomalocaris' })
    assert.equal(catchEvent.type, 'capture')
    const stages = track.world.events.filter((x) => x.pursuit === catchEvent.pursuit).reverse()
    assert.deepEqual(
      stages.slice(0, 3).map((e) => e.type),
      ['chase', 'strike', 'capture']
    )
    assert(stages[1].time - stages[0].time > 0.5 && catchEvent.time - stages[1].time >= 0.1)
    assert(stages.some((e) => e.type === 'scavenge' && e.time > catchEvent.time))
  }
  assert.equal(track.world.habitat.heightField, habitat.heightField)
  assert.notEqual(track.world.habitat.wakes, habitat.wakes)
  assert.notEqual(track.world.field, world.field)
  // A fresh standard run must tell the very same story, including
  // animals, timber, whale remains and event identities.
  const reference = new Habitat(zone)
  if (!zone.pelagic) seabed({}, zone.index, reference)
  const baseline = new Ecosystem(zone, reference, referenceSeed(zone))
  for (let i = 0; i < track.world.ticks; i++) baseline.tick()
  assert.deepEqual(summary(track.world), summary(baseline), zone.slug)
  const ids = new Set()
  for (const item of highlights(zone)) {
    const e = matchingEvent(track, item)
    assert(e, 'No event for ' + item.hash)
    assert(e.time > 0.5 && track.latest - e.time > 1)
    const view = track.read(e.time)
    const actor = view.animals[e.a.slot]
    assert.equal(actor.id, item.id)
    assert.equal(actor.slot + ':' + actor.generation, e.first)
    assert.equal(actor.respawn, 0)
    assert.equal(linkedScene(new URLSearchParams(item.hash.slice(1))), zone)
    assert(!ids.has(item.hash))
    ids.add(item.hash)
    if (item.origin === 'capture')
      assert(track.world.events.some((x) => x.pursuit === e.pursuit && x.type === 'capture'))
    if (item.type === 'spray' || item.type === 'flash') {
      assert(actor.flash > 0)
      assert.equal(actor.mode, item.type === 'spray' ? '발광 물질 분비' : '경계 발광')
    }
    if (item.type === 'ink')
      assert(
        e.pursuit &&
          track.world.events.some(
            (x) => x.pursuit === e.pursuit && x.type === 'escape' && x.reason === 'ink' && track.available(x)
          ),
        'The ink example must include the escape it caused'
      )
    if (item.partner) assert.equal(e.b.id, item.partner)
    if (item.type === 'ride') checkBoardingView(track, e)
    if (item.origin === 'whale') assert.equal(e.origin, 'whale')
    checked++
  }
  assert.equal(ids.size, 3)
  const shots = mealHighlights(zone)
  assert(shots.length > 0, zone.slug + ' has no feeding scene')
  assert.equal(new Set(shots.map((item) => item.hash)).size, shots.length)
  for (const item of shots) {
    const e = matchingEvent(track, item)
    assert(e, 'No meal found for ' + item.hash)
    assert.equal(e.a.id, item.id)
    assert.equal(e.type, item.type)
    if (item.settled) {
      assert(e.settled, item.hash + ' shows a suspended meal')
      if (item.id === 'saca' || item.id === 'loganellia' || item.id === 'hirondellea')
        assert(track.read(e.time).animals[e.a.slot].dip > 0.04, item.hash + ' missed the downward reach')
    }
    assert(track.available(e))
    assert(track.latest - e.time > 1, 'Meal truncated at ' + item.hash)
    if (e.type === 'capture') checkCatch(track, e)
    meals++
  }
  assert.deepEqual(summary(world), initial, 'Mutated live world ' + zone.slug)
  assert(live.latest < 6)
}
console.log(checked + ' independent, reproducible interactions across ' + scenes.length + ' habitats passed')
console.log(meals + ' independent meal close-ups passed')
