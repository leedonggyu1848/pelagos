import { cos, sin, PI, tau } from '../geometry.js'
import { clamp } from './forms.js'

// Model-space pivot shared by the mesh builders and the animated jaw.
// swing and open are visual excursions in radians, not measured values.
export const hinges = {
  dunkleo: { hinge: 1.35, corner: -0.187, swing: 0.419, open: 0.316, neck: [0.46, 0.68, 0.157] },
  angler: { hinge: 0.882, corner: -0.472, swing: 0.653, open: 0.269, protraction: 0.235 },
  viper: { hinge: 1.529, corner: -0.107, swing: 0.443, open: 0.243 },
}

// An open mouth is two continuous surfaces, each going from the skull to
// the rim of the gape and then folding back into the pharynx. Attach lips,
// keratin plates and teeth to that same rim before applying the jaw joint.
export function jaws(b, d) {
  const { grid, tube, mix, tint, oval, rig } = b
  const { hinge, x0, y0, top, bottom, w, corner, upper, lower, skin, base, lip } = d
  const thick = d.thick
  const paint = (u, v) =>
    mix('#190a0e', '#54212b', 0.142 + 0.392 * (1 - u) ** 3 + 0.181 * cos(v * 27 * PI) ** 4)
  const face = (up, u, v) => {
    const a = v * PI
    const c = cos(a)
    const f = Math.max(0, sin(a))
    const edge = up ? upper : lower
    const xTip = hinge + (edge[0] - hinge) * f ** (up ? d.jawCurve || 0.989 : 0.833)
    const yTip =
      corner +
      (edge[1] - corner) * f ** (up ? d.muzzle || 1 : 0.826) +
      (up ? 0.018 : (d.floorBow ?? 0.079)) * sin(f * PI)
    const x = x0 + (xTip - x0) * u
    const yBase = y0 + f * ((up ? top : bottom) - y0)
    const swell = sin(u * PI)
    const y = yBase * (1 - u) + yTip * u + f ** 0.52 * swell * (up ? d.arch : -d.chin)
    const z = w * c * (1 - 0.23 * u + 0.107 * swell + 0.072 * f * u)
    return [x, y, z]
  }
  const joint = (x, y, z) => [0, -0.031 * Math.max(0.001, x - 0.79), 0, 0.55]
  const edge = (up, v) => face(up, 1, v)
  const pharynx = [x0 - 0.064, y0 - 0.07, 0]
  for (const up of [true, false]) {
    if (!up) rig(joint)
    const color = (u, v, p) =>
      tint(
        mix(skin, base, clamp(0.193 + 0.351 * cos(v * 11 + u * 5) ** 4 + 0.13 * sin(u * 9))),
        up ? 1 : 0.719
      )
    grid(39, 64, (u, v) => face(up, u, v), color, d.kind || 8)
    grid(
      28,
      64,
      (u, v) => {
        const [x, y, z] = edge(up, v)
        const k = 1 - u
        const r = sin(PI * u)
        return [
          k * x + u * pharynx[0] - 0.108 * r,
          k * y + u * pharynx[1] + r * sin(PI * v) * (up ? 0.112 : -0.095) + 0.012 * r * sin(v * PI * 18),
          z * k ** 0.74,
        ]
      },
      paint,
      24
    )
    const path = Array.from({ length: 75 }, (_, i) => edge(up, i / 74))
    tube(
      path,
      (u) => thick * (0.61 + 0.419 * sin(PI * u)),
      (u, v) => tint(lip, 0.891 + 0.159 * cos(v * tau * 2) + 0.073 * cos(u * 26)),
      8,
      12
    )
    const band = Array.from({ length: 59 }, (_, i) => face(up, 0.91, i / 58))
    tube(band, (u) => thick * (0.189 + 0.388 * sin(PI * u)), mix(lip, base, 0.617), 8, 8)
    for (let j = 0; j < 4; j++) {
      const t = 0.11 + 0.106 * j
      const line = path.map(([x, y, z], i) => [
        x * (1 - t) + t * pharynx[0] - 0.067 * sin(t * PI),
        y * (1 - t) + pharynx[1] * t + sin((i * PI) / 74) * (up ? 0.046 : -0.062) * sin(t * PI),
        z * (1 - t) ** 0.77,
      ])
      tube(line, (u) => thick * (0.21 + 0.116 * sin(u * PI)), '#53202d', 24, 8)
    }
    rig(null)
  }
  oval(x0 + 0.056, y0, 0, 0.129, (top - bottom) * 0.285, w * 0.866, '#1c0b15', 24, 24)
  return { face, edge, joint }
}

export function needles(b, mouth, random, angler) {
  const { edge, joint } = mouth
  const { spine, rig, mix } = b
  for (const up of [true, false]) {
    if (!up) rig(joint)
    const count = angler ? (up ? 25 : 28) : up ? 19 : 20
    for (let i = 1; i < count; i++) {
      const v = (i + (random() - 0.5) * 0.32) / count
      const f = sin(PI * v),
        sign = up ? -1 : 1
      const [x, y, z] = edge(up, v)
      const fang = !angler && (up ? i === 7 || i === 12 : i === 8 || i === 12)
      const length = fang
        ? up
          ? 0.331
          : 0.205
        : (0.093 + (angler ? 0.352 : 0.113) * f) * (0.514 + 0.603 * random())
      const r = fang ? 0.032 : (angler ? 0.029 : 0.019) * (0.596 + 0.443 * random())
      const offset = angler ? (up ? 0.008 : 0.046) : 0.014
      const curve = (up ? (angler ? 1.812 : 1) : 0.781) * length
      spine(
        [
          [x - offset, y, z * 0.982],
          [x - offset + curve * 0.137, y + sign * length * 0.32, z * 0.953],
          [x - offset + curve * 0.157, y + sign * length * 0.743, z * 0.88],
          [x - offset + curve * (angler && up ? 0.041 : -0.106), y + sign * length, z * 0.783],
        ],
        r,
        (u, v) => mix('#8b6e61', '#e0e2d8', 0.178 + 0.789 * u ** 0.49),
        12,
        8,
        8
      )
      if (angler && i % 2 === 0) {
        spine(
          [
            [x - 0.113, y, z * 0.943],
            [x - 0.104, y + sign * length * 0.35, z * 0.881],
            [x - 0.157, y + sign * length * 0.68, z * 0.776],
          ],
          r * 0.631,
          (u) => mix('#523c39', '#c5c6c4', u),
          12,
          5,
          7
        )
      }
    }
    rig(null)
  }
}
