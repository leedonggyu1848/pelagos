import { contactLoad, resistance } from '../feeding/load.js'
import { mealPhase } from '../feeding/timeline.js'
import { vec, sin, cos, tau } from '../geometry.js'
import { clamp, smoothstep } from './habitat.js'

import { handlingProfile, processing } from '../feeding/processing.js'
export { handlingProfile, INGESTION_TIME } from '../feeding/processing.js'

const offset = vec()
const { whorl, bite, press } = processing

export function beginMeal(w, a, b, pursuit) {
  const profile = handlingProfile(a, b)
  const side = b.axis.dot(a.axis) >= 0 ? 1 : -1
  const delta = a.yaw + (side < 0 ? Math.PI : 0) - b.yaw
  const rigid = b.anchored || profile.chips || profile === whorl
  b.swallow = profile.span
  b.portion = 1
  b.fracture = b.cut = 0
  a.chew = 0
  a.handling = {
    heading: b.yaw,
    facing: b.yaw + Math.atan2(sin(delta), cos(delta)),
    pitch: b.pitch,
    bank: b.bank,
    turn: b.yawRate,
    beat: b.heartbeat,
    grip: b.grip,
    spread: a.grip,
    cadence: rigid ? 0 : (b.hero ? 2.18 : 2.72) + b.vel.length() * 2.74,
    momentum: rigid ? null : b.vel.clone().clampLength(0, b.length * 2.1),
    rigid,
    profile,
    prey: b,
    start: w.time,
    pursuit,
    hits: 0,
    phase: {},
    side,
  }
  contactLoad(w, a, b, a.handling)
  if (b.handling) {
    b.handling.prey.swallow = 0
    b.handling = null
  }
}

// Carry the last stroke through the instant of contact. The catch has
// no independent swimming velocity and cannot re-enter the hunt solver.
// A shell only turns under the pulling force of the jaw or appendages.
function turnCatch(a, b, h, t) {
  const age = h.profile.span * t
  const held = smoothstep(t, b.anchored ? 0.08 : 0, h.profile.cut ? 0.21 : 0.46)
  const delta = a.yaw + (h.side < 0 ? Math.PI : 0) - h.facing
  h.facing += Math.atan2(sin(delta), cos(delta))
  const residual = age * Math.exp(-age * 8)
  const kick = resistance(h, t)
  const roll = b.anchored ? 0.37 : h.rigid ? 0.16 : 0
  if (!h.rigid)
    b.heartbeat =
      h.beat + (h.cadence * (1 - Math.exp(-age * 6.2))) / 6.2 + h.resist * (1 - Math.exp(-age * 5.4))
  if (!h.rigid) b.grip = h.grip * Math.exp(-age * 8.4)
  b.yawRate = h.turn * Math.exp(-age * 9) + kick * 1.95
  const swivel = h.rigid && !h.profile.cut ? clamp(h.facing - h.heading, -0.36, 0.36) : h.facing - h.heading
  b.yaw = h.heading + swivel * held + (h.rigid ? 0 : h.turn * residual) + h.side * kick * 0.23
  b.bank = h.bank * (1 - held) + (a.bank * h.side + roll * sin(Math.PI * t)) * held + kick * 0.29
  const { downward = 0 } = a.profile.feeding.path
  b.pitch = h.pitch + ((a.pitch - downward) * h.side - h.pitch) * held
  if (!b.anchored) b.axis.set(cos(b.yaw) * cos(b.pitch), sin(b.pitch), -sin(b.yaw) * cos(b.pitch))
}

// Open slowly, snap closed, then hold for a moment. A delayed second
// stroke brings the next section of prey into the jaw. The mesh, the
// shell fragments and the sound all read the same stroke phase.
export function workJaws(a) {
  const { profile } = a.handling
  const { t, stroke: f, load } = mealPhase(a.handling)
  if (a.profile.feeding.transfer === 'ventral') {
    const close = smoothstep(f, 0.28, 0.53) * (1 - smoothstep(f, 0.76, 1))
    const phase = load * (close - 0.62 * (1 - close))
    // Close the paired appendages first, then flex the plates of the
    // ventral oral cone independently of the enclosing basket.
    a.grip = -0.31 * (1 - load) + load * (0.78 + 0.21 * phase) + 0.31 * smoothstep(t, 0.88, 1)
    // The soft prey trial keeps a patent oral opening. The exaggerated
    // shell-cracking movement is restricted to the counterfactual tank.
    a.chew = profile.chips ? phase : load * (0.21 - 0.18 * cos(t * tau))
  } else {
    // Unload the teeth before swinging the lower jaw back out. On a
    // short second stroke, sharing one ramp for both movements would
    // reverse the hinge almost completely in one 30 Hz sample.
    const close = smoothstep(f, 0.18, 0.53) * (1 - smoothstep(f, 0.54, 0.86))
    const open = 1 - smoothstep(f, 0, 0.33) + smoothstep(f, 0.73, 1)
    const startGape = a.handling.spread * (1 - smoothstep(t, 0, 0.18))
    a.grip = startGape + load * (0.81 * close - 0.502 * open)
    a.chew = load * close
  }
}

export function handlePrey(w, b, oral, rotation) {
  const a = b.captor
  const h = a.handling
  if (!h || h.prey !== b) return
  const { profile } = h
  const { t, hits, fraction } = mealPhase(h)
  turnCatch(a, b, h, t)
  const { carry, gather, swallow: start, inward: range } = a.profile.feeding.path
  carry(a, b, oral, rotation, t, gather)
  if (h.momentum) {
    const age = t * profile.span
    b.p.addScaledVector(h.momentum, age * Math.exp(-age * 11) * (1 - smoothstep(t, 0.07, 0.38)))
  }
  if (a.panic <= 0 && !a.warning && a !== w.player) a.mode = t < gather ? '먹이 붙들기' : profile.mode
  if (!profile.cut && !h.rigid) {
    // Feed the captured end through the opening. The signed clipping
    // edge follows the portion already inside, in the prey's own frame.
    const swallow = smoothstep(t, start, 0.985)
    const eaten = profile === bite ? swallow * 0.62 + fraction * 0.38 : swallow
    b.cut = h.side * eaten
    const held = smoothstep(t, start * 0.21, start)
    const inward = smoothstep(t, range?.[0] ?? start * 0.66, range?.[1] ?? 0.93)
    const edge = offset.lerpVectors(a.mouth, oral, inward)
    edge.addScaledVector(b.axis, h.side * b.length * (0.43 - eaten))
    b.p.lerp(edge, held)
  } else if (!profile.cut) {
    // Detach intact shells before taking them in. Chips only come off
    // on the three existing impacts in the isolated shell experiment.
    const broken = profile.chips ? 0.42 * fraction : 0
    b.portion = (1 - broken) * (1 - smoothstep(t, 0.66, 1))
  }
  if (profile.cut) {
    // Draw the uncut portion into the next bite without shrinking the
    // whole animal. The retained end depends on its approach direction.
    // Keep the captured end in the teeth as the predator turns. The
    // intact part projects past the jaw until the next tooth stroke.
    const held = smoothstep(t, 0, 0.21)
    b.cut = h.side * 0.83 * fraction
    b.p.lerpVectors(b.from, a.mouth, held).lerp(oral, smoothstep(t, 0.81, 1))
    const uncut = h.side * 0.238 * (1 - fraction)
    b.p.addScaledVector(b.axis, (uncut - 0.46 * b.cut) * b.length * held)
    b.portion = 1 - smoothstep(t, 0.87, 1)
  }
  if (profile.chips) b.fracture = fraction
  if (profile === press) b.fracture = fraction * 0.26
  if (hits <= h.hits) return
  h.hits = hits
  if (profile.chips || profile.cut) {
    // Small edible scraps appear only after separation of a piece.
    const remains = profile.cut && b.length > 1.25 && hits === 1 ? 2 : 1
    w.field.patch(a.mouth, 'remains', remains, 'hunt', h.pursuit)
    w.emit('fracture', a, b, {
      p: profile.cut ? a.mouth : b.p,
      kind: profile.chips ? 'shell' : 'cut',
      pursuit: h.pursuit,
      jet: a.axis.clone(),
      drift: w.habitat.flow(b.p, vec(), a),
    })
  }
}

// A small batch of asymmetric, curved fragments that turn as they
// separate, move with the current, then settle on the local seabed.
export function chipPose(event, index, time, habitat, body) {
  const t = time - event.time
  if (t < 0 || t >= 1.72) return 0
  const side = index % 2 ? 1 : -1
  const angle = index * 2.39996 + event.number * 1.86
  const size = event.b.length
  const arm = (1 - Math.exp(-3.84 * t)) * size * (0.13 + 0.34 * (0.5 + 0.5 * cos(angle * 3.16)))
  const p = body.position.copy(event.p)
  p.x += arm * cos(angle)
  p.z += arm * sin(angle)
  p.y += arm * (0.37 * sin(angle * 7.1) + 0.16) - 0.42 * t * t
  p.addScaledVector(event.drift, t).addScaledVector(event.jet, 0.34 * arm)
  const floor = habitat.height(p.x, p.z) + 0.012
  const settling = clamp((p.y - floor) / 0.23, 0, 1)
  p.y = Math.max(p.y, floor)
  body.rotation.set(
    (angle + t * 5.93) * settling,
    side * (t * 3.8 + angle),
    ((index * tau) / 9 + t * 4.3) * settling
  )
  return size * (0.017 + 0.027 * (0.5 + 0.5 * sin(angle * 2.8))) * (1 - smoothstep(t, 1.12, 1.72))
}
