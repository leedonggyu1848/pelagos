import { BED_EXTENT } from '../ecology/range.js'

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

// Four bins per unit, with room for overhanging props on either side.
const side = 2 * (BED_EXTENT + 4) * 4
const cell = (v) => Math.min(side - 1, Math.max(0, Math.floor(4 * v) + side / 2))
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
    const tiles = new Array(side * side)
    let total = 0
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
              const key = x + side * z
              const tile = (tiles[key] ??= [])
              tile.push(a, stride)
              total += 2
            }
        }
      }
    }
    // Flatten the bins once. Do not retain thousands of resizable
    // arrays for the duration of the dive.
    this.offsets = new Uint32Array(tiles.length + 1)
    this.cells = new Uint32Array(total)
    let offset = 0
    for (let i = 0; i < tiles.length; i++) {
      this.offsets[i] = offset
      if (!tiles[i]) continue
      this.cells.set(tiles[i], offset)
      offset += tiles[i].length
    }
    this.offsets[tiles.length] = total
  }
  height(x, z) {
    if (!this.cells) this.index()
    const key = cell(x) + side * cell(z)
    const { offsets, cells, points: p } = this
    let top = -Infinity
    for (let i = offsets[key]; i < offsets[key + 1]; i += 2) {
      const a = cells[i],
        b = a + cells[i + 1]
      top = Math.max(top, triangleHeight(p, a, a + 3, b, x, z), triangleHeight(p, a + 3, b + 3, b, x, z))
    }
    return top
  }
}
