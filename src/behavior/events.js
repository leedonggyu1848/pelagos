import { vec } from '../geometry.js'
const eventQuietTime = {
  sleep: 1.1,
  rest: 2.5,
  wake: 3,
  groom: 2.5,
  egest: 1.3,
  scent: 6,
  scrape: 1.4,
  startle: 2,
  joinFeed: 4,
  rediscover: 6,
  glean: 4,
  chase: 1.2,
  evade: 2,
  jump: 1.16,
  shelter: 5.4,
  school: 3,
  rejoin: 5,
  lure: 2,
  collect: 7,
  scavenge: 3,
  graze: 5,
  filter: 3,
  retract: 2,
  compete: 6,
  fall: 6,
  arrive: 5,
  flash: 4,
}
export const keyOf = (a) => (a ? a.slot + ':' + a.generation : null)

export function emitEvent(world, type, a, b, extra) {
  // Store references with generation numbers so a later arrival can never
  // be mistaken for an individual observed earlier in the log.
  const uid = type + ':' + (a?.id || '')
  const quiet =
    !extra.pursuit && world.time - (world.lastEvent[uid] ?? -Infinity) < (eventQuietTime[type] || 0)
  if (quiet && !world.onActivity && !world.observations) return
  const p = extra.p || a?.mouth || a?.p || vec()
  const event = {
    number: quiet ? null : ++world.serial,
    zone: world.zone.slug,
    subject: a?.id,
    partner: b?.id,
    pursuit: extra.pursuit || 0,
    particle: extra.particle,
    origin: extra.origin,
    settled: extra.settled,
    time: world.time,
    type,
    a,
    b,
    first: keyOf(a),
    second: keyOf(b),
    kind: extra.kind,
    reason: extra.reason,
    jet: extra.jet,
    spray: extra.spray,
    medusa: extra.medusa,
    husk: extra.husk,
    drift: extra.drift,
    p: p.clone(),
    clock: world.habitat.clock,
    flow: Math.round(world.habitat.current * 100),
    fullness: a ? Math.round(a.satiety * 100) : null,
    stamina: a ? Math.round(a.endurance * 100) : null,
  }
  // Group similar events in the public log only. A visible member of
  // a school must still be observable when a neighbour just took a bite.
  world.observations?.record(event)
  world.onActivity?.(event)
  if (quiet) return
  world.lastEvent[uid] = world.time
  world.events.unshift(event)
  if (world.events.length > 384) world.events.pop()
  if (
    [
      'molt',
      'capture',
      'strike',
      'school',
      'flash',
      'ink',
      'spray',
      'feed',
      'pulse',
      'fracture',
      'jelly',
    ].includes(type)
  ) {
    world.effect(event)
  }
  world.onEvent?.(event)
  return event
}

// An observation must survive a slot being reused, changing habitats, and
// closing the browser. Never persist the animal, mesh, or simulation graph.
export function observation(w, a, { event, time = w.time, date = Date.now(), behavior } = {}) {
  const subject = a && keyOf(a)
  if (event && (event.first !== subject || event.zone !== w.zone.slug)) return null
  return {
    zone: w.zone.slug,
    // Same vertical datum as the pilot display. A shutter samples the
    // interpolated pose, a discrete event samples its recorded site.
    depth: Math.round((w.zone.depth - (event?.p.y ?? a?.mesh?.position.y ?? a?.p.y ?? 0)) * 10) / 10,
    temperature: w.zone.temp,
    species: a?.id ?? null,
    individual: subject,
    behavior: behavior ?? event?.type ?? a?.behavior.state ?? null,
    mode: a?.mode ?? null,
    target: event
      ? (event.partner ?? event.kind ?? null)
      : (a?.routine?.partner?.id ?? a?.handling?.prey.id ?? a?.hunting?.id ?? a?.food?.kind ?? null),
    origin: event?.origin ?? null,
    reason: event?.reason ?? null,
    detail: event?.kind ?? null,
    simulationTime: event?.time ?? time,
    clock: event?.clock ?? w.habitat.clock,
    date,
  }
}
