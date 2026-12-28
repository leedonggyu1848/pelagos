import { Ecosystem, STEP } from './world.js'
import { Habitat } from './habitat.js'
import { Recording } from './recording.js'
import { updateMouth } from './encounters.js'

// The counterfactual pairing lives in an isolated tank. Use the normal
// steering, attack, contact and handling rules. Never modify the species
// database, the live terrain, its visitors, or the field-guide examples.
export function shellExperiment(live, result = 'crush') {
  if (!['slip', 'crush'].includes(result)) throw new RangeError('Unknown shell trial')
  const zone = live.world.zone
  if (zone.slug !== 'cambrian') return null
  const w = new Ecosystem(zone, new Habitat(zone, live.world.habitat))
  const a = w.animals[0]
  const b = w.animals.find((item) => item.id === 'trilobite')
  for (const animal of w.animals) {
    if (animal !== a && animal !== b) animal.respawn = 60
  }
  w.experiment = result
  a.experimentalPrey = b
  a.cooldown = 0.35
  a.satiety = 0.32
  a.yaw = a.spawnYaw = 0
  a.p.set(-3.75, -2.29, -0.86)
  b.yaw = b.spawnYaw = 0.38
  b.p.set(0, w.habitat.height(0, -0.86) + b.length * b.profile.clearance + 0.025, -0.86)
  for (const actor of [a, b]) {
    actor.lastPosition.copy(actor.p)
    updateMouth(actor)
    actor.lastMouth.copy(actor.mouth)
  }
  w.field.food.length = 0
  w.field.fall = 10
  w.field.nextBloom = 10
  const track = new Recording(w)
  for (let i = 0; i < Math.round(7 / STEP); i++) {
    w.tick()
    track.write()
  }
  return track
}
