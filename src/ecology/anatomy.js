// Shared by the 30 Hz contact solver, interpolated live poses and the 3D viewer.
// Local axes follow the model builders (+X forward, +Y dorsal).
import { knotProgress } from '../models/knot.js'
import { Euler } from 'three'
import { vec, sin, cos } from '../geometry.js'
import { clamp, smoothstep } from './habitat.js'

const rotation = new Euler(0, 0, 0, 'YXZ')
const position = vec()
export const INGESTION_TIME = 0.49
export function orientation(a, time, yaw, pitch, bank, out = rotation) {
  if (a.anchored || a.strategy === 'hover') return out.set(bank, yaw, pitch, 'YXZ')
  const roll =
    a.id === 'anomalocaris'
      ? 0.247
      : a.id === 'opabinia'
        ? 0.21
        : a.strategy === 'paddle'
          ? 0.477
          : a.strategy === 'veil'
            ? 0.487
            : 0
  const wobble = a.phase + time * (a.low ? 2.1 : 0.86)
  return out.set(
    roll + bank + (a.low ? 0.015 : 0.045) * sin(wobble),
    yaw,
    pitch * (a.profile.passive ? 0.18 : a.id === 'dumbo' ? 0.37 : 0.91) +
      (a.low ? 0.006 : 0.026) * cos(wobble),
    'YXZ'
  )
}
export function drive(a) {
  return a.anchored ? 0 : clamp(a.vel.length() / a.profile.burst, 0.05, 1)
}
export function lureTip(out, cycle, effort) {
  const phase = sin(cycle + 2.42) * (0.88 + 0.34 * effort)
  return out.set(2.42 + 0.112 * phase, 1 + 0.146 * phase, 0.147 * phase)
}
// A strike opens the jaws or spreads the arms. The catch closes them.
export function moveJoints(a, dt, pilot = false) {
  if (a.strategy === 'suction') {
    const gape =
      a.feeding > 0
        ? 0.016
        : a.strike > 0.086 || (pilot && a.action !== 'rest')
          ? 1
          : 0.041 + 0.027 * sin(a.heartbeat)
    a.grip += (gape - a.grip) * (1 - Math.exp(-dt * (gape > 0.5 ? 19.386 : 13.12)))
    return
  }
  if (a.strategy === 'stilts') {
    const level = a.supportBed.height(a.p.x, a.p.z)
    const aloft = a.p.y - level > a.length * 0.749
    const fold = a.hunting || pilot || aloft ? 1 : 0
    a.grip += (fold - a.grip) * (1 - Math.exp(-dt * (fold ? 9.76 : 3.94)))
    return
  }
  if (a.strategy === 'ride') {
    a.grip += ((a.riding ? 1 : 0) - a.grip) * (1 - Math.exp(-dt * 9.1))
    return
  }
  if (a.strategy === 'knot') {
    a.grip = knotProgress(4.91 - a.feeding)
    return
  }
  if (a.strategy === 'gulp') {
    const aim = a.strike > 0 || (pilot && a.action !== 'rest')
    const breathing = 0.071 + 0.051 * sin(a.heartbeat * 0.62 + a.phase)
    const aperture = a.feeding > 0 ? 0.021 : aim ? 1 : a.hunting ? 0.342 : breathing
    a.grip += (aperture - a.grip) * (1 - Math.exp(-dt * (aim ? 8.83 : 6.271)))
    // Water and prey distend the pharynx. It empties more slowly
    // through the gill openings than the lower jaw returns to rest.
    const sac = a.bite > 0 ? 1 : 0.056 + 0.71 * a.grip
    a.inflation += (sac - a.inflation) * (1 - Math.exp(-dt * (sac > a.inflation ? 5.9 : 1.93)))
    return
  }
  if (a.strategy === 'upward') {
    // Measure gaze relative to the fish. As the head tilts up toward
    // a target the eyes rotate forward to keep the same line of sight.
    let target = 0.064
    if (a.hunting) {
      const offset = position.subVectors(a.observed, a.p)
      const along = offset.dot(a.axis) - 0.298 * a.length
      const vertical =
        offset.y * cos(a.pitch) -
        (offset.x * cos(a.yaw) - offset.z * sin(a.yaw)) * sin(a.pitch) +
        0.019 * a.length
      target = clamp(Math.atan2(Math.max(0.001, along), vertical), 0, 1.29)
    } else if (a.bite > 0) target = 1.26
    a.gaze += (target - a.gaze) * (1 - Math.exp(-dt * (a.hunting ? 7.9 : 2.4)))
  }
  const close = a.bite > 0 ? sin(Math.PI * Math.min(1, a.bite / 0.56)) : 0
  const spread = a.strike > 0 && !a.feeding ? 0.38 : 0
  a.grip += (close - spread - a.grip) * (1 - Math.exp(-dt * 23))
}
export function mouthPosition(a, time) {
  const rot = orientation(a, time, a.yaw, a.pitch, a.bank)
  const cycle = a.phase + a.heartbeat
  const grip = a.grip
  const { reach, offset } = a.profile
  position.set(reach, offset, 0)
  if (a.anchored) {
    position.set(a.leanX, offset - a.profile.retract * a.grip, a.leanZ + (a.profile.intakeZ || 0))
    if (a.strategy === 'chimney') {
      position.x = position.x * (1 - 0.72 * grip) + 0.029 * sin(cycle + 0.11) * (0.89 - grip)
      position.z *= 1 - 0.72 * grip
    }
  } else if (a.strategy === 'suction') {
    position.x += 0.0149 * grip
    position.y -= 0.0223 * grip
  } else if (a.strategy === 'paddle') {
    position.z = (0.112 * Math.sin(cycle + 1.988 * 1.749)) / 5.189
  } else if (a.id === 'opabinia') {
    // Distal claw and its probe bend as one in the vertex shader.
    const stroke = sin(cycle + 1.31) * (0.88 + 0.34 * drive(a))
    position.set(
      3.52 + 0.061 * stroke - 0.42 * grip,
      -0.401 + 0.117 * stroke + 0.16 * sin(cycle * 0.61) - 0.4 * grip,
      0.039 * stroke
    )
    position.multiplyScalar(1 / 6.436)
  } else if (a.id === 'anomalocaris') {
    const grasp = smoothstep(0.68, 0.1, 0.96)
    position.set(1.914 - (0.38 * grip + 0.041 * sin(cycle)) * grasp, -0.68 + 0.32 * grip * grasp, 0)
    position.multiplyScalar(1 / 5.25)
  } else if (a.id === 'gogonasus') {
    // Midpoint of the gape between the upper and rotating lower jaw.
    const opening = Math.max(0, -grip) * 0.93 + 0.028 * drive(a)
    position.x -= 0.108 * (1 - cos(opening))
    position.y -= 0.108 * sin(opening)
  } else if (a.id === 'stethacanthus' || a.id === 'falcatus') {
    const opening = 1.587 * Math.max(0, -grip) + 0.121 * drive(a)
    const half = a.id === 'falcatus' ? 0.039 : 0.056
    position.x -= half * (1 - cos(opening))
    position.y -= half * sin(opening)
  } else if (a.id === 'janassa') {
    const angle = -0.061 + 0.03 * sin(0.61 * cycle) + 0.646 * Math.min(0, grip) + 0.094 * Math.max(0, grip)
    position.x += 0.054 * (cos(angle) - 1)
    position.y += 0.054 * sin(angle)
  } else if (a.strategy === 'gulp') {
    const angle = 0.61 * grip
    position.x += 0.126 * (cos(angle) - 1)
    position.y -= 0.126 * sin(angle)
  } else if (a.id === 'helicoprion') {
    const opening =
      0.119 +
      0.026 * sin(0.69 * cycle) +
      0.043 * drive(a) +
      0.976 * Math.max(0, -grip) -
      0.156 * Math.max(0, grip)
    // Track the midpoint between the palate and the outer crowns.
    position.x += 0.073 * (cos(opening) - 1) + 0.028 * sin(opening)
    position.y += 0.028 * (cos(opening) - 1) - 0.073 * sin(opening)
  } else if (a.id === 'dumbo') {
    position.x *= 1 - 0.39 * grip
    position.y -= (0.38 * grip) / 4.14
  } else if (a.id === 'ortho') {
    position.x -= 0.047 * grip
  } else if (a.id === 'angler') {
    lureTip(a.bait, cycle, drive(a))
      .multiplyScalar(a.length / 5.47)
      .applyEuler(rot)
      .add(a.p)
  }
  if (a.pincers) {
    for (const { tip, side } of a.pincers) {
      const sweep = sin(cycle * 0.516 + side * 1.913)
      tip
        .set(
          2.345 - grip * 0.486,
          -0.414 + 0.077 * sweep + 0.48 * grip,
          side * (0.503 + 0.167 * sweep - 0.375 * grip)
        )
        .multiplyScalar(a.length / 4.849)
        .applyEuler(rot)
        .add(a.p)
    }
  }
  if (a.bell)
    a.bell
      .set(0.349 * a.length, 0, 0)
      .applyEuler(rot)
      .add(a.p)
  if (a.sieve) a.sieve.frame.setFromEuler(rot).invert()
  a.mouth.copy(position).multiplyScalar(a.length).applyEuler(rot).add(a.p)
}

// Re-evaluate after the captor has moved, even if the prey has the lower
// slot number. Carry the catch from the grasp region to the oral opening.
export function ingest(a, time) {
  const hunter = a.captor
  const t = clamp(1 - a.swallow / INGESTION_TIME, 0, 1)
  let oral
  switch (hunter.id) {
    case 'anomalocaris':
      oral = position.set(0.249, -0.074, 0)
      break
    case 'opabinia':
      oral = position.set(0.215, -0.055, 0)
      break
    case 'glass':
      oral = position.set(0.136, 0.004, 0)
      break
    case 'pelican':
      oral = position.set(0.274, -0.069 - 0.058 * hunter.inflation, 0)
      break
    case 'dumbo':
      oral = position.set(0.016, -0.081, 0)
      break
    case 'ortho':
      oral = position.set(0.23, -0.008, 0)
      break
    default:
      oral = position.set(hunter.profile.reach - 0.068, hunter.profile.offset, 0)
  }
  oral
    .multiplyScalar(hunter.length)
    .applyEuler(orientation(hunter, time, hunter.yaw, hunter.pitch, hunter.bank))
    .add(hunter.p)
  a.p.lerpVectors(a.from, hunter.mouth, smoothstep(t, 0, 0.49)).lerp(oral, smoothstep(t, 0.27, 1))
}
