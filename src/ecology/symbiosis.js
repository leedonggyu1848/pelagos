import { clamp, lerp } from './habitat.js'
import { sin } from '../geometry.js'

// A dimensionless mixing model, not temperature in degrees. Diffuse seepage
// supplies reduced sulfur around the vent base. Farther up the column most
// of the fluid is transported in a narrower plume displaced by the current.
export function ventFraction(h, p) {
  const { x, y, z } = p
  let cold = 1
  const up = Math.max(0, y + 3.43)
  for (const [vx, vz, height] of h.vents) {
    const dx = x - vx - 0.183 * up * h.current
    const dz = z - vz
    const d2 = dx * dx + dz * dz
    if (d2 > 36) continue
    const flux = 0.834 + 0.114 * sin(h.time * 0.642 + vx) + 0.048 * sin(h.time * 1.562 + vz)
    const above = Math.max(0, up - height)
    const diffuse = 0.837 * Math.exp(-d2 / (3.31 + up * 0.177) - 0.264 * up)
    const jet = Math.exp(-d2 / (0.457 + 0.162 * above) - 0.436 * above)
    cold *= 1 - flux * (diffuse + (1 - diffuse) * jet)
  }
  return 1 - cold
}

// Oxidation needs both substrates. Neither undiluted fluid nor cold
// water alone supports symbiotic production. A closed plume stops uptake.
export function mixingYield(vent) {
  return 4 * vent * (1 - vent)
}
export function exchange(w, a, dt) {
  const p = a.anchored ? a.mouth : a.p
  const fraction = ventFraction(w.habitat, p)
  const capacity = mixingYield(fraction) * (a.anchored ? (1 - a.grip) ** 2 : 1)
  a.exchange = lerp(a.exchange, capacity, 1 - Math.exp(-dt * (capacity < a.exchange ? 6.4 : 1.35)))
  const gain = a.anchored ? 0.0069 : 0.012
  a.satiety = clamp(a.satiety + dt * gain * a.exchange * (1 - 0.91 * a.satiety), 0, 1)
  if (a.anchored && a.grip < 0.15 && a.hold <= 0)
    a.mode = a.exchange > 0.19 ? '공생 세균에 물질 공급' : '아가미 펼치기'
}
