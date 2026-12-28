import { vec, sin } from '../geometry.js'
import { clamp } from './habitat.js'

// Approximate a turbulent chemical plume with a bounded cloud of drifting
// samples. No sample points back to its source. Faint traces persist even
// when a competing scavenger has already finished the meal.
const LIFETIME = 23
const MAX_SAMPLES = 320
const flow = vec(),
  gradient = vec()
export class OdorField {
  constructor() {
    this.samples = []
    this.cursor = 0
  }
  drift(w, dt) {
    const samples = this.samples
    let live = 0
    for (const s of samples) {
      const age = w.time - s.born
      if (age > LIFETIME) continue
      const { p } = s
      w.habitat.flow(p, flow)
      p.addScaledVector(flow, dt)
      p.y = Math.max(w.habitat.height(p.x, p.z) + 0.14, p.y)
      // Radius grows by diffusion. Peak concentration falls with age.
      s.radius = 0.64 + 0.38 * Math.sqrt(age)
      s.strength = (s.mass * (1 - age / LIFETIME)) / (s.radius * s.radius)
      samples[live++] = s
    }
    samples.length = live
    for (const f of w.field.food) {
      if (f.kind !== 'remains' || f.gone || w.time < (f.nextOdor || 0)) continue
      f.nextOdor = w.time + 1.24 + 0.14 * sin(f.phase)
      const s = { born: w.time, p: f.p.clone(), mass: f.size, radius: 0.64, strength: f.size / 0.4096 }
      s.p.y += 0.16
      if (samples.length < MAX_SAMPLES) samples.push(s)
      else samples[this.cursor++ % MAX_SAMPLES] = s
    }
  }
  detect(w, a) {
    if (!a.profile.foods.includes('remains')) return
    if (
      a.food ||
      a.feeding ||
      a.rest ||
      a.danger ||
      a.entering ||
      a.satiety > 0.76 ||
      w.time < a.cautiousUntil
    ) {
      a.odor = null
      return
    }
    // Approximate the gradient across paired receptors at the mouth.
    let strength = 0
    gradient.setScalar(0)
    for (const s of this.samples) {
      const r2 = s.radius * s.radius
      const d2 = a.mouth.distanceToSquared(s.p)
      if (d2 >= r2 || w.habitat.occluded(a.mouth, s.p)) continue
      const weight = (1 - d2 / r2) * s.strength
      strength += weight
      gradient.addScaledVector(s.p, weight / r2).addScaledVector(a.mouth, -weight / r2)
    }
    if (strength < 0.012 + 0.035 * a.satiety) {
      if (a.odor && w.time - a.odor.time > 2.3) a.odor = null
      return
    }
    if (!a.odor) {
      a.odor = { dir: vec(), time: w.time }
      w.emit('scent', a, null, { kind: 'remains' })
    }
    const trail = a.odor
    trail.time = w.time
    trail.strength = strength
    w.habitat.flow(a.mouth, flow, a)
    const current = flow.length()
    const bearing = clamp(current * 11, 0, 0.84)
    trail.dir
      .copy(gradient)
      .normalize()
      .multiplyScalar(1 - bearing * 0.61)
      .addScaledVector(flow.normalize(), -bearing)
      .normalize()
    if (trail.dir.lengthSq() < 0.01) trail.dir.copy(a.axis)
  }
}

export function followOdor(w, a) {
  const { dir, time } = a.odor
  const age = w.time - time
  if (age > 2.3 || a.danger || a.rest || a.feeding || w.time < a.cautiousUntil) return
  // Losing the signal initiates a brief, widening cross-current search.
  const casting = age > 0.21
  const sideways = casting ? sin((age - 0.21) * 4.1) * (a.instinct > 0.5 ? 1 : -1) * (0.64 + age) : 0
  a.goal.copy(a.p).addScaledVector(dir, casting ? 0.45 : 1.36)
  a.goal.x += dir.z * sideways
  a.goal.z -= dir.x * sideways
  a.mode = casting ? '냄새가 끊긴 자리 탐색' : '잔해 냄새 따라가기'
  a.action = 'scent'
  return a.profile.cruise * (casting ? 1.03 : 1.44)
}
