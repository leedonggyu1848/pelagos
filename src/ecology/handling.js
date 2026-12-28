import { vec, sin, cos, tau } from '../geometry.js'
import { clamp, smoothstep } from './habitat.js'

// Times and stroke counts are animation parameters, not measured rates.
// The graspers of a radiodont and hinged cutting jaws have different
// travel, contact points and release phases.
export const INGESTION_TIME = 1.54
const offset = vec()
const seize = { span: INGESTION_TIME, strokes: 2, mode: '입판으로 끌어들이기' }
const crack = { span: 2.03, strokes: 3, mode: '껍데기 다루기', chips: true }
const detach = { span: 1.75, strokes: 1, mode: '껍데기 물어 떼기' }
const press = { span: 2.03, strokes: 2, mode: '큰 껍데기 눌러 먹기' }
const slice = { span: 1.78, strokes: 2, mode: '턱판으로 잘라 먹기', cut: true }
const whorl = { span: 1.81, strokes: 3, mode: '이빨로 당겨 자르기', cut: true }
const draw = { span: 0.78, strokes: 1, mode: '먹이 끌어 삼키기' }
const bite = { span: 1.12, strokes: 2, mode: '먹이 물어 삼키기' }
const gulp = { span: 0.49, strokes: 0, mode: '먹이 삼키기' }
const hinged = new Set(['gogonasus', 'falcatus', 'stethacanthus', 'shark', 'viper'])

export function handlingProfile(a, b) {
  if (a.id === 'anomalocaris') return b.id === 'trilobite' ? crack : seize
  if (a.strategy === 'crush') return b.length > a.length * 0.4 ? press : detach
  if (a.strategy === 'lure') return draw
  if (a.id === 'dunkleo') return slice
  if (a.id === 'helicoprion') return whorl
  return hinged.has(a.id) ? bite : gulp
}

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
    side,
  }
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
  const roll = b.anchored ? 0.37 : h.rigid ? 0.16 : 0
  if (!h.rigid) b.heartbeat = h.beat + (h.cadence * (1 - Math.exp(-age * 6.2))) / 6.2
  if (!h.rigid) b.grip = h.grip * Math.exp(-age * 8.4)
  b.yawRate = h.turn * Math.exp(-age * 9)
  const swivel = h.rigid && !h.profile.cut ? clamp(h.facing - h.heading, -0.36, 0.36) : h.facing - h.heading
  b.yaw = h.heading + swivel * held + (h.rigid ? 0 : h.turn * residual)
  b.bank = h.bank * (1 - held) + (a.bank * h.side + roll * sin(Math.PI * t)) * held
  const downward = a.id === 'anomalocaris' ? 0.56 : a.strategy === 'envelop' ? 0.36 : 0
  b.pitch = h.pitch + ((a.pitch - downward) * h.side - h.pitch) * held
  if (!b.anchored) b.axis.set(cos(b.yaw) * cos(b.pitch), sin(b.pitch), -sin(b.yaw) * cos(b.pitch))
}

// Open slowly, snap closed, then hold for a moment. A delayed second
// stroke brings the next section of prey into the jaw. The mesh, the
// shell fragments and the sound all read the same stroke phase.
export function workJaws(a, time) {
  const { start, profile } = a.handling
  const t = clamp((time - start) / profile.span, 0, 1)
  const stroke = clamp((t - 0.15) / 0.77, 0, 1) * profile.strokes
  const f = stroke % 1
  const load = smoothstep(t, 0, 0.18) * (1 - smoothstep(t, 0.88, 1))
  if (a.id === 'anomalocaris') {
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
  const t = clamp(1 - b.swallow / profile.span, 0, 1)
  turnCatch(a, b, h, t)
  const radiodont = a.id === 'anomalocaris'
  const web = a.strategy === 'envelop'
  const gather = radiodont ? 0.36 : web ? 0.61 : 0.21
  const pull = smoothstep(t, gather * 0.56, 0.95)
  if (radiodont) {
    // Keep prey below the head until it has reached the oral cone.
    const center = offset
      .set(0.082, -0.074 + 0.031 * a.grip, 0)
      .multiplyScalar(a.length)
      .applyEuler(rotation)
      .add(oral)
    b.p.lerpVectors(b.from, center, smoothstep(t, 0, gather)).lerp(oral, pull)
    b.p.add(offset.set(0, -a.length * 0.031 * sin(t * Math.PI), 0).applyEuler(rotation))
  } else if (a.strategy === 'probe') {
    b.p.lerpVectors(b.from, a.mouth, smoothstep(t, 0, 0.13))
  } else if (a.strategy === 'crush') {
    // Lift the intact brachiopod off its attachment before taking it in.
    const lift = smoothstep(t, 0.08, 0.35)
    b.p.lerpVectors(b.from, a.mouth, lift).lerp(oral, smoothstep(t, 0.54, 0.92))
    b.p.y += 0.033 * a.length * sin(Math.PI * t)
  } else {
    b.p.lerpVectors(b.from, a.mouth, smoothstep(t, 0, gather)).lerp(oral, pull)
  }
  if (h.momentum) {
    const age = t * profile.span
    b.p.addScaledVector(h.momentum, age * Math.exp(-age * 11) * (1 - smoothstep(t, 0.07, 0.38)))
  }
  if (a.panic <= 0 && !a.warning && a !== w.player) a.mode = t < gather ? '먹이 붙들기' : profile.mode
  const cycle = clamp((t - 0.15) / 0.77, 0, 1) * profile.strokes
  const hits = Math.min(profile.strokes, Math.floor(cycle + 0.47))
  // On the whorl a moving tooth edge also slides through the prey on
  // reopening. Each successive cycle draws another short section in.
  const f = cycle % 1
  const biteProgress =
    Math.floor(cycle) +
    (profile === whorl
      ? 0.62 * smoothstep(f, 0.24, 0.58) + 0.38 * smoothstep(f, 0.73, 1)
      : smoothstep(f, 0.38, 0.68))
  const fraction = profile.strokes ? biteProgress / profile.strokes : 0
  if (!profile.cut && !h.rigid) {
    // Feed the captured end through the opening. The signed clipping
    // edge follows the portion already inside, in the prey's own frame.
    const start = radiodont ? 0.52 : a.strategy === 'probe' ? 0.63 : web ? 0.57 : 0.33
    const swallow = smoothstep(t, start, 0.985)
    const eaten = profile === bite ? swallow * 0.62 + fraction * 0.38 : swallow
    b.cut = h.side * eaten
    const held = smoothstep(t, start * 0.21, start)
    const inward = radiodont
      ? smoothstep(t, 0.17, start)
      : smoothstep(t, a.strategy === 'probe' ? 0.68 : start * 0.66, 0.93)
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
