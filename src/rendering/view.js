import { MathUtils } from 'three'
import { vec, sin, cos, PI } from '../geometry.js'
import { species } from '../data.js'
import { clamp } from '../ecology/habitat.js'
import {
  clearView,
  applyOrbit,
  settlePitch,
  framingDistance,
  framingPoint,
  framingLength,
  encounterView,
} from '../ecology/camera.js'
import { feedCamera } from '../ecology/feeding-camera.js'

// The passenger boards under the rear of the carrier. From the side,
// the carrier's two rows of feet screen the point of contact.
function boardingAngle(replay) {
  if (replay?.event.type !== 'ride' || !replay.other || replay.other.respawn > 0) return null
  return replay.other.yaw - PI / 2
}

// Look across the action when seeking, even after a tight turn. Preserve
// a manually chosen orbit. Prefer the side with less reef in the way.
export function frameSubject(o, a, pair = null) {
  const target = framingPoint(a)
  if (pair && pair.respawn <= 0) target.lerp(framingPoint(pair), 0.5)
  const d = pairDistance(o, a, pair)
  const trailing = boardingAngle(o.replay)
  const angle = trailing ?? a.yaw + 0.24
  const pitch = species[a.id].watchPitch ?? (a.low ? 0.56 : a.id === 'dumbo' ? 0.063 : 0.159)
  const from = (side) => {
    const eye = vec(side * sin(angle) * cos(pitch), sin(pitch), side * cos(angle) * cos(pitch))
      .multiplyScalar(d)
      .add(target)
    clearView(o.habitat, eye, target, a.low && trailing === null)
    return eye
  }
  if (o.replay) {
    const r = o.replay
    const prior = r.framed ? o.camera.position : null
    const eye =
      trailing === null
        ? encounterView(o.habitat, r.recording.objects, a, pair, target, d, pitch, prior)
        : from(1)
    o.controls.target.copy(target)
    o.camera.position.copy(eye)
    o.controls.update()
    r.framed = true
    return
  }
  const eye = from(1),
    alt = from(-1)
  o.controls.target.copy(target)
  o.camera.position.copy(alt.y + 0.17 * d < eye.y ? alt : eye)
  o.controls.update()
}
function pairDistance(o, a, b) {
  let span = framingLength(a) * 1.12
  if (b && b.respawn <= 0)
    span = Math.max(span, a.mesh.position.distanceTo(b.mesh.position) + 0.6 * (a.length + b.length))
  const fov = Math.tan((o.camera.fov * Math.PI) / 360)
  const required = Math.max(
    framingDistance(o.camera, a),
    b && b.respawn <= 0 ? framingDistance(o.camera, b) : 0
  )
  const closest = boardingAngle(o.replay) === null ? 2.43 : 1.65
  return clamp(
    Math.max(required, span / (fov * Math.min(1.48, o.camera.aspect) * 1.43) + 0.57),
    closest,
    14.1
  )
}
function followPanel(o, dt) {
  const cam = o.camera
  const panel = document.body.classList.contains('with-panel') && innerWidth > 710
  const shift = panel ? Math.min(innerWidth * 0.18, 192) : 0
  o.cameraShift = MathUtils.lerp(o.cameraShift || 0, shift, 1 - Math.exp(-dt * 7))
  if (Math.abs(o.cameraShift - shift) < 0.01) o.cameraShift = shift
  if (Math.abs(o.cameraShift) > 0.1)
    cam.setViewOffset(innerWidth, innerHeight, o.cameraShift, 0, innerWidth, innerHeight)
  else if (cam.view?.enabled) cam.clearViewOffset()
}

export function updateCamera(o, dt) {
  const cam = o.camera,
    controls = o.controls
  if (!o.fixedViewport) followPanel(o, dt)
  if (o.pilot?.active) o.pilot.camera(dt)
  else if (o.macro) feedCamera(o, dt)
  else {
    const a = o.replay?.actor || o.focus
    const b = o.replay ? o.replay.other : o.pair
    const trailing = boardingAngle(o.replay)
    const dest =
      o.follow || o.replay ? framingPoint(a) : o.animals[0].mesh.position.clone().multiplyScalar(0.57)
    if (b && b.respawn <= 0 && b.mesh.position.distanceTo(a.mesh.position) < 7.5)
      dest.lerp(framingPoint(b), 0.46)
    if (!o.follow && !o.replay) {
      const subject = o.animals[0]
      if (o.destination) dest.copy(o.destination)
      else if (o.fitSubject && subject.strategy === 'hover' && o.running) {
        // The head-up posture can fill the vertical field in a wide
        // viewport. Frame that pose before the tail reaches the dock.
        const upright = Math.abs(sin(subject.pitch))
        dest.lerp(subject.mesh.position, upright * 0.982)
        dest.y -= 0.397 * upright
        o.zoomGoal = Math.max(9, framingDistance(cam, subject))
      } else if (o.running) {
        dest.z *= 0.65
        if (o.zone.overviewY) dest.y = o.zone.overviewY + 0.291 * dest.y
      } else dest.copy(controls.target)
    }
    if ((o.director || o.replay || o.pair) && !o.manual) {
      o.zoomGoal = pairDistance(o, a, b)
    } else if (o.follow && !o.replay && !o.manual && o.fitSubject) {
      o.zoomGoal = framingDistance(cam, a)
    }
    const delta = dest
      .clone()
      .sub(controls.target)
      .multiplyScalar(
        1 - Math.exp(-dt * (o.follow && !o.replay ? 6.2 * Math.sqrt(Math.max(1, o.speed)) : 5.4))
      )
    controls.target.add(delta)
    cam.position.add(delta)
    const offset = cam.position.clone().sub(controls.target)
    applyOrbit(o, offset, dt)
    if ((o.director || o.replay) && !o.manual && !o.turn && (!o.replay || o.replay.playing)) {
      settlePitch(offset, species[a.id].watchPitch ?? (a.low ? 0.51 : 0.145), dt)
      // Either broadside works for a single subject. A trailing view must stay aft.
      const theta = Math.atan2(offset.x, offset.z)
      const angle = (trailing ?? a.mesh.rotation.y + 0.18) - theta
      const sides = trailing === null ? 2 : 1
      const diff = Math.atan2(sin(sides * angle), cos(sides * angle)) / sides
      offset.applyAxisAngle(vec(0, 1, 0), clamp(diff * 0.86, -0.43, 0.43) * dt)
    }
    cam.position.copy(controls.target).add(offset)
    const floorClearance = controls.target.y + 2.74
    controls.maxPolarAngle = o.zone.pelagic
      ? PI * 0.89
      : Math.acos(-clamp(floorClearance / Math.max(0.01, offset.length()), 0, 0.92))
    controls.update()
    clearView(
      o.habitat,
      cam.position,
      controls.target,
      !!(o.follow || o.replay) && a.low && trailing === null
    )
    cam.lookAt(controls.target)
  }
}
