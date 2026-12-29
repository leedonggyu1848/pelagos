import { BED_EXTENT } from './range.js'
import { bottomProfile } from '../seafloor/profiles.js'
import { disturb } from './wakes.js'
import { MathUtils } from 'three'
import { cos, sin, tau, vec } from '../geometry.js'

export const { clamp, lerp, smoothstep } = MathUtils
export const VENTS = [
  [-3.91, 0.45, 3.42],
  [-3.22, 0.07, 2.31],
  [4.87, -2.4, 2.08],
  [3.12, 5.8, 2.94],
  [-4.2, 4.6, 2.31],
]

// A height field baked from the very same outcrops as the rendered reef.
// Keep the fine relief for contact with benthic animals, but steer around the
// taller rock faces before contact. Pelagic habitats have no artificial floor.
const BOUNDARY = 0.78
// Index immutable outcrops once. A padded cell covers a local sweep
// and the search for shelter. Longer casts still use the full list.
const CELL = 3,
  PAD = 3,
  SIDE = Math.ceil((2 * BED_EXTENT) / CELL)
const cell = (x) => clamp(Math.floor((x + BED_EXTENT) / CELL), 0, SIDE - 1)
const extent = BED_EXTENT,
  resolution = 8,
  size = extent * 2 * resolution + 1
export class Habitat {
  constructor(zone, terrain = null) {
    this.zone = zone
    this.resolution = resolution
    this.trench = zone.bed === 'hadal'
    this.ground = bottomProfile(zone)
    this.pelagic = zone.pelagic
    this.vents = zone.bed === 'vents' ? VENTS : []
    this.rocks = []
    this.rockCells = terrain?.rockCells ?? Array.from({ length: SIDE * SIDE }, () => [])
    // Soft silhouettes affect the camera but never become solid barriers.
    this.screening = terrain?.screening || []
    this.maxOccluder = -Infinity
    this.maxRelief = -Infinity
    this.wakes = []
    if (terrain) {
      // The terrain is immutable after seafloor construction. A replay
      // simulation can borrow it without building a second WebGL reef.
      if (terrain.zone !== zone) throw new Error('Incompatible seafloor')
      this.heightField = terrain.heightField
      this.sediment = terrain.sediment
      this.rocks = terrain.rocks
      this.maxRelief = terrain.maxRelief
      this.maxOccluder = terrain.maxOccluder
      this.boneSites = terrain.boneSites
      this.woodSites = terrain.woodSites
    } else this.heightField = new Float32Array(this.pelagic ? 0 : size * size)
    if (!this.pelagic && !terrain) {
      for (let v = 0; v < size; v++)
        for (let u = 0; u < size; u++) {
          this.heightField[v * size + u] =
            this.ground(u / resolution - extent, v / resolution - extent) + 0.044
          this.maxRelief = Math.max(this.maxRelief, this.heightField[v * size + u])
        }
      for (const [x, z, h] of this.vents) {
        this.indexRock({ x, z, r: 0.83, h, top: -3.41 + h, vent: true })
        this.maxOccluder = Math.max(this.maxOccluder, -3.41 + h)
      }
    }
    if (this.trench) this.maxOccluder = Math.max(this.maxOccluder, this.maxRelief)
    this.sun = 1
    this.dayPhase = 0.5
    this.cycle = true
    this.current = 1
    this.tide = 0
    this.time = 0
    this.flowSample = vec()
  }
  indexRock(rock) {
    this.rocks.push(rock)
    const { x, z, r } = rock
    for (let v = cell(z - r - PAD); v <= cell(z + r + PAD); v++)
      for (let u = cell(x - r - PAD); u <= cell(x + r + PAD); u++) this.rockCells[v * SIDE + u].push(rock)
  }
  nearRocks(x, z, reach) {
    return !this.rocks.length || reach > PAD ? this.rocks : this.rockCells[cell(z) * SIDE + cell(x)]
  }
  addRock(x, y, z, r, h, profile = null) {
    if (this.pelagic) return
    if (h > 0.44) {
      this.indexRock({ x, z, r, h, top: y + h, vent: false })
      this.maxOccluder = Math.max(this.maxOccluder, y + h)
    }
    const radius = r * (profile ? 1.14 : 1.08)
    const x0 = Math.max(0, Math.floor((x - radius + extent) * resolution))
    const x1 = Math.min(size - 1, Math.ceil((x + radius + extent) * resolution))
    const z0 = Math.max(0, Math.floor((z - radius + extent) * resolution))
    const z1 = Math.min(size - 1, Math.ceil((z + radius + extent) * resolution))
    for (let v = z0; v <= z1; v++)
      for (let u = x0; u <= x1; u++) {
        const d2 =
          ((u / resolution - extent - x) ** 2 + (v / resolution - extent - z) ** 2) / (radius * radius)
        if (d2 >= 1) continue
        const i = v * size + u
        const surface = profile
          ? profile((u / resolution - extent - x) / r, (v / resolution - extent - z) / r)
          : Math.sqrt(1 - d2)
        this.heightField[i] = Math.max(this.heightField[i], y + h * (surface + 0.055))
        this.maxRelief = Math.max(this.maxRelief, this.heightField[i])
      }
  }
  // Project a sloping segment, including both end caps, into the same
  // grid as the sediment. This preserves the narrow gaps between ribs.
  addBone(start, end, radius) {
    const [x, y, z] = start
    const dx = end[0] - x,
      dy = end[1] - y,
      dz = end[2] - z
    const length2 = dx * dx + dz * dz
    const r = radius + 0.043
    const lo = (p, d) => Math.max(0, Math.floor((p + Math.min(d, 0) - r + extent) * resolution))
    const hi = (p, d) => Math.min(size - 1, Math.ceil((p + Math.max(d, 0) + r + extent) * resolution))
    const u0 = lo(x, dx),
      u1 = hi(x, dx),
      v0 = lo(z, dz),
      v1 = hi(z, dz)
    for (let v = v0; v <= v1; v++)
      for (let u = u0; u <= u1; u++) {
        const a = u / resolution - extent - x,
          b = v / resolution - extent - z
        const t = length2 > 1e-9 ? clamp((a * dx + b * dz) / length2, 0, 1) : dy > 0 ? 1 : 0
        const gap = r * r - (a - t * dx) ** 2 - (b - t * dz) ** 2
        if (gap < 0) continue
        const top = y + t * dy + Math.sqrt(gap)
        const index = v * size + u
        this.heightField[index] = Math.max(this.heightField[index], top)
        this.maxRelief = Math.max(this.maxRelief, top)
      }
  }
  cameraFloor(x, z) {
    let height = this.height(x, z)
    for (const [a, b, h] of this.vents) {
      const d2 = (x - a) ** 2 + (z - b) ** 2
      if (d2 > 2.25) continue
      height = Math.max(
        height,
        -3.43 + h * (1 - smoothstep(d2, 0.28, 1.33)),
        -3.54 + 1.62 * (1 - smoothstep(d2, 1.64, 2.25))
      )
    }
    return height
  }
  height(x, z) {
    if (this.pelagic) return -9
    const a = clamp((x + extent) * resolution, 0, size - 1.001)
    const b = clamp((z + extent) * resolution, 0, size - 1.001)
    const u = Math.floor(a),
      v = Math.floor(b),
      i = u + v * size
    const f = this.heightField
    return lerp(lerp(f[i], f[i + 1], a - u), lerp(f[i + size], f[i + size + 1], a - u), b - v)
  }
  // Invert bedGrid's nonuniform spacing and its triangle diagonal.
  // Aim for the visible rock face below a toe, preserving broad support
  // over bones, narrow fissures and the edge of a steep drop.
  toeHeight(x, z, floor = this.height(x, z)) {
    if (!this.sediment) return floor
    const { steps, margin, heights: h, surface } = this.sediment
    const width = steps + margin * 2 + 1
    const index = (p) =>
      margin +
      (Math.abs(p) <= 14
        ? (steps * (p + 14)) / 28
        : p < 0
          ? ((p + 14) * margin) / (BED_EXTENT - 14)
          : steps + ((p - 14) * margin) / (BED_EXTENT - 14))
    const u = clamp(index(x), 0, width - 1.000001)
    const v = clamp(index(z), 0, width - 1.000001)
    const i = Math.floor(u) * width + Math.floor(v)
    const dx = u - Math.floor(u),
      dz = v - Math.floor(v)
    const sand =
      dx + dz <= 1
        ? (1 - dx - dz) * h[i] + dx * h[i + width] + dz * h[i + 1]
        : (dx + dz - 1) * h[i + width + 1] + (1 - dx) * h[i + 1] + (1 - dz) * h[i + width]
    const face = Math.max(sand, surface?.height(x, z) ?? -Infinity)
    return lerp(face, floor, smoothstep(Math.abs(face - floor), 0.094, 0.19))
  }
  step(dt) {
    this.time += dt
    if (this.cycle) this.dayPhase = (this.dayPhase + dt / 240) % 1
    const daylight = smoothstep(-cos(tau * this.dayPhase), -0.39, 0.57)
    this.sun = lerp(this.sun, daylight, 1 - Math.exp(-dt * 1.5))
    this.tide += dt * this.current
  }
  setHour(hour) {
    this.dayPhase = (((hour % 24) + 24) % 24) / 24
    if (!this.cycle) this.sun = smoothstep(-cos(tau * this.dayPhase), -0.39, 0.57)
  }
  get minutes() {
    return Math.floor(this.dayPhase * 1440 + 1e-7) % 1440
  }
  get clock() {
    const mins = this.minutes
    return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0')
  }
  get illumination() {
    // At 1,200 m and deeper the scene is lit only by observation lamps.
    if (this.zone.depth >= 1000) return 0
    return this.sun * (this.zone.deep ? 0.4 : 1)
  }
  flow(p, out = this.flowSample, owner = null) {
    return this.flowAt(p, out, this.time, this.current, this.wakes, owner)
  }
  // The probe and replay use their own time, tide setting and wake list.
  flowAt(p, out, t, current, wakes, owner = null) {
    const { x, y, z } = p
    const horizontal = current * (this.zone.deep ? 0.084 : 0.128)
    out.set(
      (0.67 + 0.52 * sin(t * 0.081 + z * 0.62) + 0.32 * cos(y - 0.087 * t)) * horizontal,
      0.19 * sin(t * 0.36 + x * 0.61 + z * 0.15) * horizontal,
      (0.46 * sin(t * 0.115 + x * 0.52) - 0.29 * cos(z * 0.53 + y)) * horizontal
    )
    disturb(wakes, t, p, out, owner)
    if (!this.pelagic && y < this.maxRelief + BOUNDARY) {
      const gap = y - this.height(x, z)
      if (gap < BOUNDARY) {
        // Project the ambient current and wakes onto a smoothed bed
        // tangent. Blend back to free flow above the boundary layer.
        // Approximate drag separately, then inject the vent jets below.
        const d = 0.1875
        const dx = (this.height(x + d, z) - this.height(x - d, z)) / (2 * d)
        const dz = (this.height(x, z + d) - this.height(x, z - d)) / (2 * d)
        const normal = (out.y - dx * out.x - dz * out.z) / (1 + dx * dx + dz * dz)
        const projection = normal * (1 - smoothstep(gap, 0.065, BOUNDARY))
        out.x += dx * projection
        out.y -= projection
        out.z += dz * projection
        out.multiplyScalar(Math.pow(clamp(gap / (BOUNDARY * 0.66), 0, 1), 1 / 7))
      }
    }
    for (const [vx, vz, h] of this.vents) {
      const above = y + 3.42 - h
      if (above < -0.5) continue
      const r2 = (vx + 0.16 * above * current - x) ** 2 + (vz - z) ** 2
      out.y += 0.84 * Math.exp(-r2 / (0.45 + 0.16 * above)) * clamp(1 - above / 6, 0.1, 1)
    }
    return out
  }
  occluded(a, b) {
    if (this.pelagic || (a.y > this.maxOccluder && b.y > this.maxOccluder)) return false
    const dx = b.x - a.x,
      dz = b.z - a.z
    const length2 = dx * dx + dz * dz
    if (length2 < 0.001) return false
    if (this.trench && Math.max(Math.abs(a.x), Math.abs(b.x)) > 3.94) {
      const n = Math.ceil(Math.sqrt(length2) / 0.17)
      for (let i = 1; i < n; i++) {
        const t = i / n
        if (this.height(a.x + t * dx, a.z + t * dz) > a.y + t * (b.y - a.y) + 0.015) return true
      }
    }
    for (const rock of this.nearRocks(
      a.x + dx * 0.5,
      a.z + dz * 0.5,
      Math.max(Math.abs(dx), Math.abs(dz)) * 0.5
    )) {
      const f = clamp(((rock.x - a.x) * dx + (rock.z - a.z) * dz) / length2, 0, 1)
      if (f === 0 || f === 1 || lerp(a.y, b.y, f) > rock.top) continue
      const r2 = (rock.x - a.x - f * dx) ** 2 + (rock.z - a.z - f * dz) ** 2
      if (r2 < rock.r ** 2 * (rock.vent ? 0.87 : 0.54)) return true
    }
    return false
  }
}
