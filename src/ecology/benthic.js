import { clamp } from './habitat.js'

// Use the relief beneath the prey, including slopes and outer sites. The
// web of a cirrate can cover a benthic target on the final descent. A
// shrimp which escapes into open water can no longer be enveloped there.
export function overBed(w, a, p, approach = false) {
  const clearance = p.y - w.habitat.height(p.x, p.z)
  return clearance <= a.length * (approach ? 0.48 : 0.28)
}

// These proportions interpolate between the two length classes in this
// scene. They are preferences, not physical lengths or stomach percentages.
export function carrionBias(a) {
  return clamp((a.length - 2.78) / 2.1, 0, 1)
}
export function searchesForCarrion(w, a) {
  if (!a.profile.feeding.carrionBias) return false
  const preference = carrionBias(a)
  const fragment = w.field.select(a, false)
  if (fragment && a.mouth.distanceToSquared(fragment.p) < (0.51 + 3.5 * preference) ** 2) return true
  return !!a.odor && preference > 0.53
}

// Small amphipods need not end a feeding bout. Each further strike still
// needs prey within the cone, a recovered gape and an independent contact.
export function swallowAmphipod(w, a, b) {
  const small = b.length / a.length
  const again = w.time - a.lastSuction < 12
  a.suctions = again ? a.suctions + 1 : 1
  a.lastSuction = w.time
  a.satiety = clamp(a.satiety + 0.081 + 0.245 * small, 0, 1)
  a.feeding = 0.86 + small
  a.cooldown = a.suctions >= 3 ? 12.5 : 5.4 + 1.64 * a.instinct
}
