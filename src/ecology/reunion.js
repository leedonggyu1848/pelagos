import { vec } from '../geometry.js'
const fromDanger = vec()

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
  return Math.min(a.profile.burst * 0.64, a.profile.cruise * (1.46 + 0.18 * a.p.distanceTo(b.p)))
}
