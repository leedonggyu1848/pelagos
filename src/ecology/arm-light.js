import { spread, wave } from '../models/vampire-arms.js'
import { vec, sin } from '../geometry.js'
import { drive, orientation } from './anatomy.js'
import { smoothstep } from './habitat.js'

// The eight points come from the same scalloped web and stroke as the mesh.
// The contact stimulus is represented by a nearby user pulse.
const tips = Array.from({ length: 8 }, (_, i) => ({ base: vec(...spread(1, i / 8)), stroke: wave(1, i / 8) }))
const tip = vec()
function position(a, time, i, rendered) {
  const {
    base,
    stroke: [x, y, z, phase],
  } = tips[i]
  const u = rendered && a.mesh.material.uniforms
  const cycle = rendered ? u.cycle.value : a.phase + a.heartbeat
  const amp = sin(cycle + phase) * (0.88 + 0.34 * (rendered ? u.drive.value : drive(a)))
  tip.set(base.x + x * amp, base.y + y * amp, base.z + z * amp)
  const closure = (rendered ? u.bite.value : a.grip) * smoothstep(tip.x, 0.64, 2.39)
  tip.x -= 0.33 * closure
  tip.y *= 1 - 0.56 * closure
  tip.z *= 1 - 0.56 * closure
  if (rendered)
    return tip.multiplyScalar(a.mesh.scale.x).applyQuaternion(a.mesh.quaternion).add(a.mesh.position)
  return tip
    .multiplyScalar(a.length / 3.81346)
    .applyEuler(orientation(a, time, a.yaw, a.pitch, a.bank))
    .add(a.p)
}
export function armDisplay(w, a, d) {
  a.flash = 1.64
  if (d > 0.26 * a.length || w.time < (a.mucusAt ?? 0)) {
    w.emit('flash', a, null, { p: a.p, origin: 'armTips' })
    return
  }
  a.mucusAt = w.time + 18
  a.emitSpray = releaseMucus
}
function releaseMucus(w, a) {
  const spray = tips.map((_, i) => {
    const p = position(a, w.time, i, false).clone()
    const v = vec()
      .subVectors(p, a.p)
      .normalize()
      .multiplyScalar(0.7 + 0.42 * a.length)
    return { p, v }
  })
  w.emit('spray', a, null, { p: a.p, origin: 'mucus', spray, drift: w.habitat.flow(a.p, vec(), a) })
}
export function drawTips(a, t, dots) {
  const flash = a.mesh.material.uniforms.alarm.value
  if (!flash) return
  for (let i = 0; i < tips.length; i++) {
    const p = position(a, t, i, true)
    const energy = Math.min(1, flash * 2) * (0.85 + 0.15 * sin(9 * t + i))
    dots.put(p.x, p.y, p.z, 0.4 * energy, 2 * energy, 3 * energy, -0.08 * a.length)
    dots.put(p.x, p.y, p.z, 0.08 * energy, 0.47 * energy, 0.69 * energy, -0.17 * a.length)
  }
}
