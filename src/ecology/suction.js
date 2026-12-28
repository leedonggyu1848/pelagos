import { vec, sin, PI } from '../geometry.js'
import { clamp, smoothstep } from './habitat.js'
import { constrain } from './steering.js'

const delta = vec()

// A short local inflow during buccal expansion, strongest just ahead
// of the lips. Advection does not replace the ordinary swept jaw test.
// There is no accumulated long-range attraction or permanent velocity.
export function inflow(w, a, p, dt) {
  delta.subVectors(a.mouth, p)
  const d = delta.length()
  const angler = a.strategy === 'lure'
  const reach = (angler ? 0.206 : 0.239) * a.length
  if (d >= reach || d < 0.002) return false
  const cosine = -delta.dot(a.axis) / d
  if (cosine < 0.32 || w.habitat.occluded(p, a.mouth)) return false
  const taper = smoothstep(cosine, 0.32, 0.83) * (1 - smoothstep(d / reach, 0.18, 1))
  const surge = angler ? clamp((a.strike - 0.362) / 0.308, 0, 1) : clamp((a.strike - 0.104) / 0.361, 0, 1)
  const aperture = angler ? clamp(-a.grip / 0.432, 0, 1) : a.grip
  const volume = aperture * (w.player === a ? 0.76 : sin(PI * surge))
  if (volume <= 0.001) return false
  p.addScaledVector(delta, Math.min(0.82, (dt * volume * taper * a.length * 1.37) / d))
  return true
}

export function drawIn(w, a, dt) {
  // A gaping threat display moves the jaw but never pulls in prey.
  if (!w.hunt || a.respawn > 0 || a.display > 0 || a.feeding > 0 || (w.player !== a && a.strike <= 0.104))
    return
  if (a.strategy === 'lure' ? a.grip > -0.123 : a.grip < 0.201) return
  for (const b of w.animals) {
    if (b === a || b.anchored || b.low || b.respawn > 0 || b.length > a.length * 0.423) continue
    if (inflow(w, a, b.p, dt)) constrain(w, b, 0)
  }
  for (const f of w.field.food) {
    if (f.settled || f.gone || !inflow(w, a, f.p, dt)) continue
    f.p.y = Math.max(f.p.y, w.habitat.height(f.p.x, f.p.z) + 0.059)
  }
}
