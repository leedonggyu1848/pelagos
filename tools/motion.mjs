// Measure the toe that the vertex shader will draw, including body rotation.
// An anchored foot should remain in place even during an in-place turn.
import assert from 'node:assert/strict'
import { Object3D, Raycaster } from 'three'
import { scenes } from '../src/data.js'
import { vec } from '../src/geometry.js'
import { modelFor } from '../src/models/library.js'
import { advanceGait, createGait, poseFeet } from '../src/ecology/gait.js'
import { stepOver, followArc } from '../src/ecology/footing.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { Recording } from '../src/ecology/recording.js'
import { shellExperiment } from '../src/ecology/experiment.js'
import { referenceRun, matchingEvent, mealHighlights } from '../src/ecology/highlights.js'
import { contactShade } from '../src/ecology/sediment.js'
import { Habitat } from '../src/ecology/habitat.js'
import { trunkOverlap } from '../src/ecology/bodies.js'
import { fitRays, rayTips } from '../src/ecology/stilts.js'
import { prepareMotion, trackDeflection } from '../src/ecology/steering.js'
import { seabed } from '../src/terrain.js'

function dive(slug) {
  const zone = scenes.find((z) => z.slug === slug)
  const habitat = new Habitat(zone)
  const bed = seabed({}, zone.index, habitat)
  bed.geometry.dispose()
  bed.material.dispose()
  return new Ecosystem(zone, habitat)
}

// A wall projects forward travel onto its side even if the velocity
// before the solver was still pointing straight ahead. A single nudge
// must not redirect a walker, and a new goal can end the detour early.
{
  const w = new Ecosystem(scenes.find((z) => z.slug === 'cambrian'))
  const a = w.animals.find((x) => x.id === 'trilobite')
  w.time = 12
  a.p.set(0, 0, 0)
  a.axis.set(1, 0, 0)
  a.yaw = a.yawRate = a.entering = 0
  a.steer.copy(a.axis).multiplyScalar(a.profile.cruise)
  const food = (a.food = w.field.add(vec(1.6, 0, -0.24), 'snow', 'ambient'))
  for (let i = 0; i < 17; i++) {
    w.time += STEP
    a.lastPosition.copy(a.p)
    a.p.addScaledVector(vec(0.06, 0, 1), a.profile.cruise * STEP)
    trackDeflection(w, a, STEP)
    if (!i) {
      prepareMotion(w, a, [])
      assert(a.steer.z < 0, 'Overreacted to a single sideways push')
    }
  }
  prepareMotion(w, a, [])
  assert(a.steer.z > a.steer.x, 'Walked sideways indefinitely into the wall')
  food.p.set(0, 0, -1.6)
  prepareMotion(w, a, [])
  assert(a.steer.z < 0, 'Ignored new direction')
  food.p.set(1.6, 0, -0.24)
  w.time += 2
  prepareMotion(w, a, [])
  assert(a.steer.z < 0, 'Did not resume the approach')
}

const slope = { height: (x, z) => x * 0.06 - z * 0.09 }
// The upper lip is very close to the landing. Test both directions, as
// well as a flat step which should not need an extra replay sample.
{
  const ridge = { toeHeight: (x) => (x >= 0.82 ? 0.18 : 0) }
  for (const [from, to] of [
    [0, 1],
    [1, 0],
    [0, 0.6],
  ]) {
    const start = vec(from, ridge.toeHeight(from), 0)
    const end = vec(to, ridge.toeHeight(to), 0)
    const arc = stepOver(ridge, { ...start, anchor: end }, end.y, 1)
    assert.equal(!!arc, start.y !== end.y)
    if (!arc) continue
    for (let i = 0; i <= 64; i++) {
      const t = i / 64
      const point = start.clone().lerp(end, t)
      followArc(point, arc, t)
      assert(point.y >= ridge.toeHeight(point.x) - 1e-8)
      if (!i || i === 64) assert(point.distanceTo(i ? end : start) < 1e-8)
    }
  }
}
const offsets = new Float32Array(72)
function toes(a, alpha) {
  const {
    boundingBox: box,
    userData: { feet },
  } = modelFor(a.id)
  a.mesh ??= new Object3D()
  a.scale = a.length / (box.max.x - box.min.x)
  a.mesh.scale.setScalar(a.scale)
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
const zone = scenes.find((z) => z.slug === 'cambrian')
const surface = new Habitat(zone)
const bed = seabed({}, zone.index, surface)
// Check an ordinary walk, without the extra samples triggered by a hunt
// or by the shell experiment. Seek back through the tips of each swing.
{
  const w = Ecosystem.live(zone, new Habitat(zone, surface), { population: 56 })
  const track = new Recording(w)
  const a = w.animals.find((v) => v.id === 'trilobite')
  const replay = track.objects[a.slot]
  const frames = []
  a.previous = { p: a.p.clone() }
  let swings = 0
  for (let tick = 1; tick <= 90; tick++) {
    a.previous.p.copy(a.p)
    w.tick()
    track.write()
    swings += a.gait.feet.filter((f) => f.swing).length
    for (const alpha of [0.5, 1]) frames.push({ time: (tick - 1 + alpha) * STEP, points: toes(a, alpha) })
  }
  assert(swings > 50, 'Test walker stood still')
  let error = 0
  for (const { time, points } of frames.reverse()) {
    const rendered = toes(replay, track.read(time).alpha)
    for (const [i, p] of points.entries()) error = Math.max(error, p.distanceTo(rendered[i]) / a.length)
  }
  assert(error < 0.001, 'Walking replay missed a step by ' + error + ' body lengths')
  console.log(frames.length, 'live and rewound foot poses agree, maximum error', error.toFixed(5))
}

// Optional longer sample. Compare gait targets in world space, before
// additional shader effects such as the crab wrapping around its host.
if (process.argv.includes('--walks')) {
  const population = Number(process.argv[process.argv.indexOf('--walks') + 1] || 56)
  const stats = {}
  let probes = 0,
    arcs = 0,
    below = 0,
    airborne = 0,
    arcError = 0
  for (const slug of ['cambrian', 'ordovician', 'silurian', 'vents', 'fall', 'hadal']) {
    const { zone, habitat } = dive(slug)
    const w = Ecosystem.live(zone, habitat, { population })
    const track = new Recording(w)
    const walkers = w.animals.filter((a) => Object.hasOwn(legCount, a.id))
    const frames = []
    const crossings = []
    for (const a of walkers) a.previous = { p: a.p.clone() }
    for (let tick = 0; tick <= 60 / STEP; tick++) {
      if (tick) {
        for (const a of walkers) {
          a.previous.p.copy(a.p)
          a.previous.grip = a.grip
        }
        w.tick()
        track.write()
      }
      frames.push(walkers.map((a) => (a.respawn > 0 || a.entering > 0 ? null : toes(a, 1))))
      if (w.time < 3) continue
      for (const a of walkers) {
        if (a.respawn > 0 || a.entering > 0 || a.riding) continue
        if (a.id === 'kingcrab' && Math.max(a.previous.grip, a.grip) > 0.04) continue
        if (a.gait.arcs) arcs += a.gait.arcs.filter(Boolean).length
        for (let i = 1; i < 8; i++) {
          const alpha = i / 8
          const points = toes(a, alpha)
          let near = false
          for (const p of points) {
            const gap = (p.y - habitat.toeHeight(p.x, p.z)) / a.length
            if (Math.abs(gap) < 0.03) near = true
            if (gap < -0.03) below++
            probes++
          }
          if (!near) airborne++
          if (a.gait.arcs) crossings.push({ slot: a.slot, time: (tick - 1 + alpha) * STEP, points })
        }
      }
    }
    for (const { slot, time, points } of crossings.reverse()) {
      const view = track.read(time)
      const a = view.animals[slot]
      const rendered = toes(a, view.alpha)
      for (const [j, p] of points.entries())
        arcError = Math.max(arcError, p.distanceTo(rendered[j]) / a.length)
    }
    for (let tick = frames.length - 1; tick >= 0; tick--) {
      const view = track.read(tick * STEP)
      for (const [i, points] of frames[tick].entries()) {
        if (!points) continue
        const a = view.animals[walkers[i].slot]
        const rendered = toes(a, view.alpha)
        const row = (stats[a.id] ??= { samples: 0, overOnePercent: 0, max: 0 })
        for (const [j, p] of points.entries()) {
          const error = p.distanceTo(rendered[j]) / a.length
          row.samples++
          if (error > 0.01) row.overOnePercent++
          row.max = Math.max(row.max, error)
        }
      }
    }
  }
  console.table(stats)
  console.log({ population, probes, arcs, below, airborne, arcError })
  assert(arcs > 0 && arcError < 0.001, 'Missed a ledge on rewind')
  assert.equal(below, 0, 'An interpolated foot crossed the bed')
  assert.equal(airborne, 0, 'No foot near the bed between ticks')
  for (const id of Object.keys(legCount)) assert(stats[id].max < 0.001, id + ' step changed on rewind')
}

const world = new Ecosystem(zone, surface)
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
  samples = 0,
  inner = 0,
  outer = 0
let last = at(0)
let heading = b.yaw
for (let i = 1; i <= 72; i++) {
  const points = at(i * STEP)
  const yaw = (heading + b.yaw) / 2
  for (const [k, p] of points.entries()) {
    samples++
    if (p.distanceTo(last[k]) < 0.001 * b.length) locked++
    // From +1.5 s the animal pivots toward -Z. Measure lifted toes
    // along the changing body axis, independent of the tracking camera.
    if (i * STEP <= 1.5) continue
    if (p.y - film.world.habitat.toeHeight(p.x, p.z) < 0.012 * b.length) continue
    const advance = (p.x - last[k].x) * Math.cos(yaw) - (p.z - last[k].z) * Math.sin(yaw)
    if (b.gait.feet[k].rest.z > 0) outer += advance
    else inner += advance
  }
  last = points
  heading = b.yaw
}
const sideLength = (last.length / 2) * b.length
assert(outer / sideLength > 0.08, 'Outside feet did not step into the escape turn')
assert(inner / sideLength < -0.02, 'Inside feet did not step back during the pivot')
assert(locked / samples > 0.32, 'Escape lacks planted feet')
console.log('Walking, turning, stopping and seeking passed. Stable escape toe samples:', locked, '/', samples)

// Independently intersect the rock and sand triangles actually drawn in
// this close-up. The simulation's bilinear height field smooths the sand.
const { position, kind } = bed.geometry.attributes
const local = []
const indices = bed.geometry.index.array
for (let i = 0; i < indices.length; i += 3) {
  const j = indices[i]
  if (kind.getX(j) !== 2 && kind.getX(j) !== 0) continue
  if (Math.abs(position.getX(j)) > 3 || Math.abs(position.getZ(j)) > 3.5) continue
  local.push(j, indices[i + 1], indices[i + 2])
}
bed.geometry.setIndex(local)
const ray = new Raycaster(vec(), vec(0, -1, 0))
let landings = 0,
  maxGap = 0
last = at(-11 * STEP)
for (let i = -10; i <= 73; i++) {
  const points = at(i * STEP)
  for (const [k, p] of points.entries()) {
    if (Math.hypot(p.x - last[k].x, p.z - last[k].z) >= 0.0004 * b.length) continue
    ray.ray.origin.set(p.x, 2, p.z)
    const hit = ray.intersectObject(bed, false)[0]
    assert(hit)
    maxGap = Math.max(maxGap, Math.abs(p.y - hit.point.y) / b.length)
    landings++
  }
  last = points
}
bed.material.dispose()
bed.geometry.dispose()
assert(landings > 900 && maxGap < 0.005, 'Trilobite missed the rendered seabed')
console.log(
  landings,
  'stationary tips checked against rendered sand and rocks. Largest gap:',
  maxGap.toFixed(4)
)

// One meal spans a tilted slab, a small outcrop and the sand below it.
// Check the real mesh at subframes, including after seeking backwards.
{
  const zone = scenes.find((z) => z.slug === 'hadal')
  const habitat = new Habitat(zone)
  const bed = seabed({}, zone.index, habitat)
  const film = await referenceRun({ world: { zone, habitat } })
  const e = matchingEvent(
    film,
    mealHighlights(zone).find((shot) => shot.id === 'elpidia')
  )
  const a = film.objects[e.a.slot]
  a.mesh = new Object3D()
  a.mesh.material = { uniforms: { feet: { value: offsets } } }
  const water = { footCount: {}, contactFeet: { value: new Float32Array(72) }, footRadius: {} }
  const kinds = new Set()
  let samples = 0
  for (const t of [-0.36, 0, 0.36, 0.6, 0.93, 1.4, 1.8, 2.06, 2.3, 0.93]) {
    const points = toes(a, film.read(e.time + t).alpha)
    contactShade(water, a)
    assert.equal(water.footCount.value, 8)
    let near = 0
    for (const [i, p] of points.entries()) {
      assert(
        vec()
          .fromArray(water.contactFeet.value, 3 * i)
          .distanceTo(p) < 1e-5
      )
      ray.ray.origin.set(p.x, p.y + 1, p.z)
      const hit = ray.intersectObject(bed, false)[0]
      kinds.add(bed.geometry.attributes.kind.getX(hit.face.a))
      const y = hit.point.y
      if (Math.abs(p.y - y) < 0.02 * a.length) near++
      assert(Math.abs(habitat.toeHeight(p.x, p.z) - y) < 0.012 * a.length, 'Missed the ledge below the foot')
      samples++
    }
    assert(near >= 3, 'Too many tube feet in the air')
  }
  assert(kinds.has(0) && kinds.has(2) && kinds.has(6))
  contactShade(water, null)
  assert.equal(water.footCount.value, 0)
  bed.geometry.dispose()
  bed.material.dispose()
  console.log(samples, 'tube feet and contact shadows over sand, ledges and boulders passed')
}

// Check past each dismount and the two trench escapes (25.1 and 118.13 s).
// The latter pushes an amphipod almost horizontally against a shelf.
const normal = vec()
for (const [slug, population, seconds] of [
  ['fall', 12, 38],
  ['fall', 56, 90],
  ['fall', 96, 34],
  ['hadal', 56, 180],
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
