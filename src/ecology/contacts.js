// Compare time of first contact inside a fixed step in the food's own
// moving frame. If two mouths were already touching, favour the nearer one.
import { canIngest } from '../behavior/digestion.js'
import { vec, cos } from '../geometry.js'
import { ribbonContact } from './ribbons.js'
import { snowContact, catchSnow } from './filaments.js'
const start = vec(),
  step = vec()
export function impact(a, b, previousA, previousB, radius) {
  const r2 = radius * radius
  start.subVectors(previousA || a, previousB || b)
  const gap = start.lengthSq() - r2
  if (gap <= 0) return Math.min(0, -1 + Math.sqrt(a.distanceToSquared(b) / r2))
  // A fast-moving jaw and prey can enter and leave contact within a tick.
  // Intersect their relative motion segment with the contact sphere, even
  // when both sampled endpoints lie outside it. Reject near misses.
  step.subVectors(a, b).sub(start)
  const along = -step.dot(start)
  if (along <= 0) return Infinity
  const discriminant = along * along - step.lengthSq() * gap
  if (discriminant < 0) return Infinity
  // Rationalized form avoids subtracting two nearly equal numbers.
  const t = gap / (along + Math.sqrt(discriminant))
  return t <= 1 ? t : Infinity
}
export function byContact(a, b) {
  return a.at - b.at || a.distance - b.distance || a.actor.slot - b.actor.slot
}
// Transform both endpoints into the moving feeding basket. Its narrow
// fore-aft span and broad filtering face remain aligned with pitch and roll.
// In this space the ellipsoid is a unit sphere, so we can use the same
// continuous contact test as for mouths, including for drifting particles.
const previous = vec(),
  relative = vec(),
  portStart = vec(),
  portEnd = vec(),
  origin = vec(),
  hit = {}
export function filterContact(a, f, result) {
  if (f.settled || a.satiety > 0.93 || (a.anchored && (a.grip > 0.15 || a.hold > 0))) return Infinity
  const s = a.sieve
  previous.subVectors(f.before, a.lastMouth).applyQuaternion(s.previous).multiply(s.scale)
  relative.subVectors(f.p, a.mouth).applyQuaternion(s.frame).multiply(s.scale)
  if (s.ports) {
    // Any port lies inside a sphere of radius 12 in scaled space.
    // Test its swept segment too, so rapid rotation cannot skip a mouth.
    if (impact(relative, origin, previous, origin, 12) === Infinity) return Infinity
    let first = Infinity
    for (let i = 0; i < s.ports.length; i++) {
      const { center, phase } = s.ports[i]
      if (cos(a.heartbeat + a.phase + phase) <= 0) continue
      portStart.subVectors(previous, center)
      portEnd.subVectors(relative, center)
      const at = impact(portEnd, origin, portStart, origin, 1)
      if (at < first) {
        first = at
        if (result) result.port = i
      }
    }
    return first
  }
  return impact(relative, origin, previous, origin, 1)
}

// A swept ellipsoid follows the two sampled directions of the skull.
// Its front reaches the usual interception distance, but the back stops
// just behind the lips. Do the transform in world axes to avoid twist.
const jawStart = vec(),
  jawEnd = vec()
function opening(point, lip, axis, reach, width, back, out) {
  out.subVectors(point, lip)
  const forward = out.dot(axis)
  const radius = reach * (1 + back) * 0.5
  out.multiplyScalar(1 / width).addScaledVector(axis, (forward - (reach - radius)) / radius - forward / width)
}
export function mouthImpact(a, point, before, reach, spread = 0.72, back = 0.42) {
  const width = reach * spread
  opening(before ?? point, a.lastMouth, a.lastAxis ?? a.axis, reach, width, back, jawStart)
  opening(point, a.mouth, a.axis, reach, width, back, jawEnd)
  return impact(jawEnd, origin, jawStart, origin, 1)
}

function candidate(w, a, f) {
  if (f.gone || !a.profile.foods.includes(f.kind) || !canIngest(a, f)) return null
  if (f.kind === 'microbes') {
    if (f.owner !== a || a.grip > 0.15 || a.hold > 0 || a.satiety > 0.93) return null
    const reach = a.length * 0.144
    const at = impact(a.mouth, f.p, a.lastMouth, f.before, reach)
    return at === Infinity ? null : { actor: a, f, at, distance: a.mouth.distanceToSquared(f.p) }
  }
  if (a.strategy === 'deposit' && !f.settled) return null
  const reach =
    f.kind === 'film'
      ? 0.215 * f.size
      : a.strategy === 'deposit'
        ? 0.052 + 0.118 * a.length
        : a.profile.passive
          ? 0.31 + a.radius * 1.25
          : a.low
            ? 0.39
            : 0.18 + a.radius * 0.66
  let at = a.arms
    ? ribbonContact(a, f, impact)
    : a.sieve
      ? filterContact(a, f, hit)
      : a.low || a.profile.passive || f.settled || a.anchored || a.strategy === 'upward'
        ? impact(a.mouth, f.p, a.lastMouth, f.before, reach)
        : mouthImpact(a, f.p, f.before, reach)
  let claw = 0
  if (a.pincers) {
    at = Infinity
    for (const p of a.pincers) {
      const t = impact(p.tip, f.p, p.previous, f.before, a.length * 0.098 + 0.045)
      if (t < at && !w.habitat.occluded(p.tip, f.p)) {
        at = t
        claw = p.side
      }
    }
  } else if (a.profile.locomotion.gatheringFeet && f.kind !== 'film')
    at = Math.min(at, impact(a.p, f.p, a.lastPosition, f.before, 0.33))
  let thread
  if (at === Infinity && a.strands) {
    thread = snowContact(a, f)
    if (thread) at = 1
  }
  if (at === Infinity || w.habitat.occluded(a.mouth, f.p)) return null
  return {
    actor: a,
    f,
    at,
    thread,
    claw,
    port: a.sieve?.ports ? hit.port : undefined,
    distance: a.mouth.distanceToSquared(f.p),
  }
}
export function resolveMeals(w) {
  const claims = w.mealClaims
  claims.length = 0
  for (const a of w.animals) {
    if (a.respawn > 0 || a.routine || (a.feeding > 0 && !a.sieve?.ports) || (a.panic > 0 && a !== w.player))
      continue
    if (a === w.player || a.sieve || a.arms || a.strategy === 'chimney') {
      for (const f of w.field.food) {
        const c = candidate(w, a, f)
        if (c) claims.push(c)
      }
    } else if (a.food) {
      const c = candidate(w, a, a.food)
      if (c) claims.push(c)
    }
  }
  if (claims.length > 1) claims.sort(byContact)
  for (const { actor: a, f, thread, claw, port } of claims) {
    if (f.gone || (a.sieve?.ports ? a.satiety > 0.93 : a.feeding > 0) || a.yieldTime > 0) continue
    if (thread && !catchSnow(a, f, thread)) continue
    if (w.field.consume(a, f, claw, port))
      a.mode =
        f.kind === 'microbes'
          ? '입 촉수로 세균 모으기'
          : f.kind === 'film'
            ? '생물막 긁어 먹기'
            : a.arms
              ? '구완으로 먹이 모으기'
              : thread
                ? '유기물 거두기'
                : a.sieve
                  ? '여과 섭식'
                  : '섭식 중'
  }
}
