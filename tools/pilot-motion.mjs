// Run the pilot input and world tick together. Stub the HUD only.
import assert from 'node:assert/strict'
import { Pilot } from '../src/pilot.js'
import { scenes, species } from '../src/data.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { Recording } from '../src/ecology/recording.js'
import { preparePilotStrike, resolveHunts, updateMouth } from '../src/ecology/encounters.js'
import { moveJoints } from '../src/ecology/anatomy.js'
import { drawIn } from '../src/ecology/suction.js'
import { ridingPoint, seekRide } from '../src/ecology/companions.js'
import { vec } from '../src/geometry.js'
const noop = () => {}
const node = {
  style: {},
  firstElementChild: { style: {} },
  setAttribute: noop,
  addEventListener: noop,
  classList: { add: noop, remove: noop, toggle: noop },
}
globalThis.document = { getElementById: () => node, body: node }
globalThis.matchMedia = () => ({ matches: false })
globalThis.addEventListener = noop

function setup(id, other) {
  const zone = scenes.find((z) => z.list.includes(id) && (!other || z.list.includes(other)))
  const w = new Ecosystem(zone)
  w.animals = [id, other].filter(Boolean).map((name, i) => {
    const a = w.animals.find((x) => x.id === name)
    a.slot = i
    a.p.set(0, a.low ? -3.4 + a.length * a.profile.clearance + 0.025 : 0, 0)
    a.yaw = 0
    a.yawRate = 0.23
    a.pitch = id === 'oarfish' ? 1.47 : a.low ? 0 : 0.19
    a.bank = a.low ? 0 : 0.043
    a.vel.set(a.profile.cruise * 0.71, 0, 0)
    updateMouth(a)
    return a
  })
  w.suctionFeeders = w.animals.filter((a) => a.strategy === 'lure' || a.strategy === 'suction')
  w.field.food = []
  w.field.step = noop
  w.habitat.heightField.fill(-3.4)
  w.habitat.maxRelief = -3.4
  const [a, b] = w.animals
  const sim = {
    world: w,
    habitat: w.habitat,
    zone,
    focus: a,
    controls: {},
    running: true,
    speed: 0.5,
    canvas: node,
    setMacro: noop,
    resetView: noop,
  }
  const pilot = (sim.pilot = new Pilot(sim, noop, noop))
  w.advancePlayer = (a, dt) => pilot.advance(a, dt)
  return { w, a, b, pilot }
}
const state = (a) => [
  ...a.p.toArray(),
  ...a.vel.toArray(),
  a.yaw,
  a.yawRate,
  a.pitch,
  a.bank,
  a.grip,
  a.heartbeat,
]
const neutral = {}
let tested = 0
for (const { id, anchored } of Object.values(species)) {
  if (anchored) continue
  const { w, a, pilot } = setup(id)
  const before = state(a)
  const film = new Recording(w)
  pilot.begin()
  assert.deepEqual(state(a), before, id + ' reset on takeover')
  for (let i = 0; i < 105; i++) {
    if (i === 60) {
      if (['pelican', 'snailfish', 'dumbo', 'angler', 'tripod'].includes(id)) neutral[id] = +a.grip.toFixed(3)
      pilot.keys.add('KeyD')
    }
    if (i === 80) pilot.keys.add('ShiftLeft')
    const pitch = a.pitch
    w.tick()
    film.write()
    assert(state(a).every(Number.isFinite), id)
    assert.equal(a.strike, 0, id + ' attacked without prey')
    if (id === 'oarfish') assert(Math.abs(a.pitch - pitch) <= 1.88 * STEP + 1e-6)
    if (a.low) assert(Math.abs(a.bank) < 0.05, id + ' banked like a swimmer')
    if (id === 'pelican' && i > 49) assert(a.grip < 0.13)
    if (id === 'snailfish' && i > 49) assert(a.grip < 0.071)
    if (id === 'dumbo' && i > 49) assert(Math.abs(a.grip) < 0.07)
  }
  assert(a.heartbeat > before.at(-1), id + ' frozen cadence')
  assert(a.yawRate < 0, id + ' failed to turn')
  const last = state(a)
  pilot.exit()
  assert.deepEqual(state(a), last, id + ' reset on release')
  w.tick()
  if (id === 'oarfish') assert(Math.abs(a.pitch - last[8]) <= 1.88 * STEP + 1e-6)
  tested++
}
assert.equal(tested, 58)
assert(neutral.tripod > 0.95)
console.log(tested, 'continuous takeovers and releases. Neutral grip after two seconds', neutral)

for (const [id, food] of [
  ['snailfish', 'hirondellea'],
  ['pelican', 'lantern'],
  ['angler', 'lantern'],
  ['dumbo', 'shrimp'],
]) {
  const { w, a, b, pilot } = setup(id, food)
  pilot.begin()
  const wrap = id === 'dumbo'
  if (wrap) a.p.y = -3.4 + a.length * 0.22
  updateMouth(a)
  a.lastMouth.copy(a.mouth)
  const near = () => {
    b.p.copy(a.mouth).addScaledVector(a.axis, 0.083 * a.length)
    b.lastPosition.copy(b.p)
  }
  if (wrap) b.p.y = a.p.y + 0.6
  else b.p.copy(a.p).addScaledVector(a.axis, -0.1 * a.length)
  assert.equal(preparePilotStrike(w, a), null)
  near()
  w.hunt = false
  assert.equal(preparePilotStrike(w, a), null)
  w.hunt = true
  const occlusion = w.habitat.occluded
  w.habitat.occluded = () => true
  assert.equal(preparePilotStrike(w, a), null)
  w.habitat.occluded = occlusion
  for (let i = 0; i < 6; i++) {
    a.strike = Math.max(0, a.strike - STEP)
    const target = preparePilotStrike(w, a)
    assert.equal(target?.id, b.id, id + ' missed close prey')
    moveJoints(a, STEP, true, target)
    updateMouth(a)
  }
  assert(wrap ? a.grip < -0.2 : id === 'angler' ? a.grip < -0.26 : a.grip > 0.55, id + ' did not prepare')
  if (id === 'snailfish') {
    near()
    drawIn(w, a, STEP)
    assert(b.p.distanceTo(a.mouth) < b.lastPosition.distanceTo(a.mouth))
    b.p.copy(a.p).addScaledVector(a.axis, -a.length)
    assert.equal(preparePilotStrike(w, a), null)
    const f = w.field.add(a.mouth.clone().addScaledVector(a.axis, 0.08 * a.length), 'snow', 'offer')
    drawIn(w, a, STEP)
    assert(f.p.equals(f.before), 'Stopped aiming but kept drawing water')
  }
  b.p.copy(a.mouth)
  b.lastPosition.copy(b.p)
  resolveHunts(w)
  assert.equal(w.catches, 1, id + ' missed physical contact')
}
{
  const { w, a, b, pilot } = setup('kingcrab', 'seapig')
  b.p.y = -3.4 + b.length * 0.43
  a.p.copy(ridingPoint(vec(), b))
  seekRide(w, a)
  assert(a.riding)
  const point = vec()
  pilot.begin()
  for (let tick = 0; tick < 80 && a.riding; tick++) {
    point.copy(a.p)
    w.tick()
    assert(a.p.distanceTo(point) < 0.3 * a.length, 'A piloted crab jumped off its host')
  }
  assert(!a.riding && !b.passenger)
}
console.log('Reach, occlusion, capture, suction cutoff and controlled dismount passed')
