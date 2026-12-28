import { spines } from '../models/swimming.js'
import { vec, sin, cos } from '../geometry.js'
import { clamp, lerp } from './habitat.js'

// The skull follows the actual heading used for contact. Behind it the
// two successive sections lag, so reversing a turn produces an S bend
// until the old curvature has travelled off the tail.
export const turnChannels = ['foreTurn', 'aftTurn', 'lookAcross', 'lookUp']
const delta = vec()
export function trackTurn(a, dt) {
  if (!spines[a.id]) return
  if (a.turnGeneration !== a.generation) {
    a.turnGeneration = a.generation
    for (const name of turnChannels) a[name] = 0
  }
  const moving = a.respawn <= 0
  const response = 1 / Math.sqrt(clamp(a.length, 0.64, 4.8))
  const curve = moving ? clamp(a.yawRate * 0.54, -1, 1) : 0
  a.aftTurn = lerp(a.aftTurn, a.foreTurn, 1 - Math.exp(-dt * 7 * response))
  a.foreTurn = lerp(a.foreTurn, curve, 1 - Math.exp(-dt * 17 * response))
  // Project into the animal's current sagittal and transverse planes.
  // A small search movement persists while looking for a new target.
  const target = a.hunting?.p ?? a.food?.p ?? a.danger?.p ?? a.lureTarget?.p ?? a.routine?.partner?.p
  let across = 0,
    up = 0
  if (moving && target && !a.handling) {
    delta.subVectors(target, a.mouth)
    const x = cos(a.yaw) * delta.x - sin(a.yaw) * delta.z
    const z = sin(a.yaw) * delta.x + cos(a.yaw) * delta.z
    const y = delta.y * cos(a.pitch) - x * sin(a.pitch)
    const size = Math.max(0.043 * a.length, delta.length())
    across = clamp((z * 1.38) / size, -1, 1)
    up = clamp((y * 1.32) / size, -1, 1)
  } else if (moving) {
    across = 0.16 * sin(a.heartbeat * 0.58 + a.phase) - 0.42 * curve
    up = 0.14 * cos(a.heartbeat * 0.4 + a.phase)
  }
  const gain = 1 - Math.exp(-dt * (target ? 24 : 7))
  a.lookAcross = lerp(a.lookAcross, across, gain)
  a.lookUp = lerp(a.lookUp, up, gain)
}
