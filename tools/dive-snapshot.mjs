// Compare identical runs before/after a refactor. Keep wall time and memory
// on stderr so stdout can be diffed on the same JS engine.
import assert from 'node:assert/strict'
import { scenes } from '../src/data.js'
import { Habitat } from '../src/ecology/habitat.js'
import { Recording } from '../src/ecology/recording.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { seabed } from '../src/terrain.js'

const seconds = Number(process.argv[2] ?? 40)
const population = Number(process.argv[3] ?? 56)
assert(Number.isSafeInteger(seconds) && seconds > 0)
const zones = scenes.filter((z) => !process.argv[4] || z.slug === process.argv[4])
assert(zones.length, 'Unknown habitat')
console.log('zone,seed,population,seconds,meals,captures,escapes,firstCapture,positions,events')
for (const zone of zones) {
  const bed = new Habitat(zone)
  if (!bed.pelagic) {
    const mesh = seabed({}, zone.index, bed)
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  const seed = 77813 + zone.index
  const world = Ecosystem.live(zone, bed, { population, seed })
  const film = new Recording(world)
  let positions = 0
  let events = 0
  let firstCapture = ''
  // Two rolling checksums, so an extra notification can be distinguished
  // from a change in motion. Use a limited precision for floating point.
  world.onEvent = (e) => {
    if (!firstCapture && e.type === 'capture') firstCapture = e.a.id + '/' + e.b.id + '@' + world.ticks
    for (const c of [world.ticks, e.type, e.first, e.second, e.kind, e.particle].join('/'))
      events = (Math.imul(events, 31) + c.charCodeAt(0)) >>> 0
  }
  const started = performance.now()
  const cpu = process.cpuUsage()
  for (let n = 0; n < Math.round(seconds / STEP); n++) {
    world.tick()
    film.write()
    if (n % 3) continue
    for (const a of world.animals) {
      assert(Number.isFinite(a.p.lengthSq() + a.mouth.lengthSq() + a.grip), a.id)
      for (const x of [a.p.x, a.p.y, a.p.z, a.yaw, a.grip, a.cut])
        positions = (Math.imul(positions, 31) + Math.round(1e5 * x)) >>> 0
    }
  }
  const cost = process.cpuUsage(cpu)
  console.error(zone.slug, {
    msPerTick: +((performance.now() - started) / world.ticks).toFixed(3),
    cpuMs: Math.round((cost.user + cost.system) / 1000),
    rssMiB: Math.round(process.memoryUsage().rss / 2 ** 20),
  })
  console.log(
    [
      zone.slug,
      seed,
      population,
      seconds,
      world.eaten,
      world.catches,
      world.stats.escapes,
      firstCapture,
      positions,
      events,
    ].join(',')
  )
}
