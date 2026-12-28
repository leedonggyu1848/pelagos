import { clamp, smoothstep } from '../ecology/habitat.js'
import { vec } from '../geometry.js'

// Anticipation and recovery are continuous motor controls, independent of
// successful contact. The pursuit id survives any number of steering changes.
const gap = vec()
export function prepareLunge(w, a, dt) {
  const b = a.hunting
  const eligible = b && !a.unseen && !a.panic && !a.warning && !a.strike && !a.feeding && !a.release
  let ready = 0
  if (eligible && a.strikeDelay < 0.28) {
    gap.subVectors(b.p, a.mouth)
    const distance = gap.length()
    const aim = a.profile.feeding.path.below ? -gap.y : a.axis.dot(gap)
    const facing = smoothstep(aim / Math.max(distance, 0.01), -0.27, 0.68)
    const close = 1 - smoothstep(distance, 0.43, 0.73 + a.length * 0.24)
    const near = 1 - smoothstep(distance, 0.77 + a.length * 0.29, 1.97 + 0.53 * a.length)
    ready = Math.max(close, near * facing)
  }
  const { setTime } = a.profile.feeding
  const rate = ready > a.windup ? 2 / setTime : a.strike ? 23 : 10
  a.windup += (ready - a.windup) * (1 - Math.exp(-rate * dt))
  if (!ready && a.windup < 0.001) a.windup = 0
  if (a.retry && (w.time >= a.retry.until || !b || a.unseen || a.strike)) a.retry = null
}

export function afterMiss(w, a) {
  if (!a.hunting || a.unseen || a.feeding || a.panic || a.hunting.respawn > 0) return
  if (!w.isLive && !w.lab) return
  const b = a.hunting
  const delta = gap.subVectors(b.p, a.mouth)
  const range = delta.length()
  const flank = delta.z * a.axis.x - delta.x * a.axis.z
  const behind = delta.dot(a.axis) < 0
  const side = Math.abs(flank) > 0.12 ? Math.sign(flank) : a.instinct > 0.5 ? -1 : 1
  const wait = a.strategy === 'lure' || a.strategy === 'ambush' || a.strategy === 'stilts'
  const exhausted = a.attempt > 1 || a.endurance < 0.26 || a.attackTime > 4.6 || a.strategy === 'stilts'
  const kind = exhausted ? 'end' : wait ? 'wait' : behind ? 'arc' : range > 1.2 ? 'lead' : 'brake'
  const span = wait ? 0.58 : behind ? 0.62 : 0.38
  a.retry = { kind, side, until: w.time + span, span }
  a.strikeDelay = Math.max(a.strikeDelay, span)
  w.emit('miss', a, b, { kind, pursuit: a.pursuitId })
}

export function approachSpeed(w, a, speed) {
  if ((!w.isLive && !w.lab) || a.strike || a.unseen) return speed
  if (!a.retry) {
    if (a.windup > 0.45 && a.strikeDelay <= 0) a.mode = '돌진 자세 잡기'
    return speed * (1 - a.profile.feeding.brake * a.windup * a.windup)
  }
  const { kind, side, until, span } = a.retry
  const strength = smoothstep(until - w.time, 0, span)
  const target = a.hunting
  a.action = 'retry'
  a.goal.copy(target.p)
  if (kind === 'lead') {
    a.mode = '도주 방향 앞지르기'
    a.goal.addScaledVector(target.vel, 0.28 + 0.43 * strength)
    return speed * 1.07
  }
  if (kind === 'arc') {
    a.mode = '원을 그리며 재접근'
    const width = a.length * 0.61 * strength * side
    a.goal.x -= a.axis.z * width
    a.goal.z += a.axis.x * width
    return speed * (1 - 0.39 * strength)
  }
  a.mode = kind === 'end' ? '추격 멈추기' : kind === 'wait' ? '다시 매복' : '속도를 줄여 재조준'
  return speed * (1 - (kind === 'wait' ? 0.93 : 0.75) * strength)
}

// A fast transverse kick can free a glancing catch. Require a real
// contact and a path out of the grip. No random roll or nutrition credit.
export function slipsFree(w, a, b, reach) {
  if ((!w.isLive && !w.lab) || w.experiment || a === w.player || b.anchored || !b.panic || b.endurance < 0.42)
    return false
  if (!['jaw', 'graspers', 'tentacles'].includes(a.profile.feeding.capture)) return false
  gap.subVectors(b.p, a.mouth)
  const distance = gap.length()
  if (distance < 0.69 * reach || Math.abs(gap.dot(a.axis)) > distance * 0.74) return false
  const departure = b.vel.dot(gap) / distance
  return departure > b.profile.burst * (0.45 + 0.18 * a.instinct)
}
