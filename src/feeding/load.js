import { vec, sin, cos } from '../geometry.js'
import { smoothstep, clamp } from '../ecology/habitat.js'
import { mealPhase } from './timeline.js'

const relative = vec()
export const feedingChannels = ['windup', 'recoil', 'gullet', 'bolus']

// Reduced mass from the two collision hulls. An attached shell resists
// extraction, but never supplies a swimming impulse to its captor.
export function contactLoad(w, a, b, h) {
  const mass = a.length * a.radius ** 2
  const catchMass = b.length * b.radius ** 2 * (h.rigid ? 2 : 1)
  const ratio = catchMass / Math.max(0.00001, mass + catchMass)
  relative.subVectors(b.vel, a.vel)
  const flank = relative.z * cos(a.yaw) + relative.x * sin(a.yaw)
  const offset = (b.p.z - a.mouth.z) * cos(a.yaw) + (b.p.x - a.mouth.x) * sin(a.yaw)
  const sign = Math.sign(flank + offset) || h.side
  const impact = clamp(relative.length() / a.profile.burst, 0, 1)
  h.weight = clamp(0.13 + 2.4 * ratio + (b.anchored ? 0.35 : 0), 0, 1)
  h.recoil = sign * h.weight * (0.48 + 0.52 * impact)
  h.resist = h.rigid ? 0 : clamp(0.21 + 0.43 * b.endurance + 0.36 * impact, 0, 1)
  h.frequency = clamp(15 + 1.7 * h.cadence, 16, 31)
  if ((!w.isLive && !w.lab) || w.experiment) return
  const mix = b.anchored ? 0.41 : clamp(ratio, 0.015, 0.36)
  a.vel.addScaledVector(relative, mix)
  const twist = -(flank * mix + 0.44 * offset) / a.length
  a.yawRate += clamp(twist, -0.55, 0.55)
  if (a.low) a.vel.y = 0
}

// A damped kick about the captured end. Its support ends before the last
// tooth stroke, even when the prey fits into a single gulp.
export function resistance(h, t) {
  if (!h.resist || t >= 0.84) return 0
  const age = t * h.profile.span
  return h.resist * Math.exp(-age * 4.6) * sin(h.frequency * age) * (1 - smoothstep(t, 0.4, 0.84))
}

export function mealForces(w, a, dt) {
  const h = a.handling
  if (!h) {
    a.recoil *= Math.exp(-dt * 12)
    a.gullet *= Math.exp(-dt * 17)
    a.bolus *= Math.exp(-dt * 9)
    if (Math.max(Math.abs(a.recoil), a.gullet, a.bolus) < 0.00001) a.recoil = a.gullet = a.bolus = 0
    return
  }
  const { t, stroke, load } = mealPhase(h)
  const age = h.profile.span * t
  const pulse = load * sin(Math.PI * smoothstep(stroke, 0.31, 0.79))
  const shock = Math.exp(-age * 6.4) * sin(17 * age)
  const reaction = resistance(h, t)
  a.recoil = clamp(h.recoil * (shock + 0.38 * reaction + 0.52 * pulse), -1, 1)
  // Sectioning jaws load on successive strokes. Whole prey produce one
  // wave behind the mouth and a delayed, wider wave through the trunk.
  const start = a.profile.feeding.path.swallow
  const magnitude = 0.42 + 0.58 * h.weight
  a.gullet = magnitude * (h.profile.cut ? pulse : sin(Math.PI * smoothstep(t, start * 0.49, 0.91)))
  a.bolus = magnitude * sin(Math.PI * smoothstep(t, start, 1))
  if ((!w.isLive && !w.lab) || a.anchored || a.low || a.panic || a === w.player || w.experiment) return
  const force = h.weight * a.profile.cruise
  // Equal and opposite lateral force and an axial tug synchronized with
  // the tooth. Integrate before the ordinary speed and terrain limits.
  const kick = -dt * force * (reaction * h.side + a.recoil) * 0.59
  a.vel.x += sin(a.yaw) * kick
  a.vel.z += cos(a.yaw) * kick
  a.vel.addScaledVector(a.axis, -dt * force * (0.89 * pulse + 0.19 * load))
  a.bank += dt * 0.69 * a.recoil
}
