import { builder, sin, cos, tau, PI } from '../geometry.js'
import { zooids } from '../ecology/salps.js'

export function salp() {
  const b = builder()
  for (const { x, y, phase } of zooids) {
    const side = Math.sign(y)
    // Restrict contraction at the inner attachment strips. The far edge
    // of the tunic does most of the work as the hoop muscles tighten.
    b.rig((px, py, pz) => [0.019 * (x - px), 0.108 * py, 0.131 * pz, phase])
    function wall(t, a, k = 1) {
      const r = (0.113 + 0.111 * sin(PI * t) ** 0.517 + 0.027 * t) * k
      const ridge = 1 + 0.014 * cos(a * 3 + phase)
      return [x - 0.495 + 0.99 * t, y + side * 0.033 * (t - 0.5) + r * cos(a) * ridge, r * sin(a) * 0.947]
    }

    // The visceral nucleus sits near the exhalant end. Its gut loops
    // tightly around a warmer amber centre, behind a glassy tunic.
    const cx = x - 0.176,
      cy = y - 0.091
    b.oval(
      cx,
      cy,
      0,
      0.12,
      0.072,
      0.079,
      (u, v) => b.mix('#f6792d', '#ffde89', 0.49 + 0.46 * cos(phase + tau * u + sin(v * tau))),
      11,
      14,
      0.18
    )
    for (const s of [-1, 1]) {
      b.tube(
        Array.from({ length: 20 }, (_, i) => {
          const t = i / 19,
            a = t * tau * 1.38
          return [cx + 0.115 * t * cos(a), cy + 0.064 * t * sin(a), s * (0.079 - 0.031 * t * t)]
        }),
        (t) => 0.008 + 0.006 * t,
        '#e76a32',
        11,
        5
      )
      b.tube(
        [
          [cx, cy, s * 0.024],
          [x - 0.01, y - 0.052, s * 0.017],
          [x + 0.296, y + 0.042, s * 0.026],
          [x + 0.452, y + 0.096, 0],
        ],
        (t) => 0.018 - 0.013 * t,
        '#f3c699',
        17,
        6,
        8
      )
    }
    b.tube(
      [
        [x - 0.381, y - 0.021, 0],
        [cx, cy, 0],
        [x + 0.147, y - 0.183, 0],
        [x + 0.424, y - 0.118, 0],
      ],
      0.009,
      '#fbc970',
      4,
      5,
      10
    )

    // Oblique bands approach one another on the dorsal side.
    for (let i = 0; i < 6; i++) {
      const path = Array.from({ length: 27 }, (_, j) => {
        const a = (tau * j) / 26
        return wall(0.127 + 0.145 * i + 0.046 * cos(a) * (i % 2 ? -1 : 1) + 0.062 * sin(a), a, 0.943)
      })
      b.tube(path, 0.0071, i % 2 ? '#f8d3b7' : '#f9f3db', 17, 5)
    }
    for (const end of [0, 1]) {
      for (const t of [0.004, 0.037]) {
        const path = Array.from({ length: 25 }, (_, j) => wall(end ? 1 - t : t, (tau * j) / 24, 0.991))
        b.tube(path, t < 0.01 ? 0.013 : 0.006, '#b5ddf7', 4, 6)
      }
    }
    b.grid(
      22,
      26,
      (t, v) => wall(t, v * tau),
      (t, v) => b.mix('#64accc', '#f5d9bb', 0.428 + 0.412 * sin(phase + 2 * tau * v + t)),
      43,
      true
    )
  }
  return b.geometry()
}
