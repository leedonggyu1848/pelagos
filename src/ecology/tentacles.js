// Sea cucumbers have at most fourteen walking podia. The remaining ten
// vectors in the same uniform array drive the ring around the mouth.
import { vec, cos, sin, tau } from '../geometry.js'
import { clamp, smoothstep } from './habitat.js'

export const FIRST_TENTACLE = 14
const tip = vec(),
  world = vec()

// Start each probe in a different part of the circle. The tips linger
// on the bed, then fold in toward the mouth as the animal gathers food.
export function probeBed(geometry, u, time, mesh, habitat) {
  const ring = geometry?.userData.tentacles
  if (!ring) return
  const { mouth, tips } = ring
  for (let i = 0; i < tips.length; i++) {
    const phase = (i * tau) / tips.length
    const wave = phase + time * 3.09
    const lift = Math.max(0, sin(wave)) ** 2
    const pull = smoothstep(u.bite.value, 0.16 + 0.12 * cos(phase), 0.88)
    tip.copy(tips[i])
    tip.x += 0.091 * cos(wave)
    tip.z += 0.039 * sin(phase - 0.87 * wave)
    let down = -0.09
    if (habitat) {
      world.copy(tip).multiplyScalar(mesh.scale.x).applyQuaternion(mesh.quaternion).add(mesh.position)
      const floor = habitat.toeHeight(world.x, world.z)
      const vertical = cos(mesh.rotation.x) * cos(mesh.rotation.z)
      down = (floor - world.y) / (mesh.scale.x * vertical) + 0.024
    }
    tip.y += clamp(down, -0.44, 0.41) + 0.125 * lift
    tip.lerp(mouth, 0.76 * pull)
    tip.sub(tips[i]).toArray(u.feet.value, (FIRST_TENTACLE + i) * 3)
  }
}

// Pick the same finger on every seek from the initial contact in body
// coordinates. Follow its actual animated endpoint until the handoff.
export function gatherDeposit(a, event, progress, out) {
  const { mesh } = a
  const ring = mesh.userData.full?.userData.tentacles
  if (!ring) return false
  const { mouth, tips } = ring
  let nearest = 0,
    best = Infinity
  tip.copy(event.offset).multiplyScalar(a.length / mesh.scale.x)
  for (let i = 0; i < tips.length; i++) {
    const distance = tip.distanceToSquared(tips[i])
    if (distance >= best) continue
    best = distance
    nearest = i
  }
  tip.fromArray(mesh.material.uniforms.feet.value, 3 * (FIRST_TENTACLE + nearest)).add(tips[nearest])
  tip.lerp(mouth, smoothstep(progress, 0.35, 0.69))
  tip.multiplyScalar(mesh.scale.x).applyQuaternion(mesh.quaternion).add(mesh.position)
  out.copy(event.p).lerp(tip, smoothstep(progress, 0, 0.23))
  return true
}
