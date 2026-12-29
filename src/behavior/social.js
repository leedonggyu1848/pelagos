import { vec, sin, cos, tau } from '../geometry.js'
import { clamp, smoothstep } from '../ecology/habitat.js'
import { activities } from './activities.js'

// One joint episode controls two independent swimmers. Only intentions
// and a moving formation are shared, never positions or collision hulls.
export function socialState() {
  return { pairs: new Set(), again: new Map() }
}
const availablePartner = (w, a, available) =>
  !a.routine &&
  available(w, a) &&
  a.satiety > 0.29 &&
  a.alarm <= 0 &&
  a.endurance > 0.46 &&
  a.life.fatigue < 0.84 &&
  a.food?.origin !== 'offer'
const spacing = (a, b) => Math.max(0.23, a.radius + b.radius + 0.12, 0.36 * (a.length + b.length))

function stage(w, p, kind, span) {
  p.stage = kind
  p.start = w.time
  p.span = span
  for (const a of [p.lead, p.mate]) {
    a.routine.kind = kind
    a.routine.start = w.time
    a.routine.span = span
    a.mode = activities[kind].mode
  }
  if (kind !== 'meet') w.emit(kind, p.lead, p.mate, { kind: p.style, p: p.lead.p })
}

export function pairUp(w, a, b, begin, task = 'court', forced = null) {
  if (a === b || a.id !== b.id || a.routine || b.routine || a.respawn || b.respawn) return false
  const guard = task === 'territory'
  const spec = a.profile.life
  if (!(guard ? spec.territorial : spec.court)) return false
  const distance = spacing(a, b)
  const p = {
    lead: a,
    mate: b,
    one: a.generation,
    two: b.generation,
    forced,
    guard,
    style: guard ? 'guard' : spec.court,
    distance,
    center: vec().lerpVectors(a.p, b.p, 0.5),
    heading: vec(),
    lateral: vec(),
    pace: Math.min(a.profile.cruise, b.profile.cruise),
    sign: a.life.traits.bold < 0.5 ? 1 : -1,
    blocked: 0,
  }
  for (const [actor, partner] of [
    [a, b],
    [b, a],
  ]) {
    begin(w, actor, 'meet', 6, { pair: p, partner })
    actor.life.courtAfter = w.time + 45 + actor.life.random() * 49
    actor.life.territoryAfter = w.time + 31 + actor.life.random() * 36
  }
  w.social.pairs.add(p)
  w.social.again.set(a.id, w.time + 17 + 11 * a.life.random())
  stage(w, p, 'meet', forced ? 13 : 5)
  return true
}

function finish(w, p) {
  w.social.pairs.delete(p)
  for (const a of [p.lead, p.mate]) {
    if (a.routine?.pair === p) {
      a.routine = null
      a.roamTime = 0
      a.flourish = 0
    }
  }
}

// When two animals face each other their averaged headings cancel. Pick
// the tangent to the line between them, retaining each animal's own side.
// Prefer the direction that requires the least combined turn.
function formPair(p, a, b) {
  p.center.lerpVectors(a.p, b.p, 0.5)
  if (Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) > p.distance * 0.08)
    p.lateral.subVectors(a.p, b.p).setY(0).normalize()
  p.heading.set(-p.lateral.z, 0, p.lateral.x)
  const alignment = p.heading.dot(a.axis) + p.heading.dot(b.axis)
  if (Math.abs(alignment) < 0.1 ? p.heading.dot(p.center) > 0 : alignment < 0) p.heading.negate()
}
function advancePair(w, p, dt, available) {
  const { lead: a, mate: b } = p
  if (
    p.one !== a.generation ||
    p.two !== b.generation ||
    a.routine?.pair !== p ||
    b.routine?.pair !== p ||
    !available(w, a) ||
    !available(w, b)
  )
    return finish(w, p)
  const d = a.p.distanceTo(b.p)
  const clock = w.time - p.start
  const apart = d > Math.max(3.4, 3.3 * p.distance) || w.habitat.occluded(a.p, b.p)
  p.blocked = apart ? p.blocked + dt : 0
  if (p.stage !== 'meet' && p.blocked > 0.52) return finish(w, p)
  if (p.stage === 'meet') {
    // Close neighbours can still be swimming in parallel. Let both turn
    // toward the other animal before opening a territorial display.
    p.lateral.subVectors(a.p, b.p).setY(0).normalize()
    const ready = !p.guard || (a.axis.dot(p.lateral) < -0.65 && b.axis.dot(p.lateral) > 0.65)
    if (ready && d < 1.28 * p.distance + 0.32 && !w.habitat.occluded(a.p, b.p)) {
      p.center.lerpVectors(a.p, b.p, 0.5)
      if (!p.lateral.lengthSq()) p.lateral.set(0, 0, 1)
      p.heading.set(-p.lateral.z * p.sign, 0, p.lateral.x * p.sign)
      p.angle = Math.atan2(p.lateral.z, p.lateral.x)
      stage(w, p, p.guard ? 'territory' : 'court', p.guard ? 3.12 : 3.92)
    } else if (clock >= p.span) return finish(w, p)
  } else if (p.stage === 'court') {
    // A visible competitor can cut the display short. A predator or
    // sudden wave uses the higher-priority interruption path above.
    const rival =
      clock > 1.38 &&
      !p.interloper &&
      w.animals.find(
        (c) =>
          c !== a &&
          c !== b &&
          c.id === a.id &&
          availablePartner(w, c, available) &&
          (p.forced === 'interrupt' ||
            (!p.forced && c.life.traits.bold > 0.84 && c.p.distanceToSquared(p.center) < p.distance ** 2)) &&
          !w.habitat.occluded(c.p, p.center)
      )
    if (rival) {
      p.interloper = rival.slot
      rival.life.courtAfter = w.time + 16
      stage(w, p, 'interrupt', 1.72)
    } else if (clock >= p.span) {
      const accepts = p.forced
        ? p.forced === 'pair'
        : b.life.random() < 0.29 + 0.42 * b.life.traits.gregarious + 0.24 * b.satiety
      if (accepts) formPair(p, a, b)
      stage(w, p, accepts ? 'pair' : 'refuse', accepts ? 4.16 : 2.44)
    }
  } else if (clock >= p.span) return finish(w, p)
  const t = (w.time - p.start) / p.span
  const display = p.stage === 'court' || p.stage === 'territory'
  const gain = display ? smoothstep(t, 0, 0.15) * (1 - smoothstep(t, 0.83, 1)) : 0
  const phase = t * tau * (p.style === 'glow' ? 4 : 2)
  a.flourish = gain * (0.66 + 0.34 * sin(phase))
  b.flourish = gain * (0.54 + 0.4 * sin(phase - 1.78))
  if (p.stage === 'pair' || (p.stage === 'court' && p.style === 'parallel')) {
    p.center.x = (a.p.x + b.p.x) * 0.5
    p.center.z = (a.p.z + b.p.z) * 0.5
  }
}

export function coordinate(w, dt, available, begin) {
  for (const p of w.social.pairs) advancePair(w, p, dt, available)
  if (w.ticks % 15 !== 1 || w.social.pairs.size >= 3) return
  for (const a of w.animals) {
    const {
      life: l,
      profile: { life: p },
    } = a
    const guard = p.territorial && w.time >= l.territoryAfter && (l.traits.bold > 0.54 || !p.court)
    if (!guard && !(p.court && w.time >= l.courtAfter)) continue
    if (w.time < (w.social.again.get(a.id) ?? 0) || !availablePartner(w, a, available)) continue
    let best = guard ? 0.92 + a.length : 1.31 + 1.42 * a.length,
      partner
    for (const b of w.animals) {
      if (a === b || a.id !== b.id || !availablePartner(w, b, available)) continue
      if (
        !guard &&
        (w.time < b.life.courtAfter || Math.min(a.length, b.length) < 0.47 * Math.max(a.length, b.length))
      )
        continue
      const d = a.p.distanceTo(b.p)
      if (d >= best || w.habitat.occluded(a.p, b.p)) continue
      best = d
      partner = b
    }
    if (partner) {
      pairUp(w, a, partner, begin, guard ? 'territory' : 'court')
      if (w.social.pairs.size >= 3) break
    }
  }
}

// Assign an aim point and speed. Normal steering still handles acceleration,
// turning radius, reciprocal avoidance, terrain and current.
export function socialMotion(w, a, job) {
  const { pair: p, partner: b, kind } = job
  const lead = a === p.lead
  const side = lead ? 1 : -1
  const { goal, profile } = a
  const age = w.time - p.start
  const t = clamp(age / p.span, 0, 1)
  a.mode = activities[kind].mode
  a.action = 'court'
  if (kind === 'meet') {
    goal.copy(b.p).addScaledVector(b.vel, 0.23)
    const gap = a.p.distanceTo(b.p) - p.distance
    return Math.min(profile.burst * 0.75, 0.53 * p.pace + Math.max(0, gap) * 0.84)
  }
  if (kind === 'territory') {
    if (lead) {
      a.mode = '몸을 펼쳐 영역 방어'
      goal.copy(b.p)
      return p.pace * (0.12 + 0.62 * sin(Math.PI * t) ** 4)
    }
    if (t < 0.26) {
      a.mode = '상대를 살피며 멈춤'
      goal.copy(b.p)
      return p.pace * 0.14
    }
    a.mode = '영역 밖으로 물러나기'
  }
  if (kind === 'refuse' || kind === 'interrupt' || kind === 'territory') {
    if (kind === 'refuse' && lead) {
      a.mode = '구애를 멈추고 선회'
      goal.copy(a.p).addScaledVector(p.lateral, 0.45).add(p.heading)
      return p.pace * (0.24 + 0.58 * t)
    }
    goal
      .subVectors(a.p, b.p)
      .normalize()
      .add(a.p)
      .addScaledVector(p.heading, 0.47 * side)
    if (!a.low) goal.y += 0.19 * side
    return Math.min(profile.burst, profile.cruise * (1.82 - 0.82 * t))
  }
  if (kind === 'pair' || p.style === 'parallel') {
    const together = kind === 'pair'
    const advance = together ? 0.71 : 0.39
    const gap = p.distance * (0.6 + (together ? 0.059 : 0.14) * cos(t * tau * 2))
    goal.copy(p.center).addScaledVector(p.lateral, side * gap)
    if (!a.low) goal.y += 0.085 * sin(t * tau * 1.5 + (together ? 0 : side * 0.68))
    // Correct a lead by easing off, keeping the steering target ahead.
    // A chasing target behind the leader used to make it turn back.
    const lag = p.heading.dot(goal) - p.heading.dot(a.p)
    const look = Math.max(p.pace * 0.83, p.distance * (together ? 1.15 : 0.58))
    goal.addScaledVector(p.heading, look - lag)
    if (!together) a.mode = '나란히 유영하며 구애'
    return clamp(p.pace * advance + lag * 0.75, p.pace * 0.14, profile.burst * 0.73)
  }
  if (p.style === 'orbit') {
    const spin = clamp((p.pace * 1.48) / p.distance, 0.55, 1.47)
    const angle = p.angle + p.sign * (age + 0.68) * spin
    const r = p.distance * 0.63 * side
    goal.set(
      p.center.x + r * cos(angle),
      p.center.y + 0.088 * side * sin(age * 2.47),
      p.center.z + r * sin(angle)
    )
    a.mode = '원 그리며 구애'
    return Math.min(profile.burst * 0.79, p.pace * 1.26, Math.max(p.pace * 0.39, goal.distanceTo(a.p) * 1.26))
  }
  if (p.style === 'glow') a.mode = '빛을 주고받으며 구애'
  if (p.style === 'claws') a.mode = '부속지 펼쳐 구애'
  goal.copy(b.p).addScaledVector(p.heading, side * 0.39 * sin(t * tau * 2))
  if (!a.low) goal.y += (a.flourish - 0.49) * 0.63
  return p.pace * (0.05 + 0.24 * a.flourish)
}
