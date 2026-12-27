import { builder, randomSource, tau, PI, sin, cos } from '../geometry.js'
import { sides, clamp } from './forms.js'

// A raised aperture with an inset inner wall catches a narrow highlight
// even when the mantle is fully retracted.
function lip(b, opening, colour) {
  const rim = Array.from({ length: 81 }, (_, j) => opening(j / 80, 1))
  const inner = Array.from({ length: 81 }, (_, j) => opening(j / 80, 0.937))
  b.tube(rim, 0.028, colour, 8, 10)
  b.tube(inner, 0.016, '#c8894d', 7, 8)
  b.grid(
    7,
    64,
    (u, v) => opening(v, 1 - 0.548 * u, -0.189 * u),
    (u) => b.mix('#804117', '#251206', u),
    7,
    true
  )
}
function cone(b) {
  const { grid, mix, tint, tube } = b
  const amber = '#9b4519',
    ivory = '#e1c18d'
  const center = (u) => 0.312 - 0.361 * u + 0.019 * sin(u * 3.1)
  const rings = (u, v) =>
    tau *
    (14.34 * ((u + 0.095) ** 0.681 - 0.095 ** 0.681) + 0.023 * sin(u * 16.14) + 0.024 * sin(13 * v + 0.84))
  const aperture = (v, scale = 1, dx = 0) => {
    const a = v * tau
    return [0.739 + dx - 0.022 * cos(a), center(1) + 0.607 * scale * cos(a), 0.594 * scale * sin(a)]
  }
  grid(
    226,
    52,
    (u, v) => {
      const a = tau * v
      const k = rings(u, v)
      const r =
        (0.009 + 0.592 * u ** 1.078) * (1 + 0.012 * sin(k) + 0.0049 * cos(k * 2.97) + 0.012 * cos(5 * a))
      return [-3.483 + 4.222 * u - 0.03 * u * cos(a), center(u) + r * cos(a), r * 0.978 * sin(a)]
    },
    (u, v) => {
      const t = rings(u, v)
      const band = (0.5 + 0.5 * cos(t + 0.157 * sin(21 * u))) ** 3
      const stain = 0.062 * (1 + sin(u * 118.5 + v * 6.28))
      const glaze = mix(ivory, amber, clamp(0.86 * band + stain))
      return tint(glaze, 0.812 + 0.127 * cos(v * tau * 6) + 0.09 * sin(t * 3))
    },
    7,
    true
  )
  tube(
    Array.from({ length: 65 }, (_, i) => aperture(i / 64, 0.989, -0.072)),
    0.027,
    amber,
    8,
    9
  )
  lip(b, aperture, '#7d3215')
}

function whorl(b) {
  const { grid, mix, tint, oval } = b
  const n = 3.71 * tau
  const theta = -0.69
  const cx = -0.893,
    cy = 0.193
  const at = (u, v, k = 1, forward = 0) => {
    const a = theta + (u - 1) * n
    const r = 1.215 * Math.exp((a - theta) * 0.1597)
    const q = tau * v
    const rib = sin(30.5 * a + 0.589 * cos(q))
    const w = (0.514 + 0.024 * rib + 0.005 * cos(a * 91.5)) * k * r
    const x = r + w * cos(q)
    return [cx + x * cos(a) - sin(a) * forward, cy + x * sin(a) + cos(a) * forward, 0.957 * w * sin(q)]
  }
  // The final and penultimate whorls overlap. The growth ratio is tied
  // to their cross section so there are no gaps through the umbilicus.
  grid(
    618,
    42,
    (u, v) => at(u, v),
    (u, v) => {
      const a = theta + (u - 1) * n
      const t = 30.5 * a + 0.694 * cos(tau * v)
      const band = (0.5 + 0.5 * cos(t)) ** 2.34
      const blush = mix('#ecc378', '#88401a', 0.049 + 0.911 * band)
      return tint(blush, (0.932 + 0.139 * sin(2 * t) + 0.141 * sin(11.45 * a)) * (0.9 + 0.124 * u))
    },
    7,
    true
  )
  oval(cx, cy, 0, 0.062, 0.067, 0.037, '#9b6a38', 7, 17)
  lip(b, (v, s, offset) => at(1, v, s, offset), '#7c4827')
  return at(1, 0.25, 0)
}
export function shelled(id) {
  const b = builder(),
    coil = id === 'ammonite'
  const { rig, eye, geometry, oval, tube, mix, tint } = b
  const rand = randomSource(372)
  const shellBase = coil ? whorl(b) : [0.721, -0.044, 0]
  if (!coil) cone(b)
  const cx = coil ? 0.313 : 0.967,
    cy = coil ? -0.263 : -0.046
  const burnt = coil ? '#a15a32' : '#8c4328'
  const rose = coil ? '#b16844' : '#b37158'
  const under = '#f3c88c'
  const tissue = (u, v) => mix(burnt, rose, 0.317 + 0.199 * sin(28 * v) + 0.13 * sin(u * 31 + v * 5))
  oval(
    shellBase[0] - 0.017,
    shellBase[1] + (coil ? 0.11 : 0),
    0,
    0.441,
    0.488,
    0.496,
    burnt,
    11,
    32,
    coil ? 0.618 : 0.121
  )
  oval(cx - 0.027, cy, 0.0, coil ? 0.569 : 0.456, coil ? 0.481 : 0.423, 0.465, tissue, 11, 40, 0.03)
  for (const s of sides) {
    oval(cx + 0.049, cy + 0.047, s * 0.351, 0.245, 0.203, 0.148, burnt, 11, 32)
    eye(cx + 0.071, cy + 0.045, s * 0.465, coil ? 0.138 : 0.124, '#9d6320', s, {
      eyelid: '#814420',
      deep: 0.519,
      pupil: 0.639,
      tilt: 0.169,
    })
    const collar = Array.from({ length: 17 }, (_, i) => {
      const t = 0.3 + (PI * i) / 16
      return [cx + 0.078 + 0.23 * cos(t), cy + 0.077 + 0.166 * sin(t), s * (0.423 + 0.012 * cos(2 * t))]
    })
    tube(
      collar,
      (u) => 0.036 * sin(PI * u) ** 0.71 + 0.001,
      (u) => mix(burnt, rose, u),
      11,
      8
    )
    tube(
      [
        [cx - 0.066, cy - 0.304, s * 0.176],
        [cx + 0.164, cy - 0.377, s * 0.181],
        [cx + 0.372, cy - 0.358, s * 0.141],
      ],
      (t) => 0.117 - 0.069 * t,
      rose,
      11,
      11,
      13
    )
  }
  const count = 10
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count + 0.168
    const spread = sin(a)
    const phase = rand() * tau
    const len = (coil ? 1.916 : 1.453) * (0.866 + 0.318 * rand()) * (1 - 0.113 * cos(a) ** 4)
    const curl = coil ? 0.198 : 0.298
    const point = (u) => {
      const t = u ** 1.81
      const dx = len * u + 0.074 * sin(PI * u) + curl * t * cos(6.613 * u + phase) - 0.094 * t * t
      const r = 0.224 + u * (0.562 + 0.122 * sin(4 * a)) + 0.153 * sin((coil ? 6.2 : 7.821) * u + phase) * u
      return [
        cx + 0.156 + dx,
        cy +
          r * cos(a) +
          curl * 0.666 * t * sin(5.816 * u + phase) +
          0.081 * sin(8.4 * u + phase) +
          0.136 * u ** 3 * sin(9.23 * u + phase),
        (r + 0.063) * spread + 0.124 * sin(8.41 * u + phase) * u,
      ]
    }
    const radius = (u) =>
      (coil ? 0.133 : 0.118) * (0.994 - u ** 0.94) ** 2 * 0.342 +
      (coil ? 0.088 : 0.084) * (1 - u) ** 0.94 +
      0.003
    const motion = (u) => [0.114 * u ** 1.8, 0.172 * u, 0.186 * u, phase + u * 4.821]
    rig((x, y, z, u) => motion(u))
    tube(
      Array.from({ length: 39 }, (_, j) => point(j / 38)),
      radius,
      (u, v) => {
        const c = mix(rose, under, 0.13 + 0.487 * u + 0.136 * sin(8.32 * u + v * tau * 2))
        return tint(c, 0.762 + 0.191 * sin(39 * u + v * 3) ** 2)
      },
      11,
      14
    )
    for (let j = 0; j < 16; j++) {
      const u = 0.136 + 0.045 * j
      const [x, y, z] = point(u)
      const r = radius(u) * 0.914
      rig(() => motion(u))
      oval(x, y - cos(a) * r, z - spread * r, r * 0.324, r * 0.289, r * 0.347, mix(under, rose, 0.348), 11, 6)
    }
    rig(null)
  }
  return geometry()
}
