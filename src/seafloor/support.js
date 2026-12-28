// Look straight down onto the same two triangles as builder.grid. Work
// from vertex offsets because VisibleBed repacks the draw indices as the
// camera moves. The broad collision field remains independent of the LOD.
export function triangleHeight(p, a, b, c, x, z) {
  const ux = p[b] - p[a],
    uz = p[b + 2] - p[a + 2]
  const vx = p[c] - p[a],
    vz = p[c + 2] - p[a + 2]
  const det = ux * vz - uz * vx
  if (Math.abs(det) < 1e-10) return -Infinity
  const dx = x - p[a],
    dz = z - p[a + 2]
  const u = (dx * vz - dz * vx) / det
  if (u < 0 || u > 1) return -Infinity
  const v = (ux * dz - uz * dx) / det
  if (v < 0 || u + v > 1) return -Infinity
  return (1 - u - v) * p[a + 1] + u * p[b + 1] + v * p[c + 1]
}

const cell = (v) => Math.floor(4 * v)
export class BedSurface {
  constructor(geometry, bed) {
    this.points = geometry.attributes.position.array
    const { rocks = [], patches } = geometry.userData
    // Hard whale bones and driftwood support the feet too. Exclude soft
    // tissue as it is consumed over the course of a dive.
    const kind = bed === 'plain' ? 8 : bed === 'hadal' ? 7 : null
    this.patches = kind ? rocks.concat(patches.filter((p) => p[3] === kind)) : rocks
  }
  // No table is needed on a dive without walkers.
  index() {
    const p = this.points
    const cells = (this.cells = new Map())
    for (const [first, n, m] of this.patches) {
      const stride = 3 * (m + 1)
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < m; j++) {
          const a = first * 3 + i * stride + j * 3,
            b = a + stride
          const left = cell(Math.min(p[a], p[a + 3], p[b], p[b + 3]))
          const right = cell(Math.max(p[a], p[a + 3], p[b], p[b + 3]))
          const back = cell(Math.min(p[a + 2], p[a + 5], p[b + 2], p[b + 5]))
          const front = cell(Math.max(p[a + 2], p[a + 5], p[b + 2], p[b + 5]))
          for (let x = left; x <= right; x++)
            for (let z = back; z <= front; z++) {
              const key = x + 256 * z
              let tile = cells.get(key)
              if (!tile) cells.set(key, (tile = []))
              tile.push(a, stride)
            }
        }
      }
    }
  }
  height(x, z) {
    if (!this.cells) this.index()
    const tile = this.cells.get(cell(x) + 256 * cell(z))
    if (!tile) return -Infinity
    let top = -Infinity
    const p = this.points
    for (let i = 0; i < tile.length; i += 2) {
      const a = tile[i],
        b = a + tile[i + 1]
      top = Math.max(top, triangleHeight(p, a, a + 3, b, x, z), triangleHeight(p, a + 3, b + 3, b, x, z))
    }
    return top
  }
}
