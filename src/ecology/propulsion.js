import { Vector4 } from 'three'
import { sin } from '../geometry.js'
import { clamp, lerp, smoothstep } from './habitat.js'

// Visual effort is separate from the behaviour clock and the speed used
// by anatomical sensors. Sample it once after steering and collisions.
// x = current stroke, y = trailing stroke, z = braking, w = escape stroke
// or the drop of the arm web for the octopus.
export const newStroke = () => new Vector4(0, 0, 0, 0)
// Lower outline of the feeding end, in body lengths (x, y, half-width).
// Keep the breast and the longer tips of the amphipod antennae clear too.
export const pickupBounds = {
  saca: [
    [0.29, -0.107, 0.087],
    [0.4, -0.085, 0.046],
  ],
  loganellia: [
    [0.33, -0.042, 0.044],
    [0.47, -0.023, 0.021],
  ],
  belantsea: [
    [0.2, -0.175, 0.068],
    [0.43, -0.057, 0.028],
  ],
  alicella: [
    [0.2, -0.147, 0.065],
    [0.46, -0.162, 0.043],
  ],
  hirondellea: [
    [0.23, -0.087, 0.054],
    [0.52, -0.14, 0.043],
  ],
}

// FoodField releases a target on contact. Finish the nod at the height
// of that morsel, then let the head recover as the bite ends.
function pickup(a, dt) {
  const food = a.action === 'forage' && a.food
  let drop = 0
  if (a.bite > 0 && a.pickupHeight != null) {
    drop = (a.mouth.y - a.pickupHeight) * smoothstep(a.bite / a.biteSpan, 0, 0.45)
  } else if (food && !food.gone && food.settled) {
    const approach = 1 - smoothstep(a.mouth.distanceTo(food.p) / a.length, 0.23, 0.68)
    drop = (a.mouth.y - food.p.y) * approach
  }
  const target = clamp(drop / (a.profile.reach * a.length), 0, 0.3)
  return lerp(a.dip, target, 1 - Math.exp(-dt * (target > a.dip ? 11 : 8)))
}
export const reverseSpan = (a) =>
  a.profile.locomotion.escapeFlip || a.profile.tailFlip || a.profile.reverseJet || 0
export function flexion(t, skip = false) {
  if (skip) return (0.28 + 0.72 * smoothstep(t, 0, 0.086)) * (1 - smoothstep(t, 0.154, 0.359))
  return (0.24 + 0.76 * smoothstep(t, 0, 0.285)) * (1 - smoothstep(t, 0.43, 0.98))
}
export function escapeStroke(a, time) {
  if (a.strategy === 'skip') {
    if (a.action !== 'flee' || !Number.isFinite(a.startled)) return 0
    return flexion((time - a.startled) % 0.481, true)
  }
  const duration = reverseSpan(a)
  if (!duration || !a.flip) return 0
  return flexion(1 - a.flip / duration)
}

export function advanceStroke(a, time, dt) {
  const s = a.stroke
  const reset = a.strokeGeneration !== a.generation
  a.strokeGeneration = a.generation
  if (pickupBounds[a.id]) a.dip = reset || a.respawn > 0 ? 0 : pickup(a, dt)
  if (a.respawn > 0) {
    if (!a.swallow || reset) return s.setScalar(0)
    // The last kick dies away at the head first. A detached shell has
    // no residual propulsion, even when it is turning in the jaws.
    s.x *= Math.exp(-dt * 12)
    const held = a.captor?.handling
    // The head is clamped first. A soft catch can still kick with its
    // free tail, while articulated and mineralized shells remain rigid.
    const resistance = held?.prey === a ? held.resist : 0
    s.y = Math.max(s.y * Math.exp(-dt * 5.9), resistance * Math.exp(-5 * (time - (held?.start ?? time))))
    s.z *= Math.exp(-dt * 9)
    s.w *= Math.exp(-dt * 8)
    return s
  }
  const { profile, action } = a
  const speed = a.vel.distanceTo(a.stream)
  const wanted = a.steer.length()
  // Body lengths per second at cruise vary by more than an order of
  // magnitude. Normalize effort to each animal's own working range.
  const cruise = profile.cruise,
    burst = profile.burst
  const waiting = action === 'rest' || action === 'wait' || action === 'lure' || action === 'display'
  const slowing = clamp((speed - wanted) / (cruise * 0.78), 0, 1)
  const accelerate = clamp((wanted - speed) / (burst * 0.58), 0, 1)
  const turn = Math.min(1, Math.abs(a.yawRate) / profile.turn)
  const effort = clamp((0.77 * wanted + 0.23 * speed) / cruise, 0, 1)
  const sprint = smoothstep(wanted, cruise, burst)
  const cycle = a.heartbeat + a.phase
  const pulse = smoothstep(sin(cycle * 0.49), -0.69, 0.58)
  const glide =
    action === 'cruise' ||
    action === 'return' ||
    action === 'inspect' ||
    action === 'school' ||
    action === 'regroup'
  let power = 0.5 * effort + 0.48 * sprint + 0.22 * accelerate
  if (glide && !profile.passive) {
    const coast = action === 'school' || action === 'regroup' ? 0.38 : 0.63
    power *= 1 - (1 - pulse) * coast * (1 - turn) * (1 - sprint)
  }
  if (waiting) power *= 0.25
  if (a.still > 0) power *= 1 - 0.9 * a.still
  if (a.feeding > 0 && action !== 'lift' && !profile.passive) power *= 0.46
  if (a.release > 0) power *= 0.24
  if (a.strategy === 'stilts') power *= a.grip
  power = clamp(power * (1 - 0.81 * slowing) + 0.18 * turn * effort, 0, 1)
  const reaching = (a.dip || 0) * 3
  power *= 1 - 0.61 * reaching
  power *= 1 - 0.29 * (a.windup || 0)
  const brake = Math.max(
    0.77 * (a.windup || 0),
    slowing,
    turn * 0.64,
    reaching,
    a.release > 0 ? 0.9 : a.feeding > 0 ? 0.58 : 0
  )
  let impulse = escapeStroke(a, time)
  if (a.strategy === 'envelop') {
    // Hold the rim down through the reversal from spreading to gathering.
    const drop = a.handling
      ? 1 - smoothstep(time - a.handling.start, 0.04, 0.225)
      : smoothstep(-a.grip, 0.245, 0.48)
    impulse = reset ? 0 : lerp(s.w, drop, 1 - Math.exp(-dt * (drop > s.w ? 17 : 12)))
  }
  if (reset) return s.set(power, power, brake, impulse)
  const rate = power > s.x ? 14 : 10.2
  s.y = lerp(s.y, s.x, 1 - Math.exp(-dt * 6.5))
  s.x = lerp(s.x, power, 1 - Math.exp(-dt * rate))
  s.z = lerp(s.z, brake, 1 - Math.exp(-dt * 9))
  s.w = impulse
  return s
}

// Four bounded presentation channels cost one float per active swimmer.
export function saveStroke(a, bytes, start) {
  const s = a.stroke
  bytes[start] = Math.round(s.x * 255)
  bytes[start + 1] = Math.round(s.y * 255)
  bytes[start + 2] = Math.round(s.z * 255)
  bytes[start + 3] = Math.round(s.w * 255)
}
export function loadStroke(a, l, n, r, m, t) {
  for (let i = 0; i < 4; i++) a.stroke.setComponent(i, lerp(l[n + i], r[m + i], t) / 255)
}
