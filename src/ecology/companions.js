import { vec, sin } from '../geometry.js'
import { clamp } from './habitat.js'
import { segments } from './ribbons.js'

const center = vec()
function amongArms(out, jelly, i) {
  out.setScalar(0)
  for (const part of jelly.arms) out.add(part.current[i])
  return out.multiplyScalar(1 / jelly.arms.length)
}

// Brotulas have been observed both over the bell and between the arms.
// The benefits of such cover and the switching interval are model choices.
export function attend(w, a) {
  let host = a.host
  if (!host || host.respawn > 0) {
    host = null
    let best = Infinity
    for (const b of w.animals) {
      if (!b.arms || b.respawn > 0) continue
      const d = a.p.distanceToSquared(b.p)
      if (d < best) {
        host = b
        best = d
      }
    }
    a.host = host
  }
  const previously = a.hiddenAmongArms
  a.hiddenAmongArms = false
  if (!host) return
  // Test the real gap as the four arms trail behind the moving bell.
  const r = host.length * 0.084
  for (let j = 4; j <= segments - 2; j++) {
    if (amongArms(center, host, j).distanceToSquared(a.p) > r * r) continue
    a.hiddenAmongArms = true
    if (!previously) w.emit('shelter', a, host)
    break
  }
}

export function companionMotion(w, a) {
  const h = a.host
  const phase = a.phase + 0.268 * w.time
  const p = a.goal
  const hide = a.panic > 0 || w.time < a.cautiousUntil
  const visit = hide || sin(phase) < -0.108
  const side = a.slot % 2 ? 1 : -1
  if (visit) {
    const i = Math.round(11 + 3 * side + 2 * sin(0.716 * phase))
    amongArms(p, h, i)
    a.mode = a.hiddenAmongArms ? '구완 사이에 은신' : hide ? '해파리로 피신' : '구완 사이로 접근'
  } else {
    p.copy(h.bell)
    p.y += h.radius + a.radius + 0.317
    p.x -= 0.19 * h.length
    p.z += 0.67 * side + 0.32 * sin(phase * 1.97)
    a.mode = '해파리 갓 따라가기'
  }
  p.addScaledVector(h.vel, 0.209)
  const d = a.p.distanceTo(p)
  a.action = hide && !a.hiddenAmongArms ? 'flee' : 'attend'
  return a.profile.burst * clamp(0.607 * d + 0.043, 0.05, hide ? 0.917 : 0.31)
}
