import { vec, sin, cos } from '../geometry.js'
import { clamp, smoothstep } from './habitat.js'
import { segments } from './ribbons.js'

const center = vec(),
  gap = vec()
function amongArms(out, jelly, i) {
  out.setScalar(0)
  const j = Math.floor(i),
    f = i - j
  for (const part of jelly.arms) {
    out.addScaledVector(part.current[j], 1 - f)
    if (f) out.addScaledVector(part.current[j + 1], f)
  }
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
  const visit = hide ? 1 : 1 - smoothstep(sin(phase), -0.31, 0.094)
  const side = a.slot % 2 ? 1 : -1
  // Stay abaft the rim as the bell turns. Follow a continuous point
  // between moving segments, passing around the bell on the way in.
  const lateral = side * (0.67 + 0.58 * 4 * visit * (1 - visit)) + 0.32 * sin(phase * 1.97)
  p.copy(h.bell).addScaledVector(h.axis, -0.19 * h.length)
  p.y += h.radius + a.radius + 0.317
  p.x += sin(h.yaw) * lateral
  p.z += cos(h.yaw) * lateral
  if (visit > 0) p.lerp(amongArms(gap, h, 11 + 3 * side + 2 * sin(0.716 * phase)), visit)
  if (visit >= 0.5) {
    a.mode = a.hiddenAmongArms ? '구완 사이에 은신' : hide ? '해파리로 피신' : '구완 사이로 접근'
  } else {
    a.mode = '해파리 갓 따라가기'
  }
  p.addScaledVector(h.vel, 0.209)
  const d = a.p.distanceTo(p)
  a.action = hide && !a.hiddenAmongArms ? 'flee' : 'attend'
  return a.profile.burst * clamp(0.607 * d + 0.043, 0.05, hide ? 0.917 : 0.31)
}

// A juvenile has to approach a vacant spot, not just swim within sight
// of a cucumber. The point is behind the feeding ring and between feet.
const underside = vec(),
  landing = vec(),
  step = vec()
export function ridingPoint(out, h) {
  out.copy(h.p).addScaledVector(h.axis, -0.162 * h.length)
  out.y -= 0.164 * h.length
  return out
}
function leave(a) {
  if (a.riding) {
    a.action = 'cruise'
    a.mode = '바닥 탐색'
  }
  a.dismount = 0
  a.riding = false
  if (a.carrier?.passenger === a) a.carrier.passenger = null
  a.carrier = null
}

// Leave enough space for the next few steps before folding the legs.
function roomBelow(habitat, point, host, margin) {
  for (const t of [0, 0.16, 0.32]) {
    const x = point.x + t * host.vel.x
    const z = point.z + t * host.vel.z
    if (habitat.height(x, z) + margin > point.y) return false
  }
  return true
}

function beside(w, a, side) {
  const host = a.carrier
  const r = side * (host.radius + a.length * 0.51)
  ridingPoint(landing, host)
  landing.x -= host.axis.z * r
  landing.z += host.axis.x * r
  landing.y = w.habitat.height(landing.x, landing.z) + a.length * a.profile.clearance + 0.025
}
function dismount(w, a) {
  let best = Infinity
  for (const side of [-1, 1]) {
    beside(w, a, side)
    const blocked = !w.contacts.canLand(a, landing) || w.habitat.occluded(a.p, landing)
    const cost = a.p.distanceTo(landing) + (blocked ? 2 : 0) + Math.abs(a.p.y - landing.y)
    if (cost < best) {
      best = cost
      a.dismount = side
    }
  }
  a.mode = '관족 사이에서 내려오기'
  a.retryRide = w.time + 2.68
}

export function seekRide(w, a) {
  if (a.respawn > 0 || a.entering > 0 || a.carrier?.respawn > 0) {
    leave(a)
    return
  }
  if (w.player === a) {
    // A reservation made in the same tick can still be cancelled.
    // Once attached, keep the carrier until the feet clear its body.
    if (!a.riding || a.boarded === w.time) leave(a)
    else if (!a.dismount) dismount(w, a)
    return
  }
  if (a.riding) {
    if (a.dismount) return
    const hungry = a.satiety < 0.33 || w.time > a.boarded + 17 + 11 * a.instinct
    if (hungry && !a.panic && w.field.select(a, false)) {
      a.forageUntil = w.time + 9.3
      if (a.boarded === w.time) leave(a)
      else dismount(w, a)
    }
    return
  }
  if (a.retryRide > w.time || (a.forageUntil > w.time && !a.panic) || a.feeding > 0) return
  let best = 3.49 ** 2,
    host
  for (const h of w.animals) {
    if (h.id !== 'seapig' || h.respawn > 0 || h.passenger || h.length < 2.67 * a.length) continue
    const d = a.p.distanceToSquared(ridingPoint(underside, h))
    if (d >= best || w.habitat.occluded(a.p, underside)) continue
    if (!roomBelow(w.habitat, underside, h, a.radius + 0.021)) continue
    best = d
    host = h
  }
  a.carrier = host
  if (!host || best > (0.074 * host.length) ** 2) return
  a.riding = true
  a.boarded = w.time
  a.food = null
  a.mode = '바다돼지에 매달림'
  a.action = 'ride'
  host.passenger = a
  w.emit('ride', a, host)
}

export function approachCarrier(a) {
  ridingPoint(a.goal, a.carrier).addScaledVector(a.carrier.vel, 0.193)
  a.action = 'attend'
  a.mode = a.panic > 0 ? '바다돼지로 피신' : '관족 사이로 접근'
  return a.profile.burst * clamp(0.379 + 1.436 * a.goal.distanceTo(a.p), 0.526, 0.985)
}

export function carry(w, a, dt) {
  const host = a.carrier
  if (!host || host.respawn > 0 || a.respawn > 0) {
    leave(a)
    return
  }
  ridingPoint(underside, host)
  if (!a.dismount && (a === w.player || !roomBelow(w.habitat, underside, host, a.radius + 0.008)))
    dismount(w, a)
  if (a.dismount) {
    beside(w, a, a.dismount)
    step.subVectors(landing, a.p).clampLength(0, a.profile.burst * dt)
    a.p.add(step)
    const bed = w.habitat.height(a.p.x, a.p.z)
    a.p.y = Math.max(bed + a.radius, a.p.y)
    w.contacts.terrain(w.habitat, a)
    a.vel.subVectors(a.p, a.lastPosition).multiplyScalar(1 / dt)
    a.yawRate *= Math.exp(-dt * 7)
    a.heartbeat += dt * 5
    // Even on an empty patch of sand the juvenile needs to unfold its
    // legs first. Restore its own collision hull only after it can stand.
    if (a.grip < 0.2 && w.contacts.canLand(a, a.p) && a.p.y >= bed + a.radius) {
      leave(a)
      w.contacts.begin(a)
    } else if (w.time >= a.retryRide - 1.6) dismount(w, a)
    return
  }
  step.subVectors(underside, a.p).multiplyScalar(1 - Math.exp(-dt * 23))
  a.p.add(step.clampLength(0, a.profile.burst * dt * 1.8))
  a.vel.copy(host.vel)
  const delta = host.yaw - a.yaw
  a.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 5))
  a.pitch = host.pitch
  a.bank = host.bank
  a.yawRate = host.yawRate
  a.heartbeat += 0.291 * dt
  a.mode = '바다돼지에 매달림'
}
