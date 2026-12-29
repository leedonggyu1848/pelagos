import { vec } from '../geometry.js'
import { orientation } from '../ecology/anatomy.js'

// Batch closely spaced filter meals. No material is available before it
// has spent time in the gut. Recycled pellets never produce more pellets.
export function swallow(w, a, amount, origin) {
  if (!(w.isLive || w.lab) || !a.profile.life.vent || !(amount > 0) || origin === 'pellet') return
  const { life } = a
  const delay = (a.profile.life.passage * (0.86 + Math.min(0.56, a.length * 0.075))) / life.traits.tempo
  const at = w.time + delay
  const batch = life.gut.at(-1)
  if (batch && at - batch.first < 1.5) {
    batch.energy = Math.min(1.2, batch.energy + amount)
    batch.at = at
  } else life.gut.push({ at, first: at, energy: amount })
}
export function digest(w, a) {
  const l = a.life
  while (l.gut.length && l.gut[0].at <= w.time) l.ready = Math.min(1.25, l.ready + l.gut.shift().energy)
  return l.ready >= 0.057 && l.releaseAfter <= w.time
}
export function canIngest(a, f) {
  return (
    f.origin !== 'pellet' || (f.age > 1.8 && (f.producer !== a.slot || f.producerGeneration !== a.generation))
  )
}

export function ventPosition(w, a, out = vec()) {
  const p = out
    .fromArray(a.profile.life.vent)
    .multiplyScalar(a.length)
    .applyEuler(orientation(a, w.time, a.yaw, a.pitch, a.bank))
    .add(a.p)
  p.y = Math.max(p.y, w.habitat.height(p.x, p.z) + 0.058)
  return p
}
export function releasePellet(w, a) {
  const l = a.life
  if (!a.profile.life.vent || l.ready <= 0 || !w.field.hasSpace()) return false
  const amount = Math.min(0.47, l.ready)
  const p = ventPosition(w, a)
  const f = w.field.add(p, 'snow', 'pellet', l.random)
  f.size = 0.63 + amount * 1.42
  f.sink = (a.profile.life.low ? 0.19 : 0.25) + 0.12 * amount
  f.life = 27 + 13 * l.random()
  f.nutrition = amount * 0.12
  f.releasedAt = w.time
  f.producer = a.slot
  f.producerGeneration = a.generation
  f.exitVelocity = a.vel
    .clone()
    .multiplyScalar(0.45)
    .addScaledVector(a.axis, -0.21 * a.length)
  l.ready -= amount
  l.releaseAfter = w.time + 9 + 7 * l.random()
  w.stats.egestions++
  w.emit('egest', a, null, { p, particle: f.serial, kind: 'snow', origin: 'pellet' })
  return true
}
