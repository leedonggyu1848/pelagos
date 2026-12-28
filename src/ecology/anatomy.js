// Shared by the 30 Hz contact solver, interpolated live poses and the 3D viewer.
// Local axes follow the model builders (+X forward, +Y dorsal).
import { handlePrey, workJaws } from './handling.js'
import { knotProgress } from '../models/knot.js'
import { probeJoints } from '../models/radiodonts.js'
import { Euler } from 'three'
import { vec, sin, cos, tau } from '../geometry.js'
import { clamp, smoothstep } from './habitat.js'

const rotation = new Euler(0, 0, 0, 'YXZ')
const position = vec()
export { INGESTION_TIME } from './handling.js'
export function orientation(a, time, yaw, pitch, bank, out = rotation, grip = a.grip) {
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
    (a.profile.foods.includes('film') ? -0.091 * grip : 0) +
      pitch * (a.profile.passive ? 0.18 : a.id === 'dumbo' ? 0.37 : 0.91) +
      (a.low ? 0.006 : 0.026) * cos(wobble),
    'YXZ'
  )
}
export function drive(a) {
  return a.anchored ? 0 : clamp(a.vel.length() / a.profile.burst, 0.05, 1)
}
export function lureTip(out, cycle, effort, extension = 1) {
  const phase = sin(cycle + 2.42) * (0.88 + 0.34 * effort)
  const angle = (1 - extension) * 2.84
  const x = 2.42 + 0.112 * phase - 0.708
  const y = 1 + 0.146 * phase - 0.896
  return out.set(
    0.708 + cos(angle) * x - sin(angle) * y,
    0.896 + sin(angle) * x + cos(angle) * y - 0.145 * (1 - extension),
    0.147 * phase
  )
}
// A strike opens the jaws or spreads the arms. The catch closes them.
export function moveJoints(a, dt, pilot = false, target = null) {
  if (a.id === 'angler') {
    const out =
      (!pilot && a.presentLure && !a.captures) ||
      (a.display > 0 && a.flareLure) ||
      a.lureTarget ||
      a.hunting ||
      target
    a.extension += ((out ? 1 : 0) - a.extension) * (1 - Math.exp(-dt * (out ? 4.92 : 2.38)))
    if (!a.feeding && a.strike > 0) {
      a.grip += (-0.432 - a.grip) * (1 - Math.exp(-dt * 29))
      return
    }
    if (a.display > 0) {
      a.grip += (-0.459 - a.grip) * (1 - Math.exp(-dt * 11))
      return
    }
  }
  if (a.release > 0) {
    const t = 1 - a.release / 0.93
    // Close through the empty space from the actual spread at contact.
    const start = a.releaseGrip
    const close = start + (0.56 - start) * smoothstep(t, 0, 0.31)
    a.grip = close * (1 - smoothstep(t, 0.31, 0.65)) - 0.21 * sin(Math.PI * smoothstep(t, 0.33, 1))
    return
  }
  if (a.scraping && a.feeding > 0) {
    const u = 1 - a.feeding / 1.39
    a.grip = (0.61 - 0.39 * cos(u * 3 * tau)) * sin(Math.PI * u)
    return
  }
  if (a.handling?.profile.strokes) {
    const { start, prey, profile } = a.handling
    workJaws(a, start + profile.span - prey.swallow)
    return
  }
  if (a.strategy === 'probe' && a.feeding > 0) {
    if (a.handling) {
      const t = 1 - a.handling.prey.swallow / a.handling.profile.span
      a.grip = Math.min(0, a.grip) * (1 - smoothstep(t, 0, 0.12)) + smoothstep(t, 0.11, 0.68)
    } else a.grip *= Math.exp(-dt * 6.1)
    return
  }
  if (a.strategy === 'envelop') {
    const open = a.strike > 0
    const target = a.feeding > 1.16 ? 0.96 : open ? -0.5 : a.hunting ? -0.213 : 0.064 * sin(a.heartbeat)
    a.grip += (target - a.grip) * (1 - Math.exp(-dt * (a.feeding > 1.16 ? 9.2 : 4.56)))
    return
  }
  if (a.strategy === 'suction') {
    const gape = a.feeding > 0 ? 0.016 : a.strike > 0.086 ? 1 : 0.041 + 0.027 * sin(a.heartbeat)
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
    a.grip += ((a.riding && !a.dismount ? 1 : 0) - a.grip) * (1 - Math.exp(-dt * 9.1))
    return
  }
  if (a.pincers) {
    const t = 0.72 - a.bite
    a.grip = smoothstep(t, 0, 0.16) * smoothstep(a.bite, 0, 0.14)
    a.clawFold = smoothstep(t, 0.12, 0.48) * smoothstep(a.bite, 0, 0.15)
    return
  }
  if (a.strategy === 'knot') {
    a.grip = knotProgress(4.91 - a.feeding)
    return
  }
  if (a.strategy === 'gulp') {
    const aim = a.display > 0.8 || a.strike > 0
    const breathing = 0.071 + 0.051 * sin(a.heartbeat * 0.62 + a.phase)
    const aperture = a.feeding > 0 ? 0.021 : aim ? 1 : a.hunting ? 0.342 : breathing
    a.grip += (aperture - a.grip) * (1 - Math.exp(-dt * (aim ? 8.83 : 6.271)))
    // Water and prey distend the pharynx. It empties more slowly
    // through the gill openings than the lower jaw returns to rest.
    const sac = a.display > 0 || a.bite > 0 ? 1 : 0.056 + 0.71 * a.grip
    a.inflation += (sac - a.inflation) * (1 - Math.exp(-dt * (sac > a.inflation ? 5.9 : 1.93)))
    return
  }
  if (a.strategy === 'upward') {
    // Measure gaze relative to the fish. As the head tilts up toward
    // a target the eyes rotate forward to keep the same line of sight.
    const watch = target?.p ?? (a.hunting ? a.observed : a.food?.p)
    let aim = 0.064
    if (watch) {
      const offset = position.subVectors(watch, a.p)
      const along = offset.dot(a.axis) - 0.298 * a.length
      const vertical =
        offset.y * cos(a.pitch) -
        (offset.x * cos(a.yaw) - offset.z * sin(a.yaw)) * sin(a.pitch) +
        0.019 * a.length
      aim = clamp(Math.atan2(Math.max(0.001, along), vertical), 0, 1.29)
    } else if (a.bite > 0) aim = 1.26
    a.gaze += (aim - a.gaze) * (1 - Math.exp(-dt * (watch ? 7.9 : 2.4)))
    if (a.bite > 0) {
      a.grip += (-0.387 * smoothstep(a.bite, 0, 0.16) - a.grip) * (1 - Math.exp(-dt * 21))
      return
    }
  }
  // A short intake starts at rest too, not halfway into a longer bite.
  const close = a.bite > 0 ? sin(Math.PI * Math.min(1, a.bite / a.biteSpan)) : 0
  const spread = a.strike > 0 && !a.feeding ? 0.38 : 0
  const response = a.id === 'dunkleo' && spread ? 48 : 23
  a.grip += (close - spread - a.grip) * (1 - Math.exp(-dt * response))
}
// Local mouth coordinates are a pure function of the recorded joint
// channels. Apply the interpolated mesh transform for a close-up, or the
// fixed-step pose for contact tests, without storing three extra channels.
export function localMouth(a, position, uniforms = null) {
  const cycle = uniforms?.cycle.value ?? a.phase + a.heartbeat
  const grip = uniforms?.bite.value ?? a.grip
  const { reach, offset } = a.profile
  position.set(reach, offset, 0)
  if (a.anchored) {
    position.set(
      uniforms?.lean.value.x ?? a.leanX,
      offset - a.profile.retract * grip,
      (uniforms?.lean.value.y ?? a.leanZ) + (a.profile.intakeZ || 0)
    )
    if (a.strategy === 'chimney') {
      position.x = position.x * (1 - 0.72 * grip) + 0.029 * sin(cycle + 0.11) * (0.89 - grip)
      position.z *= 1 - 0.72 * grip
    }
  } else if (a.strategy === 'lure') {
    const expansion = smoothstep(-grip, 0, 0.43)
    position.x += 0.043 * expansion
    position.y -= 0.023 * expansion
  } else if (a.strategy === 'suction') {
    position.x += 0.0149 * grip
    position.y -= 0.0223 * grip
  } else if (a.strategy === 'paddle') {
    position.z = (0.112 * Math.sin(cycle + 1.988 * 1.749)) / 5.189
  } else if (a.id === 'opabinia') {
    // Distal claw and its probe bend as one in the vertex shader.
    const fold = Math.max(0, grip),
      extend = Math.min(0, grip)
    const stroke = sin(cycle + 1.31) * (0.88 + 0.34 * (uniforms?.drive.value ?? drive(a))) * (1 - fold)
    position.set(
      3.52 + 0.061 * stroke - 0.42 * extend,
      -0.401 + 0.117 * stroke + 0.16 * sin(cycle * 0.61) * (1 - fold) - 0.4 * extend,
      0.039 * stroke
    )
    if (fold)
      for (const { x, y, angle } of probeJoints) {
        const dx = position.x - x,
          dy = position.y - y,
          a = angle * fold
        position.x = x + cos(a) * dx - sin(a) * dy
        position.y = y + sin(a) * dx + cos(a) * dy
      }
    position.multiplyScalar(1 / 6.436)
  } else if (a.id === 'anomalocaris') {
    const grasp = smoothstep(0.68, 0.1, 0.96)
    position.set(1.914 - (0.38 * grip + 0.041 * sin(cycle)) * grasp, -0.68 + 0.32 * grip * grasp, 0)
    position.multiplyScalar(1 / 5.25)
  } else if (a.id === 'dunkleo') {
    // Translation of the gape midpoint under coupled shield and jaw
    // rotations. The static mouth remains the rest-pose reference point.
    const lift = smoothstep(-grip, 0, 0.392)
    position.y += 0.028 * lift
    position.x -= 0.009 * lift
  } else if (a.id === 'gogonasus') {
    // Midpoint of the gape between the upper and rotating lower jaw.
    const opening = Math.max(0, -grip) * 0.93 + 0.028 * (uniforms?.drive.value ?? drive(a))
    position.x -= 0.108 * (1 - cos(opening))
    position.y -= 0.108 * sin(opening)
  } else if (a.id === 'stethacanthus' || a.id === 'falcatus') {
    const opening = 1.587 * Math.max(0, -grip) + 0.121 * (uniforms?.drive.value ?? drive(a))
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
      0.043 * (uniforms?.drive.value ?? drive(a)) +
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
  }
  return position
}

// The same finger midpoint drives food claims, the lifted morsel and
// the corresponding side of the vertex shader. Units are body lengths.
export function pincerTip(out, side, cycle, grip, claw, fold = 0) {
  const close = claw && side !== claw ? 0 : grip
  const sweep = sin(cycle * 0.516 + side * 1.913)
  const lift = side === claw ? fold : 0
  const angle = -1.57 * lift
  const x = 2.345 - close * 0.486 - 0.9
  const z = 0.503 + 0.167 * sweep - 0.375 * close - 1.07
  return out
    .set(
      0.9 + x * cos(angle) - z * sin(angle),
      -0.414 + 0.077 * sweep + 0.393 * close - 0.17 * lift,
      side * (1.07 + x * sin(angle) + z * cos(angle))
    )
    .multiplyScalar(1 / 4.849)
}

export function mouthPosition(a, time) {
  const rot = orientation(a, time, a.yaw, a.pitch, a.bank)
  const cycle = a.phase + a.heartbeat
  const grip = a.grip
  localMouth(a, position)
  if (a.id === 'angler') {
    lureTip(a.bait, cycle, drive(a), a.extension)
      .multiplyScalar(a.length / 5.47)
      .applyEuler(rot)
      .add(a.p)
  }
  if (a.pincers) {
    for (const { tip, side } of a.pincers) {
      pincerTip(tip, side, cycle, grip, a.claw, a.clawFold).multiplyScalar(a.length).applyEuler(rot).add(a.p)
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
export function ingest(a, world) {
  const hunter = a.captor
  const time = world.time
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
  handlePrey(world, a, oral, rotation)
}
