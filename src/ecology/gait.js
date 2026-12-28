// Walking is sampled after contact resolution. Keep its clock independent of
// feeding, current sensors and the random streams that generate encounters.
import { Euler, Quaternion } from 'three'
import { vec, cos, sin, tau } from '../geometry.js'
import { clamp, lerp, smoothstep } from './habitat.js'
import { modelFor } from '../models/library.js'

const strides = {
  trilobite: 0.109,
}

const rotation = new Euler(0, 0, 0, 'YXZ')
const turn = new Quaternion()
const rest = vec()
const offset = vec()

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
  // Two attitude angles followed by offsets in body lengths along world
  // axes. Interpolation then keeps even a rotating body's stance feet still.
  const size = 2 + 3 * feet.length
  return { feet, stride: strides[a.id], previous: new Float32Array(size), current: new Float32Array(size) }
}

// Estimate the support plane across the full width, not only nose to tail.
export function groundAngles(h, p, yaw, length, out) {
  const u = cos(yaw),
    v = sin(yaw)
  const x = p.x,
    z = p.z
  const slope = (dx, dz, r) =>
    Math.atan2(h.height(x + dx * r, z + dz * r) - h.height(x - dx * r, z - dz * r), 2 * r)
  out[0] = clamp(-slope(v, u, length * 0.17), -0.43, 0.43)
  out[1] = clamp(slope(u, -v, length * 0.24), -0.46, 0.46)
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
    current[0] = lerp(previous[0], current[0], k)
    current[1] = lerp(previous[1], current[1], k)
  }
  turn.setFromEuler(rotation.set(current[0], yaw, current[1]))
  let n = 2
  for (const foot of feet) {
    const { anchor, last, start } = foot
    rest.copy(foot.rest).multiplyScalar(length).applyQuaternion(turn).add(p)
    const dx = rest.x - last.x,
      dz = rest.z - last.z
    const travel = Math.hypot(dx, dz)
    const stride = g.stride * length
    if (reset || a.riding || travel > stride) {
      anchor.copy(rest)
      foot.swing = 0
    } else {
      // Every leg sweeps a different arc on a turn, including backward
      // steps on the inside of a tight turn. Complete a swing even at rest.
      const delta = Math.min(0.25, travel / stride)
      foot.phase += delta
      if (foot.phase >= 1) {
        foot.phase -= 1
        start.copy(anchor)
        foot.swing = 0.001
      }
      if (foot.swing > 0) {
        foot.swing = Math.min(1, foot.swing + Math.max(dt / 0.28, delta / 0.39))
        const lead = Math.min((0.29 * stride) / Math.max(travel, 1e-8), 10)
        const k = smoothstep(foot.swing, 0, 1)
        anchor.x = lerp(start.x, rest.x + dx * lead, k)
        anchor.z = lerp(start.z, rest.z + dz * lead, k)
        if (foot.swing === 1) foot.swing = 0
      }
    }
    last.copy(rest)
    const lift = sin(Math.PI * foot.swing) ** 2
    const floor = h.height(anchor.x, anchor.z)
    anchor.y = clamp(floor, rest.y - length * 0.095, rest.y + length * 0.072) + length * 0.034 * lift
    current[n++] = (anchor.x - p.x) / length
    current[n++] = (anchor.y - p.y) / length
    current[n++] = (anchor.z - p.z) / length
  }
  if (reset) previous.set(current)
}

export function poseFeet(a, alpha, yaw, uniform) {
  const { previous, current, feet } = a.gait
  const { mesh } = a
  const sample = (i) => lerp(previous[i], current[i], alpha)
  const support = a.respawn > 0 ? 0 : 1 - (a.strategy === 'ride' ? a.grip : 0)
  mesh.rotation.set(
    lerp(mesh.rotation.x, sample(0), support),
    yaw,
    lerp(mesh.rotation.z, sample(1), support),
    'YXZ'
  )
  turn.copy(mesh.quaternion).invert()
  for (let i = 0; i < feet.length; i++) {
    const j = 2 + 3 * i
    offset
      .set(sample(j), sample(j + 1), sample(j + 2))
      .applyQuaternion(turn)
      .sub(feet[i].rest)
    offset.multiplyScalar((support * a.length) / a.scale).toArray(uniform, i * 3)
  }
}
