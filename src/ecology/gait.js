// Walking is sampled after contact resolution. Keep its clock independent of
// feeding, current sensors and the random streams that generate encounters.
import { Euler, Quaternion } from 'three'
import { vec, cos, sin, tau } from '../geometry.js'
import { clamp, lerp, smoothstep } from './habitat.js'
import { modelFor } from '../models/library.js'
import { rayTips } from './stilts.js'

export const strides = {
  trilobite: 0.109,
  isopod: 0.151,
  hallucigenia: 0.125,
  kiwa: 0.204,
  kingcrab: 0.24,
  seapig: 0.148,
  elpidia: 0.155,
  tripod: 0.188,
  bothrio: 0.172,
}
const rays = rayTips.map((tip, i) => ({ tip: vec(...tip), phase: (tau * i) / 3 }))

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
  const sole = a.id === 'wiwaxia' || a.id === 'scalyfoot'
  if (!strides[a.id] && !sole && a.id !== 'janassa') return null
  const geometry = strides[a.id] && modelFor(a.id)
  const span = geometry && geometry.boundingBox.max.x - geometry.boundingBox.min.x
  const tips = a.id === 'tripod' ? rays : geometry ? geometry.userData.feet : []
  const feet = tips.map(({ tip, phase }) => ({
    rest: tip.clone().divideScalar(span),
    anchor: vec(),
    last: vec(),
    start: vec(),
    swing: 0,
    phase: ((phase + a.phase) / tau + 8) % 1,
  }))
  // Bank, pitch, height, then either a pair of two-component sole
  // waves or the bracing amount and the feet in world axes.
  const size = sole ? 7 : 4 + 3 * feet.length
  return {
    feet,
    sole: sole ? [a.phase, a.phase] : null,
    stride: strides[a.id],
    previous: new Float32Array(size),
    current: new Float32Array(size),
  }
}

function advanceSole(a, g, dt, reset) {
  const dx = a.p.x - a.lastPosition.x,
    dz = a.p.z - a.lastPosition.z
  const forward = (dx * cos(a.yaw) - dz * sin(a.yaw)) / a.length
  const twist = (a.yaw - (g.yaw ?? a.yaw)) * 0.18
  g.yaw = a.yaw
  for (let i = 0; i < 2; i++) {
    const travel = reset ? 0 : forward + (i ? twist : -twist)
    const j = 3 + 2 * i
    const amp = Math.hypot(g.previous[j], g.previous[j + 1])
    const power = reset
      ? 0
      : lerp(amp, smoothstep(Math.abs(travel) / dt, 0.002, 0.051), 1 - Math.exp(-dt * 9))
    g.sole[i] += (tau * travel) / (a.id === 'wiwaxia' ? 0.18 : 0.23)
    // Interpolate across the phase wrap without a jump in the replay.
    g.current[j] = power * sin(g.sole[i])
    g.current[j + 1] = power * cos(g.sole[i])
  }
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
  if (a.respawn > 0) {
    if (a.id === 'trilobite') current[3] = lerp(previous[3], 1, 1 - Math.exp(-dt * 16))
    return
  }
  const stilts = a.id === 'tripod'
  if (stilts) {
    current[0] = a.bank
    current[1] = a.pitch
  } else {
    groundAngles(h, p, yaw, length, current)
    if (a.scraping) current[1] -= 0.08 * a.grip
    if (a.id === 'trilobite') {
      // Briefly draw in the contacted side, keeping the opposite legs
      // in support. The paired shell trials diverge only after contact.
      const age = h.time - a.slipped
      current[3] = age >= 0 && age < 0.4 ? a.contactSide * sin((Math.PI * age) / 0.4) : 0
      current[0] += 0.047 * current[3]
    } else if (a.id === 'janassa') {
      current[3] = a.strike > 0 || a.handling ? 1 : 0
      current[1] -= current[3] * 0.083
      current[2] -= current[3] * 0.014
    } else if (a.id === 'bothrio') current[3] = a.scraping && a.feeding > 0 ? 1 : 0
  }
  if (g.sole) advanceSole(a, g, dt, reset)
  if (!reset) {
    const k = 1 - Math.exp(-dt * 12)
    for (let i = 0; i < (g.sole ? 3 : 4); i++) current[i] = lerp(previous[i], current[i], k)
  }
  turn.setFromEuler(rotation.set(current[0], yaw, current[1]))
  let planted = feet.length
  for (const foot of feet) if (foot.swing) planted--
  let n = 4
  for (const foot of feet) {
    const { anchor, last, start } = foot
    rest.copy(foot.rest).multiplyScalar(length).applyQuaternion(turn).add(p)
    rest.y += length * current[2]
    const dx = rest.x - last.x,
      dz = rest.z - last.z
    const travel = Math.hypot(dx, dz)
    const gather = a.id === 'isopod' && foot.rest.x > 0.23 && a.grip > (foot.rest.z < 0 ? 0.27 : 0.6)
    const recoil = a.id === 'trilobite' && current[3] * foot.rest.z > 0.04
    const stride = g.stride * length * (gather ? 0.7 : 1)
    if (reset || (a.riding && !a.dismount) || (stilts && a.grip > 0.5) || travel > stride) {
      anchor.copy(rest)
      if (!stilts) foothold(h, length, anchor)
      foot.swing = 0
    } else {
      // Every leg sweeps a different arc on a turn, including backward
      // steps on the inside of a tight turn. Complete a swing even at rest.
      const delta = Math.min(0.32, travel / stride)
      foot.phase += delta
      const stretched =
        travel > length * 0.0002 && Math.hypot(anchor.x - rest.x, anchor.z - rest.z) > stride * 0.62
      if (
        planted > (stilts ? 2 : 1) &&
        !foot.swing &&
        (foot.phase >= 1 || stretched || (gather && !foot.gather) || (recoil && !foot.recoil))
      ) {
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
        if (recoil) {
          const tuck = current[3] * length * 0.049
          landing.x -= tuck * sin(yaw)
          landing.z -= tuck * cos(yaw)
        }
        if (gather) {
          const pull = length * 0.035 * sin(Math.PI * foot.swing)
          landing.x += pull * cos(yaw)
          landing.z -= pull * sin(yaw)
        }
        if (!stilts) foothold(h, length, landing)
        anchor.x = lerp(start.x, landing.x, k)
        anchor.z = lerp(start.z, landing.z, k)
        if (foot.swing === 1) {
          foot.swing = 0
          planted++
        }
      }
    }
    foot.gather = gather
    foot.recoil = recoil
    last.copy(rest)
    const lift = foot.swing ? foot.height * sin(Math.PI * foot.swing) ** 2 : 0
    const floor = h.height(anchor.x, anchor.z)
    anchor.y =
      (stilts ? rest.y : clamp(floor, rest.y - length * 0.095, rest.y + length * 0.072)) + length * lift
    current[n++] = (anchor.x - p.x) / length
    current[n++] = (anchor.y - p.y) / length - current[2]
    current[n++] = (anchor.z - p.z) / length
  }
  if (reset) previous.set(current)
}

export function poseFeet(a, alpha, yaw, uniform, sole, grip = a.grip) {
  const { previous, current, feet } = a.gait
  const { mesh } = a
  const sample = (i) => lerp(previous[i], current[i], alpha)
  const support =
    a.respawn > 0
      ? a.id === 'trilobite'
        ? 1 - sample(3)
        : 0
      : 1 - (a.strategy === 'ride' || a.id === 'tripod' ? grip : 0)
  if (a.id === 'wiwaxia' || a.id === 'scalyfoot') sole.set(sample(3), sample(4), sample(5), sample(6))
  mesh.position.y += sample(2) * a.length * support
  mesh.rotation.set(
    lerp(mesh.rotation.x, sample(0), support),
    yaw,
    lerp(mesh.rotation.z, sample(1), support),
    'YXZ'
  )
  turn.copy(mesh.quaternion).invert()
  for (let i = 0; i < feet.length; i++) {
    const j = 4 + 3 * i
    offset
      .set(sample(j), sample(j + 1), sample(j + 2))
      .applyQuaternion(turn)
      .sub(feet[i].rest)
    offset.multiplyScalar((support * a.length) / a.scale).toArray(uniform, i * 3)
  }
  return a.respawn > 0 ? 0 : sample(3)
}
