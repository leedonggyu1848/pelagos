import { vec, cos, sin, PI, tau } from '../geometry.js'
import { clamp, smoothstep } from '../ecology/habitat.js'
import { activities } from './activities.js'

export function restThreshold(w, a) {
  const l = a.life,
    { nocturnal } = a.profile.life
  const quiet =
    w.zone.depth >= 1000
      ? 0.5 + 0.32 * cos(tau * (w.habitat.dayPhase + l.traits.phase))
      : nocturnal
        ? w.habitat.sun
        : 1 - w.habitat.sun
  return 0.84 - 0.32 * quiet + 0.067 * l.traits.bold
}

export function fatigue(w, a, dt) {
  const { life: l } = a
  if (!a.profile.life.rest) return
  const sleeping = a.routine?.kind === 'sleep' || a.routine?.kind === 'rest'
  const effort = Math.min(1, a.vel.length() / a.profile.burst)
  const rate = sleeping ? -0.093 : (0.0052 + 0.012 * effort * effort + (a.panic ? 0.018 : 0)) * l.traits.tempo
  l.fatigue = clamp(l.fatigue + dt * rate, 0, 1)
}
function restingPlace(w, a) {
  if (!a.low || w.habitat.pelagic) return null
  let best = 0.86 + 1.3 * a.length,
    point
  for (const r of w.habitat.nearRocks(a.p.x, a.p.z, best + a.radius)) {
    const dx = a.p.x - r.x,
      dz = a.p.z - r.z
    const d = Math.hypot(dx, dz)
    const distance = d - r.r - a.radius
    if (distance < 0.04 || distance >= best || d < 0.01) continue
    const factor = (r.r + a.radius + 0.12) / d
    const x = r.x + dx * factor,
      z = r.z + dz * factor
    const y = w.habitat.height(x, z) + a.profile.clearance * a.length + 0.025
    if (Math.abs(y - a.p.y) > a.length * 0.29) continue
    const spot = vec(x, y, z)
    if (w.habitat.occluded(a.p, spot)) continue
    best = distance
    point = spot
  }
  return point
}
export function beginCare(w, a, kind, begin, forced = false) {
  const {
    life: l,
    profile: { life: p },
  } = a
  if (kind === 'sleep' || kind === 'rest') {
    if (!forced && p.rest === 'bed') {
      const spot = restingPlace(w, a)
      if (spot && spot.distanceToSquared(a.p) > 0.13) {
        begin(w, a, 'den', 4, { spot, then: kind })
        return
      }
    }
    const duration = (kind === 'sleep' ? 6.4 + 4.8 * l.random() : 3.6 + 2.8 * l.random()) / l.traits.tempo
    begin(w, a, kind, duration, { spot: a.p.clone(), forced })
    l.sleepAfter = w.time + duration + 24 + 22 * l.random()
    w.emit(kind, a, null, { kind: p.rest, p: a.p })
    return
  }
  if (kind === 'molt') {
    begin(w, a, kind, 4.6 / l.traits.tempo)
    l.moltAfter = w.time + 128 + 96 * l.random()
    return
  }
  if (kind === 'rub' || kind === 'groom') {
    begin(w, a, kind, (3.1 + 1.6 * l.random()) / l.traits.tempo, { side: l.random() < 0.5 ? -1 : 1 })
    l.groomAfter = w.time + 34 + 54 * l.random()
    w.emit(kind, a, null, { kind: p.groom, p: a.p })
  }
}
export function chooseCare(w, a, begin) {
  const {
    life: l,
    profile: { life: p },
  } = a
  if (a.satiety < 0.19 || a.alarm > 0.15 || (a.food?.origin === 'offer' && !a.food.gone)) return
  if (p.molt && w.time >= l.moltAfter && a.satiety > 0.37) return beginCare(w, a, 'molt', begin)
  if (p.rest && l.sleepAfter <= w.time && l.fatigue >= restThreshold(w, a))
    return beginCare(w, a, p.sleep ? 'sleep' : 'rest', begin)
  if (p.groom && w.time >= l.groomAfter && a.satiety > 0.29) {
    const nearBed = a.low || a.p.y - w.habitat.height(a.p.x, a.p.z) < 0.39 * a.length
    if (p.groom !== 'rub' || nearBed) beginCare(w, a, p.groom === 'rub' ? 'rub' : 'groom', begin)
  }
}
export function updateCare(w, a, job, t, dt, begin) {
  const kind = job?.kind
  if (kind === 'den' && (t > 0.93 || a.p.distanceToSquared(job.spot) < 0.11)) {
    beginCare(w, a, job.then, begin, true)
  }
  const resting = kind === 'rest' || kind === 'sleep'
  if (resting && !job.forced && t > 0.34 && (a.life.fatigue < 0.045 || a.satiety < 0.13)) job.span = 0
  const sleep = resting ? (kind === 'sleep' ? 1 : 0.78) * (1 - smoothstep(t, 0.82, 1)) : 0
  a.still += (sleep - a.still) * (1 - Math.exp(-dt * (resting ? 3.9 : 11)))
  const clean = kind === 'groom' || kind === 'rub'
  a.preen = clean
    ? job.side * sin(PI * t) * sin(t * tau * (kind === 'rub' ? 2 : 3.5))
    : a.preen * Math.exp(-dt * 14)
  if (kind === 'molt') {
    a.strain = sin(PI * smoothstep(t, 0.01, 0.52)) ** 2 * (0.67 + 0.32 * sin(t * tau * 5))
    if (t >= 0.48 && !job.shed) {
      job.shed = true
      w.emit('molt', a, null, {
        p: a.p,
        jet: a.axis.clone(),
        drift: w.habitat.flow(a.p, vec(), a),
        husk: { yaw: a.yaw, pitch: a.pitch, bank: a.bank, length: a.length, low: a.low },
      })
    }
  }
}
export function careMotion(w, a, job) {
  const { kind } = job
  const t = clamp((w.time - job.start) / job.span, 0, 1)
  const cruise = a.profile.cruise
  a.action = 'rest'
  if (kind === 'den') {
    a.goal.copy(job.spot)
    a.mode = '바위 옆 쉼터로 이동'
    a.action = 'seek'
    return cruise * 0.84
  }
  a.mode = activities[kind].mode
  a.goal.copy(a.p).add(a.axis)
  if (kind === 'egest') return cruise * (a.low ? 0.055 : 0.28)
  if (kind === 'molt') {
    if (!job.shed) return cruise * 0.09
    a.mode = '허물에서 빠져나오기'
    a.action = 'emerge'
    return Math.min(a.profile.burst, cruise * (0.42 + 1.16 * (1 - smoothstep(t, 0.53, 0.85))))
  }
  if (kind === 'rub' || kind === 'groom') {
    const across = kind === 'rub' ? 0.85 : 0.28
    a.goal.x -= a.axis.z * across * a.preen
    a.goal.z += a.axis.x * across * a.preen
    if (kind === 'rub' && !a.low) a.goal.y = w.habitat.height(a.goal.x, a.goal.z) + a.radius
    return cruise * (kind === 'rub' ? 0.42 : 0.11)
  }
  const posture = a.profile.life.rest
  if (posture === 'glide') {
    a.mode = kind === 'sleep' ? '천천히 헤엄치며 수면' : '속도를 낮춰 휴식'
    a.goal.y += 0.07 * sin(w.time * 0.67 + a.phase)
    return cruise * (0.16 + 0.24 * (1 - a.still))
  }
  if (posture === 'bed') {
    a.mode = kind === 'sleep' ? '바닥에 기대 수면' : '바닥에 몸을 낮춰 휴식'
    return cruise * 0.012
  }
  a.goal.lerp(job.spot, 0.69)
  a.goal.y -= 0.11 * sin(PI * t)
  return cruise * 0.064
}
