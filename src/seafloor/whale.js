import { cos, sin, PI, tau, randomSource } from '../geometry.js'
import { sediment, fragments, outcrop } from './geology.js'

// The skull is at the left of the dive. A short, compressed neck leads to
// the rib-bearing vertebrae. The last tail bones lie part-buried in mud.
export const backboneZ = (x) => -1.786 - 0.149 * x + 0.321 * cos(0.741 * x) - 0.38 * sin(0.562 * x)
const bone = 8,
  tissue = 9
function member(ctx, points, radius, hue = '#d7c69c', sides = 9) {
  const { b, habitat } = ctx
  const thick = typeof radius === 'number' ? () => radius : radius
  const count = points.length - 1
  b.tube(
    points,
    thick,
    (u, v) => b.tint(hue, 0.78 + 0.166 * sin(PI * u) + 0.112 * cos(7 * tau * v + 0.581 * sin(7 * u))),
    bone,
    sides
  )
  for (let i = 0; i < count; i++) habitat.addBone(points[i], points[i + 1], thick((i + 0.5) / count))
}

function skull(ctx) {
  const { b, habitat } = ctx
  const x0 = -3.516,
    z0 = backboneZ(-3.1)
  const y0 = habitat.ground(x0, z0) + 0.51
  const local = (x, y, z) => [x0 + x, y0 + y, z0 + z - 0.246 * x]
  // Weathered cranium, occipital condyles and paired palatal bones.
  b.oval(...local(0.024, 0.211, 0), 0.657, 0.521, 0.531, '#d5bf90', bone, 32, -0.278)
  b.oval(...local(-0.341, 0.284, 0), 0.493, 0.435, 0.636, '#dac598', bone, 31, 0.153)
  habitat.addRock(x0 - 0.117, y0 - 0.112, z0, 0.761, 0.868)
  member(
    ctx,
    [local(-0.441, 0.39, 0), local(-1.279, 0.351, 0), local(-2.466, 0.284, 0), local(-3.242, 0.138, 0)],
    (u) => 0.186 * (1 - 0.846 * u),
    '#c9b185',
    13
  )
  for (const s of [-1, 1]) {
    b.oval(...local(0.511, 0.066, 0.161 * s), 0.14, 0.201, 0.112, '#b39164', bone, 12)
    // An arch around the orbit. Keep the cavity open.
    const ring = Array.from({ length: 26 }, (_, i) => {
      const a = (tau * i) / 25
      return local(-0.276 + 0.367 * cos(a), 0.123 + 0.211 * sin(a), s * (0.636 - 0.079 * cos(a)))
    })
    member(ctx, ring, (u) => 0.092 + 0.035 * sin(PI * u) ** 2, '#bfa57f', 10)
    member(
      ctx,
      [
        local(0.114, 0.159, s * 0.36),
        local(-0.136, 0.393, s * 0.689),
        local(-0.41, 0.381, s * 0.756),
        local(-0.852, 0.312, s * 0.46),
      ],
      (u) => 0.074 + 0.096 * sin(PI * u),
      '#dfc79c',
      10
    )
    // Broad upper jaw tapers into a long, forked rostrum.
    const rostrum = (u, v) => {
      const x = -0.389 - 2.813 * u
      const y = 0.325 + 0.156 * sin(PI * u) - 0.25 * u * u
      const w = (0.547 - 0.395 * u) ** 1.211
      const r = 0.079 + 0.068 * cos(PI * u)
      return local(
        x,
        y + r * cos(v * tau) - 0.031 * sin(v * tau * 3),
        s * (0.152 + 0.277 * (1 - u) + w * sin(v * tau))
      )
    }
    b.grid(
      32,
      26,
      rostrum,
      (u, v) => b.tint('#e6d7ad', 0.778 + 0.137 * cos(11 * v) + 0.079 * sin(27 * u)),
      bone,
      true
    )
    for (let i = 0; i < 22; i++) habitat.addBone(rostrum(i / 22, 0), rostrum((i + 1) / 22, 0), 0.132)
    // The lower jaws have fallen apart and rest on opposite sides of the mud strip.
    const mandible = Array.from({ length: 38 }, (_, i) => {
      const t = i / 37
      const dz = s * (0.758 + 0.312 * sin(PI * t) - 0.649 * t ** 2 + 0.068 * s)
      const a = local(0.039 - 3.451 * t + 0.128 * s, -0.219, dz)
      a[1] = habitat.ground(a[0], a[2]) + 0.037 + 0.169 * sin(t * PI) + 0.134 * (1 - t) ** 6
      return a
    })
    member(ctx, mandible, (u) => 0.088 + 0.094 * (1 - u) ** 6 - 0.056 * u ** 12, '#d1b887', 13)
    b.oval(...mandible[1], 0.233, 0.139, 0.144, '#bda477', bone, 12, 0.421)
    b.oval(...mandible[3], 0.171, 0.034, 0.082, '#d1b782', bone, 12, -0.623)
  }
  // Folds of remaining connective tissue fade as the food pool shrinks.
  for (let i = 0; i < 10; i++) {
    const a = i * 2.39996
    b.oval(
      ...local(-0.208 + 0.552 * cos(a), 0.228 + 0.077 * sin(a), 0.492 * sin(a)),
      0.31,
      0.111,
      0.161,
      '#80544a',
      tissue,
      11,
      0.45 * sin(a)
    )
  }
}

function rib(ctx, centre, index, s) {
  const { habitat, b } = ctx
  const [x, y, z] = centre
  const span = Math.sin((PI * (index + 2)) / 17)
  const width = 0.577 + 0.614 * span
  const lean = 0.091 + (0.414 * index) / 13
  const dropped = (index === 11 && s > 0) || (index === 2 && s < 0)
  const end = habitat.ground(x + lean, z + width * s) - 0.106
  const path = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20
    const a = t * PI * 0.648
    const dx = lean * t + 0.112 * sin(a) - 0.073 * span
    const dz = 0.116 + width * sin(a) + (0.064 * index) / 13
    const lift = dropped ? 0.118 : 0.171 + 0.271 * span
    const top = y + 0.041 + lift * sin(PI * t) - 0.117 * t
    const h = (1 - t * t) * top + t * t * end
    return [
      x + dx,
      dropped ? end + 0.109 * sin(a) + 0.28 * (1 - t) ** 3 : h,
      z + dz * s * (dropped ? 1.16 : 1),
    ]
  })
  member(ctx, path, (t) => 0.036 + 0.016 * span + 0.026 * (1 - t) ** 3 + 0.013 * t ** 7, '#d6bf94')
  if (index % 4 === 0)
    b.tube(
      path.slice(0, 11),
      (u) => 0.126 * (1 - 0.73 * u),
      (u) => b.mix('#7f4f3d', '#b98166', u),
      tissue,
      9
    )
}

function vertebrae(ctx) {
  const { habitat, b, rng } = ctx
  const buds = { b, rng: randomSource(12644) }
  let x = -2.977
  for (let i = 0; i < 52; i++) {
    const neck = i < 7,
      thorax = i >= 7 && i < 20,
      tail = Math.max(0, (i - 31) / 21)
    const spacing = neck ? 0.096 : i < 20 ? 0.215 : i < 31 ? 0.258 : 0.249 - 0.186 * tail
    x += spacing
    const z = backboneZ(x) + 0.043 * sin(i * 3.073) + sin(7 * tail) * tail * 0.172
    const r = (neck ? 0.234 : 0.178 + 0.038 * sin((PI * i) / 37)) * (1 - 0.761 * tail)
    const floor = habitat.ground(x, z)
    const y = floor + r + 0.032 + 0.424 * Math.exp(-((x + 0.992) ** 2) / 5.872) + 0.046 * sin(0.94 * i)
    const centre = [x, y, z]
    const tone = b.mix('#a88c63', '#e5ce9b', 0.36 + 0.591 * rng())
    const half = spacing * 0.459
    b.grid(
      8,
      14,
      (u, v) => {
        const axial = 0.763 + 0.254 * sin(PI * u) ** 0.246 + 0.065 * cos(u * tau)
        const rim = r * axial * (0.995 + 0.051 * cos(v * 11 * tau + 0.13 * i))
        return [x + half * cos(PI * u), y + rim * cos(tau * v), z + rim * sin(tau * v)]
      },
      (u, v) => b.tint(tone, 0.719 + 0.232 * cos(v * tau) + 0.188 * sin(u * PI)),
      bone,
      true
    )
    for (const s of [-1, 1]) {
      b.oval(x + s * half * 0.934, y, z, 0.016, r * 0.944, r * 0.982, '#c8ac81', bone, 9)
      if (i < 41) {
        const width = r * (neck ? 1.42 : thorax ? 1.834 : 2.514)
        const tip = [x + half * 0.83, y + r * 0.49, z + s * width]
        member(
          ctx,
          [[x, y + r * 0.25, z + s * r * 0.58], [x, y + r * 0.681, z + s * r * 1.17], tip],
          (u) => r * (0.364 - 0.16 * u),
          tone,
          6
        )
      }
      if (thorax) rib(ctx, centre, i - 7, s)
    }
    if (i < 37 && i % 3 !== 0) pioneerColony(buds, x, y + r * 0.92, z + (i % 2 ? 0.63 : -0.63) * r)
    const height = i < 42 ? r * (neck ? 1.437 : 1.944 + 0.631 * sin(0.292 * i)) : r * 0.794
    if (i < 42) {
      const incline = 0.093 + 0.12 * sin(0.244 * i)
      b.oval(
        x + incline * 0.36,
        y + height * 0.561,
        z,
        0.676 * height,
        0.628 * half,
        r * 0.274,
        tone,
        bone,
        11,
        PI * 0.5 - 0.207
      )
    }
    habitat.addBone([x - half, y, z], [x + half, y, z], r)
    habitat.addBone([x, y + r, z], [x + 0.064, y + height, z], Math.min(0.094, half))
    if (!neck && i % 3 === 0 && i < 31) habitat.addRock(x, floor, z, 0.267, y - floor + r * 0.814)
    if (i > 4 && i < 35 && i % 5 !== 0)
      b.oval(x + half, y, z, spacing * 0.356, r * 1.139, r * 1.159, '#925942', tissue, 12, -0.084)
  }
}

function flipper(ctx, side) {
  const { habitat, b } = ctx
  const s = side
  function point(x, out, h = 0) {
    const z = backboneZ(-1.749) + s * out
    return [x, habitat.ground(x, z) + 0.077 + h, z]
  }
  const socket = point(-1.923, 1.241, 0.133)
  b.grid(
    24,
    14,
    (u, v) => {
      const a = (u - 0.5) * 1.246
      const r = 1.041 * (0.5 + 0.5 * cos(v * tau))
      const p = point(
        -1.923 + r * (sin(a) + 0.373),
        1.241 + 0.706 * r * cos(a),
        0.04 + 0.116 * r + 0.035 * sin(v * tau)
      )
      p[1] += 0.061 * sin(PI * r) + 0.038 * cos(6 * a)
      return p
    },
    (u, v) => b.mix('#ad9268', '#efdfb8', 0.57 + 0.34 * cos(PI * u)),
    bone,
    true
  )
  const elbow = point(-1.449, 1.733)
  const wrist = point(-0.637, 2.008)
  member(ctx, [socket, point(-1.783, 1.447), elbow], (u) => 0.169 + 0.056 * cos(tau * u))
  for (const j of [-1, 1])
    member(ctx, [elbow, point(-1.113, 1.884 + 0.149 * j), wrist], (u) => 0.081 + 0.028 * cos(tau * u))
  for (let i = 0; i < 4; i++) {
    let p = wrist
    const n = [4, 7, 6, 3][i]
    for (let j = 0; j < n; j++) {
      const a = 0.063 + (i - 1.5) * 0.246 + 0.041 * j
      const dx = (0.221 - 0.013 * j) * cos(a),
        dz = (0.221 - 0.013 * j) * sin(a)
      const q = point(p[0] + dx, Math.abs(p[2] - backboneZ(-1.749)) + dz)
      member(ctx, [p, q], (u) => (0.056 + 0.017 * cos(tau * u)) * (1 - (0.521 * j) / n), '#c6a774', 6)
      p = q
    }
  }
}

function pioneerColony({ b, rng }, x, y, z) {
  const size = 0.108 + rng() * 0.069
  for (let j = 0; j < 9; j++) {
    const a = j * 2.39996
    const dx = x + 0.021 * Math.sqrt(j) * cos(a),
      dz = z + 0.022 * Math.sqrt(j) * sin(a)

    const lean = rng() - 0.5
    const end = [dx + 0.089 * lean, y + size * (0.56 + 0.692 * rng()), dz + 0.081 * lean]
    b.rig((x, h, z) => [0.043 * (h - y), 0, 0.064 * (h - y), a + h * 7.4])
    b.tube([[dx, y - 0.129, dz], end], [0.016, 0.008], '#c78162', 10, 5)
    for (let i = 0; i < 3; i++) {
      const t = a + i * 2.137
      b.tube(
        [end, [end[0] + 0.039 * cos(t), end[1] + 0.061, end[2] + 0.039 * sin(t)]],
        [0.013, 0.004],
        '#c33c36',
        10,
        4
      )
    }
    b.rig(null)
  }
}
export function whaleFall(ctx) {
  const { habitat, b, rng } = ctx
  for (let i = 0; i < 34; i++) {
    const x = rng() * 21 - 10.5,
      z = rng() * 19 - 9.5
    if (Math.abs(backboneZ(x) - z) < 2.91) continue
    const w = 0.152 + rng() ** 2 * 0.946
    outcrop(ctx, x, z, w, w * (0.243 + 0.277 * rng()), '#3b4143', false)
  }
  skull(ctx)
  vertebrae(ctx)
  flipper(ctx, 1)
  flipper(ctx, -1)
  sediment(ctx, '#928877', '#342d2b', 144)
  fragments(ctx, 1134, '#514b40', false)
}

// The coarse obstacle map includes a safety margin and bridges some tiny
// gaps. Root attachments use the uppermost intersection with actual bone,
// ignoring soft tissue, which will disappear during the observation.
export function boneSurface(geometry, x, z) {
  const { position, kind } = geometry.attributes
  const indices = geometry.index.array
  let highest = -Infinity
  for (let j = 0; j < indices.length; j += 3) {
    const i = indices[j]
    if (kind.getX(i) !== bone) continue
    const k = indices[j + 1],
      l = indices[j + 2]
    const ax = position.getX(i),
      az = position.getZ(i)
    const bx = position.getX(k),
      cx = position.getX(l)
    if (x < Math.min(ax, bx, cx) || x > Math.max(ax, bx, cx)) continue
    const bz = position.getZ(k),
      cz = position.getZ(l)
    const det = (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
    if (Math.abs(det) < 1e-10) continue
    const u = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / det
    const v = ((z - az) * (bx - ax) - (x - ax) * (bz - az)) / det
    if (u < 0 || v < 0 || u + v > 1) continue
    highest = Math.max(highest, (1 - u - v) * position.getY(i) + u * position.getY(k) + v * position.getY(l))
  }
  return highest
}
