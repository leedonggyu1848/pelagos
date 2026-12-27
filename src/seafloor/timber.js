import { vec, sin, cos, tau } from '../geometry.js'

// A waterlogged branch. Torn fibres follow the local grain at the
// broken end. The exposed cross section is also a source of detritus.
export function driftwood(ctx) {
  const { b, habitat, rng } = ctx
  const path = [
    [-1.674, -0.68],
    [-0.934, -0.756],
    [-0.486, -1.034],
    [0.181, -1.228],
    [1.213, -1.559],
  ].map(([x, z]) => vec(x, habitat.ground(x, z) + 0.084, z))
  const radius = (u) => 0.181 - 0.06 * u + 0.021 * cos(11.38 * u)
  const wood = (u, v) =>
    b.tint(
      b.mix('#523624', '#98765c', 0.437 + 0.287 * cos(v * 17 * tau + 0.51 * sin(u * 5.4))),
      0.883 + 0.14 * rng()
    )
  b.tube(
    path.map((p) => p.toArray()),
    radius,
    wood,
    7,
    32,
    52
  )
  for (let i = 0; i < path.length - 1; i++)
    habitat.addBone(path[i].toArray(), path[i + 1].toArray(), radius(i / 4))
  for (let i = 0; i < 39; i++) {
    const a = (tau * i) / 39
    const x = 0.086 + 0.21 * rng()
    const p = path.at(-1)
    const r = radius(1)
    const y = p.y + 0.79 * cos(a) * r,
      z = p.z + 0.79 * sin(a) * r
    b.spine(
      [
        [p.x - 0.083, y, z],
        [p.x + 0.013, y, z - 0.031],
        [p.x + x, y + 0.017 * sin(a), z - 0.029 - 0.32 * x],
      ],
      0.029,
      i % 3 ? '#dca65c' : '#845d39',
      7,
      5,
      5
    )
    if (i % 4) continue
    b.tube(
      path.map((p, j) => [p.x, p.y + cos(a) * radius(j / 4), p.z + sin(a) * radius(j / 4)]),
      (u) => 0.012 * (0.791 + 0.336 * sin(u * 13)),
      '#4c3119',
      7,
      5,
      31
    )
  }
  for (const i of [0, 4]) {
    const p = path[i],
      r = radius(i / 4)
    b.oval(
      ...p.toArray(),
      0.027,
      r,
      r,
      (u, v) => b.tint(i ? '#bb9464' : '#936b47', 0.79 + 0.22 * cos(62 * sin(tau * u)) + 0.09 * rng()),
      7,
      27
    )
  }
  const root = path[2]
  const branch = [
    root,
    root.clone().add(vec(0.091, 0.062, -0.207)),
    root.clone().add(vec(0.112, 0.159, -0.533)),
    root.clone().add(vec(-0.06, 0.363, -0.849)),
  ]
  b.tube(
    branch.map((p) => p.toArray()),
    (u) => 0.085 - 0.054 * u,
    wood,
    7,
    13,
    19
  )
  for (let i = 0; i < branch.length - 1; i++)
    habitat.addBone(branch[i].toArray(), branch[i + 1].toArray(), 0.078 - 0.013 * i)
  habitat.woodSites = [path[0], path[4], branch[3]]
}
