import { cos, sin, tau } from '../geometry.js'
import { clamp, smoothstep } from './habitat.js'

// Both ends of a step can clear a rock while a straight line between
// them cuts through its lip. Only the few obstructed swings need a curve.
export function stepOver(h, foot, y, length) {
  const dx = foot.anchor.x - foot.x,
    dz = foot.anchor.z - foot.z
  let high = Math.max(foot.y, y)
  let blocked = false
  // A narrow piece of driftwood may lie entirely between two nearly
  // level endpoints, even on a short stride.
  for (let k = 1; k < 8; k++) {
    const t = k / 8
    const bed = h.toeHeight(foot.x + dx * t, foot.z + dz * t)
    if (bed > foot.y + (y - foot.y) * t + length * 0.008) blocked = true
    high = Math.max(high, bed)
  }
  if (!blocked) return
  return { x: dx / length, z: dz / length, rise: (high - foot.y) / length, drop: (high - y) / length }
}

// Lift before crossing the lip, then settle beyond it. Replace the
// straight interpolation in world axes, keeping both endpoints fixed.
export function followArc(offset, arc, t) {
  const travel = smoothstep(t, 0.25, 0.75) - t
  offset.x += arc.x * travel
  offset.z += arc.z * travel
  offset.y += arc.rise * (smoothstep(t, 0, 0.25) - t) + arc.drop * (t - smoothstep(t, 0.75, 1))
}

// If the direct route crosses a lip, probe both sides of the step.
// Prefer a reachable contour with room for the next footfall.
const directions = Array.from({ length: 12 }, (_, i) => [cos((tau * i) / 12), sin((tau * i) / 12)])
export function swingTo(h, anchor, x, z, limit, length, rest) {
  const height = rest.y
  const t = Math.min(1, limit / Math.max(1e-8, Math.hypot(x, z)))
  const floor = h.height(anchor.x, anchor.z)
  const high = Math.min(height + 0.088 * length, floor + 0.083 * length)
  const low = Math.max(height - 0.096 * length, floor - 0.094 * length)
  let dx = t * x,
    dz = t * z
  const y = h.height(anchor.x + dx, anchor.z + dz)
  const stretch = Math.hypot(rest.x - anchor.x, rest.z - anchor.z) / length
  if (stretch > 0.24) {
    // Beyond a leg's working span, return towards the body. Continuing
    // to skirt the same contour would leave the foot on a retreating bank.
    const gain = Math.min(1, limit / (stretch * length))
    dx = (rest.x - anchor.x) * gain
    dz = (rest.z - anchor.z) * gain
  } else if (y > high || y < low) {
    // A folded leg can pass over a depression. Do not leave it on
    // the far side when the body turns at the brink.
    const drop = 3.2 - 2.72 * smoothstep(stretch, 0.11, 0.2)
    const score = (u, v, bed) =>
      Math.hypot(x - u, z - v) +
      3.2 * Math.max(0, bed - high) +
      drop * Math.max(0, low - bed) +
      0.18 * Math.abs(bed - floor)
    let best = score(dx, dz, y)
    for (const [u, v] of directions) {
      for (let r = limit; r > limit * 0.4; r *= 0.5) {
        const a = u * r,
          b = v * r
        const cost = score(a, b, h.height(anchor.x + a, anchor.z + b))
        if (cost < best) {
          dx = a
          dz = b
          best = cost
        }
      }
    }
  }
  anchor.x += dx
  anchor.z += dz
}

// A flat-topped ridge can hide the entire path to an otherwise valid
// landing. Probe from the body out so we stay on the near side.
function tuck(h, length, point, body) {
  const start = h.height(body.x, body.z) + length * 0.066
  const rise = point.y + length * 0.073 - start
  const dx = point.x - body.x,
    dz = point.z - body.z
  const blocked = (t) => h.height(body.x + dx * t, body.z + dz * t) > start + rise * t
  let lo = 0
  for (let i = 1; i <= 6; i++) {
    let hi = i / 6
    if (!blocked(hi)) {
      lo = hi
      continue
    }
    for (let j = 0; j < 6; j++) {
      const t = (lo + hi) * 0.5
      if (blocked(t)) hi = t
      else lo = t
    }
    point.x = body.x + dx * lo
    point.z = body.z + dz * lo
    return
  }
}

// Prefer shortening a step or moving it along a contour to stretching
// the whole leg up a wall. Only pick a new target while a foot is free.
export function foothold(h, length, point, body) {
  const x = point.x,
    z = point.z
  let error = h.height(x, z) - point.y
  if (Math.abs(error) < length * 0.061) return tuck(h, length, point, body)
  const r = length * 0.045
  for (let i = 0; i < 3; i++) {
    const dx = (h.height(point.x + r, point.z) - h.height(point.x - r, point.z)) / (2 * r)
    const dz = (h.height(point.x, point.z + r) - h.height(point.x, point.z - r)) / (2 * r)
    const distance = clamp(error / (0.48 + dx * dx + dz * dz), -r, r)
    const u = clamp(point.x - distance * dx, x - r * 2.4, x + r * 2.4)
    const v = clamp(point.z - distance * dz, z - r * 2.4, z + r * 2.4)
    const next = h.height(u, v) - point.y
    if (Math.abs(next) >= Math.abs(error)) break
    point.x = u
    point.z = v
    if (Math.abs(next) < length * 0.046) break
    error = next
  }
  tuck(h, length, point, body)
}

// Estimate the support plane across the full width, not only nose to tail.
export function groundAngles(h, p, yaw, length, out) {
  const u = cos(yaw),
    v = sin(yaw)
  const x = p.x,
    z = p.z
  let plane = 0
  const slope = (dx, dz, r) => {
    const a = h.height(x + dx * r, z + dz * r)
    const b = h.height(x - dx * r, z - dz * r)
    plane += (a + b) * 0.25
    return Math.atan2(a - b, 2 * r)
  }
  out[0] = clamp(-slope(v, u, length * 0.17), -0.43, 0.43)
  out[1] = clamp(slope(u, -v, length * 0.24), -0.46, 0.46)
  out[2] = clamp((plane - h.height(x, z)) / length, -0.016, 0.032)
}

// The outer feet can encounter a different slope from the centre of
// the body. Fit a small correction to the stance plane before the legs
// absorb the remaining height error. Clip isolated cliffs in the fit.
export function supportPlane(h, a, feet, out) {
  const { p, yaw, length } = a
  const u = cos(yaw),
    v = sin(yaw)
  let xx = 0,
    zz = 0,
    xy = 0,
    zy = 0,
    sum = 0,
    peak = 0
  for (const {
    rest: { x, y, z },
  } of feet) {
    const floor = h.height(p.x + length * (u * x + v * z), p.z + length * (u * z - v * x))
    const error = clamp((floor - p.y) / length - y - out[2] - x * out[1] + z * out[0], -0.18, 0.18)
    peak = Math.max(peak, Math.abs(error))
    xx += x * x
    zz += z * z
    xy += x * error
    zy += z * error
    sum += error
  }
  const amount = smoothstep(peak, 0.04, 0.12)
  out[0] = clamp(out[0] - (amount * zy) / (zz + feet.length * 0.022), -0.46, 0.46)
  out[1] = clamp(out[1] + (amount * xy) / (xx + feet.length * 0.024), -0.5, 0.5)
  out[2] = clamp(out[2] + (0.52 * amount * sum) / feet.length, -0.019, 0.052)
}
