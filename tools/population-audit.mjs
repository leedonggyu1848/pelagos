import { Ecosystem, STEP } from '../src/ecology/world.js'
import { scenes } from '../src/data.js'
import { Habitat } from '../src/ecology/habitat.js'
import { seabed } from '../src/terrain.js'

const span = Number(process.argv[2] || 480)
for (const zone of scenes) {
  const h = new Habitat(zone)
  if (!h.pelagic) {
    const m = seabed({}, zone.index, h)
    m.material.dispose()
    m.geometry.dispose()
  }
  const w = Ecosystem.live(zone, h)
  const metric = Object.fromEntries(
    zone.list.map((id) => [
      id,
      {
        count: 0,
        empty: 0,
        diet: 0,
        panic: 0,
        forage: 0,
        rest: 0,
        overlap: 0,
        meals: 0,
        sent: 0,
        swim: 0,
        cap: 0,
      },
    ])
  )
  w.onEvent = (e) => {
    if (e.type === 'compete' && e.b) metric[e.a.id].sent++
    if (e.type === 'capture') metric[e.a.id].cap++
  }
  const consume = w.field.consume.bind(w.field)
  w.field.consume = (a, f) => {
    const ok = consume(a, f)
    if (ok) metric[a.id].meals++
    return ok
  }
  for (let i = 0; i < span / STEP; i++) {
    w.tick()
    if (i % 6) continue
    for (const a of w.animals) {
      if (a.respawn > 0) continue
      const m = metric[a.id]
      m.count++
      if (a.satiety <= 0.001) m.empty++
      m.diet += a.satiety
      if (a.panic > 0 || a.warning > 0) m.panic++
      if (a.food) m.forage++
      if (a.rest > 0) m.rest++
      m.swim += a.vel.length()
      if (
        w.animals.some(
          (b) => b !== a && b.respawn <= 0 && a.p.distanceToSquared(b.p) < ((a.radius + b.radius) * 0.89) ** 2
        )
      )
        m.overlap++
    }
  }
  console.log(zone.name, '(fraction of active samples, meals and captures per species)')
  console.log('species        full% empty% seek% panic% rest% overlap% speed meals captures competition')
  for (const [id, m] of Object.entries(metric)) {
    console.log(
      id.padEnd(15),
      ...[m.diet, m.empty, m.forage, m.panic, m.rest, m.overlap].map((n) =>
        ((100 * n) / m.count).toFixed(2).padStart(6)
      ),
      (m.swim / m.count).toFixed(3),
      m.meals,
      m.cap,
      m.sent
    )
  }
}
