import { Ecosystem, STEP } from '../src/ecology/world.js'
import { scenes } from '../src/data.js'
import { Habitat } from '../src/ecology/habitat.js'
import { seabed } from '../src/terrain.js'
const duration = Number(process.argv[2] || 600)
const seeds = Number(process.argv[3] || 1)
const idx = process.argv[4]
for (const zone of scenes) {
  if (idx !== undefined && +idx !== zone.index) continue
  const hab = new Habitat(zone)
  if (!hab.pelagic) {
    const m = seabed({}, zone.index, hab)
    m.geometry.dispose()
    m.material.dispose()
  }
  const result = {
    counts: {},
    kills: {},
    minimum: 99,
    overlap: 0,
    reversed: 0,
    swim: 0,
    hunt: 0,
    panic: 0,
    visible: 0,
    pop: 0,
    frames: 0,
  }
  for (let j = 0; j < seeds; j++) {
    const w = new Ecosystem(zone, hab, 77813 + zone.index + j * 103)
    hab.dayPhase = 0.5
    hab.time = 0
    hab.sun = 1
    w.onEvent = (e) => {
      result.counts[e.type] = (result.counts[e.type] || 0) + 1
      if (e.type === 'capture') result.kills[e.a.id] = (result.kills[e.a.id] || 0) + 1
      if (
        process.env.TRACE &&
        e.time < 120 &&
        ['capture', 'chase', 'escape', 'lure', 'strike', 'evade', 'flash'].includes(e.type)
      )
        console.log(
          e.time.toFixed(1),
          e.type,
          e.a.slot,
          e.b?.slot,
          e.a.id,
          e.b?.id,
          e.a.mouth.distanceTo(e.b.p).toFixed(2)
        )
    }
    for (let i = 0; i < duration / STEP; i++) {
      w.tick()
      if (i % 3) continue
      result.frames++
      result.minimum = Math.min(result.minimum, w.count)
      const hero = w.animals[0]
      if (Math.abs(hero.p.x) < 4.6 && Math.abs(hero.p.y) < 2.37) result.visible++
      for (const a of w.animals) {
        if (a.respawn > 0) continue
        if (!Number.isFinite(a.p.lengthSq() + a.satiety + a.endurance)) throw new Error(a.id + ' not finite')
        if (a.vel.length() > 0.2) {
          result.swim++
          if (a.vel.dot(a.axis) < 0) result.reversed++
        }
        if (a.hunting) result.hunt++
        if (a.panic > 0 || a.warning > 0) result.panic++
        result.pop++
        for (const b of w.animals) {
          if (a.slot < b.slot && b.respawn <= 0 && a.p.distanceTo(b.p) < 0.89 * (a.radius + b.radius))
            result.overlap++
        }
      }
    }
  }
  const { counts, kills, minimum, swim, reversed, hunt, panic, visible, pop, frames, overlap } = result
  console.log(
    zone.name,
    JSON.stringify({
      counts,
      kills,
      minimum,
      overlap,
      percentHunt: +((100 * hunt) / pop).toFixed(2),
      percentEscape: +((100 * panic) / pop).toFixed(2),
      percentReverse: +((100 * reversed) / swim).toFixed(2),
      hero: +((100 * visible) / frames).toFixed(2),
    })
  )
}
