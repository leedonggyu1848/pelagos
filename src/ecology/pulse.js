import { armDisplay } from './arm-light.js'
import { rememberThreat } from './reunion.js'
import { stopChase } from './encounters.js'
import { withdraw } from './sessile.js'
import { clamp } from './habitat.js'
import { cos, sin, tau } from '../geometry.js'

const speed = 4.4
const radius = 5.2

// Only sensitivity to repeated, harmless user stimuli wanes. Direct
// predator encounters have independent thresholds and reset this memory.
export function sensitivity(a, time) {
  const age = Math.max(0, time - (a.previousPulse ?? time))
  const remaining = (a.pulseMemory || 0) * Math.exp(-age / 32)
  a.pulseMemory = remaining + 0.36 * (1 - remaining)
  a.previousPulse = time
  return 1 - 0.68 * remaining
}
export function propagate(w) {
  for (const e of w.effects) {
    if (e.type !== 'pulse') continue
    const distance = (w.time - e.time) * speed
    if (distance > radius + 0.3) continue
    for (const a of w.animals) {
      if (a.respawn > 0 || a.riding || a === w.player || a.lastPulse === e.number) continue
      const source = a.anchored ? a.mouth : a.p
      const d = source.distanceTo(e.p)
      if (d > distance || d > radius || w.habitat.occluded(e.p, source)) continue
      a.lastPulse = e.number
      const impact = (1 - d / radius) * (0.81 + 0.42 * a.instinct)
      if (impact < 0.098 + 0.065 * a.length) continue
      if (a.anchored) {
        withdraw(w, a)
        continue
      }
      if ((a.id === 'angler' || a.id === 'pelican') && !a.handling && a.alarm <= 0) {
        if (a.hunting) stopChase(w, a, 'escape', 'wave')
        if (a.lureTarget) a.lureTarget.enticed = null
        a.lureTarget = null
        a.flareLure = a.id === 'angler' && w.rng() < 0.53
        a.display = a.id === 'angler' ? 1.73 : 2.41
        a.alarm = 6
        w.emit('display', a, null, { p: a.mouth, origin: a.flareLure ? 'extend' : 'gape' })
        continue
      }
      if (a.id === 'vampire' && d < 0.9 * a.length) armDisplay(w, a, d)
      if (a.profile.passive) {
        if (a.id === 'crown' && !a.alarm) {
          a.flash = 2.7
          a.alarm = 7.8
          w.emit('flash', a, null)
        }
        continue
      }
      const gain = a.danger ? 1 : sensitivity(a, w.time)
      if (impact * gain < 0.077 + 0.043 * a.length) continue
      if (a.hunting) stopChase(w, a, 'escape', 'wave')
      a.pulseGain = gain
      a.relays = 0
      a.odor = a.cue = a.food = a.enticed = a.cover = null
      a.alarmDirection.subVectors(a.p, e.p).normalize()
      if (a.alarmDirection.lengthSq() < 0.01) a.alarmDirection.copy(a.axis)
      a.startled = w.time
      a.panic = Math.max(a.panic, 0.19 + (0.07 + impact) * gain)
      a.alarm = Math.max(a.alarm, 1.1)
      a.dodge = w.rng() < 0.5 ? -1 : 1
      rememberThreat(w, a, e.p)
      w.emit('startle', a, null, { p: source })
    }
  }
}
export function drawPulse(e, t, dots) {
  const r = (t - e.time) * speed
  if (r < 0 || r > radius) return
  const fade = clamp(1 - r / radius, 0, 1)
  for (let i = 0; i < 76; i++) {
    const angle = (tau * i) / 76
    dots.put(
      e.p.x + r * cos(angle),
      e.p.y + 0.07 * sin(3 * angle + r),
      e.p.z + r * sin(angle),
      fade * 0.29,
      fade,
      fade,
      0.084
    )
  }
}
