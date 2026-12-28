import { vec, sin, cos } from '../geometry.js'
import { clamp, lerp, smoothstep } from './habitat.js'

// A pair of retractile threads. Each link has inertia, drag and an upper
// length bound. The animal only catches a particle when it touches a link.
export const LINKS = 16
export const TRANSFER = 0.87
const vertices = LINKS + 1
const first = vec(),
  next = vec(),
  target = vec(),
  toward = vec(),
  side = vec(),
  delta = vec(),
  drift = vec()
const row = () => Array.from({ length: vertices }, () => vec())
export function filaments() {
  return {
    parts: [0, 1].map(() => ({ current: row(), previous: row(), ready: false })),
    captured: -1,
    loading: 0,
    bead: LINKS,
  }
}
// Signed shoulder load. Interpolate the same two endpoints as the
// filament mesh, keeping the light-emitting arm tips undisturbed.
export function filamentTension(a, alpha) {
  let tension = 0
  for (const [k, part] of a.strands.parts.entries()) {
    first.lerpVectors(part.previous[0], part.current[0], alpha)
    next.lerpVectors(part.previous[LINKS], part.current[LINKS], alpha)
    tension += (k ? 1 : -1) * smoothstep(first.distanceTo(next) / a.length, 0.89, 1.3)
  }
  return tension
}
export function advanceThreads(w, a, dt) {
  const f = a.strands
  if (!f) return
  f.loading = Math.max(0, f.loading - dt)
  if (f.loading <= 0) f.captured = -1
  const particle = w.player === a ? w.field.select(a, false) : a.food
  const snow = particle?.kind === 'snow' && !particle.gone ? particle : null
  side.set(sin(a.yaw), 0, cos(a.yaw))
  const feedingSide = snow ? (delta.subVectors(snow.p, a.p).dot(side) < 0 ? 0 : 1) : -1
  const length = a.length
  const t = w.time
  for (let k = 0; k < 2; k++) {
    const sign = k ? 1 : -1
    const part = f.parts[k]
    const returning = k === f.captured
    const feeding = k === feedingSide
    const reach = length * (returning ? 0.2 + 1.06 * clamp((f.loading - 0.13) / 0.74, 0, 1) : 1.34)
    first
      .copy(a.p)
      .addScaledVector(a.axis, 0.053 * length)
      .addScaledVector(side, sign * 0.189 * length)
    first.y += 0.023 * length
    if (returning) {
      target.copy(a.mouth).addScaledVector(a.axis, reach * 0.23)
    } else if (feeding) {
      target.copy(snow.p)
    } else {
      target
        .copy(a.p)
        .addScaledVector(a.axis, 0.8 * length)
        .addScaledVector(side, sign * length * (0.79 + 0.15 * sin(t * 0.56 + k)))
      target.y += length * (0.37 * cos(t * 0.64 + k * 3.1) - 0.22)
    }
    toward.subVectors(target, first).clampLength(0, reach * 0.98)
    const width = Math.sqrt(Math.max(0, reach * reach - toward.lengthSq()))
    const { current, previous } = part
    previous[0].copy(current[0])
    current[0].copy(first)
    for (let i = 1; i <= LINKS; i++) {
      const u = i / LINKS,
        p = current[i],
        old = previous[i]
      const bow = sin(Math.PI * u)
      next.copy(first).addScaledVector(toward, u)
      next.addScaledVector(side, sign * bow * (width * 0.27 + 0.05 * length * cos(4 * u + 1.4 * t)))
      next.y += bow * (0.21 * width + 0.063 * length * sin(u * 7 + t * 1.7 + k))
      if (!part.ready) {
        old.copy(next)
        p.copy(next)
        continue
      }
      const velocity = delta.subVectors(p, old).multiplyScalar(0.79)
      old.copy(p)
      p.add(velocity)
      w.habitat.flow(p, drift)
      p.addScaledVector(drift, dt * (0.19 + 0.62 * u))
      const strength = returning ? 0.24 : feeding ? 0.18 : 0.05
      p.lerp(next, strength)
    }
    if (!part.ready) previous[0].copy(first)
    part.ready = true
    const limit = reach / LINKS
    // Relax each link and pin the root every pass. The distal end remains free.
    for (let pass = 0; pass < 3; pass++) {
      for (let j = 1; j <= LINKS; j++) {
        const p = current[j],
          b = current[j - 1]
        const d = delta.subVectors(p, b).length()
        if (d <= limit || d === 0) continue
        delta.multiplyScalar((d - limit) / d)
        if (j === 1 || pass === 2) p.sub(delta)
        else {
          p.addScaledVector(delta, -0.62)
          b.addScaledVector(delta, 0.38)
        }
      }
    }
    if (returning) a.mode = '유기물 거두기'
  }
}
export function snowContact(a, item) {
  if (item.kind !== 'snow' || a.strands.loading > 0) return false
  let best = 0.155 * 0.155,
    part = -1,
    joint
  a.strands.parts.forEach((s, k) => {
    if (!s.ready) return
    for (let i = 2; i <= LINKS; i++) {
      const d = s.current[i].distanceToSquared(item.p)
      if (d < best) {
        part = k
        best = d
        joint = i
      }
    }
  })
  return part === -1 ? null : { part, joint }
}
export function catchSnow(a, item, contact = snowContact(a, item)) {
  if (!contact || a.strands.loading > 0) return false
  const { part, joint } = contact
  a.strands.captured = part
  a.strands.bead = joint
  a.strands.loading = TRANSFER
  return true
}

export const THREAD_SIZE = 2 * vertices * 3 + 3
export function saveThreads(a, data) {
  const f = a.strands
  let i = 0
  data[i++] = f.captured
  data[i++] = f.loading
  data[i++] = f.bead
  for (const part of f.parts)
    for (const p of part.current) {
      p.toArray(data, i)
      i += 3
    }
}
export function loadThreads(a, l, r, t) {
  const f = a.strands
  f.captured = l[0]
  f.loading = l[0] === r[0] ? lerp(l[1], r[1], t) : l[1]
  f.bead = l[2]
  let i = 3
  for (const part of f.parts) {
    part.ready = true
    for (let n = 0; n <= LINKS; n++) {
      part.previous[n].fromArray(l, i)
      part.current[n].fromArray(r, i)
      i += 3
    }
  }
}
