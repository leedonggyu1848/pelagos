import { sampleMouthFlow, displace } from '../feeding/water.js'
import { vec, sin, cos } from '../geometry.js'
import { MathUtils } from 'three'
const { clamp } = MathUtils

// A lightweight wake model. Alternating counter-rotating vortices follow a
// strong stroke, lose speed and spread. Records are immutable so the very
// same wake can also be reconstructed by the observation camera.
export const LIFETIME = 2.12
export const MAX_WAKES = 18
const direction = vec(),
  center = vec()
export function shedWakes(world) {
  const t = world.time,
    list = world.wakes
  while (list.length && t - list[0].time > LIFETIME) list.shift()
  if (world.pendingWater?.length) {
    for (const m of world.pendingWater) {
      displace(world, m)
      list.push(m)
      if (list.length > MAX_WAKES) list.shift()
    }
    world.pendingWater.length = 0
  }
  for (const a of world.animals) {
    if (a.respawn > 0 || a.low || a.profile.passive || a.length < 0.85 || t < (a.nextWake || 0)) continue
    const speed = a.vel.length()
    if (speed < 0.87 || speed < a.profile.cruise * 1.52) continue
    const strength = clamp((speed - 0.51) * Math.sqrt(a.length) * 0.078, 0.055, 0.42)
    const radius = 0.16 + 0.089 * a.length
    const sign = a.swirl === 1 ? -1 : 1
    a.swirl = sign
    a.nextWake = t + clamp(0.19 + (0.18 * a.length) / speed, 0.24, 0.56)
    const axis = direction.copy(a.vel).normalize()
    const side = vec(-axis.z, 0, axis.x).normalize()
    const p = a.p
      .clone()
      .addScaledVector(axis, -a.length * 0.38)
      .addScaledVector(side, radius * sign * 0.48)
    const v = axis
      .clone()
      .multiplyScalar(-strength * 0.65)
      .addScaledVector(a.stream, 0.79)
    list.push({ time: t, owner: a.slot, p, v, radius, sign, strength })
    if (list.length > MAX_WAKES) list.shift()
  }
}
export function disturb(list, time, p, out, owner) {
  for (let i = 0; i < list.length; i++) {
    const w = list[i]
    if (w.owner === owner?.slot) continue
    const age = time - w.time
    if (age < 0 || age >= LIFETIME) continue
    if (w.mouth) {
      sampleMouthFlow(w, age, p, out)
      continue
    }
    center.copy(w.p).addScaledVector(w.v, age)
    const x = p.x - center.x,
      y = p.y - center.y,
      z = p.z - center.z
    const radius = w.radius + 0.17 * age
    const dist = (x * x + z * z + 1.6 * y * y) / (radius * radius)
    if (dist > 4) continue
    const falloff = (1 - age / LIFETIME) * (1 - dist * 0.25) ** 2
    const spin = (falloff * w.sign * w.strength) / (radius * (0.31 + dist))
    out.x += w.v.x * falloff - z * spin
    out.z += w.v.z * falloff + x * spin
    out.y += w.v.y * falloff + y * spin * 0.17
  }
  return out
}
export function drawWakes(list, time, dots) {
  for (const w of list) {
    if (w.mouth) continue
    const age = time - w.time
    if (age < 0 || age >= LIFETIME) continue
    center.copy(w.p).addScaledVector(w.v, age)
    const r = w.radius + 0.17 * age
    const decay = (1 - age / LIFETIME) * Math.min(1, age * 8)
    const brightness = clamp(w.strength * 1.62, 0.12, 0.55) * decay
    for (let j = 0; j < 15; j++) {
      const angle = j * 2.3999 + age * w.sign * 2.5 * (1 - 0.22 * age)
      const radial = (0.22 + 0.053 * j) * r
      dots.put(
        center.x + cos(angle) * radial,
        center.y + sin(j * 2.13) * r * 0.52,
        center.z + sin(angle) * radial,
        brightness * 0.62,
        brightness * 0.95,
        brightness,
        0.019 + 0.023 * sin(j * 3.72) ** 2
      )
    }
  }
}
