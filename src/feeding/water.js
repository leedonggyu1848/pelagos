import { MathUtils } from 'three'
import { vec, cos, sin, PI } from '../geometry.js'
import { liftDeposit } from '../ecology/deposits.js'
const { clamp } = MathUtils
const point = vec(),
  delta = vec()

// Snapshot a small control volume at the moving tool, including a frame
// perpendicular to it. Playback never consults the current animal pose.
export function mouthWater(w, e) {
  const a = e.a ?? w.animals[e.slot]
  const intake = e.type === 'intake'
  const { capture, path } = a.profile.feeding
  const pull = intake || (e.type === 'strike' && ['lure', 'suction', 'pouch'].includes(capture))
  const axis = a.axis.clone()
  if (path.below) axis.y -= capture === 'web' ? 2.7 : 0.47
  axis.normalize()
  const side = vec(-axis.z, 0, axis.x)
  if (side.lengthSq() < 0.0001) side.set(0, 0, 1)
  side.normalize()
  const up = vec().crossVectors(side, axis)
  const radius = intake ? clamp(0.096 * a.length, 0.105, 0.31) : clamp(0.235 * a.length, 0.23, 1.04)
  const speed = a.vel.length() / a.profile.burst
  const strength = clamp(0.15 + 0.13 * speed + 0.08 * a.length, 0.19, 0.67)
  const p = e.p.clone()
  const floor = w.habitat.height(p.x, p.z)
  const v = w.habitat.flow(p, vec(), a).multiplyScalar(0.69)
  return {
    time: e.time,
    owner: a.slot,
    generation: a.generation,
    target: e.b?.slot,
    axis,
    side,
    up,
    p,
    v,
    radius,
    strength: intake ? 0.11 : strength,
    sign: sin(e.time + a.phase) < 0 ? -1 : 1,
    mouth: true,
    pull,
    intake,
    span: intake ? Math.min(0.5, e.span) : pull ? 0.41 : 0.96,
    bed: !w.habitat.pelagic && p.y - floor < radius * 0.81 ? floor : null,
  }
}

// The same bounded pulse advects nearby suspended food, tracers and
// swimmers. Only the short opening stroke is convergent.
export function sampleMouthFlow(m, age, p, out) {
  if (age < 0 || age >= m.span) return
  delta.subVectors(p, m.p).addScaledVector(m.v, -age)
  const radius = m.radius * (0.96 + age * 0.57),
    distance = delta.lengthSq() / (radius * radius)
  if (distance >= 2.25 || distance < 0.00001) return
  const t = age / m.span
  const ahead = delta.dot(m.axis) / radius
  const k = m.strength * (1 - distance / 2.25) ** 2 * sin(PI * t) * (1 - t)
  if (m.pull) {
    if (ahead < 0) return
    out.addScaledVector(delta, (-k * 3.1) / radius)
  } else {
    out.addScaledVector(delta, (k * 1.36) / radius)
    out.addScaledVector(m.axis, k * (0.52 - 0.4 * ahead))
    out.addScaledVector(m.side, (k * 0.46 * m.sign * delta.dot(m.up)) / radius)
  }
}

// Run at the next fixed-step boundary so animal order cannot determine
// which neighbours see a splash. Stir existing particles only once.
export function displace(w, m) {
  const source = w.animals[m.owner]
  if (source.generation !== m.generation || m.intake) return
  const r2 = (1.52 * m.radius) ** 2
  if (m.bed != null && !m.pull) {
    for (const f of w.field.food) {
      if (!f.settled || f.p.distanceToSquared(m.p) > r2 || w.habitat.occluded(f.p, m.p)) continue
      if (liftDeposit(f, m.strength * 1.68)) {
        f.stirrer = source
        f.stirredAt = w.time
        f.stirredBy = source.generation
      }
    }
  }
  for (const a of w.animals) {
    if (
      a === source ||
      a === w.player ||
      a.slot === m.target ||
      a.anchored ||
      a.riding ||
      a.respawn > 0 ||
      a.hunting ||
      a.handling ||
      a.panic ||
      a.alarm ||
      a.profile.passive ||
      a.length > source.length * 0.45
    )
      continue
    const d2 = a.p.distanceToSquared(m.p)
    if (d2 >= r2 || w.habitat.occluded(m.p, a.p)) continue
    a.alarmDirection.subVectors(a.p, m.p).normalize()
    a.warning = 0.24 + 0.36 * (1 - d2 / r2)
    a.alarm = 1.36
    a.dodge = m.sign
    a.relays = 0
    a.pulseGain = 1
    a.startled = w.time
    w.emit('startle', a, source, { p: a.p, origin: 'strike' })
  }
}

export function drawMouthWater(m, time, bed, dots) {
  const age = time - m.time
  if (age < 0 || age >= m.span) return
  const t = age / m.span
  const fade = sin(PI * t) ** 0.72
  const gain = fade * m.strength
  const r = m.radius
  const count = m.intake ? 9 : 32
  for (let j = 0; j < count; j++) {
    const phase = j * 2.39996 + time * 0.04
    const angle = phase + m.sign * t * (1.27 + 0.47 * sin(j * 2.17))
    const stride = 0.54 + 0.4 * sin(0.73 + j * 9.43)
    const drift = m.pull ? (1 - t) ** 1.51 : 1 - Math.exp(-4.13 * t)
    const radial = r * (0.11 + 0.74 * drift) * stride
    const forward = m.pull ? (0.27 + 0.65 * stride) * drift : (0.16 + 0.57 * sin(7.371 * j)) * drift
    point
      .copy(m.p)
      .addScaledVector(m.v, age)
      .addScaledVector(m.axis, r * forward)
      .addScaledVector(m.side, radial * cos(angle))
      .addScaledVector(m.up, radial * sin(angle))
    if (m.bed != null && point.y < bed.height(point.x, point.z)) continue
    dots.put(point.x, point.y, point.z, gain * 0.71, gain * 0.93, gain, 0.013 + 0.024 * stride)
  }
  if (m.bed == null || m.pull) return
  for (let i = 0; i < 17; i++) {
    const b = i * 2.4,
      span = r * (0.26 + 0.61 * sin(b * 3.7) ** 2) * (1 - Math.exp(-4 * t))
    const x = m.p.x + span * cos(b) + m.v.x * age,
      z = m.p.z + span * sin(b) + m.v.z * age
    const y = bed.height(x, z) + r * (0.063 + 0.48 * sin(b * 1.21) ** 2) * fade
    if (Math.abs(y - m.bed) < r * 0.86)
      dots.put(x, y, z, gain * 0.68, gain * 0.58, gain * 0.4, 0.023 + 0.038 * fade)
  }
}
