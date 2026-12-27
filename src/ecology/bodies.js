import { clamp } from './habitat.js'

// Closest points on the two trunk capsules, with a shorter axis for broad
// animals. Supply the same normal buffer to the contact solver for its impulse.
export function trunkOverlap(a, b, normal) {
  const axisA = a.axis,
    axisB = b.axis
  normal.subVectors(a.p, b.p)
  const parallel = axisA.dot(axisB),
    det = 1 - parallel * parallel
  const d = axisA.dot(normal),
    e = axisB.dot(normal)
  const la = a.length * Math.max(0, 0.395 - a.profile.radius)
  const lb = b.length * Math.max(0, 0.395 - b.profile.radius)
  let sa = det > 0.00001 ? clamp((e * parallel - d) / det, -la, la) : 0
  const sb = clamp(e + sa * parallel, -lb, lb)
  sa = clamp(sb * parallel - d, -la, la)
  normal.addScaledVector(axisA, sa).addScaledVector(axisB, -sb)
  const dist = normal.length()
  const min = (a.radius + b.radius) * 0.94 + 0.011

  return min - dist
}
