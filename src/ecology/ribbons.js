import { vec, cos, sin } from '../geometry.js'
import { orientation } from './anatomy.js'
import { clamp } from './habitat.js'

export const segments = 20
export const armCount = 4
export const armSpan = 5.34
export const ribbonSize = (segments + 1) * 3 * armCount
const row = () => Array.from({ length: segments + 1 }, () => vec())
export const ribbons = () =>
  Array.from({ length: armCount }, () => ({
    current: row(),
    previous: row(),
    across: row(),
    before: row(),
    ready: false,
  }))
export function twistAt(u, k) {
  const phase = k * 2.11
  return 0.482 * sin(8.441 * u + phase) + 0.32 * cos(11 * u + phase) - 0.26
}
export function widthAt(u) {
  return (0.213 + 0.087 * sin(Math.PI * u) - 0.124 * u ** 6) * Math.sqrt(1 - u ** 19)
}

export function restPoint(out, u, k) {
  const vertical = k % 2 ? 1 : -1
  const side = k < 2 ? -1 : 1
  const phase = u * 7.68 + k * 1.61
  const widen = 1 - (1 - u) ** 3
  return out.set(
    1.617 - u * (4.377 - 0.119 * ((k + 1) % 4)),
    vertical * (0.149 + 0.433 * widen) + 0.302 * u * sin(phase),
    side * (0.159 + 0.41 * widen) + 0.171 * u * cos(phase)
  )
}

const delta = vec(),
  target = vec(),
  drift = vec(),
  across = vec(),
  before = vec(),
  difference = vec(),
  prior = vec(),
  now = vec()

// Four independent chains under the bell. Water accelerates the outer
// sections, whose inertia outlasts a change of direction by the bell.
// Hold the far end free and only limit extensions, allowing the arm to fold.
export function advanceArms(w, a, dt) {
  const scale = a.length / armSpan
  const rotation = orientation(a, w.time, a.yaw, a.pitch, a.bank)
  const step = (4.377 * scale) / segments
  for (let k = 0; k < armCount; k++) {
    const part = a.arms[k]
    const { current, previous } = part
    for (let i = 0; i <= segments; i++) {
      const u = i / segments
      const p = current[i],
        old = previous[i]
      restPoint(target, u, k)
      const angle = twistAt(u, k)
      const half = part.across[i]
      part.before[i].copy(half)
      half
        .set(0, cos(angle), sin(angle))
        .multiplyScalar(scale * widthAt(u))
        .applyEuler(rotation)
      if (!part.ready) part.before[i].copy(half)
      const phase = w.time * 1.464 + k * 1.819 - 8.9 * u
      const gather = 1 - a.grip * 0.317 * sin(Math.PI * u)
      target.y = (target.y + 0.214 * u * sin(phase)) * gather
      target.z = (target.z + 0.279 * u * cos(phase * 0.868)) * gather
      target.multiplyScalar(scale).applyEuler(rotation).add(a.p)
      if (!part.ready || !i) {
        old.copy(part.ready ? p : target)
        p.copy(target)
        continue
      }
      const velocity = delta.subVectors(p, old).multiplyScalar(0.767 + 0.121 * u)
      old.copy(p)
      p.add(velocity)
      w.habitat.flow(p, drift, a)
      p.addScaledVector(drift, dt * (0.33 + 0.64 * u))
      p.lerp(target, 0.143 * (1 - u) ** 3 + 0.016)
    }
    part.ready = true
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i <= segments; i++) {
        const back = current[i - 1],
          p = current[i]
        const d = delta.subVectors(p, back).length()
        if (d < 0.001) continue
        const length = clamp(d, 0.817 * step, 1.098 * step)
        delta.multiplyScalar((d - length) / d)
        if (i === 1 || pass === 3) p.sub(delta)
        else {
          p.addScaledVector(delta, -0.58)
          back.addScaledVector(delta, 0.42)
        }
      }
    }
  }
}

export function ribbonContact(a, item, impact) {
  if (a.satiety > 0.93 || item.settled) return Infinity
  const reach = 0.052 + a.length * 0.015
  const bound = 0.83 * a.length
  if (
    item.p.distanceToSquared(a.p) > bound * bound &&
    item.before.distanceToSquared(a.lastPosition) > bound * bound &&
    impact(a.p, item.p, a.lastPosition, item.before, bound) === Infinity
  )
    return Infinity
  let first = Infinity
  for (const part of a.arms) {
    for (let i = 1; i <= segments; i++) {
      // Interpolate a material point on the moving edge, rather than
      // filling the open water between four ribbons with one sphere.
      const back = part.current[i - 1]
      delta.subVectors(part.current[i], back)
      const f = clamp(now.subVectors(item.p, back).dot(delta) / Math.max(0.0001, delta.lengthSq()), 0, 1)
      now.copy(back).addScaledVector(delta, f)
      prior.lerpVectors(part.previous[i - 1], part.previous[i], f)
      if (impact(now, item.p, prior, item.before, reach + 0.061 * a.length) === Infinity) continue
      across.lerpVectors(part.across[i - 1], part.across[i], f)
      before.lerpVectors(part.before[i - 1], part.before[i], f)
      const edge = clamp(
        difference.subVectors(item.p, now).dot(across) / Math.max(0.0001, across.lengthSq()),
        -1,
        1
      )
      now.addScaledVector(across, edge)
      prior.addScaledVector(before, edge)
      const at = impact(now, item.p, prior, item.before, reach)
      if (at < first) first = at
    }
  }
  return first
}

export function saveArms(a, dest) {
  let i = 0
  for (const arm of a.arms)
    for (const p of arm.current) {
      p.toArray(dest, i)
      i += 3
    }
}
export function loadArms(a, l, r) {
  let i = 0
  for (const arm of a.arms)
    for (let j = 0; j <= segments; j++) {
      arm.previous[j].fromArray(l, i)
      arm.current[j].fromArray(r, i)
      i += 3
    }
}
