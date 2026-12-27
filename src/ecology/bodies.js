import { clamp } from './habitat.js'

// Sample the same shortened body segment used for animal contacts.
// Lift the centre enough to clear the high end of a ledge even when
// only the nose or the tail is over it. Avoid samples in open water.
export function clearanceFloor(habitat, a) {
  const { p, axis, radius } = a
  const arm = a.length * Math.max(0, 0.395 - a.profile.radius)
  const limit = Math.max(-3.84, habitat.maxRelief + radius + 0.054 + arm * Math.abs(axis.y))
  if (habitat.pelagic || p.y > limit) return limit
  const dx = arm * axis.x,
    dy = arm * axis.y,
    dz = arm * axis.z
  let bed = habitat.height(p.x, p.z)
  if (arm > 0.08) {
    bed = Math.max(bed, habitat.height(p.x + dx, p.z + dz) - dy, habitat.height(p.x - dx, p.z - dz) + dy)
  }
  if (arm > 0.57) {
    bed = Math.max(
      bed,
      habitat.height(p.x + dx * 0.5, p.z + dz * 0.5) - dy * 0.5,
      habitat.height(p.x - dx * 0.5, p.z - dz * 0.5) + dy * 0.5
    )
  }
  return Math.max(-3.84, bed + radius + 0.054)
}

// Closest points on the two trunk capsules, with a shorter axis for broad
// animals. Supply the same normal buffer to the contact solver for its impulse.
export function trunkOverlap(a, b, normal) {
  const axisA = a.axis,
    axisB = b.axis
  // Flexible oral arms are permeable. Only the bell displaces a swimmer.
  normal.subVectors(a.bell || a.p, b.bell || b.p)
  const parallel = axisA.dot(axisB),
    det = 1 - parallel * parallel
  const d = axisA.dot(normal),
    e = axisB.dot(normal)
  const la = a.bell ? 0 : a.length * Math.max(0, 0.395 - a.profile.radius)
  const lb = b.bell ? 0 : b.length * Math.max(0, 0.395 - b.profile.radius)
  let sa = det > 0.00001 ? clamp((e * parallel - d) / det, -la, la) : 0
  const sb = clamp(e + sa * parallel, -lb, lb)
  sa = clamp(sb * parallel - d, -la, la)
  normal.addScaledVector(axisA, sa).addScaledVector(axisB, -sb)
  const dist = normal.length()
  const min = (a.radius + b.radius) * 0.94 + 0.011

  return min - dist
}
