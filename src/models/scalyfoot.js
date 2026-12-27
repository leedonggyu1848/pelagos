import { builder, cos, sin, PI, tau, randomSource } from '../geometry.js'

// A logarithmic whorl expands around a tilted axis. The lip has a second,
// inward-facing wall so that the aperture stays a real opening from below.
function conch(b) {
  const shell = (u, v, side) => {
    const a = (u - 1) * tau * 4.03
    const r = Math.exp(3.986 * (u - 1))
    const growth =
      0.0157 * sin(u * tau * 84.37 + 2.203 * sin(v * tau * 2) + u * 61) +
      0.018 * sin(u * 131 - 1.52 * cos(v * tau))
    const t = v * tau
    const w = 0.748 + (0.635 + growth + side * 0.043) * cos(t)
    const h = sin(t) * (0.965 + growth + side * 0.028)
    const x = -1.894 + (1.938 + 1.128 * h) * r
    const y = 0.594 + (-0.076 - x * 0.073) - r * w * sin(a + 0.238)
    const z = r * w * cos(a + 0.238)
    return [x + 0.244 * z, y, z - 0.335 * x - 0.089]
  }
  b.grid(
    318,
    52,
    (u, v) => shell(u, v, 1),
    (u, v) =>
      b.tint(b.mix('#211c1a', '#263033', u ** 0.9), 0.773 + 0.543 * sin(26 * u) ** 2 + 0.088 * cos(v * 47)),
    60,
    true
  )
  b.grid(
    16,
    52,
    (u, v) => shell(0.91 + 0.09 * u, v, -1),
    (u, v) => b.mix('#371f12', '#9c673e', u ** 4),
    8,
    true
  )
  b.grid(
    5,
    52,
    (u, v) => shell(1, v, 1 - 2 * u),
    (u, v) => b.mix('#826044', '#251c19', sin(u * PI)),
    60,
    true
  )
}

function foot(b, rng) {
  // The low, rapier-shaped sclerites form overlapping fans around the
  // exposed part of the foot. Bronze edges reflect the incident light.
  const point = (t, a) => {
    const w = Math.max(0.001, 1 - ((t + 0.128) / 1.736) ** 2) ** 0.587
    return [t, -0.821 + cos(a) * 1.059 * w, w * 1.111 * sin(a)]
  }
  b.grid(
    38,
    28,
    (u, v) => point(-1.856 + 3.45 * u, (v - 0.5) * 3.324),
    (u, v) => b.mix('#150e0b', '#6a4531', u),
    61
  )
  b.oval(-0.079, -0.827, 0, 1.813, 0.211, 1.011, '#775338', 11, 30)
  b.oval(0.117, -0.302, 0, 1.423, 0.571, 0.733, '#482a15', 11, 28)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const count = 19 - (j % 3)
      const a = 0.169 + 0.201 * j
      for (let i = 0; i < count; i++) {
        const t = -1.623 + ((i + 0.42 * (j % 2) + 0.146 * rng()) * 2.959) / count
        const size = 1 - (0.17 * Math.abs(t)) / 1.74
        const length = (0.413 + 0.194 * rng()) * size
        const hue = b.mix('#211b17', '#384044', rng())
        const pitch = a + 0.112 * (rng() - 0.5)
        const shift = 0.264 + (0.199 * j) / 7
        b.grid(
          9,
          10,
          (u, v) => {
            const c = v * tau
            const edge = 0.184 * sin(PI * u) ** 0.518 * (1.13 - 0.281 * u) * cos(c)
            const base = point(t, pitch + edge)
            const lift = 0.047 + 0.138 * u + 0.039 * sin(PI * u) * sin(c) + 0.031 * cos(edge * 9.32)
            return [
              base[0] - length * u + 0.153 * edge,
              base[1] - u * shift * length + lift * cos(a),
              s * (base[2] + lift * sin(a) + 0.162 * u),
            ]
          },
          (u, v) => {
            const border = 0.76 * Math.max(0, cos(v * tau) ** 12) + 0.879 * u ** 9
            return b.mix(hue, '#b58751', Math.min(1, border))
          },
          61,
          true
        )
      }
    }
  }
}

function head(b) {
  for (let i = 0; i < 5; i++) {
    const y = 0.127 - i * 0.041,
      z = 0.994 - i * 0.056
    b.tube(
      [
        [0.272, y, z],
        [0.771, y - 0.04, z * 0.88],
        [1.157, y - 0.094, z * 0.594],
        [1.347, y - 0.113, z * 0.351],
      ],
      (t) => 0.088 - 0.043 * t,
      (u, v) => b.mix('#774321', '#b66d33', u),
      11,
      10,
      17
    )
  }
  b.oval(1.189, -0.242, 0, 0.563, 0.404, 0.573, '#a36736', 11, 22, 0.348)
  for (const s of [-1, 1]) {
    b.rig((x, y, z, u) => [0.051 * u ** 2, 0.173 * u ** 2, s * 0.156 * u ** 2, s * 1.706 + 0.91 * x])
    b.tube(
      [
        [1.405, -0.192, 0.329 * s],
        [1.676, -0.147, 0.453 * s],
        [2.181, 0.013, 0.582 * s],
        [2.47, 0.197, 0.841 * s],
      ],
      (t) => 0.104 * (1 - t) ** 0.7 + 0.006,
      (t) => b.mix('#87451c', '#c78b50', t),
      11,
      12,
      23
    )
    b.rig(null)
    b.spine(
      [
        [1.422, -0.341, s * 0.143],
        [1.689, -0.461, s * 0.121],
        [1.73, -0.716, s * 0.151],
      ],
      0.064,
      '#9b6335',
      11
    )
    for (let i = 0; i < 5; i++) {
      b.tube(
        [
          [1.096, -0.231, 0.451 * s],
          [1.419, -0.419 - 0.034 * i, 0.421 * s],
          [1.609, -0.533 - 0.041 * i, 0.23 * s],
        ],
        [0.106, 0.061, 0.039],
        i % 2 ? '#b07247' : '#905227',
        11,
        9
      )
    }
  }
}
export function scalyfoot() {
  const b = builder()
  foot(b, randomSource(9583))
  head(b)
  conch(b)
  return b.geometry()
}
