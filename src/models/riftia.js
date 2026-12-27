import { builder, cos, sin, PI, tau, randomSource } from '../geometry.js'

// Keep a straight run of tube just below the lip for the withdrawing plume.
const axis = (u) => (u < 0.69 ? -0.283 * (1 - u / 0.69) ** 2 + 0.186 * sin((PI * u) / 0.69) ** 2 : 0)
const yAt = (u) => -2.247 + 3.02 * u
const width = (u) => 0.103 + 0.125 * Math.sqrt(u)

function tubeWall(b) {
  for (const side of [-1, 1]) {
    b.grid(
      185,
      28,
      (u, v) => {
        const a = v * tau
        const seam =
          0.5 +
          0.5 * cos(u * 41 * tau + 3.718 * sin(24.45 * u) + 7.1 * cos(6 * u) + 0.65 * sin(a * 3 + 19 * u))
        const r =
          width(u) * (1 + 0.036 * sin(a * 3 + 5 * u) + 0.024 * cos(a * 7 - 2 * u)) +
          0.0067 * seam -
          0.014 * (1 - side)
        return [axis(u) + r * cos(a), yAt(u) + u ** 9 * (0.023 * sin(3 * a) + 0.018 * cos(a)), r * sin(a)]
      },
      (u, v) => {
        const line =
          0.5 +
          0.5 *
            cos(u * 41 * tau + 3.718 * sin(24.45 * u) + 7.1 * cos(6 * u) + 0.65 * sin(v * tau * 3 + 19 * u))
        return b.tint(
          b.mix('#9c744f', '#faefd7', u ** 0.75),
          (0.834 + 0.115 * line + 0.053 * sin(112 * v)) * (side > 0 ? 1 : 0.54)
        )
      },
      53,
      true
    )
  }
  b.grid(
    8,
    28,
    (u, v) => {
      const a = v * tau
      const r = width(1) * (1 + 0.036 * sin(3 * a + 5) + 0.024 * cos(a * 7 - 2)) - 0.014 + 0.023 * cos(PI * u)
      return [r * cos(a), yAt(1) + 0.023 * sin(3 * a) + 0.018 * cos(a) + 0.028 * sin(PI * u), r * sin(a)]
    },
    '#f1dcc0',
    53,
    true
  )
}

// A diagrammatic cutaway. The two longitudinal blood vessels and lateral
// branches flank the lobulated tissue containing intracellular bacteria.
function trunk(b, rng) {
  function centre(u) {
    return [axis(u), yAt(u), 0]
  }
  const points = Array.from({ length: 45 }, (_, i) => centre(0.064 + (0.939 * i) / 44))
  b.tube(points, (u) => width(u) * 0.862, '#c68e7c', 53, 19)
  for (let i = 0; i < 43; i++) {
    const u = 0.128 + (0.755 * i) / 43
    const x = axis(u),
      y = yAt(u)
    const r = width(u) * 0.685
    for (const side of [-1, 1]) {
      b.oval(
        x + side * r * 0.331,
        y + 0.012 * side,
        0.008,
        r * 0.619,
        0.047 + rng() * 0.014,
        r * (0.56 + 0.29 * rng()),
        b.mix('#714323', '#bca94d', rng()),
        55,
        9,
        0.319 * side
      )
      if (i % 3 === 0)
        b.tube(
          [
            [x + side * r, y, 0],
            [x + side * r * 0.69, y - 0.01, r * 0.7],
            [x + side * r * 0.136, y + 0.026, r * 0.897],
          ],
          [0.009, 0.007, 0.002],
          '#b5231a',
          55,
          4
        )
    }
  }
  for (const side of [-1, 1]) {
    const line = Array.from({ length: 53 }, (_, i) => {
      const u = 0.09 + (0.969 * i) / 52
      return [axis(u) + side * width(u) * (0.751 + 0.036 * sin(41 * u)), yAt(u), 0.018]
    })
    b.tube(line, 0.016, side > 0 ? '#e93524' : '#9f1217', 55, 8)
  }
}

function plume(b, rng) {
  b.grid(
    27,
    40,
    (u, v) => {
      const angle = v * tau
      const r = (0.164 + 0.058 * u + 0.036 * u ** 4) * (1 + 0.064 * cos(4 * angle) + 0.032 * cos(17 * angle))
      return [r * cos(angle), 0.652 + u * 0.34 + 0.088 * cos(2 * angle) * u ** 3, r * sin(angle)]
    },
    (u, v) => b.tint(b.mix('#bd6956', '#ebafa4', u), 0.849 + 0.126 * cos(15 * tau * v + 0.33 * u)),
    54,
    true
  )
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39996
    const radial = Math.sqrt((i + 0.8) / 22)
    const reach = 1.09 - 0.146 * radial + 0.088 * rng()
    const height = 0.877 + reach
    const tip = 0.19 + 0.413 * radial + 0.114 * rng()
    function filament(u, v = 0) {
      const r = radial * (0.123 + tip * (0.69 * u + 0.23 * sin(PI * u))) + 0.031 * sin(8 * u + a) * u
      const dx = cos(a + 0.35 * u),
        dz = sin(a + 0.35 * u)
      const w = 0.089 * radial + 0.038
      const y = 0.839 + reach * u + 0.026 * radial * v
      return [dx * r - dz * v * w, y, dz * r + dx * v * w]
    }
    b.rig((x, y, z) => {
      const f = Math.max(0, (y - 0.903) / (height - 0.903)) ** 1.72
      return [0.067 * f * cos(a), 0.019 * f, 0.068 * f * sin(a), a + 1.982 * y]
    })
    b.tube(
      Array.from({ length: 23 }, (_, j) => filament(j / 22)),
      (u) => 0.02 + 0.046 * sin(PI * u) ** 0.46,
      (u) => b.mix('#790014', '#d72a21', u),
      56,
      8
    )
    for (const side of [-1, 1])
      for (let j = 0; j < 24; j++) {
        b.fringe(j + (side < 0 ? 0 : 1))
        const u = 0.015 + j / 25
        const w = side * (0.41 + 0.59 * sin(PI * u) ** 0.5)
        const end = filament(u + 0.079, w)
        end[1] -= 0.038 * u
        b.tube(
          [filament(u), filament(u + 0.037, 0.732 * w), end],
          [0.023, 0.017, 0.0025],
          (t) => b.tint(b.mix('#a90114', '#ee3d2c', t), 0.815 + 0.15 * sin(j * 4.31)),
          56,
          4
        )
      }
    b.detail()
  }
}
export function riftia() {
  const b = builder(),
    rng = randomSource(49361)
  tubeWall(b)
  b.detail('near')
  trunk(b, rng)
  b.detail()
  plume(b, rng)
  return b.geometry()
}
