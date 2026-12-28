import { builder, cos, sin, PI, tau } from '../geometry.js'

// Also sampled by the two independent ground-clearance constraints.
export function grasperPoint(u, s) {
  return [
    1.281 + 0.802 * sin(u * 2.342) + 0.081 * u,
    -0.038 - 0.624 * (1 - cos(2.06 * u)) - 0.347 * u,
    s * (0.355 + 0.278 * sin(PI * u) - 0.031 * u ** 4),
  ]
}
export const grasperRadius = (u) => 0.189 - 0.084 * u - 0.063 * u ** 3

const probePoint = (u) => [1.379 + u * 1.9, 0.034 - 0.356 * u - 0.081 * sin(6.17 * u), 0.041 * sin(5 * u)]
// Distal to proximal. Both the feeding solver and the vertex shader use
// the same pivots. Full flexion places the claw against the ventral mouth.
export const probeJoints = [
  [0.81, -1.4],
  [0.54, -1.2],
  [0.3, -1.19],
].map(([u, angle]) => {
  const [x, y] = probePoint(u)
  return { u, angle, x, y }
})

// Frontal appendages and the overlapping swimming flaps have independent
// local joint phases. The mouth stays on the ventral side behind the graspers.
export function radiodont(id) {
  const op = id === 'opabinia'
  const { grid, hull, oval, tube, spine, sail, rig, mix, tint, geometry } = builder()
  const ochre = op ? '#b9894f' : '#e38032'
  const rust = op ? '#476066' : '#ac3e0d'
  const stripe = op ? '#1f3a49' : '#3d1408'
  const cream = op ? '#e5c891' : '#f5c582'
  const pale = op ? '#b8aa87' : '#bf8b53'
  const height = (x) => (op ? 0.044 - 0.062 * (x + 0.1) : 0.12 - 0.037 * x + 0.066 * cos((x - 0.5) * 2.3))
  const breadth = (x) => (op ? 0.86 : 1) * (0.135 + 0.32 * Math.max(0, 1 - ((x - 0.67) / 2.82) ** 2))
  const count = op ? 15 : 12
  const step = 2.91 / count
  const head = op ? 0.88 : 1
  const sides = [-1, 1]
  const length = op ? 2.85 : 2.98
  // A thin common underlying body eliminates gaps between the plates as the
  // animal bends. Each tergite tucks its anterior edge under its neighbour.
  hull(
    Array.from({ length: 46 }, (_, j) => {
      const x = -2.17 + (3.49 * j) / 45
      const r = breadth(x) * (0.89 + 0.03 * sin(x * 11))
      return [x, height(x) - 0.036, r * 0.845, r]
    }),
    (u, v) => mix(stripe, pale, Math.max(0, -cos(v * tau)) * 0.89),
    7,
    40
  )

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const x = -2.01 + t * (2.91 - step)
    const r = breadth(x)
    const standard = (u, v) => {
      const a = tau * v
      const dorsal = cos(a)
      const dx = (u - 0.55) * step * 1.45 + 0.062 * dorsal
      const w = breadth(x + dx)
      const depth = 0.936 + 0.134 * sin(PI * u) + 0.053 * Math.exp(-((u - 0.17) ** 2) * 150)
      const shape = w * depth
      return [x + dx, height(x + dx) + shape * dorsal * (0.795 + 0.052 * cos(a * 2)), shape * sin(a)]
    }
    grid(
      14,
      48,
      standard,
      (u, v, p) => {
        const d = cos(tau * v)
        const band = Math.exp(-((u - 0.268 + 0.064 * sin(5 * tau * v + x)) ** 2) * 15)
        const shell = mix(rust, stripe, 0.083 + band * (op ? 0.46 : 0.93))
        const c = mix(shell, ochre, Math.min(0.69, 0.356 * u ** 4 + 0.157 * (1 - u) ** 9))
        return tint(
          mix(c, pale, Math.min(0.96, Math.max(0, 0.13 - d) * 2.6)),
          0.71 + 0.29 * sin(u * PI) ** 0.44
        )
      },
      op ? 7 : 19,
      true
    )
    for (const s of sides) {
      const span = (op ? 0.978 : 1.243) * (0.741 + 0.38 * sin(t * 2.656 - 0.211)) * (1 - 0.281 * t ** 5)
      const chord = (op ? 1.01 : 1.154) * step
      const sweep = 0.13 + span * (op ? 0.221 : 0.31) - 0.168 * t
      rig((a, b, c, u) => [-0.034 * u, -0.089 * span * u ** 1.532, 0.097 * s * span * u, 3.2 * x + 0.89 * u])
      sail(
        (u, v, q) => {
          const w = (0.351 * (1 - u) + 0.656 * sin(PI * u) ** 0.421) * chord
          return [
            x + 0.072 - u * sweep + 0.081 * sin(PI * u) + (2 * v - 1) * w,
            height(x) -
              r * 0.29 -
              0.44 * span * u +
              0.054 * sin(u * PI) +
              0.033 * q * (1 - u ** 3) +
              0.081 * (v - 0.5) * (1 - u ** 6),
            s * (r * 0.635 + span * u + 0.06 * sin(PI * u)),
          ]
        },
        (u, v) => {
          const band = Math.exp(-((u - 0.527) ** 2) * 34)
          const rim = (2 * v - 1) ** 8
          const start = mix(stripe, rust, 0.573 + 0.367 * sin(PI * u))
          const middle = mix(start, stripe, band * 0.646)
          const c = mix(middle, op ? '#bdab83' : '#efc07c', Math.min(0.93, 0.041 + 0.745 * u ** 3.03))
          return tint(mix(c, cream, 0.504 * rim + 0.127 * u ** 3), 0.68 + 0.249 * v + 0.063 * sin(39 * u))
        },
        op ? 18 : 15,
        27,
        22
      )
      // Fine overlap at the ventral base. They are smaller than the lateral paddles.
      rig((a, b, c, u) => [-0.04 * u, 0.08 * u, s * 0.05 * u, 3.2 * x + u])
      sail(
        (u, v, q) => [
          x + 0.015 - 0.27 * u + chord * (2 * v - 1) * (0.42 + 0.16 * sin(PI * u)),
          height(x) - r * (0.44 + 0.62 * u) + 0.015 * q,
          s * r * (0.45 + 0.66 * u),
        ],
        (u, v) => mix('#624330', pale, 0.45 + 0.41 * u),
        15,
        8,
        10
      )
      rig(null)
    }
  }
  // Paired, overlapping fan blades with a raised leading rib.
  for (const s of sides)
    for (let j = 0; j < 3; j++) {
      const dy = 0.37 - j * 0.251
      const dz = 0.096 + 0.237 * j
      rig((a, b, c, u) => [0, u * 0.098, s * 0.057 * u, a * 2.1])
      sail(
        (u, v, q) => {
          const w = (2 * v - 1) * sin(PI * u) ** 0.61
          return [
            -1.96 - u * (length - 1.96 - 0.063 * j + 0.06 * sin(PI * u)) + 0.057 * w,
            height(-2) +
              dy * u +
              0.092 * w +
              0.031 * sin(u * 2.91) +
              0.172 * u ** 6 +
              0.031 * q * (1 - u ** 4),
            s * (0.048 + u * dz - 0.117 * w - 0.016 * q * (1 - u ** 5)),
          ]
        },
        (u, v) =>
          mix(
            mix(stripe, ochre, 0.33 + 0.26 * sin(16 * u + 0.611 * v)),
            cream,
            0.59 * u ** 3 + 0.15 * (2 * v - 1) ** 8
          ),
        15,
        22,
        16
      )
    }
  rig(null)
  // The broad hood wraps over the mouth and both basal appendage sockets.
  hull(
    [
      [0.39, 0.156, 0.314, 0.373],
      [0.58, 0.168, 0.36, 0.437],
      [0.82, 0.135, 0.405, 0.501],
      [1.04, 0.091, 0.422, 0.554],
      [1.24, 0.055, 0.39, 0.535],
      [1.43, 0.003, 0.319, 0.414],
      [1.571, -0.068, 0.173, 0.26],
      [1.607, -0.099, 0.08, 0.147],
      [1.615, -0.105, 0.016, 0.026],
      [1.616, -0.105, 0, 0],
    ].map(([x, y, r, w]) => [x, y, r * head, w * head]),
    (u, v) =>
      mix(
        mix(rust, ochre, 0.13 + 0.064 * cos(u * 10)),
        pale,
        Math.max(0, 0.15 - cos(tau * v)) ** 1.37 * 0.72
      ),
    op ? 7 : 19,
    56
  )
  if (op) {
    // Opabinia had a rear-facing opening behind the base of the proboscis.
    oval(1.318, -0.268, 0, 0.116, 0.101, 0.144, pale, 7, 20)
    oval(1.27, -0.312, 0, 0.06, 0.065, 0.104, '#331b12', 0, 20, -0.56)
  } else {
    // Three large plates among unequal smaller ones (Daley & Bergström,
    // 2012). The soft inner lip stays recessed even as the aperture narrows.
    oval(1.306, -0.277, 0, 0.205, 0.088, 0.202, '#38160f', 7, 32)
    oval(1.306, -0.342, 0, 0.131, 0.03, 0.131, '#150904', 0, 28)
    const widths = [2.14, 0.81, 1.27, 0.76, 0.93, 1.18, 0.84, 1.04, 0.75]
    const unit = tau / (3 * widths.reduce((sum, w) => sum + w, 0))
    let angle = 0.19
    for (let i = 0; i < widths.length * 3; i++) {
      const w = widths[i % widths.length]
      const main = w > 2
      const a = angle
      angle += unit * w
      sail(
        (u, v, q) => {
          const theta = a + unit * w * (0.5 + 1.09 * (v - 0.5))
          const ridge = sin(PI * v)
          const lip = main ? 0.078 : 0.114 - w * 0.014
          const radius = 0.239 * (1 - u) + u * lip + 0.023 * sin(PI * u)
          const y = -0.296 - 0.126 * u - (main ? 0.066 : 0.048) * sin(PI * u) - 0.012 * ridge
          return [1.306 + radius * cos(theta), y + q * (0.012 + 0.006 * ridge), radius * sin(theta)]
        },
        (u, v) =>
          tint(
            mix(main ? '#b97135' : '#845030', cream, u ** 1.34),
            (0.64 + 0.36 * sin(PI * v)) * (0.91 + 0.09 * sin(44 * u + 0.27 * v))
          ),
        8,
        12,
        main ? 18 : 12
      )
    }
  }
  function facetEye(x, y, z, s, r) {
    rig(null)
    const root = [x - 0.136, 0.15, z * 0.45]
    tube(
      [root, [x - 0.063, y - 0.044, z * 0.79], [x, y, z]],
      (u) => r * (1.399 - 0.581 * u + 0.121 * sin(PI * u)),
      (u, v) => mix(rust, stripe, u * 0.51 + 0.094 * sin(9 * u)),
      7,
      22,
      12
    )
    oval(x, y, z, r * 1.071, r * 1.074, r * 1.082, mix(rust, stripe, 0.61), 8, 26)
    oval(x + 0.37 * r, y + 0.29 * r, z + s * r * 0.33, r, r * 1.02, r, '#251916', 14, 38)
  }
  for (const s of sides) {
    if (op) {
      facetEye(1.37, 0.436, s * 0.286, s, 0.121)
      facetEye(1.027, 0.524, s * 0.328, s, 0.115)
      if (s === 1) facetEye(1.173, 0.665, 0, 1, 0.108)
    } else facetEye(1.102, 0.343, s * 0.468, s, 0.15)
    if (op && s < 0) continue
    const segments = op ? 22 : 14
    const point = (u) => (op ? probePoint(u) : grasperPoint(u, s))
    const radius = (u) => (op ? 0.105 - 0.034 * u : grasperRadius(u))
    const motion = (u) => [u * 0.061, u * 0.117, s * u * (op ? 0.039 : 0.051), u * 1.31]
    const curve = Array.from({ length: segments * 5 + 1 }, (_, i) => point(i / (segments * 5)))
    rig((a, b, c, u) => motion(u))
    tube(curve, (u) => 0.972 * radius(u), mix(stripe, rust, 0.342), 7, 16)
    for (let i = 0; i < segments; i++) {
      const start = i / segments
      const r = radius(start)
      rig((a, b, c, v) => motion((i + v) / segments))
      tube(
        Array.from({ length: 7 }, (_, j) => point((i + j / 5.79) / segments)),
        (v) => r * (0.973 + 0.094 * sin(PI * v) + 0.128 * v ** 5),
        (v, u) =>
          mix(
            mix(stripe, rust, 0.487 + 0.511 * sin(PI * v) ** 0.46),
            ochre,
            0.51 * v ** 6 + 0.081 * cos(u * 5)
          ),
        7,
        18
      )
      if (!op && i >= 2 && i < segments - 1) {
        const u = (i + 0.38) / segments
        const [a, b, c] = point(u)
        const len = 0.432 - 0.179 * u
        rig(() => motion(u))
        for (const side of [-1, 1]) {
          const x = len * (0.023 + 0.227 * side) * sin(u * 2.57)
          const z = -s * len * (0.976 + 0.112 * side)
          const y = -len * 0.541 * cos(u * 2.57)
          const offset = 0.418 * r * side
          spine(
            [
              [a + offset, b, c - 0.024 * s],
              [a + offset + x * 0.58, b + y * 0.46 + 0.015, c + 0.654 * z],
              [a + offset + x, b + y - 0.022, c + z],
            ],
            r * 0.299,
            (v) => mix(ochre, cream, 0.4 * v),
            12,
            8,
            9
          )
        }
      }
    }
    rig(() => motion(1))
    if (op) {
      const p = point(1)
      for (const t of sides) {
        tube(
          [p, [3.376, -0.364 + t * 0.091, 0], [3.496, -0.387 + t * 0.1, 0], [3.587, -0.436 + t * 0.013, 0]],
          (u) => 0.06 * (1 - u ** 1.8) + 0.002,
          (u) => mix(ochre, cream, u * 0.64),
          8,
          10,
          14
        )
        for (let j = 0; j < 3; j++)
          spine(
            [
              [3.398 + 0.056 * j, -0.38 + 0.084 * t, 0],
              [3.411 + 0.056 * j, -0.38 + 0.02 * t, 0],
            ],
            0.017,
            pale,
            12,
            2,
            6
          )
      }
    } else spine([point(1), [1.907, -1.294, s * 0.252], [1.83, -1.248, s * 0.157]], 0.047, ochre, 12, 9, 10)
  }
  return geometry()
}
