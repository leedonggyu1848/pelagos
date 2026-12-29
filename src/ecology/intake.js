import { Quaternion } from 'three'
import { STEP } from './world.js'
import { localMouth, orientation, pincerTip } from './anatomy.js'
import { vec, sin } from '../geometry.js'
import { smoothstep } from './habitat.js'
import { chainLength, zooids } from './salps.js'
import { TRANSFER } from './filaments.js'
import { pickupBounds } from './propulsion.js'
import { gatherDeposit } from './tentacles.js'

const inverse = new Quaternion(),
  mouth = vec(),
  left = vec(),
  right = vec()

// Both render passes must agree on who owns a particle. A pellet is an
// opaque, sinking solid even when the player leaves the feeding close-up.
export function solidParticle(f, closeup) {
  return f.origin === 'pellet' || (!!closeup && f.p.distanceToSquared(closeup.mesh.position) <= 34)
}

// A live render can still be one fraction of a tick before the claim.
// Keep the last free position until the intake effect takes ownership.
export function freeParticle(f, t, alpha, out) {
  if (f.releasedAt != null && t < f.releasedAt) return false
  if (f.gone && !(t < f.consumedAt)) return false
  out.lerpVectors(f.before ?? f.p, f.p, alpha)
  return true
}

// Collision resolves ownership once. Loose particles retain a world-space
// origin and incoming velocity. A claw or moving filter carries its catch
// in local coordinates from contact. Playback uses the same description.
export function intake(w, a, f, port) {
  if (f.kind === 'film' || f.kind === 'jelly') return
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
    origin: f.origin,
    port,
    claw: a.claw,
  }
  if (
    !a.anchored &&
    !a.sieve &&
    !a.arms &&
    !a.pincers &&
    !a.low &&
    a.strategy !== 'knot' &&
    !a.strands &&
    !f.settled
  ) {
    // One sampled step, limited to avoid a streak after a fast sweep.
    event.drift = f.p
      .clone()
      .sub(f.before ?? f.p)
      .clampLength(0, 0.047 * a.length)
    event.span = a.biteSpan
  }
  if (f.settled && pickupBounds[a.id]) event.fromBed = true
  if (a.strategy === 'deposit') event.span = 0.49
  if (a.strands?.loading > 0) {
    event.thread = a.strands.captured
    event.joint = a.strands.bead
    event.span = TRANSFER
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
  if (a.strategy === 'deposit' && gatherDeposit(a, event, u, out)) {
    out.y = Math.max(out.y, view.habitat.toeHeight(out.x, out.z))
    return event.size * (1 - smoothstep(u, 0.62, 1))
  }
  if (event.drift) {
    localMouth(a, mouth, mesh.material?.uniforms)
    const pull = smoothstep(u, 0.036, 0.62)
    const swallow = smoothstep(u, 0.46, 0.91)
    // The intake stroke ends at the front of the moving lips. Only
    // after alignment can the bolus cross the mouth plane.
    mouth.x += 0.024 * (1 - pull) - 0.052 * swallow
    mouth.y -= (a.profile.feeding.lipDrop ?? 0) * Math.sin(Math.PI * pull)
    mouth.multiplyScalar(a.length).applyQuaternion(mesh.quaternion).add(mesh.position)
    const age = time - event.time
    out
      .copy(event.p)
      .addScaledVector(event.drift, (age / STEP) * Math.exp(-age * 12))
      .lerp(mouth, pull)
    return event.size * (1 - smoothstep(u, 0.77, 1))
  }
  const travel = smoothstep(u, 0.014, 0.86)
  // A settled morsel stays at the contact point while the animal dips
  // its head. Rotating the original offset with the head would push it
  // through the bed in the first few frames.
  if (event.fromBed)
    out
      .copy(event.p)
      .sub(mesh.position)
      .applyQuaternion(inverse.copy(mesh.quaternion).invert())
      .divideScalar(a.length)
  else out.copy(event.offset)
  if (event.port != null) {
    // Two units may claim different particles in the same tick. Follow
    // the particular moving inlet through its stroke, then enter its gut.
    const { x, y, phase } = zooids[event.port]
    const uniforms = mesh.material?.uniforms
    const cycle = uniforms?.cycle.value ?? a.heartbeat + a.phase
    const pulse = sin(cycle + phase) * (0.88 + 0.34 * (uniforms?.drive.value ?? 0))
    const passage = smoothstep(u, 0.29, 0.94)
    const fore = 0.495 - 0.671 * passage
    const height = y + 0.0165 * Math.sign(y) * (1 - passage) - 0.091 * passage
    mouth.set(x + fore * (1 - 0.019 * pulse), height * (1 + 0.108 * pulse), 0).multiplyScalar(1 / chainLength)
    out.lerp(mouth, smoothstep(u, 0, 0.31))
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
        out.y -= (0.024 + (a.profile.feeding.lipDrop || 0)) * sin(Math.PI * travel)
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
  if (event.fromBed) {
    const floor = view.habitat.height(out.x, out.z)
    out.y = Math.max(out.y, floor + a.length * 0.014 * (1 - travel))
  }
  if (a.arms || event.thread != null) {
    // Both meshes are simulated in world space. Use their interpolated
    // centerline until the bolus reaches the base and passes to the arms.
    const thread = event.thread != null
    const arm = thread ? a.strands.parts[event.thread] : a.arms[event.arm]
    const x = event.joint * (1 - (thread ? smoothstep(u, 0.24, 0.75) : travel))
    const i = Math.min(arm.current.length - 2, Math.floor(x))
    left.lerpVectors(arm.previous[i], arm.current[i], alpha)
    right.lerpVectors(arm.previous[i + 1], arm.current[i + 1], alpha)
    const handoff = thread ? smoothstep(u, 0.67, 0.95) : 0
    out.lerp(left.lerp(right, x - i), smoothstep(u, 0, 0.17) * (1 - handoff))
  }
  return event.size * (1 - smoothstep(u, event.claw || a.low || event.thread != null ? 0.82 : 0.71, 1))
}
