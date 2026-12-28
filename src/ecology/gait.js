import { profiles } from './traits.js'
// Walking is sampled after contact resolution. Keep its clock independent of
// feeding, current sensors and the random streams that generate encounters.
import { Euler, Quaternion } from 'three'
import { vec, cos, sin, tau } from '../geometry.js'
import { clamp, lerp, smoothstep } from './habitat.js'
import { modelFor } from '../models/library.js'
import { foothold, swingTo, groundAngles, supportPlane, stepOver, followArc } from './footing.js'
import { rayTips } from './stilts.js'

export const strides = Object.fromEntries(
  Object.entries(profiles)
    .filter(([, p]) => p.locomotion.stride)
    .map(([id, p]) => [id, p.locomotion.stride])
)
const rays = rayTips.map((tip, i) => ({ tip: vec(...tip), phase: (tau * i) / 3 }))

const rotation = new Euler(0, 0, 0, 'YXZ')
const turn = new Quaternion()
const rest = vec()
const offset = vec()
const landing = vec()

export function createGait(a) {
  const sole = profiles[a.id].locomotion.sole
  if (!strides[a.id] && !sole && !profiles[a.id].locomotion.jawBrace) return null
  const geometry = strides[a.id] && modelFor(a.id)
  const span = geometry && geometry.boundingBox.max.x - geometry.boundingBox.min.x
  const tips = profiles[a.id].strategy === 'stilts' ? rays : geometry ? geometry.userData.feet : []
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
    g.sole[i] += (tau * travel) / profiles[a.id].locomotion.sole
    // Interpolate across the phase wrap without a jump in the replay.
    g.current[j] = power * sin(g.sole[i])
    g.current[j + 1] = power * cos(g.sole[i])
  }
}

export function advanceGait(a, h, dt) {
  const g = a.gait
  const { current, previous, feet } = g
  const { p, length, yaw } = a
  previous.set(current)
  const reset = g.generation !== a.generation || p.distanceToSquared(a.lastPosition) > (0.16 * length) ** 2
  g.generation = a.generation
  g.arcs = null
  if (a.respawn > 0) {
    if (profiles[a.id].locomotion.recoil) current[3] = lerp(previous[3], 1, 1 - Math.exp(-dt * 16))
    return
  }
  const stilts = profiles[a.id].strategy === 'stilts'
  if (stilts) {
    current[0] = a.bank
    current[1] = a.pitch
  } else {
    groundAngles(h, p, yaw, length, current)
    if (feet.length >= 6) supportPlane(h, a, feet, current)
    if (a.scraping) current[1] -= 0.08 * a.grip
    if (profiles[a.id].locomotion.recoil) {
      // Briefly draw in the contacted side, keeping the opposite legs
      // in support. The paired shell trials diverge only after contact.
      const age = h.time - a.slipped
      current[3] = age >= 0 && age < 0.4 ? a.contactSide * sin((Math.PI * age) / 0.4) : 0
      current[0] += 0.047 * current[3]
    } else if (profiles[a.id].locomotion.jawBrace) {
      current[3] = a.strike > 0 || a.handling ? 1 : 0
      current[1] -= current[3] * 0.083
      current[2] -= current[3] * 0.014
    } else if (profiles[a.id].locomotion.scrapeBrace) current[3] = a.scraping && a.feeding > 0 ? 1 : 0
  }
  if (g.sole) advanceSole(a, g, dt, reset)
  if (!reset) {
    const k = 1 - Math.exp(-dt * 12)
    for (let i = 0; i < (g.sole ? 3 : 4); i++) current[i] = lerp(previous[i], current[i], k)
  }
  turn.setFromEuler(rotation.set(current[0], yaw, current[1]))
  const deposit = a.strategy === 'deposit'
  const minSupport = deposit ? feet.length / 2 : stilts || feet.length >= 6 ? 2 : 1
  const level = feet.length ? h.height(p.x, p.z) : 0
  let planted = feet.length,
    left = 0,
    raised = 0
  for (const foot of feet) {
    if (foot.swing) planted--
    else if (deposit && foot.rest.z < 0) left++
  }
  // Share the next free support slot among pairs. At high speed a fixed
  // iteration order can keep the rear pair waiting for several strides.
  const first = g.first || 0
  if (feet.length) g.first = (first + 1) % feet.length
  for (let j = 0; j < feet.length; j++) {
    const i = (first + j) % feet.length
    const foot = feet[i]
    let n = 4 + i * 3
    const { anchor, last, start } = foot
    rest.copy(foot.rest).multiplyScalar(length).applyQuaternion(turn).add(p)
    rest.y += length * current[2]
    const dx = rest.x - last.x,
      dz = rest.z - last.z
    const travel = Math.hypot(dx, dz)
    const gather =
      profiles[a.id].locomotion.gatheringFeet && foot.rest.x > 0.23 && a.grip > (foot.rest.z < 0 ? 0.27 : 0.6)
    const recoil = profiles[a.id].locomotion.recoil && current[3] * foot.rest.z > 0.04
    const stride = g.stride * length * (gather ? 0.7 : 1)
    if (reset || (a.riding && !a.dismount) || (stilts && a.grip > 0.5) || travel > stride) {
      anchor.copy(rest)
      if (!stilts) foothold(h, length, anchor, p)
      foot.swing = 0
    } else {
      // Every leg sweeps a different arc on a turn, including backward
      // steps on the inside of a tight turn. Complete a swing even at rest.
      const delta = Math.min(0.32, travel / stride)
      foot.phase += delta
      const stretched =
        travel > length * 0.0002 &&
        (Math.hypot(anchor.x - rest.x, anchor.z - rest.z) > stride * 0.62 ||
          (!stilts && Math.abs(anchor.y - rest.y) > length * 0.083))
      if (
        planted > minSupport &&
        !foot.swing &&
        // Keep support on both sides while gathering sediment, even
        // when several tube feet reach the edge at the same instant.
        (!deposit || (foot.rest.z < 0 ? left : planted - left) > Math.floor(feet.length / 4)) &&
        (foot.phase >= 1 || stretched || (gather && !foot.gather) || (recoil && !foot.recoil))
      ) {
        planted--
        if (deposit && foot.rest.z < 0) left--
        foot.phase = foot.phase >= 1 ? foot.phase % 1 : foot.phase * 0.18
        start.copy(anchor)
        foot.swing = 0.001
        foot.height = 0.023 + 0.031 * smoothstep(delta, 0, 0.14)
      }
      if (foot.swing > 0) {
        foot.swing = Math.min(1, foot.swing + clamp(delta / 0.39, dt / 0.28, dt * 13))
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
        if (!stilts) foothold(h, length, landing, p)
        const x = lerp(start.x, landing.x, k) - anchor.x
        const z = lerp(start.z, landing.z, k) - anchor.z
        const limit = Math.min(4.2 * dt * length, 0.049 * length + travel * 1.47)
        if (stilts) {
          anchor.x += x
          anchor.z += z
        } else swingTo(h, anchor, x, z, limit, length, rest)
        if (foot.swing === 1) {
          foot.swing = 0
          planted++
          if (deposit && foot.rest.z < 0) left++
        }
      }
    }
    foot.gather = gather
    foot.recoil = recoil
    last.copy(rest)
    const lift = foot.swing ? foot.height * sin(Math.PI * foot.swing) ** 2 : 0
    raised += lift
    const floor = h.height(anchor.x, anchor.z)
    const span = Math.hypot(rest.x - p.x, rest.z - p.z)
    const reach = Math.hypot(anchor.x - p.x, anchor.z - p.z)
    const folded = Math.max(0, 1 - reach / Math.max(0.001, span))
    const height = rest.y + folded * Math.max(0, level - rest.y)
    anchor.y =
      (stilts ? rest.y : clamp(floor, rest.y - length * 0.11, height + length * 0.105)) + length * lift
    let y = anchor.y
    if (h.sediment && !stilts) {
      // Resolve the visible ledge before packing the offset. Rounding a
      // planted toe can put it just across a cliff on the next frame.
      const moved = anchor.x !== foot.x || anchor.z !== foot.z
      if (reset || moved) foot.relief = h.toeHeight(anchor.x, anchor.z, floor) - floor
      y = floor + foot.relief + length * lift
      if (!reset && !a.riding && foot.y != null) {
        // A narrow ridge can be taller than a juvenile's normal step.
        // Lift on the near side and lower gradually on the far side.
        const rise = dt * length * 6
        if (y > foot.y + rise && moved) {
          anchor.x = foot.x
          anchor.z = foot.z
          foot.relief = h.toeHeight(foot.x, foot.z) - h.height(foot.x, foot.z)
          y = foot.y + rise
        } else if (y < foot.y - rise) y = foot.y - rise
      }
      if (moved && !reset && !a.riding && foot.y != null) {
        const arc = stepOver(h, foot, y, length)
        if (arc) (g.arcs ??= [])[i] = arc
      }
      foot.x = anchor.x
      foot.z = anchor.z
      foot.y = y
    }
    current[n++] = (anchor.x - p.x) / length
    current[n++] = (y - p.y) / length - current[2]
    current[n++] = (anchor.z - p.z) / length
  }
  // As the tube feet release, the soft body settles into the ones
  // still bearing its weight. Reuse the species-specific brace channel.
  if (deposit)
    current[3] = lerp(previous[3], Math.min(1, (44 * raised) / feet.length), 1 - Math.exp(-dt * 14))
  if (reset) previous.set(current)
}

export function poseFeet(a, alpha, yaw, uniform, sole, grip = a.grip) {
  const { previous, current, feet } = a.gait
  const { mesh } = a
  const sample = (i) => lerp(previous[i], current[i], alpha)
  const support =
    a.respawn > 0
      ? profiles[a.id].locomotion.recoil
        ? 1 - sample(3)
        : 0
      : 1 -
        (a.strategy === 'ride'
          ? smoothstep(grip, 0.04, 0.96)
          : profiles[a.id].strategy === 'stilts'
            ? grip
            : 0)
  if (profiles[a.id].locomotion.sole) sole.set(sample(3), sample(4), sample(5), sample(6))
  const settle = a.strategy === 'deposit' ? 0.014 * sample(3) : 0
  mesh.position.y += (sample(2) - settle) * a.length * support
  mesh.rotation.set(
    lerp(mesh.rotation.x, sample(0), support),
    yaw,
    lerp(mesh.rotation.z, sample(1), support),
    'YXZ'
  )
  turn.copy(mesh.quaternion).invert()
  for (let i = 0; i < feet.length; i++) {
    const j = 4 + 3 * i
    offset.set(sample(j), sample(j + 1) + settle, sample(j + 2))
    const arc = a.gait.arcs?.[i]
    if (arc) followArc(offset, arc, a.gait.arcTime ?? alpha)
    offset.applyQuaternion(turn).sub(feet[i].rest)
    offset.multiplyScalar((support * a.length) / a.scale).toArray(uniform, i * 3)
  }
  return a.respawn > 0 ? 0 : sample(3)
}
