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
  b.swallow = profile.span
  b.portion = 1
  b.fracture = b.cut = 0
  a.chew = 0
  a.handling = {
    heading: b.yaw,
    pitch: b.pitch,
    profile,
    prey: b,
    start: w.time,
    pursuit,
    hits: 0,
    side: b.axis.dot(a.axis) >= 0 ? 1 : -1,
  }
  if (b.handling) {
    b.handling.prey.swallow = 0
    b.handling = null
  }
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
  const close = smoothstep(f, 0.28, 0.53) * (1 - smoothstep(f, profile === slice ? 0.851 : 0.76, 1))
  const phase = load * (close - 0.62 * (1 - close))
  if (a.id === 'anomalocaris') {
    // Close the paired appendages first, then flex the plates of the
    // ventral oral cone independently of the enclosing basket.
    a.grip = -0.31 * (1 - load) + load * (0.78 + 0.21 * phase) + 0.31 * smoothstep(t, 0.88, 1)
    // The soft prey trial keeps a patent oral opening. The exaggerated
    // shell-cracking movement is restricted to the counterfactual tank.
    a.chew = profile.chips ? phase : load * (0.21 - 0.18 * cos(t * tau))
  } else {
    const startGape = -0.44 * (1 - smoothstep(t, 0.02, 0.17))
    const amount = 0.81
    a.grip = startGape + amount * phase
    a.chew = load * close
  }
}

export function handlePrey(w, b, oral, rotation) {
  const a = b.captor
  const h = a.handling
  if (!h || h.prey !== b) return
  const { profile } = h
  const t = clamp(1 - b.swallow / profile.span, 0, 1)
  const radiodont = a.id === 'anomalocaris'
  const gather = radiodont ? 0.36 : 0.21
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
  } else if (a.strategy === 'crush') {
    // Lift the intact brachiopod off its attachment before taking it in.
    const lift = smoothstep(t, 0.08, 0.35)
    b.p.lerpVectors(b.from, a.mouth, lift).lerp(oral, smoothstep(t, 0.54, 0.92))
    b.p.y += 0.033 * a.length * sin(Math.PI * t)
  } else {
    b.p.lerpVectors(b.from, a.mouth, smoothstep(t, 0, gather)).lerp(oral, pull)
  }
  if (!profile.strokes) {
    b.portion = smoothstep(1 - t, 0, 0.76)
    return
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
  const fraction = biteProgress / profile.strokes
  const eaten = profile.chips || profile.cut ? fraction : smoothstep(t, 0.19, 0.97)
  b.portion = (1 - 0.72 * eaten) * (1 - smoothstep(t, 0.85, 1))
  if (profile.cut) {
    // Draw the uncut portion into the next bite without shrinking the
    // whole animal. The retained end depends on its approach direction.
    // Keep the captured end in the teeth as the predator turns. The
    // intact part projects past the jaw until the next tooth stroke.
    const held = smoothstep(t, 0, 0.21)
    const target = a.yaw + (h.side < 0 ? Math.PI : 0)
    const delta = target - b.yaw
    const pivot = b.yaw + Math.atan2(sin(delta), cos(delta))
    b.yaw = h.heading + (pivot - h.heading) * held
    b.pitch = h.pitch + (a.pitch * h.side - h.pitch) * held
    b.axis.set(cos(b.yaw) * cos(b.pitch), sin(b.pitch), -sin(b.yaw) * cos(b.pitch))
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
