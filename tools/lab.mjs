import assert from 'node:assert/strict'
import { Mesh, PerspectiveCamera } from 'three'
import { framingDistance } from '../src/ecology/camera.js'
import { fitTank } from '../src/lab/framing.js'
import { modelFor } from '../src/models/library.js'
import { scenes, species } from '../src/data.js'
import { Ocean } from '../src/engine.js'
import { STEP } from '../src/ecology/world.js'
import { topics, recordable } from '../src/journal/notes.js'
import { isMeal } from '../src/ecology/meal-events.js'
import { highlights } from '../src/ecology/highlights.js'
import { Habitat } from '../src/ecology/habitat.js'
import { tank, exercises, partners } from '../src/lab/tank.js'
import { seabed } from '../src/terrain.js'
import { Recording } from '../src/ecology/recording.js'
const config = {
  x: -2,
  y: 0,
  z: 0,
  dx: 3.5,
  dy: -0.4,
  dz: 0,
  yaw: 0,
  turn: 0,
  seed: 737,
  satiety: 0.3,
  fatigue: 0.12,
  endurance: 1,
}
// At 2× a slow render frame can cross the loop boundary by several
// ticks. A 2 s loop should never record a 61st tick.
{
  const ocean = Object.create(Ocean.prototype)
  const habitat = new Habitat(scenes[0])
  const world = tank(scenes[0], habitat, {
    ...config,
    id: 'anomalocaris',
    other: 'marrella',
    task: 'hunt',
  })
  Object.assign(ocean, {
    world,
    habitat,
    zone: scenes[0],
    running: true,
    speed: 2,
    accumulator: 0,
    advanceTick: () => world.tick(),
    ocean: { current: { value: 1 }, time: {}, tissue: {}, tide: {}, daylight: {} },
    dive: { sample() {} },
  })
  for (let i = 0; i < 59; i++) ocean.advanceTick()
  ocean.step(0.125, 60)
  assert.equal(world.ticks, 60)
  assert.equal(world.time, 2)
  ocean.step(STEP)
  assert.equal(world.ticks, 62)
}
// A caught animal already has a respawn timer, but its far end must
// still fit beside the controls on either side of a broadside view.
function checkContactFrame(a, tag) {
  const subject = { ...a, mesh: new Mesh(modelFor(a.id)) }
  const tip = a.mouth.clone().addScaledVector(a.axis, a.handling.prey.length)
  const tail = a.p.clone().addScaledVector(a.axis, -a.length / 2)
  for (const [width, height, left, bottom, top] of [
    [1080, 668, 748, 654, 500],
    [820, 820, 488, 806, 660],
    [390, 844, 62, 322, 690],
  ]) {
    const camera = new PerspectiveCamera(43, width / height)
    const stacked = bottom < height / 2
    for (const side of [1, -1]) {
      camera.position.copy(a.p)
      camera.position.z += side * framingDistance(camera, subject)
      camera.lookAt(a.p)
      camera.updateMatrixWorld()
      fitTank(camera, subject, width, height, { left, bottom }, { top })
      for (const point of [tip, tail]) {
        const ndc = point.clone().project(camera)
        const x = (width * (1 + ndc.x)) / 2
        const y = (height * (1 - ndc.y)) / 2
        assert(x > 0 && x < (stacked ? width : left), tag + ' overlaps side panel')
        if (stacked) assert(y > bottom && y < top, tag + ' overlaps stacked controls')
      }
    }
  }
}

const tested = new Set()
const results = new Set()
const events = new Set()
function check(zone, bed, id, task, other, food) {
  const w = tank(zone, new Habitat(zone, bed), { ...config, id, task, other, food })
  const f = new Recording(w)
  const tag = [id, task, other, food].filter(Boolean).join(' ')
  assert(w.lab && !w.isLive)
  if (task === 'contact') {
    assert.equal(w.catches, 1, tag)
    checkContactFrame(w.animals[0], tag)
  }
  // Do not prescribe success when they are free to choose or evade.
  const staged = !['free', 'hunt', 'flee'].includes(task)
  const event = task === 'court' ? 'pair' : task === 'contact' ? 'capture' : task
  const occurred = () => (task === 'particle' ? w.eaten : w.events.some((e) => e.type === event))
  const frames = task === 'hunt' ? 150 : 30
  for (let j = 0; j < frames || (staged && j < 360 && !occurred()); j++) {
    w.tick()
    f.write()
  }
  if (task === 'particle') assert(w.eaten && w.time <= 1, tag)
  if (staged) {
    assert(occurred(), tag)
    results.add(tag)
  }
  if (task === 'free') {
    // Some animals display on the first wave and dodge the second.
    const a = w.animals[0]
    for (let i = 0; i < 2; i++) {
      assert(w.pulse(a.anchored ? a.mouth : a.p))
      for (let j = 0; j < 45; j++) w.tick()
    }
  }
  for (const e of w.events) {
    if (e.a && recordable(e.type)) events.add(e.a.id + '/' + e.type)
  }
  assert(
    w.animals.every((a) => Number.isFinite(a.p.lengthSq() + a.mouth.lengthSq())),
    tag
  )
}
for (const z of scenes) {
  const hab = new Habitat(z)
  if (!hab.pelagic) {
    const m = seabed({}, z.index, hab)
    m.geometry.dispose()
    m.material.dispose()
  }
  for (const id of z.list) {
    for (const task of Object.keys(exercises(z, id))) {
      tested.add(id)
      const matches = partners(z, id, task)
      const actors = task === 'contact' || task === 'hunt' ? matches : [matches[0]]
      const foods = task === 'particle' ? species[id].foods : [undefined]
      for (const other of actors) for (const food of foods) check(z, hab, id, task, other, food)
    }
  }
}

assert.equal(tested.size, Object.keys(species).length)
// Some defences need a host, shelter or a passing wake. Their full
// habitat scenes are played and checked in tools/highlights.mjs.
const field = new Set(scenes.flatMap(highlights).map(({ id, type }) => id + '/' + type))
let suggestions = 0
for (const [id, kinds] of Object.entries(topics)) {
  for (const type of kinds) {
    const key = id + '/' + type
    assert(events.has(key) || (!isMeal({ type }) && field.has(key)), id + ' cannot demonstrate ' + type)
    suggestions++
  }
}
console.log(tested.size, 'species with', results.size, 'staged outcomes tested in isolated tanks')
console.log(suggestions, 'suggested notes covered by tank or habitat scenes')
