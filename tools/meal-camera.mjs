// Exercise the actual floor and orbit at sub-second intervals. A badly
// pitched underside view can look fine at the catch and bury the lens
// under the reef as the animal pulls the prey in.
import assert from 'node:assert/strict'
import { Object3D, PerspectiveCamera, Raycaster } from 'three'
import { scenes } from '../src/data.js'
import { Ecosystem } from '../src/ecology/world.js'
import { Habitat } from '../src/ecology/habitat.js'
import { seabed } from '../src/terrain.js'
import { shellExperiment } from '../src/ecology/experiment.js'
import { feedCamera } from '../src/ecology/feeding-camera.js'
import { orientation } from '../src/ecology/anatomy.js'
import { vec } from '../src/geometry.js'

const zone = scenes.find((z) => z.slug === 'cambrian')
const habitat = new Habitat(zone)
const surface = seabed({}, zone.index, habitat)
const world = new Ecosystem(zone, habitat)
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
        }
      }
    }
  }
}
console.log('496 close-up poses, paired approaches and unobstructed seabed sightlines passed')
