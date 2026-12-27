import { CatmullRomCurve3, DataTexture, FloatType, RGBAFormat, Quaternion } from 'three'
import { vec, cos, sin, tau } from '../geometry.js'

// Open overhand path. A point on the fish is addressed by distance from
// the head. The free tail threads into the loop first. The loop slides
// forward under tension before the tail releases in reverse order.
export function knotPath() {
  const start = 0.96
  const half = [
    vec(0.874, 0, 0),
    vec(0.706, 0.039, -0.037),
    vec(0.541, 0.17, -0.146),
    vec(0.456, 0.431, -0.204),
  ]
  for (let i = 0; i < 59; i++) {
    const t = start + ((tau - 2 * start) * i) / 58
    half.push(
      vec(0.164 * (sin(t) + 2 * sin(2 * t)), 0.166 * (cos(t) - 2 * cos(2 * t) + 3.18), -0.201 * sin(3 * t))
    )
  }
  half.push(
    vec(-0.456, 0.431, 0.204),
    vec(-0.541, 0.17, 0.146),
    vec(-0.706, 0.039, 0.037),
    vec(-0.874, 0, 0),
    vec(-1.293, 0, 0)
  )
  for (const p of half) p.multiply(vec(1.29, 1.23, 1.24))
  const curve = new CatmullRomCurve3(half)
  curve.arcLengthDivisions = 1024
  return curve
}

let cached
export function knotMap() {
  if (cached) return cached
  const curve = knotPath()
  const n = 211,
    points = curve.getSpacedPoints(n - 1)
  const pixels = new Float32Array(n * 4 * 3)
  const up = vec(0, 1, 0),
    step = vec(),
    prev = vec(-1, 0, 0),
    q = new Quaternion()
  const length = curve.getLength()
  for (let i = 0; i < n; i++) {
    step.subVectors(points[Math.max(i - 1, 0)], points[Math.min(n - 1, i + 1)]).normalize()
    if (i === 0) step.set(1, 0, 0)
    if (i > 0) up.applyQuaternion(q.setFromUnitVectors(prev, step))
    const p = points[i].clone().sub(points[0])
    p.toArray(pixels, i * 4)
    pixels[i * 4 + 3] = length
    step.toArray(pixels, (n + i) * 4)
    up.toArray(pixels, (n * 2 + i) * 4)
    prev.copy(step)
  }
  cached = new DataTexture(pixels, n, 3, RGBAFormat, FloatType)
  cached.needsUpdate = true
  return cached
}

export function knotProgress(time) {
  // Measured from the instant the animal secures a piece of tissue.
  const t = Math.min(1, Math.max(0, Math.min(time / 2.071, (4.91 - time) / 1.66)))
  return t * t * (3 - 2 * t)
}
