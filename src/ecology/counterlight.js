import { clamp, smoothstep } from './habitat.js'
import { cos } from '../geometry.js'

// Relative downwelling light. Observation lamps do not change the field
// sensed by the fish. The layer is several metres thick at scene scale.
export function downwelling(habitat, p) {
  return clamp(habitat.illumination * (2.154 + 0.079 * p.y), 0, 1)
}
export function adaptLight(habitat, a, dt) {
  const target = downwelling(habitat, a.p)
  const rate = target > a.radiance ? 1.61 : 2.43
  a.radiance += (target - a.radiance) * (1 - Math.exp(-rate * dt))
}

// Only a predator beneath the photophores can lose the silhouette.
// Mismatched emission after a light change temporarily reveals the animal.
export function silhouette(habitat, a, elevation) {
  const below = smoothstep(elevation, 0.113, 0.877)
  const background = downwelling(habitat, a.p)
  const beam = a.radiance * cos(a.bank) ** 2 * cos(a.pitch) ** 2
  const error = Math.abs(background - beam)
  const match = 1 - smoothstep(error, 0.018, 0.43)
  return 1 - below * (0.48 * match * Math.sqrt(background) - 0.24 * Math.max(0, beam - background))
}
