import { Box3, DynamicDrawUsage, Frustum, Matrix4, Vector3 } from 'three'

// Seabed patches already share one material and one set of attributes.
// Preserve their original draw order (including translucent edges). When the
// visible tiles change, compact only the surviving runs of the index buffer.
const tileSize = 0.77
const clip = new Matrix4()
const frustum = new Frustum()

export class VisibleBed {
  constructor(geometry) {
    this.geometry = geometry
    this.source = geometry.index.array.slice()
    geometry.index.setUsage(DynamicDrawUsage)
    this.ranges = []
    const tiles = new Map()
    const { position, joint } = geometry.attributes
    const point = new Vector3()
    const amplitude = new Vector3()
    let end = 0
    for (const [first, n, m] of geometry.userData.patches) {
      // Keep a broad, continuous sediment grid separate from small props.
      // Each ordinary loft or tube belongs to exactly one conservative box.
      const center = first + Math.floor(n / 2) * (m + 1) + Math.floor(m / 2)
      const key =
        n * m > 2048
          ? 'large' + first
          : Math.floor(position.getX(center) / tileSize) + 128 * Math.floor(position.getZ(center) / tileSize)
      let tile = tiles.get(key)
      if (!tile) {
        tile = { bounds: new Box3(), visible: false, count: 0 }
        tiles.set(key, tile)
      }
      const last = first + (n + 1) * (m + 1)
      for (let i = first; i < last; ++i) {
        point.fromBufferAttribute(position, i)
        // Swell amplitude at the maximum current, plus the steady lean
        // used for meadow fronds. Whole tiles retire, never just tips.
        amplitude.set(
          Math.abs(joint.getX(i)) * 3.1,
          Math.abs(joint.getY(i)) * 2,
          Math.abs(joint.getZ(i)) * 3.1
        )
        tile.bounds.expandByPoint(point.sub(amplitude))
        tile.bounds.expandByPoint(point.addScaledVector(amplitude, 2))
      }
      const previous = this.ranges.at(-1)
      const start = end
      end += 6 * n * m
      tile.count += end - start
      if (previous?.tile === tile) previous.end = end
      else this.ranges.push({ tile, start, end })
    }
    if (end !== this.source.length) throw new Error('Unexpected seafloor index layout')
    this.tiles = Array.from(tiles.values())
    for (const tile of this.tiles) {
      tile.bounds.expandByScalar(0.04)
      tile.margin = tile.bounds.clone().expandByScalar(0.234)
    }
    this.initial = true
  }
  update(camera) {
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip)
    // Refill before an edge enters the frame. A modest guard band
    // absorbs small camera motion and avoids uploading a large buffer
    // every time a single pebble moves out of view.
    if (!this.initial) {
      let excess = 0,
        needed = false
      for (const tile of this.tiles) {
        if (tile.visible) {
          if (!frustum.intersectsBox(tile.margin)) excess += tile.count
        } else if (frustum.intersectsBox(tile.bounds)) {
          needed = true
          break
        }
      }
      if (!needed && excess < this.source.length * 0.043) return
    }
    this.initial = false
    for (const tile of this.tiles) tile.visible = frustum.intersectsBox(tile.margin)
    const index = this.geometry.index
    let start = -1,
      used = 0
    const copy = (end) => {
      index.array.set(this.source.subarray(start, end), used)
      used += end - start
      start = -1
    }
    for (const run of this.ranges) {
      if (run.tile.visible) {
        if (start < 0) start = run.start
      } else if (start >= 0) copy(run.start)
    }
    if (start >= 0) copy(this.source.length)
    this.geometry.setDrawRange(0, used)
    if (used > 0) {
      index.clearUpdateRanges()
      index.addUpdateRange(0, used)
      index.needsUpdate = true
    }
  }
}
