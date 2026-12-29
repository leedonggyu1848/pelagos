import { BED_EXTENT } from '../ecology/range.js'
import { randomSource, cos, sin, PI, tau } from '../geometry.js'

// Continue the original grid without seams. Only vertices outside the
// original bed draw from the new stream, so the central reef and the
// positions of props generated after it remain reproducible.
export function bedGrid({ b, habitat, rng }, steps, paint, shelf = false) {
  const extra = randomSource(3402 + habitat.zone.index)
  const margin = habitat.trench ? 60 : 36
  const total = steps + 2 * margin
  // Retain just the elevations for rendering feet on the same triangles.
  // The simulation uses a separate collision surface shared with rocks.
  const heights = new Float32Array((total + 1) ** 2)
  habitat.sediment = { heights, steps, margin }
  const coordinate = (i) => {
    const k = i - margin
    const scale = (BED_EXTENT - 14) / margin
    if (k < 0) return -14 + k * scale
    if (k > steps) return 14 + (k - steps) * scale
    return 28 * (k / steps) - 14
  }
  let sample
  b.grid(
    total,
    total,
    (_, __, i, j) => {
      const x = coordinate(i),
        z = coordinate(j)
      sample = Math.max(Math.abs(x), Math.abs(z)) > 14 ? extra : rng
      const y = habitat.ground(x, z) + (shelf ? sample() * 0.08 : 0.022 + 0.031 * sample())
      heights[i * (total + 1) + j] = y
      return [x, y, z]
    },
    (_, __, p) => paint(p, sample),
    2
  )
}

// A band of sediment exposed by erosion. Use the same radial profile for
// both the mesh and the collision field sampled by the benthic walkers.
export function outcrop(ctx, x, z, r, h, stone, stepped = true) {
  const { b, rng, habitat: habi } = ctx
  const y = habi.ground(x, z) - h * 0.19
  const phase = rng() * tau
  const footprint = (a) =>
    0.947 + 0.067 * sin(3 * a + phase) + 0.039 * sin(7 * a + phase) + 0.042 * cos(12 * a - phase)
  const surface = (u, a) => {
    const ripple = 0.017 * sin(u * 34 - 3 * a + phase) * u
    const bands = stepped ? Math.min(1, Math.max(0, 1 - u * u)) ** 0.173 : Math.sqrt(Math.max(0, 1 - u * u))
    return bands + ripple + 0.028 * sin(a * 4 + phase) * u
  }
  habi.addRock(x, y, z, r, h, (dx, dz) => {
    const a = Math.atan2(dz, dx)
    const u = Math.hypot(dx, dz) / footprint(a)
    return u > 1 ? 0 : surface(u, a)
  })
  const levels = stepped
    ? [
        [0, 0],
        [0.19, 0],
        [0.46, 0],
        [0.643, 0],
        [0.828, 0],
        [0.914, 0],
        [0.971, 0],
        [0.986, 0],
        [0.931, 0.568],
        [0.959, 0.519],
        [0.957, 0.421],
        [0.986, 0.388],
        [0.987, 0.281],
        [0.96, 0.21],
        [1.027, 0.126],
        [1.08, -0.54],
      ]
    : Array.from({ length: 12 }, (_, i) => [sin((PI * i) / 17), i > 8 ? cos((PI * i) / 17) : 0])
  b.rock(
    levels.length - 1,
    ctx.segments ?? 26,
    (u, v, i) => {
      const a = v * tau,
        [radial, layer] = levels[i]
      const w = r * radial * footprint(a)
      const level = layer || surface(radial, a)
      return [x + w * cos(a), y + h * (level + 0.022 * cos(a * 6 + phase + u * 5) * u), z + w * sin(a)]
    },
    (u, v) => {
      const band = Math.sin(u * 46 + 0.2 * sin(v * 8))
      const tone = b.mix(stone, '#222c2a', Math.min(0.944, u ** 1.56))
      return b.tint(tone, 0.757 + 0.34 * rng() + 0.139 * band)
    },
    0,
    true
  )
}

export function sediment(ctx, top, shadow, steps = 150) {
  const { b, rng, habitat } = ctx
  bedGrid(ctx, steps, ([x, y, z], sample) => {
    const d = 0.258
    const occlusion = Math.max(
      habitat.height(x + d, z),
      habitat.height(x - d, z),
      habitat.height(x, z + d),
      habitat.height(x, z - d)
    )
    const relief = Math.min(0.92, Math.max(0, occlusion - y) * 1.36)
    const colour = b.mix(
      top,
      shadow,
      Math.min(1, relief + 0.215 + 0.112 * cos(x * 0.798 + z * 0.457) + 0.068 * cos(3.42 * x + 0.981 * z))
    )
    return b.tint(colour, 0.896 + 0.179 * sample())
  })
}

// A lightly scattered mixture of pebbles and ridged brachiopod valves.
// Small, flat debris is part of the substrate, not a collision obstacle.
export function fragments(ctx, n, stone, withValves = true) {
  const { b, rng, habitat } = ctx
  for (let i = 0; i < n; i++) {
    const x = 20 * rng() - 10,
      z = 16 * rng() - 8
    const y = habitat.height(x, z)
    if (y > habitat.ground(x, z) + 0.098) continue
    const r = 0.021 + 0.173 * rng() ** 4
    const phase = rng() * tau
    if (withValves && i % 6 === 0) {
      const width = 0.077 + 0.073 * rng()
      b.grid(
        4,
        18,
        (u, v) => {
          const a = phase + (v - 0.5) * 1.81
          const span = width * u * (0.77 + 0.233 * sin(PI * v)) * (1 + 0.052 * cos(tau * 9 * v))
          const h = 0.047 * sin(PI * u) * sin(PI * v) * (0.959 + 0.12 * cos(9 * tau * v))
          return [x + cos(a) * span, y + 0.006 + h + 0.013 * (1 - u), z + sin(a) * span]
        },
        (u, v) => b.tint('#bca784', 0.71 + 0.182 * sin(u * 4) + 0.144 * cos(v * 9 * tau)),
        0
      )
    } else {
      const c = b.tint(stone, 0.45 + rng() * 0.722)
      b.oval(x, y - 0.009, z, r, r * 0.537, r * (0.813 + 0.36 * rng()), c, 0, 6, 0.33 * cos(phase))
    }
  }
}
