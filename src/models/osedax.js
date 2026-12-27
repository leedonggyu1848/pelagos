import { builder, cos, sin, PI, tau, randomSource } from '../geometry.js'

function roots(b, rng) {
  // Branches of the root mass penetrate the bone. Only the neck and
  // the four vascularised palps are normally above the exposed surface.
  for (let i = 0; i < 13; i++) {
    const a = i * 2.39996
    const s = 0.219 + 0.396 * rng()
    const endpoint = -1.516 - 0.57 * rng()
    const point = (t) => {
      const r = 0.089 + t * s
      const angle = a + 0.226 * sin(t * 9 + a)
      return [r * cos(angle), -1.253 + t * (endpoint + 1.253) + 0.063 * sin(6 * t + a), r * sin(angle)]
    }
    b.tube(
      Array.from({ length: 17 }, (_, i) => point(i / 16)),
      (u) => 0.061 * (1 - u) ** 0.677 * (1 + 0.19 * sin(u * 37)) + 0.002,
      (u) => b.mix('#b48c43', '#bda449', u),
      66,
      8
    )
    b.detail('mid')
    for (let j = 0; j < 4; j++) {
      const t = 0.241 + 0.155 * j
      const p = point(t),
        q = point(t + 0.084)
      const angle = a + (j % 2 ? -1 : 1) * 1.122
      const tip = [q[0] + 0.194 * cos(angle), q[1] - 0.174, q[2] + 0.194 * sin(angle)]
      b.spine(
        [p, [q[0] + 0.086 * cos(angle), q[1] - 0.051, q[2] + 0.086 * sin(angle)], tip],
        0.024,
        '#baa557',
        66,
        7,
        5
      )
    }
    b.detail()
  }
  b.oval(0, -1.218, 0, 0.231, 0.376, 0.219, '#d8ad5e', 66, 28)
  b.detail('mid')
  for (let i = 0; i < 64; i++) {
    const a = tau * rng(),
      u = rng(),
      r = 0.155 + 0.061 * sin(PI * u)
    b.oval(
      r * cos(a),
      -1.439 + u * 0.395,
      r * sin(a),
      0.061,
      0.076,
      0.059,
      b.mix('#b97f43', '#f2d283', rng()),
      66,
      8
    )
  }
  b.detail()
}
function palps(b) {
  for (let j = 0; j < 4; j++) {
    const a = PI * 0.5 * (j + 0.257)
    function point(u, s = 0) {
      const r = 0.071 + 0.729 * (u - 0.123 * u * u) + 0.19 * sin(u * 3.73)
      const theta = a + 0.121 * sin(PI * u)
      const off = s * (0.068 + 0.119 * sin(PI * u)) * (1 - 0.743 * u ** 5)
      return [
        r * cos(theta) + off * sin(theta),
        0.176 + u * (1.739 + 0.136 * cos(j * 2.31)),
        r * sin(theta) - off * cos(theta),
      ]
    }
    b.rig((x, y, z) => {
      const f = Math.max(0, y - 0.206)
      return [0.107 * cos(a) * f, 0.042 * f, 0.108 * sin(a) * f, a + f * 2]
    })
    b.tube(
      Array.from({ length: 43 }, (_, i) => point(i / 42)),
      (t) => 0.051 * (1 - t) ** 0.73 + 0.004,
      (u) => b.mix('#c3362b', '#ed563a', u),
      67,
      12
    )
    for (let i = 0; i < 49; i++) {
      b.fringe(i + j)
      const t = (i + 0.33) / 52
      for (const side of [-1, 1]) {
        const end = point(t + 0.051, side)
        const mid = point(t + 0.017, side * 0.611)
        b.tube([point(t), mid, end], [0.014, 0.011, 0.001], (u) => b.mix('#c32f27', '#faa589', u), 67, 5)
      }
    }
    b.detail()
    b.rig(null)
  }
}
export function osedax() {
  const b = builder(),
    rng = randomSource(56229)
  roots(b, rng)
  const base = (u) => 0.086 + 0.139 * (1 - u) ** 6 + 0.044 * u ** 7
  b.grid(
    58,
    26,
    (u, v) => [base(u) * cos(v * tau), -1.189 + 1.473 * u, base(u) * sin(v * tau)],
    (u, v) => b.tint(b.mix('#e4bb8c', '#ee9991', u), 0.933 + 0.071 * cos(tau * 8 * v)),
    68,
    true
  )
  for (const s of [-1, 1])
    b.tube(
      Array.from({ length: 34 }, (_, i) => {
        const u = i / 33
        return [0.042 * s * sin(u * 19), -1.189 + 1.473 * u, s * base(u) * 0.861]
      }),
      0.016,
      '#c86353',
      68,
      7
    )
  palps(b)
  return b.geometry()
}
