import { vec, cos, sin } from '../geometry.js'
import { disturb } from './wakes.js'

const left = vec(),
  right = vec(),
  signal = vec(),
  reference = vec(),
  relative = vec(),
  current = vec()

// Deformation ahead of a moving head. A sphere-like nose gives a
// centerline strain proportional to speed times radius³ / distance⁴.
// Combining several gradients here would imply spurious cancellation,
// so follow the locally strongest one. All lengths are in scene units.
export function bowWave(w, a) {
  let source = null,
    maximum = 0.037 + 0.021 * a.instinct
  w.habitat.flow(a.p, current, a)
  for (const b of w.animals) {
    if (b === a || b.respawn > 0 || b.length < 1.65 * a.length || b.anchored || b.profile.passive) continue
    relative.subVectors(a.p, b.mouth)
    const range = relative.length()
    if (range > 2.4 || range < 0.001) continue
    relative.multiplyScalar(1 / range)
    const head = relative.dot(b.axis)
    if (head < 0.15) continue
    const speed = relative.dot(b.vel) - relative.dot(current)
    if (speed < 0.024) continue
    const r = Math.max(b.radius * 0.91, b.length * 0.078)
    const strain = (3 * speed * head * r ** 3) / (r + range) ** 4
    if (strain > maximum && !w.habitat.occluded(a.p, b.mouth)) {
      maximum = strain
      source = b
    }
  }
  if (!source) return false
  a.alarmDirection.subVectors(a.p, source.mouth).normalize()
  a.dodge = w.rng() > 0.5 ? 1 : -1
  a.startled = w.time
  a.panic = 0.408
  a.alarm = 1.02
  w.emit('jump', a, source, { p: a.p, origin: 'bow' })
  return true
}

// A copepod detects local deformation, not simply the speed of the
// current. A uniform drift gives both antennules the same stimulus.
export function senseShear(w, a) {
  if (a.alarm > 0 || a.panic > 0 || a.endurance < 0.18) return false
  if (w.isLive && bowWave(w, a)) return true
  if (!w.wakes.length) return false
  const reach = 0.218 * a.length
  const dx = reach * sin(a.yaw)
  const dz = reach * cos(a.yaw)
  left.set(a.p.x - dx, a.p.y, a.p.z - dz)
  right.set(a.p.x + dx, a.p.y, a.p.z + dz)
  disturb(w.wakes, w.time, left, signal.setScalar(0), a)
  disturb(w.wakes, w.time, right, reference.setScalar(0), a)
  if (signal.distanceToSquared(reference) < 0.0018) return false
  const side = signal.lengthSq() > reference.lengthSq() ? 1 : -1
  a.alarmDirection.set(side * dx, 0.077 * a.length, side * dz).normalize()
  a.panic = 0.412
  a.alarm = 1.167
  a.dodge = side
  a.startled = w.time
  w.emit('jump', a, null, { p: a.p })
  return true
}
