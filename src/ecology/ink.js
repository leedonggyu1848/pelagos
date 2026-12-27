import { vec } from '../geometry.js'
import { clamp } from './habitat.js'

const direction = vec(),
  fromStart = vec(),
  center = vec()
export const inkLifetime = 2.23

export function ejectInk(w, a, hunter) {
  if (w.time < (a.inkReady ?? 0)) return
  a.inkReady = w.time + 16.8
  a.flash = 1.345
  const v = vec().subVectors(hunter.mouth, a.p).normalize()
  const p = a.p.clone().addScaledVector(a.axis, 0.107 * a.length)
  p.y -= a.length * 0.061
  const drift = w.habitat.flow(p, vec(), a)
  w.emit('ink', a, hunter, { p, drift, jet: v, pursuit: hunter.hunting === a ? hunter.pursuitId : 0 })
}

// The predator and the renderer sample the same moving plume. The
// initial jet stalls quickly and the current carries the cloud away.
export function cloudAt(e, t, out) {
  const age = t - e.time
  if (age < 0 || age >= inkLifetime) return 0
  const travel = 1 - Math.exp(-age * 5.45)
  out
    .copy(e.p)
    .addScaledVector(e.jet, 0.431 * travel)
    .addScaledVector(e.drift, age)
  return 0.143 + 0.32 * travel + 0.229 * age
}
export function concentration(age) {
  return Math.max(0, 1 - age / inkLifetime) ** 1.336
}

export function inkBlocked(w, from, to) {
  if (!w.effects?.length) return false
  for (const e of w.effects) {
    if (e.type !== 'ink') continue
    const r = cloudAt(e, w.time, center)
    const density = concentration(w.time - e.time)
    if (!r || density < 0.184) continue
    direction.subVectors(to, from)
    const length = direction.length()
    if (length < 0.001) continue
    direction.divideScalar(length)
    fromStart.subVectors(center, from)
    const along = direction.dot(fromStart)
    const d2 = fromStart.lengthSq() - along * along
    if (d2 >= r * r) continue
    const chord = Math.sqrt(r * r - d2)
    const path = clamp(along + chord, 0, length) - clamp(along - chord, 0, length)
    if (path * density > 0.196) return true
  }
  return false
}
export function obscured(w, from, to) {
  return w.habitat.occluded(from, to) || inkBlocked(w, from, to)
}
