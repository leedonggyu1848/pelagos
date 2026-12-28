// Measure the toe that the vertex shader will draw, including body rotation.
// An anchored foot should remain in place even during an in-place turn.
import assert from 'node:assert/strict'
import { Object3D } from 'three'
import { scenes } from '../src/data.js'
import { vec } from '../src/geometry.js'
import { modelFor } from '../src/models/library.js'
import { advanceGait, createGait, poseFeet } from '../src/ecology/gait.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { shellExperiment } from '../src/ecology/experiment.js'
import { Habitat } from '../src/ecology/habitat.js'
import { trunkOverlap } from '../src/ecology/bodies.js'
import { fitRays, rayTips } from '../src/ecology/stilts.js'
import { seabed } from '../src/terrain.js'

function dive(slug) {
  const zone = scenes.find((z) => z.slug === slug)
  const habitat = new Habitat(zone)
  const bed = seabed({}, zone.index, habitat)
  bed.geometry.dispose()
  bed.material.dispose()
  return new Ecosystem(zone, habitat)
}

const slope = { height: (x, z) => x * 0.06 - z * 0.09 }
const offsets = new Float32Array(72)
function toes(a, alpha) {
  const {
    boundingBox: box,
    userData: { feet },
  } = modelFor(a.id)
  a.mesh ??= new Object3D()
  a.scale = a.length / (box.max.x - box.min.x)
  a.mesh.rotation.set(a.bank, a.yaw, a.pitch, 'YXZ')
  const center = a.previous ? vec().lerpVectors(a.previous.p, a.p, alpha) : a.p
  a.mesh.position.copy(center)
  poseFeet(a, alpha, a.yaw, offsets)
  return feet.map(({ tip }, i) =>
    vec()
      .fromArray(offsets, 3 * i)
      .add(tip)
      .multiplyScalar(a.scale)
      .applyQuaternion(a.mesh.quaternion)
      .add(a.mesh.position)
  )
}

const legCount = { trilobite: 24, isopod: 14, hallucigenia: 14, kiwa: 6, kingcrab: 6, seapig: 14, elpidia: 8 }
for (const [id, count] of Object.entries(legCount)) {
  const a = {
    id,
    length: 1.6,
    phase: 0.71,
    p: vec(),
    lastPosition: vec(),
    yaw: 0,
    bank: 0,
    pitch: 0,
    generation: 1,
    grip: 0,
  }
  a.gait = createGait(a)
  assert.equal(a.gait.feet.length, count)
  const box = modelFor(id).boundingBox
  a.p.y = (-box.min.y * a.length) / (box.max.x - box.min.x)
  advanceGait(a, slope, STEP)
  let prior = toes(a, 1)
  for (const action of ['forward', 'pivot', 'side', 'back', 'halt']) {
    let contacts = 0,
      high = 0
    for (let k = 0; k < 90; k++) {
      a.lastPosition.copy(a.p)
      if (action === 'forward') a.p.x += 0.008
      if (action === 'pivot') a.yaw += 0.041
      if (action === 'side') a.p.x -= 0.007
      if (action === 'back') a.p.z += 0.006
      a.p.y += slope.height(a.p.x - a.lastPosition.x, a.p.z - a.lastPosition.z)
      advanceGait(a, slope, STEP)
      const points = toes(a, 1)
      for (const [i, p] of points.entries()) {
        const gap = p.y - slope.height(p.x, p.z)
        if (gap > 0.01) high++
        if (a.gait.feet[i].swing === 0 && prior[i].distanceTo(p) < 1e-5) contacts++
        assert(gap > -0.0001, id + ' foot below slope')
        if (action === 'halt' && k > 12) assert(prior[i].distanceTo(p) < 1e-5, id + ' kept stepping')
      }
      prior = points
    }
    assert(contacts > count * 90 * 0.34, id + ' ' + action + ' too little support')
    if (action !== 'halt') assert(high > count * 4, id + ' ' + action + ' rigid legs')
  }
}
for (const id of ['wiwaxia', 'scalyfoot', 'bothrio', 'janassa', 'tripod']) {
  const length = 2
  const box = modelFor(id).boundingBox
  const a = {
    id,
    length,
    scale: length / (box.max.x - box.min.x),
    generation: 1,
    phase: 0.2,
    yaw: 0,
    bank: 0,
    pitch: 0,
    grip: 0,
    p: vec(0, id === 'tripod' ? 1.27 : 0.21, 0),
    lastPosition: vec(),
    mesh: new Object3D(),
  }
  a.gait = createGait(a)
  advanceGait(a, slope, STEP)
  const sequence = new Set()
  for (let t = 0; t < 210; t++) {
    a.lastPosition.copy(a.p)
    if (t < 150) a.yaw += 0.016
    a.scraping = t < 150
    a.feeding = a.strike = t < 150 ? 1 : 0
    advanceGait(a, slope, STEP)
    if (id === 'tripod') {
      a.mesh.position.copy(a.p)
      poseFeet(a, 1, a.yaw, offsets)
      const supports = fitRays(slope, a.p, a.mesh.rotation, a.scale, vec(), offsets)
      let planted = 0
      for (const [i, ray] of rayTips.entries()) {
        const v = vec()
          .fromArray(ray)
          .add(vec().fromArray(offsets, 3 * i))
        v.y += supports.getComponent(i)
        v.multiplyScalar(a.scale).applyQuaternion(a.mesh.quaternion).add(a.p)
        const tip = a.gait.feet[i]
        if (tip.swing) sequence.add(i)
        else {
          planted++
          assert(Math.abs(slope.height(v.x, v.z) - v.y - 0.026) < 0.0001)
          assert(Math.hypot(v.x - tip.anchor.x, v.z - tip.anchor.z) < 0.0001)
        }
      }
      assert(planted >= 2)
    } else if (t === 149) {
      if (a.gait.sole) assert(Math.abs(a.gait.sole[0] - a.gait.sole[1]) > 1, id + ' sole turned as one piece')
      else assert(a.gait.current[3] > 0.95, id + ' did not brace')
    }
  }
  if (id === 'tripod') assert.equal(sequence.size, 3)
  else if (a.gait.sole) assert(Math.hypot(...a.gait.current.slice(3)) < 0.001, id + ' moved while stationary')
  else assert(a.gait.current[3] < 0.01, id + ' did not release')
}
const world = dive('cambrian')
const film = shellExperiment({ world }, 'slip')
const e = film.world.events.find((e) => e.type === 'slip')
const b = film.objects[e.b.slot]
film.read(e.time - 0.1)
assert.equal(b.gait.current[3], 0)
film.read(e.time + 0.2)
assert(Math.abs(b.gait.current[3]) > 0.5, 'Trilobite did not recoil on contact')
film.read(e.time + 1)
assert(Math.abs(b.gait.current[3]) < 0.01, 'The escape reaction did not settle')
const at = (t) => toes(b, film.read(e.time + t).alpha)
const mid = at(1.821)
at(0.1)
at(2.4)
assert.deepEqual(at(1.821), mid)
let locked = 0,
  samples = 0
let last = at(0)
for (let i = 1; i <= 72; i++) {
  const points = at(i * STEP)
  for (const [k, p] of points.entries()) {
    samples++
    if (p.distanceTo(last[k]) < 0.001 * b.length) locked++
  }
  last = points
}
assert(locked / samples > 0.32, 'Escape lacks planted feet')
console.log('Walking, turning, stopping and seeking passed. Stable escape toe samples:', locked, '/', samples)

// The original failures at 28.73, 29, 74.7, 86.4 and 25.1 seconds
// involved different contacts. Check every step up to and past each one,
// including later contacts that can shift when a passenger gets off.
const normal = vec()
for (const [slug, population, seconds] of [
  ['fall', 12, 38],
  ['fall', 56, 90],
  ['fall', 96, 34],
  ['hadal', 56, 29],
]) {
  const { zone, habitat } = dive(slug)
  const w = Ecosystem.live(zone, new Habitat(zone, habitat), { population })
  const subjects = w.animals.filter((a) => ['kingcrab', 'seapig', 'hirondellea'].includes(a.id))
  let maximum = 0,
    exits = 0
  const descending = new Set()
  assert(subjects.length)
  for (let i = 0; i < seconds / STEP; i++) {
    w.tick()
    for (const a of subjects) {
      if (a.entering || a.respawn || i < 3) continue
      const jump = a.p.distanceTo(a.lastPosition) / a.length
      maximum = Math.max(maximum, jump)
      assert(jump < 0.3, `${slug} ${population} ${a.id} moved ${jump} lengths at ${w.time}`)
      if (a.dismount) {
        assert(a.riding && a.carrier.passenger === a)
        descending.add(a)
      }
      if (a.riding) continue
      if (descending.delete(a)) {
        assert(!a.carrier && a.action !== 'ride')
        exits++
      }
      for (const b of w.animals) {
        if (b === a || b.riding || b.respawn || a.p.distanceToSquared(b.p) > (a.length + b.length) ** 2)
          continue
        assert(trunkOverlap(a, b, normal) < 0.001, `${slug} ${a.id} crossed ${b.id} at ${w.time}`)
      }
    }
  }
  if (slug === 'fall') assert(exits > 0, 'No stepwise dismount')
  console.log(slug, population, 'maximum displacement in body lengths:', maximum.toFixed(3), 'exits:', exits)
}
