import { cos, sin } from '../geometry.js'

// These are also sampled into the simulation's terrain height field, so
// particles, bottom dwellers and the moving camera meet the same relief.
export function floor(x, z) {
  return -3.35 + 0.083 * sin(3 * x + z) + 0.11 * cos(z * 2 - x) + 0.061 * sin(4 * z + 2 * x)
}

function lagoon(x, z) {
  const channel = x - 0.72 * sin(z * 0.562)
  const terraces = Math.min(0.51, 0.018 * channel * channel)
  const wave = z * 7.12 - x * 1.22 + 0.73 * cos(x * 0.896 + z * 0.58) + 0.55 * sin(2.416 * x) * cos(0.88 * z)
  return (
    -3.19 +
    terraces +
    0.126 * sin(x * 1.71 + 0.356 * z) -
    0.129 * cos(z * 0.711 + x * 0.654) +
    0.052 * cos(wave)
  )
}
function gorge(x, z) {
  const wall = x + 0.44 * sin(0.514 * z)
  const slope = Math.min(1, wall * wall * 0.042)
  return (
    -3.782 +
    0.87 * slope -
    0.141 * cos(0.933 * z) +
    0.113 * sin(1.8 * x - 1.22 * z) +
    0.052 * sin(5.37 * z - 0.97 * x)
  )
}
export const profiles = { lagoon, gorge }
