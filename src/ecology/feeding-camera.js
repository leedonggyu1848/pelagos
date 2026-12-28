import { intakePose } from './intake.js'
import { localMouth } from './anatomy.js'
import { vec } from '../geometry.js'
import { clearView, applyOrbit } from './camera.js'
import { clamp, smoothstep } from './habitat.js'

const carried = vec()
const flank = vec()
const at = vec(),
  eye = vec(),
  towards = vec(),
  adjust = vec()
const underside = new Set(['anomalocaris', 'opabinia', 'dumbo'])
// The head is the pivot. Use the rendered pose, not the live animal's
// transform, so a paused replay is also an orbitable close-up.
export function feedCamera(ocean, dt) {
  const { camera, controls, replay: r, habitat } = ocean
  const actor = r?.actor || ocean.focus
  const other = r ? (r.event.particle ? null : r.other) : actor.handling?.prey || actor.hunting
  const mesh = actor.mesh
  const time = r ? r.at - r.event.time : actor.handling ? ocean.time - actor.handling.start : -1.5
  const transfer = smoothstep(time, 0.04, 1.03)
  const radial = actor.id === 'anomalocaris'
  const bottom = actor.low || actor.anchored || actor.strategy === 'browse'
  const below = underside.has(actor.id)
  const slip = r?.event.type === 'slip'
  const shell = radial && other?.id === 'trilobite'
  const follow = shell && slip && !r.angle && !ocean.manual ? smoothstep(time, 0.16, 1.77) : 0
  const capture = r ? r.event.type === 'capture' || slip : !!other
  const particle = r ? r.recording.preview.field.food.find((f) => f.serial === r.event.particle) : actor.food
  const knot = actor.strategy === 'knot'
  localMouth(actor, at, mesh.material?.uniforms)
    .multiplyScalar(actor.length)
    .applyQuaternion(mesh.quaternion)
    .add(mesh.position)
  if (radial) {
    // Shift from the tips of the appendages to the ventral oral cone.
    at.set(0.35 - (slip ? 0 : 0.097) * transfer, -0.117 + 0.041 * transfer, 0)
      .multiplyScalar(actor.length)
      .applyQuaternion(mesh.quaternion)
      .add(mesh.position)
  } else if (knot) at.lerp(mesh.position, 0.76)
  else if (actor.id === 'phantom' && r) at.copy(r.event.p)
  else if (actor.id === 'vampire' && r) at.lerp(r.event.p, 0.65)
  else if (actor.anchored && r) at.lerp(r.event.p, 0.55)
  else if (actor.strategy === 'chain' && r) at.copy(r.event.p).lerp(mesh.position, 0.24)
  else if (actor.id === 'opabinia') at.lerp(mesh.position, 0.47 * transfer)
  else at.lerp(mesh.position, 0.081)
  let partner = other && (other.respawn <= 0 || other.swallow > 0) ? other.mesh.position : particle?.p
  if (!partner && !capture) {
    const view = r ? r.recording.preview : ocean.world
    const transfer = view.effects.find(
      (e) => e.type === 'intake' && (r ? e.particle === r.event.particle : e.slot === actor.slot)
    )
    if (transfer && intakePose(view, transfer, ocean.ocean.time.value, view.alpha ?? 1, carried) > 0) {
      partner = carried
      if (actor.id === 'phantom') at.lerp(carried, 0.83)
    }
  }
  let reach = 0
  if (partner) {
    towards.subVectors(partner, at)
    reach = Math.min(towards.length(), actor.length * 0.68 + 0.65)
    at.addScaledVector(towards, Math.min(0.39, (reach * 0.39) / Math.max(0.001, towards.length())))
    if (follow) at.lerp(partner, 0.91 * follow)
  }
  // Keep the point of contact clear of the floor. A clamped orbit
  // trades an underside angle for a low side view in very shallow gaps.
  at.y = Math.max(at.y, habitat.height(at.x, at.z) + 0.09)
  const direction = adjust.subVectors(camera.position, controls.target)
  if (!ocean.manual) {
    const impact = 1 - smoothstep(Math.abs(time - 0.18), 0.36, 1.61)
    const length = actor.length
    let width = knot
      ? length * 1.34
      : capture
        ? Math.max(
            length * (radial ? 0.365 - transfer * 0.103 : actor.id === 'dunkleo' ? 0.367 : 0.45),
            reach * 1.21,
            (other?.length || 0) * 0.96 * (1 - transfer * 0.51)
          )
        : Math.max(
            0.54,
            length *
              (actor.strategy === 'chimney'
                ? 0.39
                : actor.anchored || actor.sieve
                  ? 0.65
                  : 0.5 - 0.132 * impact),
            reach
          )
    if (follow) width += (other.length * 0.91 - width) * follow
    if (r?.coverView && !r.angle)
      width = Math.max(width, length * (0.73 + 0.19 * smoothstep(time, 0.24, 1.42)))
    const halfFov = Math.tan((camera.fov * Math.PI) / 360)
    const fit = halfFov * Math.min(1.14, camera.aspect)
    const distance = clamp((width * (0.73 + 0.099 * (1 - impact))) / fit, 0.64, 8.4)
    const pitch = slip
      ? -0.54 + 0.74 * transfer
      : radial
        ? -0.54 - transfer * 1.06
        : below
          ? -0.52
          : bottom
            ? 0.36
            : 0.095
    const front = slip ? 0.12 : radial ? 0.12 - transfer * 0.59 : bottom ? 0.58 : 0.28
    const side = r?.nearSide ?? 1
    // Choose the local viewing side once. On steep terrain the orbit
    // can rise without changing the azimuth chosen by the observer.
    if (r?.angle === 1) eye.set(0.04, below ? -0.23 : 0.06, side)
    else if (r?.angle === 2) eye.set(1, below ? -0.9 : 0.01, 0.31 * side)
    else eye.set(front, pitch, r?.angle === 3 ? -side : side)
    eye.applyQuaternion(mesh.quaternion)
    if (r?.coverView && !r.angle) eye.copy(r.coverView)
    if (shell && !r?.angle) {
      // The same low broadside covers both trials up to impact. Once
      // clear, turn with the escaping animal so a ridge and its dorsal
      // plates do not hide the steps on the near side.
      const low = slip ? 1 : 1 - smoothstep(time, 0.12, 0.97)
      eye.y += (Math.max(0.19, eye.y) - eye.y) * low
      if (follow) {
        flank.set(Math.sin(other.yaw) * side, 0.145, Math.cos(other.yaw) * side)
        eye.normalize().lerp(flank.normalize(), follow)
      }
    }
    if (actor.anchored && !r?.angle) eye.set(0.44, 0.31, 1)
    if (bottom) eye.y = Math.max(0.18, eye.y)
    eye.setLength(distance).add(at)
    clearView(habitat, eye, at, bottom)
    const blend = (r ? r.fixed : ocean.macroFramed) ? 1 - Math.exp(-dt * 7.92) : 1
    direction.lerp(eye.sub(at), blend)
  }
  applyOrbit(ocean, direction, dt)
  controls.minDistance = 0.28
  controls.maxPolarAngle = Math.PI * 0.93
  controls.target.copy(at)
  camera.position.copy(at).add(direction)
  controls.update()
  clearView(habitat, camera.position, at, false)
  camera.lookAt(at)
  if (r) r.fixed = true
  else ocean.macroFramed = true
}
