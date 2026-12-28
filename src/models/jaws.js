import { cos, sin, PI, tau } from '../geometry.js'
import { clamp } from './forms.js'

// Model-space pivot shared by the mesh builders and the animated jaw.
// swing and open are visual excursions in radians, not measured values.
export const hinges = {
  dunkleo: { hinge: 1.35, corner: -0.187, swing: 0.419, open: 0.316, neck: [0.46, 0.68, 0.157] },
  angler: { hinge: 0.882, corner: -0.472, swing: 0.653, open: 0.269, protraction: 0.235 },
  viper: { hinge: 1.529, corner: -0.107, swing: 0.443, open: 0.243 },
}

// Species without a deep open gape use a separate lower rim. Negative
// grip opens a predatory strike. Small particle feeders also use a short
// positive intake pulse. The marker is distinct from fin, foot and eye rigs.
export const jawRig = () => [0, 0, 0, -45]
export const rims = {
  shark: [1.643, -0.197, 0.491, 0],
  grenadier: [1.697, -0.443, 0.289, 1],
  lantern: [1.769, -0.211, 0.265, 1],
  canobius: [1.65, -0.071, 0.219, 1],
  palaeoniscum: [1.594, -0.079, 0.162, 1],
  hatchet: [1.963, 0.352, 0.175, 1],
}

// Join the two lips across the midline, including the underside visible
// from below during a suction stroke. The jaw rig stays active throughout.
export function chin(b, path, skin, depth) {
  b.sail(
    (u, v, q) => {
      const i = u * (path.length - 1)
      const j = Math.min(path.length - 2, Math.floor(i))
      const [x, y, z] = path[j].map((a, k) => a + (i - j) * (path[j + 1][k] - a))
      const width = 2 * v - 1
      const center = 1 - width * width
      return [x + 0.24 * z * u * center, y + depth * (0.43 * q - center * (1 - u)), z * width]
    },
    (u, v, [x, y, z]) => b.tint(skin, 0.84 + 0.15 * sin(PI * v) + 0.018 * cos(35 * x)),
    8,
    16,
    18
  )
}

// Match both edges to the existing curved snout. The floor of the mouth
// and the chin are one hinged piece, with a stationary upper palate.
export function ventralJaw(b, shape, id) {
  const shark = id === 'shark'
  const [hinge] = rims[id]
  const length = shark ? 0.49 : 0.657
  const skin = shark ? '#c1af9d' : '#b98d7c'
  const path = (u, v) => {
    const arch = sin(PI * v)
    const x = hinge + length * arch ** 0.79 * u - 0.219 * (1 - u)
    const [cy, h, w] = shape.ring(x)
    const z = (0.79 + 0.12 * u) * cos(PI * v)
    return [x, cy - h * Math.sqrt(1 - z * z) - 0.006 + 0.08 * (1 - u) ** 3, w * z]
  }
  for (const lower of [false, true]) {
    if (lower) b.rig(jawRig)
    const edge = (u, v) => {
      const [x, y, z] = path(u, v)
      const slack = sin(PI * u) * sin(PI * v)
      return [x, y - (lower ? 0.022 * u + 0.011 * slack : 0), z]
    }
    b.grid(
      12,
      30,
      edge,
      (u, v) => b.mix('#190e14', '#693332', 0.12 + 0.32 * u + 0.058 * cos(PI * v * 22)),
      24
    )
    const lip = Array.from({ length: 39 }, (_, i) => edge(1, i / 38))
    b.tube(
      lip,
      (u) => 0.008 + (lower ? 0.018 : shark ? 0.006 : 0.019) * sin(PI * u),
      lower ? skin : shark ? '#612f2c' : '#976e5d',
      8,
      9
    )
    if (lower)
      b.grid(
        13,
        30,
        (u, v) => {
          const [x, y, z] = edge(u, v)
          const depth = sin(PI * v) ** 0.61 * sin(PI * u) ** 0.68
          return [x, y - (shark ? 0.071 : 0.082) * depth, z * (1 + 0.052 * depth)]
        },
        (u, v) => b.tint(skin, 0.82 + 0.15 * sin(PI * v) + 0.055 * sin(36 * v)),
        8
      )
    if (shark)
      for (let j = 0; j < 15; j++) {
        const v = 0.115 + (0.77 * j) / 14
        const [x, y, z] = edge(0.92, v)
        b.fringe(j)
        b.spine(
          [
            [x, y, z],
            [x - 0.016, y + (lower ? 1 : -1) * (0.027 + 0.026 * sin(PI * v)), 0.93 * z],
          ],
          0.011,
          '#e9dcbd',
          12,
          4,
          6
        )
      }
    b.detail()
    b.rig(null)
  }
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
