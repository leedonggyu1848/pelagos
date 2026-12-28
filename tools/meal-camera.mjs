// Exercise the actual floor and orbit at sub-second intervals. A badly
// pitched underside view can look fine at the catch and bury the lens
// under the reef as the animal pulls the prey in.
import assert from 'node:assert/strict'
import { Object3D, PerspectiveCamera, Raycaster, Vector2 } from 'three'
import { scenes } from '../src/data.js'
import { Ecosystem } from '../src/ecology/world.js'
import { Habitat, smoothstep } from '../src/ecology/habitat.js'
import { seabed } from '../src/terrain.js'
import { shellExperiment } from '../src/ecology/experiment.js'
import { referenceRun, mealHighlights, matchingEvent } from '../src/ecology/highlights.js'
import { Playback } from '../src/rendering/playback.js'
import { feedCamera } from '../src/ecology/feeding-camera.js'
import { orientation, drive } from '../src/ecology/anatomy.js'
import { fitGraspers } from '../src/ecology/graspers.js'
import { modelFor } from '../src/models/library.js'
import { vec } from '../src/geometry.js'

const zone = scenes.find((z) => z.slug === 'cambrian')
const habitat = new Habitat(zone)
const surface = seabed({}, zone.index, habitat)
const world = new Ecosystem(zone, habitat)
const arm = modelFor('anomalocaris')
const { position, joint } = arm.attributes
const point = vec(),
  curl = new Vector2()
const tips = []
for (let i = 0; i < position.count; i++) if (joint.getX(i) > 0 && joint.getW(i) > 0.39) tips.push(i)
assert(tips.length > 5000)

// Check the actual spines and plates, independently of the sparse
// centreline used to fit them. Account for the bend of the distal joints.
function checkGraspers(a) {
  const mesh = a.mesh,
    cycle = a.phase + a.heartbeat,
    bite = a.grip
  const speed = drive(a)
  mesh.scale.setScalar(a.length / (arm.boundingBox.max.x - arm.boundingBox.min.x))
  fitGraspers(mesh, habitat, cycle, speed, bite, curl)
  for (const i of tips) {
    const u = joint.getW(i) / 1.31
    const angle = joint.getZ(i) < 0 ? curl.x : curl.y
    const fold = angle * smoothstep(u, 0.28, 0.95)
    const wave = Math.sin(cycle + joint.getW(i)) * (0.88 + 0.34 * speed)
    const grasp = smoothstep(-position.getY(i), 0.1, 0.96)
    const x = position.getX(i) + joint.getX(i) * wave - (bite * 0.38 + 0.041 * Math.sin(cycle)) * grasp - 2.07
    const y = position.getY(i) + joint.getY(i) * wave + bite * 0.32 * grasp + 0.39
    point
      .set(
        2.07 + Math.cos(fold) * x + Math.sin(fold) * y,
        -0.39 - Math.sin(fold) * x + Math.cos(fold) * y + 0.315 * angle * smoothstep(u, 0.12, 0.57),
        (position.getZ(i) + joint.getZ(i) * wave) * (1 - bite * 0.36 * grasp)
      )
      .multiplyScalar(mesh.scale.x)
      .applyQuaternion(mesh.quaternion)
      .add(mesh.position)
    const gap = point.y - habitat.height(point.x, point.z)
    assert(gap > -0.005 * a.length, `Buried grasper ${i} at ${gap}`)
  }
}
const samples = []
for (const result of ['slip', 'crush']) {
  const recording = shellExperiment({ world }, result)
  const event = recording.world.events.find((e) => e.type === (result === 'slip' ? 'slip' : 'capture'))
  const [actor, other] = [event.a, event.b].map((x) => recording.objects[x.slot])
  for (const m of [actor, other]) m.mesh = new Object3D()
  for (const aspect of [16 / 9, 320 / 568]) {
    const camera = new PerspectiveCamera(
      (360 / Math.PI) * Math.atan(0.394 * Math.max(1, 1.1 / aspect)),
      aspect,
      0.035,
      100
    )
    const controls = { target: vec(), update() {} }
    const replay = { event, actor, other, recording, nearSide: 1 }
    const o = { habitat, camera, controls, replay }
    for (let step = -6; step <= 24; step++) {
      const at = (replay.at = event.time + 0.1 * step)
      const view = recording.read(at)
      for (const m of [actor, other]) {
        m.mesh.position.lerpVectors(m.previous.p, m.p, view.alpha)
        orientation(m, at, m.yaw, m.pitch, m.bank, m.mesh.rotation)
      }
      if (aspect > 1) checkGraspers(actor)
      for (let angle = 0; angle < 4; angle++) {
        replay.fixed = false
        replay.angle = angle
        feedCamera(o, 1 / 24)
        const origin = camera.position
        const delta = controls.target.clone().sub(origin)
        const label = [result, aspect, at, angle].join(' ')
        assert(origin.y >= habitat.cameraFloor(origin.x, origin.z) + 0.147, label)
        assert(delta.length() >= 0.28 && delta.length() <= 8.41, label)
        if (!angle) {
          const ray = new Raycaster(origin, delta.clone().normalize(), camera.near, delta.length() * 0.96)
          assert(
            !ray
              .intersectObject(surface)
              .some((hit) => surface.geometry.attributes.kind.getX(hit.face.a) === 2),
            label
          )
          if (step < 0) {
            if (result === 'slip') samples.push(origin.clone())
            else assert(samples.shift().distanceTo(origin) < 1e-6, 'Different approach camera')
          }
          if (result === 'slip' && step >= 18) {
            assert(controls.target.distanceTo(other.mesh.position) < 0.13 * other.length, label)
            assert(
              Math.abs(delta.normalize().dot(other.axis)) < 0.39,
              'Lost broadside of the escaping trilobite'
            )
          }
        }
      }
    }
  }
}
console.log('496 close-up poses, paired approaches and unobstructed seabed sightlines passed')

// The web must cover the shrimp from above without the vent forcing
// the observer up over the top of the octopus before the catch.
const vents = scenes.find((z) => z.slug === 'vents')
const bed = new Habitat(vents)
seabed({}, vents.index, bed)
const track = await referenceRun({ world: { zone: vents, habitat: bed } })
const event = matchingEvent(
  track,
  mealHighlights(vents).find((shot) => shot.id === 'dumbo')
)
for (const aspect of [16 / 9, 320 / 568]) {
  const camera = new PerspectiveCamera(
    (360 / Math.PI) * Math.atan(0.394 * Math.max(1, 1.1 / aspect)),
    aspect,
    0.035,
    100
  )
  const controls = { target: vec(), update() {} }
  const ocean = { camera, controls, habitat: bed, ocean: { current: { value: 1 } } }
  const replay = (ocean.replay = new Playback(ocean, event, false, track))
  const { actor, other } = replay
  const last = vec()
  for (const m of [actor, other]) m.mesh = new Object3D()
  for (let frame = -42; frame <= 14; frame++) {
    replay.at = event.time + frame / 30
    const { alpha } = track.read(replay.at)
    for (const m of [actor, other]) {
      m.mesh.position.lerpVectors(m.previous.p, m.p, alpha)
      orientation(m, replay.at, m.yaw, m.pitch, m.bank, m.mesh.rotation)
    }
    replay.fixed = false
    feedCamera(ocean, 1 / 30)
    camera.updateMatrixWorld()
    const screen = other.mesh.position.clone().project(camera)
    assert(Math.abs(screen.x) < 0.75 && Math.abs(screen.y) < 0.75 && Math.abs(screen.z) < 1)
    assert(camera.position.y < controls.target.y, 'Lost the view under the arm web')
    if (frame > 0)
      assert(last.distanceTo(other.mesh.position) < 0.29 * other.length, 'Shrimp jumped to the mouth')
    last.copy(other.mesh.position)
  }
}
console.log('114 vent-side views and gradual transfer under the arm web passed')
