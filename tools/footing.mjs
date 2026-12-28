// Re-run the 60 s footing audit on the actual terrain. Use a
// vertex at the end of each leg and its real deformation weight, rather
// than counting a stationary IK target as a stationary contact.
import assert from 'node:assert/strict'
import { Object3D } from 'three'
import { vec } from '../src/geometry.js'
import { scenes } from '../src/data.js'
import { seabed } from '../src/terrain.js'
import { modelFor } from '../src/models/library.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { createGait, advanceGait, poseFeet } from '../src/ecology/gait.js'
import { Habitat } from '../src/ecology/habitat.js'

function toes(id) {
  const g = modelFor(id)
  const { position, joint, kind } = g.attributes
  const result = g.userData.feet.map(() => ({
    previous: vec(),
    start: vec(),
    point: vec(),
    rest: vec(0, Infinity, 0),
  }))
  for (let i = 0; i < position.count; i++) {
    const foot = result[-64 - joint.getW(i)]
    if (id === 'kiwa' && kind.getX(i) !== 1) continue // exclude hairs
    if (!foot || position.getY(i) >= foot.rest.y) continue
    foot.rest.fromBufferAttribute(position, i)
    foot.weight = joint.getX(i)
  }
  for (const f of result) assert(f.weight > 0.94, id + ' disconnected toe')
  return result
}

function countContact(row, a, slips) {
  if (Math.abs(a.yawRate) < 0.15) {
    row.straight++
    if (slips) row.slide++
  }
  if (Math.abs(a.yawRate) > 0.7) {
    row.turn++
    if (slips) row.skid++
  }
}

const stats = {}
const comparison = {}
const population = Number(process.argv[2] || 56)
const offset = new Float32Array(72)
const displacement = vec()
for (const slug of ['cambrian', 'vents', 'fall', 'hadal']) {
  const zone = scenes.find((z) => z.slug === slug)
  const h = new Habitat(zone)
  const bed = seabed({}, zone.index, h)
  bed.geometry.dispose()
  bed.material.dispose()
  const w = Ecosystem.live(zone, h, { population })
  const walkers = w.animals.filter((a) => modelFor(a.id).userData.feet)
  for (const a of walkers) {
    const { min, max } = modelFor(a.id).boundingBox
    a.gait = createGait(a)
    a.scale = a.length / (max.x - min.x)
    a.mesh = new Object3D()
    a.tips = toes(a.id)
    advanceGait(a, h, STEP)
    comparison[a.id] ??= { near: 0, moving: 0, straight: 0, slide: 0, turn: 0, skid: 0 }
    stats[a.id] ??= {
      samples: 0,
      drift: 0,
      straight: 0,
      slide: 0,
      turn: 0,
      skid: 0,
      max: 0,
      airborne: 0,
      longest: 0,
      below: 0,
      above: 0,
      reach: 0,
      step: 0,
      near: 0,
      moving: 0,
      frames: 0,
    }
  }
  for (let tick = 0; tick < 60 / STEP; tick++) {
    w.tick()
    for (const a of walkers) {
      advanceGait(a, h, STEP)
      if (a.respawn > 0 || a.entering > 0 || a.riding || (a.grip > 0.05 && a.id === 'kingcrab') || w.time < 3)
        continue
      a.mesh.position.copy(a.p)
      a.mesh.rotation.set(a.bank, a.yaw, a.pitch, 'YXZ')
      poseFeet(a, 1, a.yaw, offset, undefined, a.grip, h)
      const t = stats[a.id]
      const grid = comparison[a.id]
      const travel = Math.hypot(a.p.x - a.lastPosition.x, a.p.z - a.lastPosition.z)
      let support = 0
      let left = 0,
        right = 0
      for (const [i, f] of a.tips.entries()) {
        const p = f.point
        p.copy(f.rest)
          .addScaledVector(displacement.fromArray(offset, 3 * i), f.weight)
          .multiplyScalar(a.scale)
          .applyQuaternion(a.mesh.quaternion)
          .add(a.mesh.position)
        const floor = h.height(p.x, p.z)
        const height = (p.y - h.toeHeight(p.x, p.z, floor)) / a.length
        const foot = a.gait.feet[i]
        const near = Math.abs(height) <= 0.03
        const onGrid = Math.abs(p.y - floor) <= 0.03 * a.length
        const slips = Math.hypot(p.x - f.previous.x, p.z - f.previous.z) > travel * 0.5
        const planted = foot.swing === 0 && near
        if (!foot.swing) {
          if (foot.rest.z < 0) left++
          else right++
        }
        t.reach = Math.max(t.reach, foot.anchor.distanceTo(foot.last) / a.length)
        if (f.seen === tick - 1 && f.generation === a.generation) {
          t.step = Math.max(t.step, p.distanceTo(f.previous) / a.length)
          // Also count low swings without consulting either gait clock.
          if (near && f.near && travel > 0.001 * a.length) {
            t.near++
            if (slips) t.moving++
          }
          // The original build only had a collision grid. Use that
          // same reference and no leg-phase assumption for comparisons.
          if (onGrid && f.onGrid && travel > 0.001 * a.length) {
            grid.near++
            if (slips) grid.moving++
            countContact(grid, a, slips)
          }
        }
        f.onGrid = onGrid
        f.near = near
        f.seen = tick
        if (height < -0.03) t.below++
        if (height > 0.03 && foot.swing === 0) t.above++
        if (planted) support++
        if (planted && f.last === tick - 1 && f.generation === a.generation) {
          const total = Math.hypot(p.x - f.start.x, p.z - f.start.z)
          t.max = Math.max(t.max, total / a.length)
          if (travel > 0.001 * a.length) {
            t.samples++
            if (slips) t.drift++
            countContact(t, a, slips)
          }
        } else f.start.copy(p)
        f.previous.copy(p)
        f.last = planted ? tick : -1
        f.generation = a.generation
      }
      if (a.strategy === 'deposit') {
        const minimum = Math.floor(a.tips.length / 4)
        assert(
          left >= minimum && right >= minimum && left + right >= a.tips.length / 2,
          a.id + ' tipped to one side'
        )
      }
      t.frames++
      a.airborne = support ? 0 : (a.airborne || 0) + 1
      if (!support) t.airborne++
      t.longest = Math.max(t.longest, a.airborne)
    }
  }
}
console.table(
  Object.fromEntries(
    Object.entries(stats).map(([id, t]) => [
      id,
      { ...t, max: +t.max.toFixed(5), reach: +t.reach.toFixed(3), step: +t.step.toFixed(3) },
    ])
  )
)
assert.equal(Object.keys(stats).length, 7)
console.log('Near the collision grid, including low swings')
console.table(comparison)
if (population === 56) {
  const t = comparison.trilobite
  assert(t.straight > 18000 && t.turn > 3000, 'Lost ground contact while walking or turning')
  assert(t.slide / t.straight < 0.49 && t.skid / t.turn < 0.47, 'Trilobite feet sliding near the bottom')
}
for (const [id, t] of Object.entries(stats)) {
  assert(t.samples > 100 && t.drift < t.samples * 0.15, id + ' sliding')
  assert(t.moving < t.near * 0.45, id + ' moving through ground contact')
  assert(t.step < 0.32 && t.reach < 0.72, id + ' foot left behind')
  assert(t.max < 0.02, id + ' stance drifted more than 2% of a body length')
  assert.equal(t.longest, 0, id + ' lost all support')
  assert.equal(t.below, 0, id + ' toe inside terrain')
}
