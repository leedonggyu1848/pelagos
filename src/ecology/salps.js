import { cos, vec } from '../geometry.js'

// The body, the intake and the impulse all use the same local coordinates
// and phases. Each alternating pair shares a lateral attachment surface.
export const chainLength = 4.486
export const zooids = Array.from({ length: 9 }, (_, i) => ({
  x: (i - 4) * 0.437,
  y: i % 2 ? 0.212 : -0.212,
  phase: (i * 2.39996) % (2 * Math.PI),
}))

// The model contracts on falling sine. Offset jets smooth the aggregate
// velocity even though a single unit has no thrust during its intake.
export function jetThrust(cycle, units = zooids) {
  let thrust = 0
  for (const unit of units) thrust += Math.max(0, -cos(cycle + unit.phase))
  return (thrust * Math.PI) / units.length
}

export function makeIntakes(scale, length) {
  return zooids.map(({ x, y, phase }) => ({
    center: vec(x + 0.485, y, 0)
      .multiplyScalar(length / chainLength)
      .multiply(scale),
    phase,
  }))
}
