// Compare time of first contact inside a fixed step in the food's own
// moving frame. If two mouths were already touching, favour the nearer one.
import { vec } from '../geometry.js'
import { clamp } from './habitat.js'
import { snowContact, catchSnow } from './filaments.js'
const start = vec(),
  step = vec()
export function impact(a, b, previousA, previousB, radius) {
  const distance = a.distanceToSquared(b)
  if (distance > radius * radius) return Infinity
  start.subVectors(previousA || a, previousB || b)
  if (start.lengthSq() <= radius * radius) return -1 + Math.sqrt(distance) / radius
  step.subVectors(a, b).sub(start)
  const v2 = step.lengthSq()
  const along = -step.dot(start)
  const disc = Math.max(0, along * along - v2 * (start.lengthSq() - radius * radius))
  return clamp((along - Math.sqrt(disc)) / Math.max(v2, 1e-13), 0, 1)
}
export function byContact(a, b) {
  return a.at - b.at || a.distance - b.distance || a.actor.slot - b.actor.slot
}
function candidate(w, a, f) {
  if (f.gone || !a.profile.foods.includes(f.kind)) return null
  const reach = a.profile.passive ? 0.31 + a.radius * 1.25 : a.low ? 0.39 : 0.18 + a.radius * 0.66
  let at = impact(a.mouth, f.p, a.lastMouth, f.before, reach)
  if (a.low) at = Math.min(at, impact(a.p, f.p, a.lastPosition, f.before, 0.33))
  let thread
  if (at === Infinity && a.strands) {
    thread = snowContact(a, f)
    if (thread) at = 1
  }
  if (at === Infinity || w.habitat.occluded(a.mouth, f.p)) return null
  return { actor: a, f, at, thread, distance: a.mouth.distanceToSquared(f.p) }
}
export function resolveMeals(w) {
  const claims = w.mealClaims
  claims.length = 0
  for (const a of w.animals) {
    if (a.respawn > 0 || a.feeding > 0 || (a.panic > 0 && a !== w.player)) continue
    if (a === w.player) {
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
  for (const { actor: a, f, thread } of claims) {
    if (f.gone || a.feeding > 0 || a.yieldTime > 0) continue
    if (thread && !catchSnow(a, f, thread)) continue
    if (w.field.consume(a, f)) a.mode = thread ? '유기물 거두기' : '섭식 중'
  }
}
