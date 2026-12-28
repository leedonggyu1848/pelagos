import assert from 'node:assert/strict'
import { scenes, species } from '../src/data.js'
import { Habitat } from '../src/ecology/habitat.js'
import { tank, exercises, partners } from '../src/lab/tank.js'
import { seabed } from '../src/terrain.js'
import { Recording } from '../src/ecology/recording.js'
const config = {
  x: -2,
  y: 0,
  z: 0,
  dx: 3.5,
  dy: -0.4,
  dz: 0,
  yaw: 0,
  turn: 0,
  seed: 737,
  satiety: 0.3,
  endurance: 1,
}
const tested = new Set()
for (const z of scenes) {
  const hab = new Habitat(z)
  if (!hab.pelagic) {
    const m = seabed({}, z.index, hab)
    m.geometry.dispose()
    m.material.dispose()
  }
  for (const id of z.list) {
    for (const task of Object.keys(exercises(z, id))) {
      tested.add(id)
      const other = partners(z, id, task)[0]
      const w = tank(z, new Habitat(z, hab), { ...config, id, task, other, food: species[id].foods[0] })
      const f = new Recording(w)
      assert(w.lab && !w.isLive)
      if (task === 'contact') assert.equal(w.catches, 1, id + ' contact')
      for (let j = 0; j < 30; j++) {
        w.tick()
        f.write()
      }
      if (task === 'particle') assert(w.eaten, id + ' intake')
      if (!w.animals.every((a) => Number.isFinite(a.p.lengthSq() + a.mouth.lengthSq()))) throw Error(id)
    }
  }
}

assert.equal(tested.size, Object.keys(species).length)
console.log(tested.size, 'species tested in isolated tanks')
