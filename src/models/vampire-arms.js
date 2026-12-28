import { PI, tau, sin, cos } from '../geometry.js'
export const spread = (u, v, inset = 0) => {
  const a = tau * v
  const rib = (0.5 + 0.5 * cos(a * 8)) ** 4
  const chord = 1 - (0.5 - 0.5 * cos(a * 8)) ** 0.36
  const reach = u * (1.641 + 0.566 * chord * u ** 2)
  const beam =
    0.329 + 0.961 * u ** 1.184 + 0.102 * sqrtSin(u) + 0.109 * chord * u ** 0.7 + 0.053 * rib - 0.057 * inset
  const r = beam - 0.125 * chord * u ** 11
  const y = r * cos(a)
  return [
    -0.481 + 0.869 * reach + y * 0.488,
    0.191 - 0.562 * reach + y * 0.824 - 0.109 * u ** 2 + 0.078 * sin(3 * a + 0.6) * u ** 2,
    r * sin(a),
  ]
}
function sqrtSin(u) {
  return Math.sqrt(Math.max(0, sin(PI * u)))
}
export const wave = (u, v) => [-0.081 * u, 0.165 * u, 0.078 * u, v * tau * 2.0 + 2.714 * u]
