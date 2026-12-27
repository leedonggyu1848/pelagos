import { builder, randomSource, sin, cos, PI, tau, vec } from '../geometry.js'

function carapace(b, rng) {
  b.hull(
    [
      [-1.945, 0.038, 0.021, 0.04],
      [-1.875, 0.116, 0.21, 0.318],
      [-1.651, 0.183, 0.303, 0.512],
      [-1.334, 0.16, 0.331, 0.601],
      [-1.05, 0.14, 0.347, 0.623],
      [-0.82, 0.11, 0.329, 0.561],
      [-0.635, 0.101, 0.31, 0.482],
      [-0.474, 0.091, 0.218, 0.312],
      [-0.431, 0.086, 0.037, 0.033],
    ],
    (u, v) => b.mix('#b69370', '#f9ebca', 0.5 + 0.49 * cos(tau * v)),
    1,
    28
  )
  // Short folded pleon, subdivided by telescoping edges.
  for (let j = 0; j < 6; j++) {
    const a = j * 0.386
    b.oval(
      -1.761 - 0.218 * sin(a),
      -0.097 + 0.184 * cos(a),
      0,
      0.216 - 0.016 * j,
      0.215 - j * 0.009,
      0.468 - 0.033 * j,
      (u, v) => b.tint('#dbc9ad', 0.847 + 0.071 * cos(v * 54) + 0.193 * sin(u * PI)),
      8,
      18,
      a
    )
  }
  b.detail('mid')
  for (let i = 0; i < 74; i++) {
    const x = -1.632 + 1.024 * rng()
    const a = (rng() - 0.5) * 2.761
    const w = 0.615 - 0.453 * (x + 1.107) ** 2
    const y = 0.119 + 0.346 * cos(a) - 0.096 * (x + 1.168) ** 2
    const z = w * sin(a)
    const r = 0.009 + 0.019 * rng()
    b.oval(x, y, z, r, 0.914 * r, r, '#d8bb96', 8, 6)
    if (i % 3 === 0)
      b.spike([x, y, z], [x + 0.053, y + 0.067 * cos(a), z + 0.067 * sin(a)], r * 0.935, '#fff1dd', 8)
  }
  b.detail()
  b.spine(
    [
      [-0.636, 0.241, 0],
      [-0.437, 0.215, 0],
      [-0.161, 0.165, 0],
    ],
    0.094,
    '#e4c8a4',
    8
  )
  for (const s of [-1, 1]) {
    // Reduced unpigmented eye remnants next to the rostrum.
    b.oval(-0.494, 0.157, s * 0.284, 0.113, 0.091, 0.112, '#e0d6b7', 8, 16)
    for (let i = 0; i < 8; i++) {
      const x = -1.594 + i * 0.147
      const z = s * (0.589 - 0.359 * (x + 1.065) ** 2)
      b.spike([x, 0.14, z], [x + 0.118, 0.194, z + s * 0.083], 0.049, '#ead0b4', 8)
    }
    for (let i = 0; i < 3; i++) {
      const z = s * (0.087 + 0.092 * i)
      b.rig((x, y) => [0, 0.047 * (x + 0.48), 0.024 * s * (x + 0.48), 1.486 * i + 0.683 * x])
      b.spine(
        [
          [-0.59, 0.091, z],
          [-0.22, 0.204, z * 1.13],
          [0.129, 0.367, z * 1.27],
          [0.629 + 1.06 * rng(), 0.28 + 0.457 * rng(), s * (0.45 + i * 0.229)],
        ],
        i === 0 ? 0.015 : 0.011,
        '#d6b080',
        8,
        21,
        6
      )
      b.rig((x, y) => [0.077 * (x + 0.41), 0.17 * (x + 0.41), s * 0.069 * (x + 0.41), s + i * 1.03])
      b.spine(
        [
          [-0.59, -0.019, z],
          [-0.38, -0.143, z],
          [-0.252, -0.224, z * 0.42],
          [-0.196, -0.161, z * 0.273],
        ],
        0.041,
        '#cfaa80',
        8
      )
    }
    b.rig(null)
  }
}

function leg(b, rng, s, i) {
  const offset = 0.61 - 0.593 * i
  const x = -0.994 - 0.29 * i
  const tip = x + 0.882 * offset
  const z = s * (1.48 - 0.082 * i)
  const chain = [
    [x, -0.056, s * 0.389],
    [x + 0.19 * offset, -0.135, s * 0.786],
    [x + 0.64 * offset, 0.143, 0.789 * z],
    [tip, 0.014, z],
    [tip + 0.172 * offset, -0.393, 1.069 * z],
    [tip + 0.243 * offset, -0.69, 1.107 * z],
    [tip + 0.36 * offset + 0.063, -0.805, 1.069 * z],
  ]
  const phase = PI * ((i + (s === 1 ? 0 : 1)) % 2) + 0.238 * i
  b.rig((x, y, z) => {
    const step = Math.min(1, Math.max(0, (Math.abs(z) - 0.49) / 0.913))
    return [0.193 * step, 0, s * 0.031 * step, phase]
  })
  const radii = [0.11, 0.118, 0.114, 0.093, 0.069, 0.043, 0.002]
  for (let j = 0; j < 6; j++) {
    const c = chain[j],
      d = chain[j + 1]
    b.tube(
      [c, d],
      [radii[j], radii[j + 1]],
      (u) => b.mix(j === 5 ? '#a88060' : '#e3cab2', j === 5 ? '#855831' : '#f9e3c0', u),
      1,
      11
    )
    if (j < 5) b.oval(...c, radii[j] * 1.1, radii[j] * 1.1, radii[j] * 1.1, '#c79a73', 8, 10)
    for (let k = 0; k < 14; k++) {
      b.fringe(k)
      const t = rng(),
        v = vec(...c).lerp(vec(...d), t)
      v.x += (rng() - 0.5) * radii[j]
      b.spike(
        v.toArray(),
        [v.x + 0.084, v.y - (j === 5 ? 0.047 : 0.094 + 0.102 * rng()), v.z + s * (0.02 + 0.094 * rng())],
        0.011,
        '#fff0c3',
        8
      )
    }
    b.detail()
  }
  b.rig(null)
}

function arm(b, rng, s) {
  const limb = [
    [-0.777, 0.011, 0.417 * s],
    [-0.562, -0.072, 0.878 * s],
    [-0.114, -0.261, 1.123 * s],
    [0.575, -0.304, 1.054 * s],
    [1.255, -0.347, 0.906 * s],
    [1.884, -0.374, 0.697 * s],
  ]
  const width = [0.168, 0.146, 0.132, 0.14, 0.164, 0.138]
  for (let i = 0; i < 5; i++) {
    const from = limb[i],
      to = limb[i + 1]
    b.tube([from, to], [width[i], width[i + 1]], (u) => b.mix('#d4b384', '#f7daaf', u), 57, 14)
    b.oval(...to, width[i + 1] * 1.153, width[i + 1] * 1.078, width[i + 1] * 1.108, '#d7ab7e', 57, 13)
    const n = i === 0 ? 47 : i < 2 ? 125 : 236
    // Fans of separate, tapered setae project around the whole arm.
    const axis = vec(...to)
      .sub(vec(...from))
      .normalize()
    const radial = vec(-axis.z, 0, axis.x).normalize()
    const up = radial.clone().cross(axis)
    for (let j = 0; j < n; j++) {
      const a = j * 2.39996 + rng() * 0.441
      const normal = radial.clone().multiplyScalar(cos(a)).addScaledVector(up, sin(a))
      const u = rng()
      const p = vec(...from)
        .lerp(vec(...to), u)
        .addScaledVector(normal, width[i] * 0.856)
      const l = (0.163 + 0.202 * rng()) * (i === 0 ? 0.68 : 1)
      const dl = l * (0.56 + 0.58 * rng())
      const widthAxis = normal.clone().cross(axis)
      const base = b.mix('#bd884e', '#f6d9a0', rng() * 0.932)
      // A tuft has a branching centre with two fine, shorter side hairs.
      // Sweep a narrow strip along each fibre, tapering to a point.
      for (let k = -1; k <= 1; k++) {
        b.detail(k === 0 ? 'far' : (j % 2 ? -1 : 1) === k ? 'mid' : 'near')
        const scale = k === 0 ? 1 : 0.55 + 0.33 * rng()
        const theta = (rng() - 0.5) * 2.1 + 0.422 * k
        const bend = (rng() - 0.5) * 0.063
        const r0 = k === 0 ? 0.018 : 0.013
        b.rig((x, y, z, u) => [0.022 * u, 0.032 * u, 0, 1.381 * x + a])
        b.grid(
          5,
          1,
          (u, v) => {
            const t = u * scale
            const w = (v * 2 - 1) * r0 * (1 - 0.96 * u)
            return p
              .clone()
              .addScaledVector(normal, l * (1.34 * t - 0.34 * t * t) + w * sin(theta))
              .addScaledVector(widthAxis, k * 0.061 * t + w * cos(theta) + bend * sin(t * PI))
              .addScaledVector(axis, dl * t * (0.54 + 0.56 * t) + w * 0.41)
              .toArray()
          },
          (u) => b.mix(base, '#fff1c2', u),
          59
        )
      }
      b.rig(null)
      b.detail()
    }
  }
  // Palm and two fingers. The dactyl pivots toward the stationary pollex.
  for (const j of [-1, 1]) {
    const path = [
      [1.799, -0.355, 0.722 * s],
      [2.021, -0.384 + j * 0.094, 0.611 * s],
      [2.298, -0.403 + j * 0.118, 0.512 * s],
      [2.584, -0.448 + j * 0.057, 0.421 * s],
    ]
    const kind = j < 0 ? 57 : 58
    b.tube(
      path,
      (u) => 0.119 * (1 - u) ** 0.65 + 0.004,
      (u) => b.mix('#fbebd0', '#c38c57', u),
      kind,
      11,
      17
    )
    for (let k = 0; k < 9; k++) {
      const u = k / 9
      const y = -0.395 - 0.044 * u
      b.spike(
        [2.039 + 0.49 * u, y + j * 0.099, (0.617 - 0.172 * u) * s],
        [2.049 + 0.49 * u, y + j * (0.027 + 0.043 * u), (0.617 - 0.172 * u) * s],
        0.024 * (1 - u * 0.58),
        '#b67e47',
        kind
      )
    }
  }
}

export function kiwa() {
  const b = builder(),
    rng = randomSource(123489)
  carapace(b, rng)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) leg(b, rng, s, i)
    arm(b, rng, s)
  }
  return b.geometry()
}
