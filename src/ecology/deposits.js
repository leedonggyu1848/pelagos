import { vec, sin, cos } from '../geometry.js'
import { clamp } from './habitat.js'

// Small suspended aggregates lose lift and settle much faster than the
// ambient tide changes. A passing disc or foot can lift the *same*
// particle again. Neither the food value nor its expiry time is reset.
export function liftDeposit(f, speed) {
  if (!f.settled || f.gone || f.kind !== 'snow') return false
  f.settled = false
  f.lift = speed
  return true
}

function markSource(f, a, w) {
  f.stirrer = a
  f.stirredBy = a.generation
  f.stirredAt = w.time
}
export function stirBed(field, dt, limit) {
  const w = field.world
  const { habitat } = w
  for (const a of w.animals) {
    const strength = a.profile.stir
    if (!strength || a.respawn > 0 || a.entering > 0.31) continue
    const speed = a.vel.length()
    if (speed < 0.066) continue
    const level = habitat.height(a.p.x, a.p.z)
    const reach = 0.31 * a.length
    const near = clamp(1 - (a.p.y - level - a.radius) / reach, 0, 1)
    if (!near) continue
    const work = strength * near * Math.min(1.45, speed)
    a.siltTravel = (a.siltTravel || 0) + work * dt
    if (a.siltTravel < 0.32) continue
    a.siltTravel -= 0.32
    const radius = reach + 0.155
    for (const f of field.food) {
      if (!f.settled || f.gone || f.kind !== 'snow') continue
      const d2 = f.p.distanceToSquared(a.p)
      if (d2 > radius * radius) continue
      if (w.isLive) markSource(f, a, w)
      liftDeposit(f, 0.619 + work * 0.839 * (1 - d2 / (radius * radius)))
    }
    // Fresh fragments come from the unrepresented fine bed sediment.
    // Never displace an offered meal or a piece of a carcass for a floc.
    if (field.food.length >= limit * 0.84) continue
    const phase = a.heartbeat + a.phase
    const wing = reach * (sin(phase) > 0 ? 0.937 : -0.937)
    const back = -0.136 * a.length
    const x = a.p.x + back * cos(a.yaw) + wing * sin(a.yaw)
    const z = a.p.z - back * sin(a.yaw) + wing * cos(a.yaw)
    const y = habitat.height(x, z)
    if (Math.abs(y - level) > 0.271) continue
    const p = vec(x, y + 0.096, z)
    const f = field.add(p, 'snow', 'ambient')
    if (w.isLive) markSource(f, a, w)
    f.settled = true
    f.sink *= 0.54
    f.size *= 0.729
    f.nutrition *= 0.423
    f.life *= 0.527
    liftDeposit(f, 0.538 + 0.433 * work)
  }
}
