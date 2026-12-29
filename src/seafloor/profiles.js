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
function meadow(x, z) {
  const t = z + 0.627 * cos(x * 0.41)
  return (
    -3.572 +
    0.052 * Math.min(x * x * 0.42, 9) +
    0.164 * cos(0.732 * x + t * 0.452) +
    0.091 * sin(x * 2.766 + z * 1.273) +
    0.041 * cos(t * 3.582 + x * 1.22)
  )
}
function ramp(x, z) {
  const band = 0.78 * x + 0.466 * z
  return (
    -3.34 +
    0.521 * Math.tanh(-x * 0.25) -
    0.094 * cos(band * 1.531) +
    0.049 * cos(4.44 * z + 0.861 * x) +
    0.031 * sin(2.98 * band)
  )
}
function plain(x, z) {
  return (
    -3.422 +
    0.052 * cos(0.916 * x + 0.42 * z) +
    0.041 * sin(z * 2.236 + x * 0.342) +
    0.025 * sin(4.892 * x - 0.387 * z) +
    0.071 * cos(0.52 * x - 0.831 * z)
  )
}
// The near slope rises steeply on the western side. Steps along
// oblique bedding planes become ledges for scavengers and their prey.
function hadal(x, z) {
  const side = Math.sign(x)
  const wall =
    Math.abs(x - 0.376 * sin(0.63 * z)) - (5.684 + side * 0.671 + 0.68 * cos(0.459 * z + 0.153 * side))
  const ridge = Math.max(0, wall)
  const tilted = 2.119 * ridge - 0.224 * z + 0.132 * sin(2.27 * z + 0.491 * x)
  const ledge = 0.118 * Math.tanh(sin(tilted * 5.11) * 4.2)
  const grade = Math.max(
    0,
    ridge * (1.271 + 0.097 * cos(1.19 * z + side)) +
      Math.min(1, ridge) * (ledge + 0.31 * cos(1.77 * z + ridge))
  )
  const trench =
    -0.086 * cos(z * 0.871 + 0.246 * x) +
    0.029 * sin(5.441 * z - 0.785 * x) +
    0.028 * sin(4.012 * x + 3.129 * z)
  return -3.516 + trench + 0.197 * Math.min(1, x * x * 0.041) + Math.min(5.26, grade)
}
export const profiles = { hadal, plain, lagoon, gorge, meadow, ramp }

// The widely spaced outer sediment grid carries longer waves. Keep the
// inner profiles untouched and the trench walls continuous end to end.
export function bottomProfile(zone) {
  const inner = profiles[zone.bed] || floor
  if (zone.bed === 'hadal') return inner
  return (x, z) => {
    const distance = Math.max(Math.abs(x), Math.abs(z))
    if (distance <= 14) return inner(x, z)
    const shoal = -3.39 + 0.29 * sin(0.47 * x + 0.42 * z + zone.index) + 0.17 * cos(0.73 * z - 0.31 * x)
    if (distance >= 19) return shoal
    const t = (distance - 14) / 5
    return shoal + (inner(x, z) - shoal) * (1 - t * t * (3 - 2 * t))
  }
}
