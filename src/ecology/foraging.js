import { cos, sin, vec } from '../geometry.js'
import { clamp } from './habitat.js'
import { obscured } from './ink.js'

// A memory is a location, never a pointer to a live meal. A search can
// fail as the patch is depleted, blocked by terrain or carried away.
export function rememberMeal(w, a, f) {
  if (a.anchored || a.profile.passive || a.strategy === 'seep') return
  const last = a.patch
  const nearby = last && last.until > w.time && last.origin.distanceToSquared(f.p) < 2.25
  if (nearby && last.searched && w.time - last.time > 1.25) {
    w.emit('rediscover', a, null, { p: f.p, kind: f.kind, particle: f.serial })
  }
  const success = nearby ? Math.min(3, last.success + 1) : 1
  a.patch = {
    kind: f.kind,
    origin: f.p.clone(),
    flow: f.advection.clone().multiplyScalar(f.settled ? 0.064 : 1),
    time: w.time,
    until: w.time + (a.low ? 8.3 : 4.8) + success * 1.96 + a.instinct,
    success,
    serial: f.serial,
    searched: false,
  }
  a.cue = null
}

// A neighbour can see another animal stop to eat. It cannot sense the
// coordinates of other particles outside its own sensory range. Use a
// delayed, short-lived cue and admit only animals that share the diet.
export function watchForagers(w, a, neighbors) {
  if (w.zone.depth >= 1000 || w.habitat.sun < 0.12) return
  if (
    a.cue &&
    (a.cue.until < w.time ||
      a.cue.source.respawn > 0 ||
      a.cue.source.panic > 0 ||
      a.cue.source.generation !== a.cue.generation ||
      a.p.distanceToSquared(a.cue.point) < 0.37)
  ) {
    a.cue = null
  }
  if (
    a.cue ||
    a.patch?.until > w.time ||
    a.satiety > 0.66 + 0.08 * a.instinct ||
    !a.profile.foods.length ||
    a.profile.passive ||
    a.feeding ||
    a.rest ||
    a.host ||
    a.entering ||
    a.danger ||
    w.time < a.cautiousUntil ||
    w.time < (a.nextCue || 0)
  )
    return
  let source
  let best = Infinity
  for (const b of neighbors) {
    if (!b.patch || b.respawn > 0 || b.panic || b.danger || !b.feeding || b === a) continue
    const age = w.time - b.patch.time
    if (age < 0.12 + 0.21 * a.instinct || age > 1.25 || !a.profile.foods.includes(b.patch.kind)) continue
    const d2 = a.p.distanceToSquared(b.p)
    if (d2 < 0.61 || d2 > (a.shoal && b.id === a.id ? 7.8 : 3.35)) continue
    if (a.low && b.p.y - a.p.y > 0.79) continue
    const score = d2 * (a.id === b.id ? 0.73 : 1)
    if (score >= best || obscured(w, a.mouth, b.p)) continue
    best = score
    source = b
  }
  if (!source) return
  a.cue = {
    point: source.p.clone(),
    source,
    generation: source.generation,
    until: w.time + 2.4 + 1.6 * a.instinct,
  }
  a.nextCue = w.time + 7.6
  w.emit('joinFeed', a, source, { kind: source.patch.kind, p: source.p, particle: source.patch.serial })
}

export function searchPatch(w, a) {
  const memory = a.patch
  if (a.feeding || a.rest || a.satiety > 0.8 || a.danger || w.time < a.cautiousUntil || a.entering) return
  if (a.cue && w.time < a.cue.until && a.cue.source.respawn <= 0) {
    a.goal.copy(a.cue.point)
    a.action = 'approach'
    a.mode = '먹는 동료에게 접근'
    return a.profile.cruise * 1.24
  }
  if (!memory || w.time >= memory.until) return
  // A patch of algae prompts horizontal, sustained swimming in krill.
  // Preserve the depth of the last encounter without forcing a turn.
  if (a.profile.senses.bloomTracking && (memory.kind === 'plankton' || memory.kind === 'phyto')) {
    a.goal.copy(a.p).addScaledVector(a.axis, 1.36)
    a.goal.y = memory.origin.y
    memory.searched = true
    a.action = 'search'
    a.mode = '플랑크톤 층 따라 헤엄치기'
    return a.profile.cruise * 1.55
  }
  // Search a widening arc. Faster swimmers can work a broader patch.
  const elapsed = w.time - memory.time
  const radius = (0.32 + 0.12 * elapsed) * (a.low ? 0.65 : 1)
  const angle = a.phase + (a.instinct > 0.5 ? 1 : -1) * elapsed * clamp(a.profile.turn * 0.59, 0.37, 1.19)
  a.goal.copy(memory.origin).addScaledVector(memory.flow, Math.min(5, elapsed))
  a.goal.x += radius * cos(angle)
  a.goal.z -= radius * sin(angle)
  if (a.low) a.goal.y = a.p.y
  else a.goal.y += 0.17 * sin(0.63 * elapsed + a.phase)
  memory.searched = true
  a.action = 'search'
  a.mode = a.low ? '먹던 자리 다시 훑기' : '먹이터 주변 선회'
  return a.profile.cruise * (0.73 + 0.27 * Math.abs(cos(angle)))
}

// Lead the moving target and compensate for the flow the animal itself
// experiences. Settled food and passive drifters use their own mechanics.
export function aimMeal(a, f, goal, distance) {
  if (a.low || a.profile.passive || a.sieve || f.settled) return
  const lead = clamp((distance - a.radius) / Math.max(0.26, a.profile.cruise * 1.5), 0, 1.65)
  goal.addScaledVector(f.advection, lead).addScaledVector(a.stream, -lead * 0.63)
  goal.y -= lead * f.sink
}

export function addBloom(field) {
  const w = field.world
  const r = w.rng
  // The same bloom budget follows feeding groups. Empty routes retain
  // their original coordinates, including in very sparse dives.
  const site = w.routes[field.bloomIndex++ % w.routes.length]
  const bed = w.zone.deepFloor
  const kind = bed ? (r() < 0.3 ? 'remains' : 'snow') : r() < 0.29 ? 'snow' : 'plankton'
  const x = site.x + (r() - 0.5) * 3.2
  const z = site.z + (r() - 0.5) * 3.4
  const day = w.habitat.sun
  const layer = bed ? w.habitat.height(x, z) + 0.58 : w.zone.pelagic ? 0.89 - 1.78 * day : 0.29
  field.patch(vec(x, layer + r() * 1.14 - 0.42, z), kind, kind === 'remains' ? 2 : 5, 'bloom')
}
