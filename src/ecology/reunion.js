import { vec, sin, cos } from '../geometry.js'
import { clamp, smoothstep, lerp } from './habitat.js'
const fromDanger = vec()

// The outside of a turn travels further. Measure spacing in the
// swimmer's frame so the response reverses with the direction of turn.
export function formationPace(a, center, velocity, rotation) {
  const dx = a.p.x - center.x,
    dz = a.p.z - center.z
  const x = cos(a.yaw),
    z = -sin(a.yaw)
  const ahead = dx * x + dz * z
  const outside = dz * x - dx * z
  const spacing = Math.max(0.41, a.length)
  const curve = clamp((rotation * 0.68 + a.yawRate * 0.32) / a.profile.turn, -1, 1)
  const agreement = smoothstep((velocity.x * x + velocity.z * z) / a.profile.cruise, 0.08, 0.79)
  const pass = clamp(outside / spacing, -1, 1) * curve
  const lag = clamp(-ahead / spacing, -1, 1)
  return 1 + agreement * (0.23 * pass + 0.108 * lag)
}

// A recently scattered individual remembers where the disturbance was.
// Rejoin a visible neighbour on the safe side before resuming foraging.
export function rememberThreat(w, a, source) {
  if (!a.shoal) return
  a.riskPoint.copy(source)
  a.cautiousUntil = w.time + 6.5
  a.returning = null
}
export function rejoin(w, a) {
  if (
    !a.shoal ||
    a.respawn > 0 ||
    a.panic > 0 ||
    a.warning > 0 ||
    a.danger ||
    a === w.player ||
    a.entering > 0 ||
    a.rest > 0 ||
    w.time >= a.cautiousUntil
  ) {
    a.returning = null
    return
  }
  const valid = (b) =>
    b &&
    b !== a &&
    b.id === a.id &&
    b.respawn <= 0 &&
    b.entering <= 0 &&
    b.panic <= 0 &&
    b.warning <= 0 &&
    !b.danger &&
    a.p.distanceToSquared(b.p) < 18 &&
    !w.habitat.occluded(a.p, b.p)
  if (valid(a.returning)) {
    if (a.p.distanceToSquared(a.returning.p) < 1.12 ** 2) {
      w.emit('rejoin', a, a.returning)
      a.cautiousUntil = 0
      a.returning = null
      w.stats.reunions++
    }
    return
  }
  a.returning = null
  let best = Infinity
  fromDanger.subVectors(a.p, a.riskPoint).normalize()
  for (const b of w.animals) {
    if (!valid(b)) continue
    const d = a.p.distanceTo(b.p)
    if (d < 1.18) {
      a.cautiousUntil = 0
      a.returning = null
      return
    }
    const penalty = Math.max(0, fromDanger.dot(a.p) - fromDanger.dot(b.p))
    const score = d + 1.35 * penalty - 0.14 * Math.min(4, b.neighbors) + (b.group === a.group ? 0 : 0.27)
    if (score < best) {
      best = score
      a.returning = b
    }
  }
}
export function regroupSpeed(w, a) {
  const b = a.returning
  a.action = 'regroup'
  a.mode = '무리로 복귀'
  a.goal.copy(b.p).addScaledVector(b.vel, 0.62)
  const distance = a.p.distanceTo(a.riskPoint)
  const caution = Math.min(1, (a.cautiousUntil - w.time) / 3)
  if (distance < 3.6)
    a.goal.addScaledVector(fromDanger.subVectors(a.p, a.riskPoint).normalize(), caution * 0.45)
  const gap = a.p.distanceTo(b.p)
  const catchUp = Math.min(a.profile.burst * 0.64, a.profile.cruise * (1.46 + 0.18 * gap))
  // Arrive with enough speed to finish the approach, easing out of
  // the sprint before the rejoin event rather than overtaking the shoal.
  const match = clamp(b.vel.distanceTo(b.stream) + 0.14 * a.profile.cruise, 0.87 * a.profile.cruise, catchUp)
  return lerp(match, catchUp, smoothstep(gap, 1.12, 1.94))
}
