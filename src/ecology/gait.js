// Walking is sampled after contact resolution. Keep its clock independent of
// feeding, current sensors and the random streams that generate encounters.
import { Euler, Quaternion } from 'three'
import { vec, cos, sin, tau } from '../geometry.js'
import { clamp, lerp, smoothstep } from './habitat.js'
import { modelFor } from '../models/library.js'

const strides = {
  trilobite: 0.109,
  isopod: 0.151,
  hallucigenia: 0.125,
  kiwa: 0.204,
  kingcrab: 0.24,
  seapig: 0.148,
  elpidia: 0.155,
}

const rotation = new Euler(0, 0, 0, 'YXZ')
const turn = new Quaternion()
const rest = vec()
const offset = vec()
const landing = vec()
// Prefer shortening a step or moving it along a contour to stretching
// the whole leg up a wall. Only pick a new target while a foot is free.
function foothold(h, length, point) {
  const x = point.x,
    z = point.z
  let error = h.height(x, z) - point.y
  if (Math.abs(error) < length * 0.061) return
  const r = length * 0.045
  for (let i = 0; i < 3; i++) {
    const dx = (h.height(point.x + r, point.z) - h.height(point.x - r, point.z)) / (2 * r)
    const dz = (h.height(point.x, point.z + r) - h.height(point.x, point.z - r)) / (2 * r)
    const distance = clamp(error / (0.48 + dx * dx + dz * dz), -r, r)
    const u = clamp(point.x - distance * dx, x - r * 2.4, x + r * 2.4)
    const v = clamp(point.z - distance * dz, z - r * 2.4, z + r * 2.4)
    const next = h.height(u, v) - point.y
    if (Math.abs(next) >= Math.abs(error)) break
    point.x = u
    point.z = v
    if (Math.abs(next) < length * 0.046) break
    error = next
  }
}

export function createGait(a) {
  if (!strides[a.id]) return null
  const geometry = modelFor(a.id)
  const span = geometry.boundingBox.max.x - geometry.boundingBox.min.x
  const feet = geometry.userData.feet.map(({ tip, phase }) => ({
    rest: tip.clone().divideScalar(span),
    anchor: vec(),
    last: vec(),
    start: vec(),
    swing: 0,
    phase: ((phase + a.phase) / tau + 8) % 1,
  }))
  // Two attitude angles and body height followed by offsets along world
  // axes. Interpolation then keeps even a rotating body's stance feet still.
  const size = 3 + 3 * feet.length
  return { feet, stride: strides[a.id], previous: new Float32Array(size), current: new Float32Array(size) }
}

// Estimate the support plane across the full width, not only nose to tail.
export function groundAngles(h, p, yaw, length, out) {
  const u = cos(yaw),
    v = sin(yaw)
  const x = p.x,
    z = p.z
  let plane = 0
  const slope = (dx, dz, r) => {
    const a = h.height(x + dx * r, z + dz * r)
    const b = h.height(x - dx * r, z - dz * r)
    plane += (a + b) * 0.25
    return Math.atan2(a - b, 2 * r)
  }
  out[0] = clamp(-slope(v, u, length * 0.17), -0.43, 0.43)
  out[1] = clamp(slope(u, -v, length * 0.24), -0.46, 0.46)
  out[2] = clamp((plane - h.height(x, z)) / length, -0.016, 0.032)
}

export function advanceGait(a, h, dt) {
  const g = a.gait
  const { current, previous, feet } = g
  const { p, length, yaw } = a
  previous.set(current)
  const reset = g.generation !== a.generation || p.distanceToSquared(a.lastPosition) > (0.16 * length) ** 2
  g.generation = a.generation
  if (a.respawn > 0) return
  groundAngles(h, p, yaw, length, current)
  if (!reset) {
    const k = 1 - Math.exp(-dt * 12)
    for (let i = 0; i < 3; i++) current[i] = lerp(previous[i], current[i], k)
  }
  turn.setFromEuler(rotation.set(current[0], yaw, current[1]))
  let planted = feet.length
  for (const foot of feet) if (foot.swing) planted--
  let n = 3
  for (const foot of feet) {
    const { anchor, last, start } = foot
    rest.copy(foot.rest).multiplyScalar(length).applyQuaternion(turn).add(p)
    rest.y += length * current[2]
    const dx = rest.x - last.x,
      dz = rest.z - last.z
    const travel = Math.hypot(dx, dz)
    const gather = a.id === 'isopod' && foot.rest.x > 0.23 && a.grip > (foot.rest.z < 0 ? 0.27 : 0.6)
    const stride = g.stride * length * (gather ? 0.7 : 1)
    if (reset || (a.riding && !a.dismount) || travel > stride) {
      anchor.copy(rest)
      foothold(h, length, anchor)
      foot.swing = 0
    } else {
      // Every leg sweeps a different arc on a turn, including backward
      // steps on the inside of a tight turn. Complete a swing even at rest.
      const delta = Math.min(0.32, travel / stride)
      foot.phase += delta
      const stretched =
        travel > length * 0.0002 && Math.hypot(anchor.x - rest.x, anchor.z - rest.z) > stride * 0.62
      if (planted > 1 && !foot.swing && (foot.phase >= 1 || stretched || (gather && !foot.gather))) {
        planted--
        foot.phase = foot.phase >= 1 ? foot.phase % 1 : foot.phase * 0.18
        start.copy(anchor)
        foot.swing = 0.001
        foot.height = 0.019 + 0.026 * smoothstep(delta, 0, 0.14)
      }
      if (foot.swing > 0) {
        foot.swing = Math.min(1, foot.swing + Math.max(dt / 0.28, delta / 0.39))
        const lead = Math.min((0.29 * stride) / Math.max(travel, 1e-8), 10)
        const k = smoothstep(foot.swing, 0, 1)
        landing.set(rest.x + dx * lead, rest.y, rest.z + dz * lead)
        if (gather) {
          const pull = length * 0.035 * sin(Math.PI * foot.swing)
          landing.x += pull * cos(yaw)
          landing.z -= pull * sin(yaw)
        }
        foothold(h, length, landing)
        anchor.x = lerp(start.x, landing.x, k)
        anchor.z = lerp(start.z, landing.z, k)
        if (foot.swing === 1) {
          foot.swing = 0
          planted++
        }
      }
    }
    foot.gather = gather
    last.copy(rest)
    const lift = foot.swing ? foot.height * sin(Math.PI * foot.swing) ** 2 : 0
    const floor = h.height(anchor.x, anchor.z)
    anchor.y = clamp(floor, rest.y - length * 0.095, rest.y + length * 0.072) + length * lift
    current[n++] = (anchor.x - p.x) / length
    current[n++] = (anchor.y - p.y) / length - current[2]
    current[n++] = (anchor.z - p.z) / length
  }
  if (reset) previous.set(current)
}

export function poseFeet(a, alpha, yaw, uniform) {
  const { previous, current, feet } = a.gait
  const { mesh } = a
  const sample = (i) => lerp(previous[i], current[i], alpha)
  const support = a.respawn > 0 ? 0 : 1 - (a.strategy === 'ride' ? a.grip : 0)
  mesh.position.y += sample(2) * a.length * support
  mesh.rotation.set(
    lerp(mesh.rotation.x, sample(0), support),
    yaw,
    lerp(mesh.rotation.z, sample(1), support),
    'YXZ'
  )
  turn.copy(mesh.quaternion).invert()
  for (let i = 0; i < feet.length; i++) {
    const j = 3 + 3 * i
    offset
      .set(sample(j), sample(j + 1), sample(j + 2))
      .applyQuaternion(turn)
      .sub(feet[i].rest)
    offset.multiplyScalar((support * a.length) / a.scale).toArray(uniform, i * 3)
  }
}
