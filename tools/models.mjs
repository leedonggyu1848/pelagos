import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three'
import { builder } from '../src/geometry.js'
import { closestOrbit, framingDistance, makeRoom } from '../src/ecology/camera.js'
import { studioDistance } from '../src/models/framing.js'
import { strict as assert } from 'node:assert'
import { scenes, species, prey, regions, linkedScene } from '../src/data.js'
import { findSpecies, habitats } from '../src/catalogue.js'
import { profiles, tactics, resources } from '../src/ecology/traits.js'
import { modelFor } from '../src/models/library.js'
import { rims } from '../src/models/jaws.js'
import { spines } from '../src/models/swimming.js'
import { installVisibility } from '../src/models/occlusion.js'
import { MarineLight } from '../src/ecology/lighting.js'
import { shoalSurface } from '../src/models/material.js'
import { reduced, selectDetail } from '../src/models/distance.js'
import { closeups } from '../src/models/gallery.js'
import { demonstrate } from '../src/models/demonstration.js'
import { livingMaterial } from '../src/shaders.js'
import { readFileSync, existsSync } from 'node:fs'

// A smoothed path has n+1 samples. A missing radius once produced NaNs
// all the way through the light bake and an invisible specimen.
assert.throws(
  () =>
    builder().tube(
      [
        [0, 0, 0],
        [1, 0, 0],
      ],
      [0.12, 0.01],
      '#fff',
      0,
      8,
      7
    ),
  /8 path samples/
)
assert.equal(new Set(scenes.map((s) => s.slug)).size, scenes.length)
assert.equal(regions.flat().length, scenes.length)
for (const [i, group] of regions.entries()) {
  for (const [j, s] of group.entries()) {
    if (j) assert(i ? group[j - 1].depth < s.depth : group[j - 1].mya > s.mya)
    assert.equal(linkedScene(new URLSearchParams({ zone: s.slug })), s)
    assert.equal(linkedScene(new URLSearchParams({ zone: s.slug, observe: s.list.at(-1) })), s)
    assert.equal(linkedScene(new URLSearchParams({ model: s.main })), s)
    assert(existsSync('public/art/' + s.bg + '.webp'), s.slug)
    assert.equal(new Set(s.list).size, s.list.length)
  }
}
assert.equal(linkedScene(new URLSearchParams('zone=missing&observe=constructor')), undefined)
// Lookup by common name, Latin name and Korean initials must be deterministic.
// "200m" should never lead to a species unique to 1,200 or 3,200 m.
for (const [id, info] of Object.entries(species)) {
  for (const q of [info.name, info.latin.toUpperCase(), info.name.normalize('NFD')]) {
    assert.equal(findSpecies(q, scenes[0])[0]?.id, id, q)
  }
  for (const zone of habitats(id)) {
    assert.equal(findSpecies(info.name, zone)[0].zone, zone)
  }
}
for (const zone of scenes) {
  const found = findSpecies(zone.depth.toLocaleString('en-US') + ' m', scenes[0])
  assert.deepEqual(new Set(found.map((r) => r.id)), new Set(zone.list))
  assert(found.every((r) => r.zone === zone))
}
assert.equal(findSpecies('ㅁㄹㄹ', scenes[0])[0].id, 'marrella')
assert.equal(findSpecies('900미터 유리오징어', scenes[4])[0].zone.slug, 'veil')
assert.equal(findSpecies('고생대', scenes[0]).length, new Set(regions[0].flatMap((s) => s.list)).size)
assert.equal(findSpecies('constructor', scenes[0]).length, 0)
// Include animated fin tips, including excursions along the viewing axis.
{
  const mesh = { geometry: new BufferGeometry(), quaternion: new Quaternion() }
  const { geometry: g } = mesh
  g.setAttribute('position', new Float32BufferAttribute([-1, 0, 0, 1, 0, 0], 3))
  g.setAttribute('joint', new Float32BufferAttribute([0, 0, 0, 0, 0, 1, 1, 0.68], 4))
  g.computeBoundingBox()
  const camera = { fov: 90, aspect: 1 }
  const d = studioDistance(mesh, new Vector3(0, 0, 1), camera)
  assert(Math.abs(d - 2.44) < 1e-8)
  mesh.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)
  assert(studioDistance(mesh, new Vector3(0, 1, 0), camera) > 2)
}
const observed = new Set()
function checkDemonstration(id, geometry, profile) {
  const mat = livingMaterial({ time: { value: 0 } }, species[id].bend, 0)
  const u = mat.uniforms
  const sample = (t) => {
    demonstrate(id, geometry, u, t)
    const values = [
      u.cycle.value,
      u.drive.value,
      u.bite.value,
      u.gaze.value,
      u.inflation.value,
      u.brace.value,
      u.extension.value,
      u.chew.value,
      ...u.claw.value,
      ...u.lean.value,
      ...u.stroke.value,
      ...u.sole.value,
      ...u.feet.value,
    ]
    assert(values.every(Number.isFinite), id + ' invalid specimen pose')
    assert(
      u.stroke.value.toArray().every((v) => v >= 0 && v <= 1),
      id + ' invalid stroke'
    )
    return values
  }
  const initial = sample(0)
  // Only count vertical movement of walking toes. Feeding tentacles
  // use the spare vectors and continue to probe while the feet rest.
  const feet = u.feet.value.subarray(0, 3 * (geometry.userData.feet?.length || 0))
  let impulse = 0,
    open = 0,
    shut = 0,
    lifted = 0
  for (let k = 0; k < 384; k++) {
    sample(k / 30)
    impulse = Math.max(impulse, u.stroke.value.w)
    open = Math.min(open, u.bite.value)
    shut = Math.max(shut, u.bite.value)
    if (feet.some((x, i) => i % 3 === 1 && x > 0.01)) lifted++
  }
  if (['shrimp', 'krill', 'glass', 'stenoconites', 'copepod'].includes(id))
    assert(impulse > 0.97, id + ' did not kick')
  if (profile.anchored) assert(shut === 1 && open === 0, id + ' did not withdraw and reopen')
  if (profile.passive) assert(!shut && !open, id + ' unexpected bite')
  if (profile.strategy === 'pursuit') assert(shut > 0.8 && open < -0.3, id + ' incomplete strike')
  if (geometry.userData.feet?.length && id !== 'bothrio')
    assert(lifted > 120 && lifted < 300, id + ' must walk and settle')
  assert.deepEqual(sample(0), initial, id + ' specimen depends on previous frames')
  mat.dispose()
}
let distantTriangles = 0
let triangles = 0
let tinyTriangles = 0
for (const zone of scenes) {
  for (const id of zone.list) {
    assert(species[id], id)
    observed.add(id)
  }
}
for (const { id } of Object.values(species)) {
  assert(observed.has(id), id)
  assert.match(id, /^[a-z][a-z0-9-]+$/)
  const s = species[id]
  assert(tactics[s.strategy], id + ' has no guide tactic')
  const profile = profiles[id]
  assert(profile.radius > 0, id)
  if (s.anchored) {
    assert(profile.cruise === 0 && profile.burst === 0 && profile.turn === 0, id)
    assert(profile.flex > 0 && profile.retract > 0 && profile.clearance > 0, id)
  } else assert(profile.cruise > 0 && profile.burst >= profile.cruise && profile.turn > 0, id)
  assert(Object.values(s.motion).every(Number.isFinite), id)
  if (profile.low) assert(profile.clearance > 0, id + ' is missing bed clearance')
  assert(s.foods.length || s.prey?.length || profile.symbiosis, id + ' has no food source')
  for (const kind of s.foods) assert(resources[kind], kind)
  assert(s.bend >= 0 && s.patch?.length === 4 && s.patch.every((x) => x > 0 && x < 1), id)
  assert(s.detail?.slice(1).every(Number.isFinite), id)
  if (s.section) assert(linkedScene(new URLSearchParams({ section: id })).list.includes(id))
  assert(existsSync('public/art/' + id + '.webp'))
  installVisibility(readFileSync('public/visibility/' + id + '.bin'))
  const g = modelFor(id)
  checkDemonstration(id, g, profile)
  // Zooming a large animal from the standard tracking view must leave
  // space around its fins. Dedicated close-up controls retain their range.
  const mesh = new Mesh(g)
  mesh.userData.full = g
  mesh.scale.setScalar(5 / (s.anchored ? 4 : g.boundingBox.max.x - g.boundingBox.min.x))
  const focus = { ...s, length: 5, grip: 0, mesh }
  const orbit = { focus, follow: true }
  const limit = closestOrbit(orbit)
  assert(limit >= 1.1 && limit < framingDistance(new PerspectiveCamera(45, 1.78), focus), id)
  if (['dumbo', 'anomalocaris', 'angler'].includes(id))
    assert(limit > g.boundingSphere.radius * mesh.scale.x, id + ' tracking camera enters body')
  assert.equal(closestOrbit({ ...orbit, follow: false }), 1.1)
  assert.equal(closestOrbit({ ...orbit, macro: true }), 0.28)
  assert.equal(closestOrbit({ ...orbit, orbitOverride: 0.38 }), 0.38)
  assert(g.index && g.index.count % 3 === 0)
  const v = g.attributes.position.count
  assert(g.attributes.position.array instanceof Float32Array)
  assert(g.attributes.kind.array instanceof Uint8Array)
  assert(g.attributes.uv.array instanceof Uint16Array && g.attributes.uv.normalized)
  for (const attr of [g.attributes.color, g.attributes.joint, g.attributes.normal]) {
    assert(
      attr.array.every((x) => Math.abs(x) <= 65504),
      id + ' cannot fit in half precision'
    )
  }
  assert(g.index.array.every((index) => index < v))
  for (const attr of Object.values(g.attributes)) {
    assert.equal(attr.count, v)
    assert(attr.array.every(Number.isFinite), id + ' has invalid vertex data')
  }
  assert(closeups[id] && closeups[id][4] > 0, id + ' has no anatomical focus')
  assert(
    g.attributes.visibility.array.some((value) => value < 250),
    id + ' has stale baked lighting'
  )
  for (const [, , , , range] of g.userData.patches) {
    assert(['near', 'mid', 'far'].includes(range), id + ' has an unknown detail level')
  }
  const low = reduced(g)
  assert.equal(low.attributes.position, g.attributes.position)
  assert(low.index.count < g.index.count && low.index.count % 3 === 0)
  assert(
    low.index.array.every((index) => index < v),
    id + ' has an invalid index at distance'
  )
  const tiny = reduced(g, true)
  assert.equal(tiny.attributes.joint, g.attributes.joint)
  if (rims[id]) {
    for (const mesh of [g, low, tiny]) {
      assert(
        mesh.index.array.some(
          (i) =>
            mesh.attributes.joint.getW(i) === -45 && mesh.attributes.position.getX(i) > rims[id][0] + 0.14
        ),
        id + ' lost lower jaw'
      )
    }
  }
  assert(tiny.index.count < low.index.count && tiny.index.count % 3 === 0)
  assert(
    tiny.index.array.every((index) => index < v),
    id + ' has an invalid far mesh'
  )
  // Verify that minor detail thinning preserves the silhouette, including
  // distal arms and the root tips of animals that burrow into the substrate.
  for (const level of [low, tiny]) {
    const bounds = g.boundingBox.clone().makeEmpty()
    const position = new Vector3()
    for (const index of level.index.array)
      bounds.expandByPoint(position.fromBufferAttribute(g.attributes.position, index))
    for (const side of ['min', 'max']) {
      assert(
        bounds[side].distanceTo(g.boundingBox[side]) < 0.145 * g.boundingSphere.radius,
        id + ' lost a silhouette extremity'
      )
    }
  }
  tinyTriangles += tiny.index.count / 3
  distantTriangles += low.index.count / 3
  const box = g.boundingBox
  if (spines[id]) {
    const [start, end, wave, power] = spines[id]
    assert(!s.anchored && s.bend > 0 && start > end && wave > 0 && power > 1, id)
    assert(box.min.x < start && start < box.max.x && end < 0, id)
    if (id === 'stethacanthus' || id === 'falcatus') {
      const p = g.attributes.position
      for (let i = 0; i < v; i++) {
        if (p.getY(i) > 0.492 && p.getX(i) > 0) assert(p.getX(i) >= start, id + ' bends its cranial spine')
      }
    }
  }
  for (const axis of ['x', 'y', 'z'])
    assert(box.max[axis] - box.min[axis] > 0.01, id + ' lacks volume on ' + axis)
  triangles += g.index.count / 3
}
assert(tinyTriangles < triangles * 0.11, 'Excessive distant detail across the catalogue')
// A distant animal promoted by focus, paired tracking or a camera move
// must immediately recover its detailed surface, without losing animation.
{
  const camera = new PerspectiveCamera(45, 1, 0.01, 1000)
  const full = new ShaderMaterial({ uniforms: { cycle: { value: 2.7 }, fade: { value: 1 } } })
  const small = shoalSurface(full)
  assert.equal(full.uniforms, small.uniforms)
  const model = modelFor('hirondellea')
  const mesh = new Mesh(model, full)
  const subject = { mesh, length: 2 }
  mesh.userData = { full: model, surfaces: { full, small } }
  for (const [distance, target, partner, detail] of [
    [186, null, null, false],
    [186, subject, null, true],
    [186, null, null, false],
    [186, null, subject, true],
    [186, null, null, false],
    [5, null, null, true],
  ]) {
    camera.position.z = distance
    selectDetail([subject], camera, target, partner, 700)
    assert.equal(mesh.geometry, detail ? model : reduced(model, true))
    assert.equal(mesh.material, detail ? full : small)
  }
  // Fade distant bodies gradually without overriding the arrival fade.
  // Both subjects of a paired shot remain visible at any distance.
  for (const [distance, focus, partner, fade] of [
    [27, null, null, 0.8],
    [31, null, null, 0.4],
    [35, null, null, 0],
    [40, subject, null, 0.8],
    [40, null, subject, 0.8],
  ]) {
    camera.position.z = distance
    mesh.visible = true
    full.uniforms.fade.value = 0.8
    makeRoom([subject], camera, new Vector3(), focus, partner, false)
    assert.equal(mesh.visible ? full.uniforms.fade.value : 0, fade)
  }
  camera.position.z = 5
  full.uniforms.fade.value = 1
  // A shadow-map draw may select fewer vertices than a close-up. The
  // colour pass, depth sampler and picking must recover even on failure.
  const uniforms = {}
  const light = new MarineLight(uniforms)
  const projection = uniforms.worldToSun.value
  const original = projection.clone()
  const center = new Vector3().applyMatrix4(projection)
  const point = new Vector3(-30, 0, -22)
  const before = point.clone().applyMatrix4(projection)
  assert(Math.max(Math.abs(before.x), Math.abs(before.y)) > 1)
  light.centerOn(point)
  const after = point.clone().applyMatrix4(projection)
  for (const axis of ['x', 'y']) {
    assert(Math.abs(after[axis] - center[axis]) <= 1 / light.target.width)
    const shift = (after[axis] - before[axis]) * light.target.width * 0.5
    assert(Math.abs(shift - Math.round(shift)) < 1e-6)
  }
  light.centerOn(new Vector3())
  assert(projection.equals(original))
  const visible = mesh.material
  let depthDisposed = false
  mesh.scale.setScalar(0.12)
  let target = null
  const renderer = {
    getRenderTarget: () => target,
    setRenderTarget: (value) => (target = value),
    render: () => {
      assert.equal(mesh.geometry, reduced(model, true))
      assert.notEqual(mesh.material, visible)
      assert.equal(mesh.material.uniforms, visible.uniforms)
      assert.equal(mesh.material.vertexShader, visible.vertexShader)
      assert(!mesh.material.colorWrite)
      mesh.material.addEventListener('dispose', () => (depthDisposed = true))
      assert.equal(uniforms.shadowPass.value, 1)
      assert.equal(target, light.target)
      throw new Error('interrupted render')
    },
  }
  assert.throws(() => light.cast(renderer, null, [subject]), /interrupted render/)
  assert.equal(mesh.geometry, model)
  assert.equal(mesh.material, visible)
  // Off-screen casters above the visible water can cast into it. Those
  // already below it cannot. Neither pass may hide an animal permanently.
  camera.updateMatrixWorld()
  mesh.position.set(0, 4, 0)
  assert.throws(() => light.cast(renderer, null, [subject], camera), /interrupted render/)
  mesh.position.set(0, -4, 0)
  renderer.render = () => {
    assert(!mesh.visible)
    throw new Error('interrupted cull')
  }
  assert.throws(() => light.cast(renderer, null, [subject], camera), /interrupted cull/)
  assert(mesh.visible)
  assert.equal(mesh.material, visible)
  mesh.position.setScalar(0)
  light.include(mesh)
  renderer.autoClear = true
  const layers = mesh.layers.mask
  const passes = []
  renderer.render = (_, cam) => {
    if (cam === light.camera) return
    assert.equal(mesh.geometry, model)
    assert(cam.layers.test(mesh.layers))
    if (!mesh.material.colorWrite) {
      assert(renderer.autoClear)
      passes.push('depth')
    } else {
      assert.equal(mesh.material, visible)
      passes.push('colour')
    }
  }
  light.renderDive(renderer, null, [subject], camera)
  visible.transparent = true
  light.renderDive(renderer, null, [subject], camera)
  visible.transparent = false
  visible.uniforms.fade.value = 0.5
  light.renderDive(renderer, null, [subject], camera)
  assert.deepEqual(passes, ['depth', 'colour', 'colour', 'colour'])
  visible.uniforms.fade.value = 1
  renderer.render = (_, cam) => {
    if (cam === camera && mesh.material.colorWrite) {
      assert(!renderer.autoClear)
      throw new Error('interrupted colour')
    }
  }
  assert.throws(() => light.renderDive(renderer, null, [subject], camera), /interrupted colour/)
  assert(renderer.autoClear)
  assert.equal(mesh.layers.mask, layers)
  assert.equal(camera.layers.mask, 1)
  assert.equal(mesh.material, visible)
  visible.dispose()
  assert(depthDisposed)
  assert.equal(uniforms.shadowPass.value, 0)
  assert.equal(target, null)
  assert.equal(uniforms.occluders.value, light.target.depthTexture)
  light.target.dispose()
}
// A dive retains its live mesh when browsing other specimens. A long-
// forgotten gallery model is rebuilt on demand with its baked light intact.
const protectedMesh = modelFor('anomalocaris', ['anomalocaris'])
const oldest = modelFor('trilobite', ['anomalocaris'])
for (const id of Object.keys(species).slice(2)) modelFor(id, ['anomalocaris'])
assert.equal(modelFor('anomalocaris'), protectedMesh)
const rebuilt = modelFor('trilobite')
assert.notEqual(rebuilt, oldest)
assert.deepEqual(rebuilt.attributes.visibility.array, oldest.attributes.visibility.array)
for (const [id, food] of Object.entries(prey)) {
  for (const item of food) assert(scenes.some((s) => s.list.includes(id) && s.list.includes(item)))
}
console.log(
  observed.size +
    ' full-volume meshes, ' +
    triangles +
    ' near and ' +
    distantTriangles +
    ' medium and ' +
    tinyTriangles +
    ' distant triangles, all finite. Ambient shadows and focus points passed. Food chains and illustrations verified.'
)
