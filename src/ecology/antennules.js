import { vec, cos, sin } from '../geometry.js'
import { disturb } from './wakes.js'

const left = vec(),
  right = vec(),
  signal = vec(),
  reference = vec()

// A copepod detects local deformation, not simply the speed of the
// current. A uniform drift gives both antennules the same stimulus.
export function senseShear(w, a) {
  if (a.alarm > 0 || a.panic > 0 || a.endurance < 0.18 || !w.wakes.length) return false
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
