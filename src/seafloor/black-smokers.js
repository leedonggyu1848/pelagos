import { cos, sin, PI, tau } from '../geometry.js'
import { sediment, outcrop, fragments } from './geology.js'

function colony(b, rng, x, y, z, height, phase) {
  // Young white casings carry several small branchial plumes. They are
  // substrate detail, separate from the individually simulated Riftia.
  const dx = 0.426 * (rng() - 0.5),
    dz = 0.452 * (rng() - 0.5)
  const w = 0.027 + height * 0.016
  const root = [x, y - 0.132, z],
    top = [x + dx, y + height, z + dz]
  b.tube(
    [
      root,
      [x + dx * 0.367 + 0.041 * cos(phase), y + height * 0.42, z + dz * 0.196 + 0.045 * sin(phase)],
      [x + dx * 0.702 + 0.044 * cos(phase), y + height * 0.729, z + dz * 0.648],
      top,
    ],
    [w * 0.68, w * 0.864, w, w * 1.074],
    (u) => b.mix('#726249', '#cec6aa', Math.sqrt(u)),
    5,
    6
  )
  b.rig((x, h, z) => {
    const distance = Math.max(0, h - top[1])
    return [0.141 * distance, 0, 0.167 * distance, phase + 0.538 * distance]
  })
  const petals = 5 + Math.floor(rng() * 3)
  for (let j = 0; j < petals; j++) {
    const a = j * 2.39
    const r = 0.02 + 0.036 * rng()
    const l = height * (0.148 + 0.184 * rng())
    b.tube(
      [
        top,
        [top[0] + r * 0.734 * cos(a), top[1] + l * 0.66, top[2] + r * 0.734 * sin(a)],
        [top[0] + r * 0.95 * cos(a), top[1] + 0.866 * l, top[2] + r * 0.939 * sin(a)],
        [top[0] + 0.881 * r * cos(a), top[1] + l, top[2] + 0.881 * r * sin(a)],
      ],
      [0.012, 0.017, 0.014, 0.005],
      (u) => b.mix('#37070b', '#cc2d26', u),
      4,
      4
    )
  }
  b.rig(null)
}

export function bivalves(ctx, x, z) {
  const { b, rng, habitat } = ctx
  for (let j = 0; j < 13; j++) {
    const dx = x + (rng() - 0.5) * 0.419,
      dz = z + (rng() - 0.5) * 0.339
    const y = habitat.height(dx, dz)
    const angle = rng() * PI
    const h = 0.08 + 0.143 * rng()
    b.grid(
      6,
      7,
      (u, v) => {
        const axis = 0.073 * sin(PI * u) ** 0.62
        const x = u * h,
          z = axis * sin(v * tau)
        return [
          dx + x * cos(angle) - z * sin(angle),
          y + 0.043 + (u - 0.45) * h * 0.54 + cos(v * tau) * axis,
          dz + x * sin(angle) + z * cos(angle),
        ]
      },
      (u, v) => b.mix('#170f0b', '#745232', 0.376 + 0.114 * sin(u * 29) + 0.217 * u + 0.087 * cos(9 * v)),
      6,
      true
    )
  }
}
export function basalt(ctx) {
  const { habitat, rng, b } = ctx
  for (let i = 0; i < 67; i++) {
    const x = (rng() - 0.5) * 17.2,
      z = (rng() - 0.5) * 16.4
    const r = (0.327 + 1.087 * rng()) * (Math.abs(x) < 3.21 ? 0.32 : 1)
    outcrop(ctx, x, z, r, r * (0.241 + 0.36 * rng()), rng() < 0.63 ? '#473e37' : '#4b4749', false)
  }
  for (const [x, z] of habitat.vents) {
    for (let j = 0; j < 10; j++) {
      const a = rng() * tau,
        r = 0.901 + 0.853 * rng()
      const dx = x + r * cos(a),
        dz = z + r * sin(a)
      // A low ring of pillow basalt, only tall rocks occlude a sight line.
      outcrop(ctx, dx, dz, 0.441 + 0.53 * rng(), 0.13 + rng() * 0.24, '#544639', false)
    }
  }
  sediment(ctx, '#776b60', '#201d20', 133)
  fragments(ctx, 547, '#594230', false)
  for (const [x, z] of habitat.vents) {
    for (let j = 0; j < 14; j++) {
      const a = tau * rng(),
        r = 0.728 + 0.758 * rng()
      const dx = x + r * cos(a),
        dz = z + r * sin(a)
      if (habitat.zone.layout.some((s) => s.id === 'riftia' && (s.x - dx) ** 2 + (s.z - dz) ** 2 < 0.362))
        continue
      if (j % 2 === 0) {
        bivalves(ctx, dx, dz)
        continue
      }
      const size = 0.219 + rng() * 0.644
      const n = 4 + Math.floor(6 * rng())
      for (let k = 0; k < n; k++) {
        const px = dx + 0.214 * cos(k * 2.39) * Math.sqrt(k / n),
          pz = dz + 0.221 * sin(k * 2.39) * Math.sqrt(k / n)
        const base = habitat.height(px, pz)
        colony(b, rng, px, base, pz, size * (0.494 + rng() * 0.78), rng() * tau)
      }
    }
  }
}

// A rough cone with ledges, vertical fractures, a mineral crust and a dark
// bore. Build the inside and outside from the same ring at the rim.
export function chimney(b, rng, x, z, h, w, main) {
  const phase = rng() * tau
  const base = -3.486
  const radius = (u, a) => {
    const veins = 0.097 * cos(a * 5 + 2.7 * u) + 0.088 * sin(a * 9 + phase + u * 3)
    const bands = 0.161 * Math.max(0, sin(u * 41 + phase + sin(a * 4) * 0.706)) ** 5
    return w * (1.129 - 0.673 * u + veins + bands + 1.083 * (1 - u) ** 5)
  }
  function shell(u, a, k = 1) {
    const r = radius(u, a) * k
    const y = base + h * u + 0.046 + 0.075 * sin(a * 3 + phase) * u ** 4 + 0.024 * cos(a * 11 + phase + u)
    return [x + cos(a) * r + 0.096 * sin(tau * u), y, z + sin(a) * r + 0.092 * sin(u * PI) * cos(phase)]
  }
  const layers = main ? 43 : 19,
    segments = main ? 37 : 17
  b.grid(
    layers,
    segments,
    (u, v) => {
      const a = tau * v
      return shell(u, a, 1 + sin(PI * u) * 0.131 * (rng() - 0.5))
    },
    (u, v) => {
      const oxides = 0.27 + 0.294 * cos(6 * tau * v + u * 6) + 0.149 * sin(31 * u + phase) + 0.147 * rng()
      const rock = b.mix('#252429', '#846341', Math.max(0, oxides))
      return b.tint(b.mix(rock, '#d1a263', 0.881 * u ** 26), 0.631 + 0.759 * rng())
    },
    0,
    true
  )
  b.grid(
    11,
    segments,
    (u, v) => {
      const lip = u < 0.46 ? 0.046 * sin((PI * u) / 0.46) : -0.392 * (u - 0.46) ** 1.36
      const p = shell(1, tau * v, 1 - Math.min(1, u / 0.44) * 0.459)
      p[1] += lip
      return p
    },
    (u, v) => b.tint(b.mix('#bd955a', '#08090b', Math.min(1, u * 1.16)), 0.73 + 0.576 * rng()),
    3,
    true
  )
  // Accretions form small overhangs with warm ochre edges.
  const n = main ? 64 : 16
  for (let i = 0; i < n; i++) {
    const a = rng() * tau,
      u = 0.12 + rng() * 0.838
    const p = shell(u, a, 0.904)
    const l = w * (0.163 + 0.341 * rng())
    const stone = b.mix('#463627', '#bda073', rng() * 0.742)
    b.grid(
      6,
      9,
      (t, v) => {
        const angle = tau * v
        const r = l * (1 + 0.249 * sin(4 * angle + phase + t)) * sin(t * PI) ** 0.752
        return [
          p[0] + r * cos(angle),
          p[1] + l * (0.413 * cos(PI * t) + 0.073 * cos(angle * 3)),
          p[2] + r * sin(angle),
        ]
      },
      (t, v) => b.tint(stone, 0.477 + 0.809 * (1 - t) + 0.212 * rng()),
      2,
      true
    )
  }
}
