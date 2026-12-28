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
  poseFeet(a, alpha, a.yaw, offsets)
  const center = a.previous ? vec().lerpVectors(a.previous.p, a.p, alpha) : a.p
  return feet.map(({ tip }, i) =>
    vec()
      .fromArray(offsets, 3 * i)
      .add(tip)
      .multiplyScalar(a.scale)
      .applyQuaternion(a.mesh.quaternion)
      .add(center)
  )
}

for (const [id, count] of Object.entries({ trilobite: 24 })) {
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
const world = dive('cambrian')
const film = shellExperiment({ world }, 'slip')
const e = film.world.events.find((e) => e.type === 'slip')
const b = film.objects[e.b.slot]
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
