import { prey } from '../data.js'
import { cos, sin, tau } from '../geometry.js'
import { clamp, lerp, smoothstep } from './habitat.js'

// Each feeding ground has its own seasonal excursion. Coordinates belong
// to the dive, never the shared habitat or a prey animal. Only free travel
// follows them. Sensing, pursuit, feeding and escape still take precedence.
// Let nearby residents first meet under their normal social behaviour.
// An ongoing display keeps priority when the feeding groups depart.
export const INSHORE_START = 12
const departure = 20
const assembly = 24
const period = 320
const leg = 66
const stay = 26
const rest = period - 2 * leg - stay
const inshoreScale = 0.6

function swimmer(a) {
  return (
    !a.anchored &&
    !a.low &&
    !a.profile.passive &&
    a.profile.cruise >= 0.26 &&
    !['stilts', 'lure', 'escort', 'collector'].includes(a.strategy)
  )
}

export function createRoutes(world) {
  // Visit the feeding grounds in angular order. Even one small scouting
  // group can cover all four directions over successive trips.
  const circuit = [...world.sites].sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x))
  const routes = world.sites.map((site, i) => ({
    site,
    circuit,
    first: circuit.indexOf(site),
    members: 0,
    x: site.x,
    z: site.z,
    ready: departure,
    start: departure + (period / world.sites.length) * i,
    progress: 0,
    patrolX: site.x,
    patrolZ: site.z,
    active: false,
  }))
  let count = 0
  for (const a of world.animals) {
    if (!a.site || !swimmer(a)) continue
    a.route = routes[world.sites.indexOf(a.site)]
    a.route.members++
    count++
  }

  // Small populations can consist entirely of residents. Keep the lead
  // specimen and most of the school at home while a few scout the shelf.
  if (count < 3) {
    const scouts = world.animals.filter((a) => !a.site && !a.station && !a.hero && swimmer(a) && !prey[a.id])
    scouts.sort((a, b) => Number(b.shoal) - Number(a.shoal) || b.profile.cruise - a.profile.cruise)
    // They begin much further inland than the resident feeding groups.
    routes[0].ready = INSHORE_START
    routes[0].start += assembly
    for (const a of scouts.slice(0, 3 - count)) {
      a.route = routes[0]
      a.route.members++
    }
  }
  return routes
}

// Accelerate over the first and last few seconds of a leg. The long
// middle section is nearly uniform so slower swimmers can keep pace.
function passage(t) {
  const ramp = 9
  t = clamp(t, 0, leg)
  if (t < ramp) return (t * t) / (2 * ramp * (leg - ramp))
  if (t > leg - ramp) return 1 - (leg - t) ** 2 / (2 * ramp * (leg - ramp))
  return (t - ramp / 2) / (leg - ramp)
}

export function moveGrounds(world) {
  for (const route of world.routes) {
    if (!route.members || world.time < route.ready) continue
    const elapsed = world.time - route.start
    const t = elapsed % period
    const { circuit, first } = route
    const trip = first + Math.max(0, Math.floor(elapsed / period))
    const site = circuit[trip % circuit.length]
    const next = circuit[(trip + 1) % circuit.length]
    const progress = passage(t) - passage(t - leg - stay)
    const inner = t - 2 * leg - stay
    // Groups awaiting their first departure also visit the inner basin.
    const inward =
      t < 0
        ? smoothstep(world.time, route.ready, route.ready + assembly) * smoothstep(-t, 0, assembly)
        : smoothstep(inner, 0, assembly) * smoothstep(rest - inner, 0, assembly)
    const scale = lerp(1, inshoreScale, inward)
    const crossing = smoothstep(inner, 50, 115)
    const bend = sin(progress * tau) * 1.42
    route.active = true
    route.site = crossing < 0.5 ? site : next
    route.progress = progress
    route.x = lerp(lerp(site.x, next.x, crossing) * scale, site.outer.x, progress) + bend
    route.z = lerp(lerp(site.z, next.z, crossing) * scale, site.outer.z, progress)
    // Hunters cross the reef ahead of the school, without reading a
    // quarry's position. Once it passes, they rejoin the same corridor.
    const cross = smoothstep(inner, 19, 51) * (1 - smoothstep(inner, 65, 104))
    route.patrolX = lerp(route.x, next.x * 0.75, cross) + 2.41 * sin(world.time * 0.132)
    route.patrolZ = lerp(route.z, next.z * 0.75, cross) + 1.68 * cos(world.time * 0.17)
  }
}

// Hunters quarter the same feeding corridor. No targeting until the
// ordinary visual or chemical senses find something within range.
export function followRoute(w, a, speed) {
  const route = a.route
  if (!route?.active || a.action !== 'cruise') return speed
  const hunting = w.hunt && prey[a.id]
  const x = hunting ? route.patrolX : route.x + 0.89 * cos(w.time * 0.19 + a.phase)
  const z = hunting ? route.patrolZ : route.z + 0.89 * sin(w.time * 0.15 + a.phase)
  const gap = Math.hypot(x - a.p.x, z - a.p.z)
  const pull = 0.52 + 0.48 * smoothstep(gap, 1.6, 4)
  a.goal.x = lerp(a.goal.x, x, pull)
  a.goal.z = lerp(a.goal.z, z, pull)
  if (gap > 3) a.mode = hunting ? '먹이터 순찰' : '먹이터 이동'
  return speed * (0.83 + 0.52 * smoothstep(gap, 1.6, 4.5))
}
