import { Quaternion } from 'three'
import { localMouth, orientation, pincerTip } from './anatomy.js'
import { vec, sin } from '../geometry.js'
import { smoothstep } from './habitat.js'

const inverse = new Quaternion(),
  mouth = vec(),
  left = vec(),
  right = vec()

// A live render can still be one fraction of a tick before the claim.
// Keep the last free position until the intake effect takes ownership.
export function freeParticle(f, t, alpha, out) {
  if (f.gone && !(t < f.consumedAt)) return false
  out.lerpVectors(f.before ?? f.p, f.p, alpha)
  return true
}

// A consumed particle is no longer available to any other mouth. Keep
// only its contact position in body coordinates for the visible transfer.
// The live world and the recording both read this immutable description.
export function intake(w, a, f) {
  if (f.kind === 'film' || f.kind === 'jelly' || (a.strands && a.strands.loading > 0)) return
  inverse.setFromEuler(orientation(a, w.time, a.yaw, a.pitch, a.bank)).invert()
  const offset = f.p
    .clone()
    .sub(a.p)
    .applyQuaternion(inverse)
    .multiplyScalar(1 / a.length)
  const span = a.arms
    ? 1.31
    : a.pincers
      ? 0.67
      : a.sieve
        ? 0.71
        : a.strategy === 'knot'
          ? 1.48
          : a.low
            ? 0.72
            : 0.51
  const event = {
    type: 'intake',
    time: w.time,
    slot: a.slot,
    generation: a.generation,
    offset,
    p: f.p.clone(),
    span,
    kind: f.kind,
    phase: f.phase,
    size: f.size,
    particle: f.serial,
    claw: a.claw,
  }
  // Locate the contact on the nearest oral arm. A point of contact
  // moves back along that arm as it bends, never across the gaps.
  if (a.arms) {
    let min = Infinity
    a.arms.forEach(({ current }, arm) =>
      current.forEach((p, j) => {
        const d = p.distanceToSquared(f.p)
        if (d < min) {
          min = d
          event.arm = arm
          event.joint = j
        }
      })
    )
  }
  w.effect(event)
}

export function intakePose(view, event, time, alpha, out) {
  const a = view.animals[event.slot]
  const u = (time - event.time) / event.span
  if (u < 0 || u >= 1 || a.respawn > 0 || a.generation !== event.generation) return 0
  const { mesh } = a
  if (!mesh.visible) return 0
  const travel = smoothstep(u, 0.014, 0.86)
  out.copy(event.offset)
  const chain = a.strategy === 'chain'
  if (chain) {
    // Travel through the individual inlet which intercepted the food.
    out.x -= 0.115 * travel
    out.z *= 1 - travel
  } else if (event.claw) {
    const uniforms = mesh.material?.uniforms
    pincerTip(
      mouth,
      event.claw,
      uniforms?.cycle.value ?? a.phase + a.heartbeat,
      uniforms?.bite.value ?? a.grip,
      event.claw,
      uniforms?.claw.value.y ?? a.clawFold
    )
    out.lerp(mouth, smoothstep(u, 0, 0.12))
    // The claw closes on the morsel, then the mouthparts receive it
    // along the inside of the arm, behind the reach used for detection.
    const carry = smoothstep(u, 0.66, 0.88)
    out.lerp(mouth.set(-0.077, -0.047, 0), carry)
    out.y -= 0.012 * sin(Math.PI * carry)
  } else {
    localMouth(a, mouth, mesh.material?.uniforms)
    if (a.arms) mouth.x += 0.012
    else if (a.anchored) mouth.y -= 0.054 * travel
    else if (a.low || a.pincers) mouth.y += 0.027 * travel
    else mouth.x -= 0.042 * travel
    if (!a.arms) {
      out.lerp(mouth, travel)
      // Guide the last part across the front of the lips, rather than
      // passing through the snout when a head turns during suction.
      if (!a.low && !a.sieve && !a.anchored && !a.pincers && a.strategy !== 'knot') {
        const guide = 1 - smoothstep(event.offset.x - mouth.x, 0, 0.23)
        out.x += 0.115 * guide * sin(Math.PI * travel)
        out.y -= (0.024 + (a.id === 'lantern' ? 0.043 : 0)) * sin(Math.PI * travel)
      }
      if (a.low) {
        // Particles under the trunk pass forward between the feet. Lift
        // them only after they reach the feeding tentacles or mouth.
        const arc = sin(Math.PI * travel)
        out.y += 0.021 * arc
        if (a.strategy !== 'deposit' && event.offset.x < mouth.x * 0.7) {
          out.x += 0.086 * arc
          out.z += (event.offset.z < 0 ? -1 : 1) * 0.067 * arc
        }
      }
    }
  }
  out.multiplyScalar(a.length).applyQuaternion(mesh.quaternion).add(mesh.position)
  if (event.p) out.lerp(event.p, 1 - smoothstep(u, 0, 0.12))
  if (a.arms) {
    const arm = a.arms[event.arm]
    const x = event.joint * (1 - travel)
    const i = Math.min(arm.current.length - 2, Math.floor(x))
    left.lerpVectors(arm.previous[i], arm.current[i], alpha)
    right.lerpVectors(arm.previous[i + 1], arm.current[i + 1], alpha)
    out.lerp(left.lerp(right, x - i), smoothstep(u, 0, 0.17))
  }
  return event.size * (1 - smoothstep(u, event.claw || a.low ? 0.82 : 0.71, 1))
}
