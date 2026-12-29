import assert from 'node:assert/strict'
import { Object3D } from 'three'
import { randomSource, vec } from '../src/geometry.js'
import { seabed } from '../src/terrain.js'
import { orientation } from '../src/ecology/anatomy.js'
import { trunkOverlap } from '../src/ecology/bodies.js'
import { clearView } from '../src/ecology/camera.js'
import { MAX_POPULATION, MIN_POPULATION } from '../src/ecology/range.js'
import { scenes } from '../src/data.js'
import { Habitat } from '../src/ecology/habitat.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { Capsule, cast, DiveContacts, slideRocks } from '../src/ecology/collision.js'
import { CameraContact } from '../src/rendering/camera-contact.js'

const zone = scenes.find((z) => z.slug === 'cambrian')
const reef = new Habitat(zone)
reef.addRock(0, -3, 0, 0.75, 3)
const water = new Habitat(scenes.find((z) => z.pelagic))
const n = vec()

// Fast perpendicular crossing, both samples clear. A grazing miss must
// still be allowed, and a rotating tip must not pass through a still body.
{
  const a = new Capsule(0.15),
    b = new Capsule(0.1)
  a.start.set(-2, 0, 0)
  a.end.set(2, 0, 0)
  b.arm.set(0, 0, 1)
  b.begin()
  const d = cast(a, b, n)
  assert(d > 2.24 && n.x < -0.999)
  a.start.y = a.end.y = 0.26
  assert.equal(cast(a, b, n), 0)
  a.start.setScalar(0)
  a.end.setScalar(0)
  a.before.set(1, 0, -0.5)
  a.arm.set(1, 0, 0.5)
  b.arm.setScalar(0)
  b.end.set(0.9, 0, 0)
  b.begin()
  assert(cast(a, b, n) > 0)
}

// A slow turn can keep changing the nearest point as the eye moves
// parallel to a flank. The minimum clearance on this path is 0.002.
{
  const eye = new Capsule(0.125),
    body = new Capsule(0.125)
  eye.start.set(0.75, 0.3, 0)
  eye.end.set(0, 0.26, 0)
  body.before.set(1, 0, 0)
  body.arm.set(Math.cos(0.12), Math.sin(0.12), 0)
  assert.equal(cast(eye, body, n), 0, 'Blocked a clear approach along a rotating flank')
  eye.end.y = 0.24
  assert(cast(eye, body, n) > 0)
}

function fish(slot, x) {
  const mesh = new Object3D()
  mesh.position.x = x
  return {
    slot,
    p: vec(x, 0, 0),
    vel: vec(),
    axis: vec(1, 0, 0),
    length: 1,
    radius: 0.13,
    profile: { radius: 0.13 },
    respawn: 0,
    generation: 1,
    mesh,
  }
}

{
  const a = fish(0, -2),
    b = fish(1, 2)
  const contacts = new DiveContacts([a, b])
  contacts.begin(a)
  contacts.begin(b)
  a.p.x = 2
  b.p.x = -2
  a.vel.x = 3
  b.vel.x = -3
  contacts.solve({}, () => {})
  assert(b.p.x - a.p.x >= 0.88)
  assert(a.vel.x <= b.vel.x)
  b.anchored = true
  contacts.begin(a)
  contacts.begin(b)
  const fixed = b.p.clone()
  a.p.x += 1.5
  contacts.solve({}, () => {})
  assert(b.p.equals(fixed) && b.p.x - a.p.x >= 0.88)
}

// A passenger leaving its host can start directly above the host spine.
// Both walkers need room on the bed without lifting or swapping sides.
{
  const a = fish(0, 0),
    b = fish(1, 0)
  a.low = b.low = true
  b.p.y = 0.04
  b.axis.set(0, 0, 1)
  const contacts = new DiveContacts([a, b])
  contacts.solve({}, () => {})
  assert.equal(a.p.y, 0)
  assert.equal(b.p.y, 0.04)
  assert(
    Math.max(Math.abs(a.p.x - b.p.x), Math.abs(a.p.z - b.p.z)) >= 0.57,
    'Dismount crossed a benthic body'
  )
}

// A stationary lower swimmer cannot be pushed through the floor. Leave
// enough space even when the incoming animal walks down a ledge.
for (const crawler of [true, false]) {
  const lower = fish(0, 0),
    upper = fish(1, 0)
  upper.low = crawler
  lower.profile = upper.profile = { radius: 0.13 }
  lower.p.y = -3.84
  upper.p.y = -3.4
  const contacts = new DiveContacts([lower, upper])
  upper.p.y = -3.99
  contacts.solve({ habitat: water }, (_, a) => {
    a.p.y = Math.max(-3.84, a.p.y)
  })
  assert.equal(lower.p.y, -3.84)
  assert(upper.p.y - lower.p.y >= 0.27, 'Bodies pressed into the floor')
}

// Two walkers on different terraces squeeze a swimmer diagonally.
// Even without a vertical escape, neither may close through its spine.
{
  const group = [fish(0, -0.213), fish(1, 0), fish(2, 0.213)]
  for (const a of group) {
    a.length = 0.28
    a.profile = { radius: a.radius / a.length }
    a.low = a.slot !== 1
    a.p.y = (a.slot - 1) * 0.205
  }
  const contacts = new DiveContacts(group)
  group[0].p.x += 0.06
  group[2].p.x -= 0.06
  contacts.solve({ habitat: water, ticks: 1 }, () => {})
  for (const i of [0, 2]) assert(group[i].p.distanceTo(group[1].p) >= 0.269)
}

// Pushing the lower walker horizontally into a steep slope lifts it
// back through the upper one. The animal above it must step up.
{
  const lower = fish(0, 0),
    upper = fish(1, 0.16)
  lower.length = upper.length = 0.28
  lower.low = upper.low = true
  upper.p.y = 0.22
  const contacts = new DiveContacts([lower, upper])
  upper.p.y = 0.21
  contacts.solve({ ticks: 1 }, (_, a) => {
    a.p.y = Math.max(a.p.y, -2 * a.p.x)
  })
  assert(upper.p.distanceTo(lower.p) >= 0.269, 'Walkers overlapped on a steep ledge')
}

// A large fish pushes a line of smaller fish against a wall. The
// pressure needs to travel back up the line in either sorting direction.
for (const crawler of [true, false])
  for (const sign of [-1, 1]) {
    const group = []
    let x = 0.755
    for (const size of [0.25, 0.25, 0.25, 0.25, 1]) {
      const a = fish(group.length, sign * (x + size * 0.44 + 0.01))
      a.length = size
      a.radius *= size
      a.p.y = -1
      group.push(a)
      x += size * 0.88 + 0.02
    }
    const contacts = new DiveContacts(group)
    const large = group.at(-1)
    large.low = crawler
    large.p.x -= sign * 0.26
    large.vel.x = -sign * 2
    contacts.solve({ ticks: 1 }, (_, a) => contacts.terrain(reef, a, false))
    let edge = 0.75
    for (const a of group) {
      assert(sign * a.p.x - a.length * 0.44 >= edge, 'Swimmer trapped between another body and the wall')
      edge = sign * a.p.x + a.length * 0.44
    }
  }

// A shrimp can fit between two rooted bodies even when its padded
// envelope cannot. Repeated full pushes used to clip one of the tubes.
for (const sign of [-1, 1]) {
  const swimmer = fish(0, 0)
  const roots = [fish(1, 0), fish(2, 0)]
  for (const [i, a] of roots.entries()) {
    a.anchored = true
    a.p.z = sign * (i ? 0.26 : -0.26)
  }
  const contacts = new DiveContacts([swimmer, ...roots])
  swimmer.p.z = 0.013 * sign
  contacts.solve({ habitat: water, ticks: 1 }, () => {})
  assert(swimmer.p.length() < 0.005, 'The swimmer should stay in the open gap')
  for (const a of roots) {
    assert(a.p.equals(contacts.bodies[a.slot].start))
    assert(trunkOverlap(swimmer, a, n) <= 0, 'Padded contacts pressed the swimmer into a tube')
  }
}

// Enter a gap narrower than the body. The second wall must not push
// the nose back inside the first wall when it blocks the turn.
{
  const gap = new Habitat(zone)
  for (const z of [-0.84, 0.84]) gap.addRock(0, -3, z, 0.75, 3)
  const a = fish(0, -1.5)
  a.p.y = -1
  const contacts = new DiveContacts([a])
  for (let i = 0; i < 8; ++i) {
    contacts.begin(a)
    a.p.x += 0.32
    contacts.terrain(gap, a)
    for (const rock of gap.rocks) {
      const distance = Math.hypot(a.p.x + 0.31, a.p.z - rock.z)
      assert(distance >= rock.r + a.radius, 'Pushed back into a neighbouring rock')
    }
    assert(a.p.x < 0)
  }
}

// The same crevice can fit a straight body but not a broadside turn.
{
  const gap = new Habitat(zone)
  for (const z of [-0.89, 0.89]) gap.addRock(0, -3, z, 0.75, 3)
  const a = fish(0, 0)
  a.p.y = -1
  a.yaw = a.pitch = 0
  const contacts = new DiveContacts([a])
  a.yaw = -Math.PI / 2
  a.axis.set(0, 0, 1)
  contacts.terrain(gap, a)
  assert.equal(a.yaw, 0)
  assert.equal(a.axis.x, 1)
  assert(Math.abs(a.p.z) <= 0.005, 'Turned through opposite walls')
}

// Exercise the real pilot and AI integration paths with a displacement
// greater than a rock's diameter in a single fixed step.
for (const controlled of [true, false]) {
  const w = Ecosystem.live(zone, new Habitat(zone, reef), { population: 12 })
  const a = w.animals[0]
  w.setPredation(false)
  for (const b of w.animals) if (b !== a) b.respawn = 12
  a.p.set(-4, -1, 0)
  a.yaw = a.pitch = 0
  a.axis.set(1, 0, 0)
  a.vel.set(8 / STEP, 0, 0)
  if (controlled) {
    w.player = a
    w.advancePlayer = (animal, dt) => animal.p.addScaledVector(animal.vel, dt)
  }
  w.tick()
  assert(a.p.x <= -0.75 - 0.43 * a.length, 'Swimmer crossed a rock')
  assert(a.vel.x < 0.1)
}

{
  const c = new CameraContact()
  const p = vec(-4, -1, 0),
    actors = []
  c.resolve(reef, actors, p)
  p.x = 4
  assert(c.resolve(reef, actors, p) && p.x < -0.86)
  p.x += 0.2
  p.z += 0.45
  c.resolve(reef, actors, p)
  assert(p.x < -0.86 && p.z >= 0.44, 'Lost sliding motion')
  c.reset()
  p.set(4, -1, 0)
  c.resolve(reef, actors, p)
  assert.equal(p.x, 4, 'A camera cut swept through the old scene')
  p.set(0, 1, 0)
  c.resolve(reef, actors, p)
  p.y = -2
  c.resolve(reef, actors, p)
  assert(p.y >= reef.cameraFloor(p.x, p.z) + 0.15)
}

{
  const c = new CameraContact()
  const p = vec(0, 0, -3),
    a = fish(0, 0),
    actors = [a]
  c.resolve(water, actors, p)
  p.z = 3
  c.resolve(water, actors, p)
  assert(p.z <= -0.25, 'Camera passed through a fish')
  a.mesh.position.z = -2
  c.resolve(water, actors, p)
  assert(p.z <= -2.25, 'A moving fish crossed the lens')
  a.respawn = 1
  p.z = 3
  c.resolve(water, actors, p)
  assert.equal(p.z, 3)
  a.respawn = 0
  a.generation++
  a.mesh.position.z = 6
  c.resolve(water, actors, p)
  assert.equal(p.z, 3, 'A new spawn inherited the previous motion')
}
// A narrow gap may fit the camera centre but not the whole near plane.
// Keep the eye outside both bodies, even after a second zoom attempt.
{
  const actors = [fish(0, 0), fish(1, 0)]
  actors[0].mesh.position.y = -0.23
  actors[1].mesh.position.y = 0.23
  const c = new CameraContact()
  const p = vec(0, 0, -0.6)
  c.resolve(water, actors, p)
  for (let i = 0; i < 3; i++) {
    p.set(0, 0, 0.6)
    c.resolve(water, actors, p)
    assert(p.z < 0, 'Lens squeezed through a narrow gap')
    for (const a of actors) assert(p.distanceTo(a.mesh.position) >= a.radius + c.eye.radius)
  }
}

// A moving nose closes the gap against a cliff or another swimmer.
// A head-on pinch needs a sideways exit even with zero lateral velocity.
for (const pinnedToRock of [true, false]) {
  const c = new CameraContact()
  const actors = pinnedToRock ? [fish(0, 0)] : [fish(0, 0), fish(1, 0)]
  const p = vec(pinnedToRock ? 0.97 : 0, -1.5, 0)
  for (let i = 0; i <= 13; ++i) {
    for (const a of actors) {
      const x = (pinnedToRock ? 1.9 : 1.15) - 0.05 * i
      a.mesh.position.set(a.slot ? -x : x, -1.5, 0)
    }
    c.resolve(pinnedToRock ? reef : water, actors, p)
    if (pinnedToRock) assert(Math.hypot(p.x, p.z) >= 0.87, 'Camera pushed into the cliff')
    for (const a of actors) {
      const dx = Math.max(0, Math.abs(p.x - a.mesh.position.x) - 0.37)
      assert(Math.hypot(dx, p.y + 1.5, p.z) >= 0.25, 'Camera trapped inside a swimmer')
    }
  }
}

// A descending fish can also trap the eye against the bed. Escape
// across its width without falling through the height field.
{
  const bed = new Habitat(zone)
  bed.heightField.fill(-1.5)
  const c = new CameraContact()
  const actors = [fish(0, 0)]
  const p = vec(0, -1.35, 0)
  for (let i = 0; i <= 13; ++i) {
    const y = -0.72 - 0.05 * i
    actors[0].mesh.position.y = y
    c.resolve(bed, actors, p)
    assert(p.y >= -1.35 && Math.hypot(p.y - y, p.z) >= 0.25, 'Lens trapped against the bed')
  }
}

// A horizontal push under a fish can send the camera up a slope and
// back into the same fish. Keep the slope and the lens sphere separate.
{
  const bed = new Habitat(zone)
  bed.cameraFloor = (x) => -1.5 + 1.5 * x
  const c = new CameraContact()
  const actors = [fish(0, -0.15)]
  const p = vec(0, -1.35, 0)
  actors[0].mesh.rotation.y = Math.PI / 2
  for (const y of [-1.095, -1.15]) {
    actors[0].mesh.position.y = y
    c.resolve(bed, actors, p)
    assert(p.y >= bed.cameraFloor(p.x, p.z) + c.eye.radius)
    assert(Math.hypot(p.x + 0.15, p.y - y) >= 0.25, 'Slope pushed lens back into a fish')
  }
}

// When two flanks pin the lens to the bed, the only exit may be
// along the channel. A rock blocks one of the two possible ends.
{
  const bed = new Habitat(zone)
  bed.addRock(0, -3, -0.52, 0.12, 3)
  bed.cameraFloor = () => -1.5
  const c = new CameraContact()
  const actors = [fish(0, -0.15), fish(1, 0.15)]
  const p = vec(0, -1.35, 0)
  for (const y of [-1.095, -1.16, -1.25]) {
    for (const a of actors) {
      a.mesh.position.y = y
      a.mesh.rotation.y = Math.PI / 2
    }
    c.resolve(bed, actors, p)
    assert(p.y >= -1.5 + c.eye.radius)
    for (const a of actors) {
      const dz = Math.max(0, Math.abs(p.z) - 0.37)
      assert(Math.hypot(p.x - a.mesh.position.x, p.y - y, dz) >= 0.25, 'Lens pinned between two flanks')
    }
  }
  assert(p.z > 0.37, 'Escaped through the blocked end')
}

// Small stones stay in the height field. Their two endpoints can be
// completely clear even when the path crosses the middle of the stone.
{
  const bed = new Habitat(zone)
  bed.addRock(0, -1.5, 0, 0.25, 0.4)
  assert.equal(bed.rocks.length, 0)
  const c = new CameraContact()
  const p = vec(-2, -1.29, 0)
  const actors = []
  c.resolve(bed, actors, p)
  p.x = 2
  c.resolve(bed, actors, p)
  assert(p.x < 0 && p.y >= bed.height(p.x, p.z) + c.eye.radius)
  const a = fish(0, -2)
  a.p.y = -1.29
  const contacts = new DiveContacts([a])
  a.p.x = 2
  contacts.terrain(bed, a)
  assert(a.p.x < 0 && a.p.y >= bed.height(a.p.x, a.p.z) + a.radius)
}

// A short local sweep across a spatial cell boundary uses the same
// outcrops as a long cast and a recording that borrows the terrain.
{
  const bank = new Habitat(zone)
  bank.addRock(3.6, -3, 0, 0.35, 3)
  const borrowed = new Habitat(zone, bank)
  assert.equal(borrowed.nearRocks(2.9, 0, 0.6)[0], bank.rocks[0])
  const c = new CameraContact()
  const p = vec(2.5, -1, 0),
    actors = []
  c.resolve(borrowed, actors, p)
  p.x = 3.4
  c.resolve(borrowed, actors, p)
  assert(p.x <= 3.13, 'Missed rock across a cell boundary')
}

console.log('Swept bodies, piloting, rocks, crests, camera, tight gaps, cuts and respawns passed')

// Optional stress pass. Check the final poses independently of
// the sweep ordering, including abrupt zooms, cuts and large orbital arcs.
if (process.argv[2] === '--stress') {
  const seconds = Number(process.argv[3] ?? 60)
  const population = Number(process.argv[4] ?? MAX_POPULATION)
  const offshore = Number(process.env.RESIDENTS ?? 0)
  assert(Number.isInteger(seconds) && seconds > 0)
  assert(Number.isInteger(population) && population >= MIN_POPULATION && population <= MAX_POPULATION)
  const rng = randomSource(618441)
  const probe = new Capsule(),
    offset = vec(),
    position = vec()
  function checkRock(w, body, margin) {
    probe.radius = body.radius
    probe.arm.copy(body.arm)
    probe.end.copy(body.end)
    probe.begin()
    probe.bounds()
    if (slideRocks(w.habitat, probe) && probe.end.distanceTo(body.end) > margin)
      assert.fail(`${w.zone.slug} tick ${w.ticks}: ${body.animal?.id ?? 'camera'} inside rock`)
  }
  for (const zone of scenes) {
    const h = new Habitat(zone)
    if (!h.pelagic) {
      const m = seabed({}, zone.index, h)
      m.geometry.dispose()
      m.material.dispose()
    }
    const w = Ecosystem.live(zone, h, { population, offshore })
    assert.equal(w.count, population + offshore)
    const c = new CameraContact()
    for (const a of w.animals) a.mesh = new Object3D()
    let focus, angle, range
    for (let frame = 0; frame < seconds / STEP; ++frame) {
      w.tick()
      for (const a of w.animals) {
        a.mesh.position.copy(a.p)
        orientation(a, w.time, a.yaw, a.pitch, a.bank, a.mesh.rotation)
        if (a.respawn > 0 || a.riding) continue
        if (!a.anchored) checkRock(w, w.contacts.bodies[a.slot], 0.005)
        for (let j = a.slot + 1; j < w.animals.length; j++) {
          const b = w.animals[j]
          if (b.respawn > 0 || b.riding || (a.anchored && b.anchored)) continue
          if (a.p.distanceToSquared(b.p) > (a.length + b.length) ** 2) continue
          if (trunkOverlap(a, b, n) > 0.001)
            assert.fail(`${zone.slug} tick ${w.ticks}: ${a.id} overlapped ${b.id}`)
        }
      }
      if (frame % 30 === 0 || focus.respawn > 0) {
        do focus = w.animals[Math.floor(rng() * w.animals.length)]
        while (focus.respawn > 0)
        c.reset()
        angle = rng() * Math.PI * 2
        range = 0.7 + 6 * rng()
      }
      angle += 0.11 + (frame % 11 === 0 ? 2.3 : 0)
      offset.set(Math.cos(angle), Math.sin(angle * 2.7) * 0.54, Math.sin(angle))
      position.copy(focus.p).add(offset.setLength(frame % 17 === 0 ? 0.25 : range))
      clearView(h, position, focus.p, focus.low)
      c.resolve(h, w.animals, position)
      checkRock(w, c.eye, 0.001)
      if (!h.pelagic) assert(position.y >= h.cameraFloor(position.x, position.z) + c.eye.radius - 0.0001)
      for (const a of w.animals) {
        if (a.respawn > 0) continue
        const b = c.bodies[a.slot]
        offset.subVectors(position, b.end)
        const t = b.arm.dot(offset) / (b.arm.lengthSq() || 1)
        offset.addScaledVector(b.arm, -Math.max(-1, Math.min(1, t)))
        if (offset.length() < b.radius + c.eye.radius - 0.001)
          assert.fail(`${zone.slug} tick ${w.ticks}: camera inside ${a.id}`)
      }
    }
    console.log(zone.slug, w.ticks, 'steps and camera positions passed')
  }
}
