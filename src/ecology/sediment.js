// Fine, non-edible sediment. Sampling the same planted toes as the
// vertex shader keeps it in place through a turn or a backward step.
import { cos, sin, vec } from '../geometry.js'
import { smoothstep } from './habitat.js'

const offset = vec(),
  toe = vec()

function worldToe(a, i) {
  const { mesh, gait } = a
  return toe
    .copy(gait.feet[i].rest)
    .multiplyScalar(a.length)
    .addScaledVector(offset.fromArray(mesh.material.uniforms.feet.value, i * 3), mesh.scale.x)
    .applyQuaternion(mesh.quaternion)
    .add(mesh.position)
}

// Tiny contacts are smaller than one texel in the dive's shadow map.
// Only the walker in a close-up needs this finer scale of occlusion.
export function contactShade(water, a) {
  water.footCount.value = 0
  if (!a?.gait || a.gait.feet.length < 6 || !a.mesh.visible || a.respawn > 0 || a.riding) return
  const count = (water.footCount.value = a.gait.feet.length)
  water.footRadius.value =
    a.length * (a.strategy === 'deposit' ? 0.062 : a.id === 'trilobite' ? 0.034 : 0.046)
  for (let i = 0; i < count; i++) worldToe(a, i).toArray(water.contactFeet.value, 3 * i)
}

export function drawSediment(a, habitat, time, dots) {
  if (!a.low || a.respawn > 0 || a.riding || !a.mesh.visible) return
  const { mesh, length, vel } = a
  const u = mesh.material.uniforms
  const speed = Math.hypot(vel.x, vel.z)
  const work = speed + 0.16 * length * Math.abs(u.curve.value)
  const strength = smoothstep(work, 0.012, 0.093) * u.fade.value
  if (strength <= 0) return
  const feet = a.gait?.feet
  const stepping = feet?.length >= 6
  const count = stepping ? Math.min(13, feet.length) : 13
  const scale = Math.min(1.2, length)
  for (let i = 0; i < count; i++) {
    const age = (i * 0.819 + time * 1.31 + a.phase) % 1
    let f = 0.093 * strength * smoothstep(age, 0, 0.14) * (1 - age)
    let x, y, z
    if (stepping) {
      const j = Math.floor(((i + 0.5) * feet.length) / count)
      worldToe(a, j)
      y = habitat.toeHeight(toe.x, toe.z)
      f *= 1 - smoothstep(Math.abs(toe.y - y) / length, 0.004, 0.027)
      if (a.strategy === 'ride') f *= 1 - smoothstep(u.bite.value, 0, 0.22)
      if (f <= 0) continue
      x = toe.x + age * scale * 0.087 * cos(i * 4.1)
      z = toe.z + age * scale * 0.087 * sin(i * 4.1)
    } else {
      const back = (0.07 + age * length * 0.39) / Math.max(0.07, speed)
      x = mesh.position.x - vel.x * back + scale * 0.21 * cos(i * 4.1 + age)
      z = mesh.position.z - vel.z * back + scale * 0.16 * sin(i * 3.97 + age)
      y = habitat.height(x, z)
    }
    dots.put(x, y + scale * (0.021 + age * 0.19), z, f, f * 0.8, f * 0.56, scale * (0.093 + age * 0.115))
  }
}
