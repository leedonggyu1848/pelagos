import { cos, sin, vec } from '../geometry.js'
import { clamp, lerp } from './habitat.js'
import { updateMouth } from './encounters.js'

// Keep the attachment point fixed. Water moves the exposed crown, and
// a fast passing animal can cause rapid closure and slower reopening.
const delta = vec()
export function withdraw(w, a, cause = null) {
  if (!a.anchored || a.respawn > 0) return false
  if (a.hold <= 0 && a.grip < 0.35) {
    // Remember the side of first approach in the calyx's frame. A fish
    // crossing overhead must not reverse an already closing fan.
    if (a.strategy === 'fan') {
      if (cause) delta.subVectors(cause.p, a.mouth).setY(0).normalize()
      else delta.setScalar(0)
      a.fanX = delta.x * cos(a.yaw) - delta.z * sin(a.yaw)
      a.fanZ = delta.x * sin(a.yaw) + delta.z * cos(a.yaw)
    }
    w.emit('retract', a, cause, { p: a.mouth })
    a.danger = cause
  }
  a.hold = Math.max(a.hold, 1.42 + 0.59 * a.instinct)
  return true
}
export function senseDisturbance(w, a, neighbors) {
  for (const b of neighbors) {
    if (b.anchored || b.respawn > 0 || b.entering > 0.6) continue
    // The pressure front reaches a shell long before the centre of
    // the approaching disc. Check the leading jaw on a targeted approach.
    const leading = b.hunting === a || (w.player === b && b.strategy === 'crush')
    const source = leading ? b.mouth : b.p
    delta.subVectors(a.mouth, source)
    const d = delta.length()
    const near = b.radius + (leading ? 0.61 : 0.296) * a.length
    const closing = delta.dot(b.vel) / Math.max(0.01, d)
    const speed = b.vel.length()
    if (d > near + 0.31 * speed || (closing < 0.09 && d > near * 0.87)) continue
    if (speed < 0.12 && d > near * 0.69) continue
    if (w.habitat.occluded(source, a.mouth)) continue
    withdraw(w, a, b)
    break
  }
}
export function sway(w, a, dt) {
  const current = w.habitat.flow(a.mouth, a.stream, a)
  const speed = current.length()
  const compliance = a.profile.flex
  const angle = a.yaw
  const fade = 1 - Math.exp(-dt * 3.4)
  const lean = compliance * (1 - a.grip * 0.46)
  a.leanX = lerp(
    a.leanX,
    clamp((current.x * cos(angle) - current.z * sin(angle)) * lean, -0.184, 0.184),
    fade
  )
  a.leanZ = lerp(
    a.leanZ,
    clamp((current.x * sin(angle) + current.z * cos(angle)) * lean, -0.184, 0.184),
    fade
  )
  a.heartbeat += dt * (0.734 + 0.45 * a.instinct + speed * 3.58)
  a.hold = Math.max(0, a.hold - dt)
  const t = a.hold > 0 ? 1 : 0
  // A Pompeii worm periodically ventilates its tube. Only the exposed
  // part of a cycle is available for the oral tentacles to gather bacteria.
  const pulse = a.strategy === 'chimney' ? 0.438 * (0.5 + 0.5 * cos(a.heartbeat * 1.47 + a.phase)) ** 1.43 : 0
  a.grip = lerp(a.grip, t || pulse, 1 - Math.exp(-dt * (t ? 9.8 : 1.22)))
  if (a.grip < 0.15) a.danger = null
  a.mode = t ? '몸 움츠리기' : a.grip > 0.15 ? '다시 펼치기' : a.feeding > 0 ? '여과 섭식' : '먹이 거르기'
  if (a.strategy === 'chimney' && !t)
    a.mode = a.grip > 0.15 ? '관 속 환기' : a.feeding ? '입 촉수로 세균 모으기' : '입 촉수 펼치기'
  if (a.strategy === 'valve') a.mode = t ? '껍데기 닫기' : a.grip > 0.15 ? '껍데기 열기' : a.mode
  a.action = t ? 'retract' : 'wait'
  updateMouth(a, w.time)
}
