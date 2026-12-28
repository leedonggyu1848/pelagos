import { rememberThreat } from './reunion.js'
import { clamp } from './habitat.js'

// A fish may see a neighbour turn before it sees the approaching animal.
// A reaction can pass on to another fish after a delay. Each successive
// response is weaker, avoiding perpetual alarms in a dense school.
// These probabilities and delays are scene parameters (Poel et al. 2022).
export function alarmSchool(w, nearby) {
  for (const b of w.animals) {
    if (
      !b.shoal ||
      b.profile.senses.relay === false ||
      b.respawn > 0 ||
      b.panic > 0 ||
      b.alarm > 0 ||
      b === w.player ||
      b.entering > 0
    )
      continue
    const neighbors = nearby?.[b.slot] ?? w.animals
    let sender = null,
      weight = 0,
      count = 0
    for (const a of neighbors) {
      if (a === b || a.id !== b.id || a.respawn > 0) continue
      const distance = a.p.distanceTo(b.p)
      if (distance > 2.15) continue
      count++
      const elapsed = w.time - a.startled
      if ((!a.panic && !a.warning) || elapsed < 0.084 + distance * 0.079 || elapsed >= 0.57) continue
      if (a.relays >= 3 || w.habitat.occluded(a.p, b.p)) continue
      const score = (1 - distance / 2.25) * (a.panic ? 1 : 0.59)
      if (score > weight) {
        weight = score
        sender = a
      }
    }
    if (!sender) continue
    const risk = w.time < b.cautiousUntil ? 1.19 : 1
    const chance = weight * (sender.panic ? 0.63 : 0.39) * risk * clamp(0.88 + count * 0.064, 0.86, 1.21)
    if (w.rng() > chance) continue
    rememberThreat(w, b, sender.riskPoint)
    b.alarmDirection.copy(sender.alarmDirection)
    b.startled = w.time
    b.relays = (sender.relays || 0) + 1
    b.warning = 0.98 - 0.15 * b.relays
    b.alarm = 2.4
    b.dodge = w.rng() < 0.79 ? sender.dodge : -sender.dodge
    w.stats.alerts++
    w.emit('school', sender, b)
  }
}
