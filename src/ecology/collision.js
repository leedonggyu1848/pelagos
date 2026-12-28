import { vec } from '../geometry.js'
import { clamp } from './habitat.js'
import { clearanceFloor, trunkOverlap } from './bodies.js'

// A capsule is a centre and a half segment. Store both poses so that
// motion of either end (including a turn in place) participates in the cast.
export class Capsule {
  constructor(radius = 0) {
    this.radius = radius
    this.start = vec()
    this.end = vec()
    this.before = vec()
    this.arm = vec()
  }
  begin() {
    this.start.copy(this.end)
    this.before.copy(this.arm)
  }
  // Between two obstacles leave the second along the first contact
  // plane. Alternating normal pushes can otherwise trap a body in a gap.
  slide(normal, depth, previous) {
    const dot = previous.dot(normal)
    if (dot < 0 && dot > -0.98) {
      depth /= 1 - dot * dot
      this.end.addScaledVector(previous, -depth * dot)
    }
    this.end.addScaledVector(normal, depth)
    previous.copy(normal)
    this.bounds()
  }
  bounds() {
    const { start: a, end: b, before: u, arm: v, radius: r } = this
    this.left = Math.min(a.x - Math.abs(u.x), b.x - Math.abs(v.x)) - r
    this.right = Math.max(a.x + Math.abs(u.x), b.x + Math.abs(v.x)) + r
    this.bottom = Math.min(a.y - Math.abs(u.y), b.y - Math.abs(v.y)) - r
    this.top = Math.max(a.y + Math.abs(u.y), b.y + Math.abs(v.y)) + r
    this.back = Math.min(a.z - Math.abs(u.z), b.z - Math.abs(v.z)) - r
    this.front = Math.max(a.z + Math.abs(u.z), b.z + Math.abs(v.z)) + r
  }
  misses(b) {
    return (
      this.left > b.right ||
      this.right < b.left ||
      this.bottom > b.top ||
      this.top < b.bottom ||
      this.back > b.front ||
      this.front < b.back
    )
  }
}

const u = vec(),
  v = vec(),
  delta = vec(),
  end = vec()
const skin = 0.0001

// Advance to the first possible crossing of the current separating plane.
// A positive final gap on that plane excludes the whole remaining interval.
// Return only the inward displacement, retaining motion along the surface.
export function cast(a, b, normal) {
  const radius = a.radius + b.radius
  end.subVectors(a.end, b.end)
  let t = 0
  // Most pairs separate on the first plane. Allow extra advances when
  // skimming a rotating flank, where the gap may close very slowly.
  for (let remaining = 63; ; --remaining) {
    u.lerpVectors(a.before, a.arm, t)
    v.lerpVectors(b.before, b.arm, t)
    delta.subVectors(a.start, b.start).lerp(end, t)
    const uu = u.lengthSq(),
      vv = v.lengthSq(),
      uv = u.dot(v)
    const du = delta.dot(u),
      dv = delta.dot(v)
    const det = uu * vv - uv * uv
    let s = det > 1e-12 ? clamp((uv * dv - vv * du) / det, -1, 1) : 0
    const q = vv ? clamp((dv + uv * s) / vv, -1, 1) : 0
    s = uu ? clamp((uv * q - du) / uu, -1, 1) : 0
    normal.copy(delta).addScaledVector(u, s).addScaledVector(v, -q)
    const d = normal.length()
    if (d > 1e-8) normal.multiplyScalar(1 / d)
    else {
      normal.crossVectors(u, v)
      if (normal.lengthSq() < 1e-12) {
        const line = uu > vv ? u : v
        normal.copy(delta).addScaledVector(line, -delta.dot(line) / (line.lengthSq() || 1))
        if (normal.lengthSq() < 1e-12) normal.set(-line.z, 0, line.x)
        if (normal.lengthSq() < 1e-12) normal.set(1, 0, 0)
      }
      normal.normalize()
      if (normal.dot(end) < 0) normal.negate()
    }
    const depth = radius + skin + Math.abs(normal.dot(a.arm)) + Math.abs(normal.dot(b.arm)) - normal.dot(end)
    if (depth <= 0) return 0
    const gap = d - radius
    if (gap <= skin || !remaining) return depth
    t += ((1 - t) * gap) / (gap + depth)
  }
}

// Pebbles and ridges live in the height field. A fast move can start
// and end in open water yet cross a crest between the two samples.
export function sweepBed(habitat, start, end, gap, camera = false) {
  const dx = end.x - start.x,
    dz = end.z - start.z
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) * habitat.resolution)
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    const x = start.x + t * dx,
      z = start.z + t * dz
    const floor = camera ? habitat.cameraFloor(x, z) : habitat.height(x, z)
    if (floor + gap <= start.y + (end.y - start.y) * t) continue
    end.set(x, floor + gap, z)
    return true
  }
  return false
}

// Round off the crown of an outcrop without turning a wide, low shelf
// into a tall sphere. In scaled coordinates it is a vertical capsule.
const scaled = new Capsule(),
  column = new Capsule(),
  landing = new Capsule(),
  wall = vec(),
  n = vec()
export function slideRocks(habitat, body, velocity, surfaceNormal) {
  if (habitat.pelagic || body.bottom > habitat.maxOccluder) return false
  const { start, end, arm, before, radius } = body
  const reach = Math.max(body.right - body.left, body.front - body.back) * 0.5
  const rocks = habitat.nearRocks((body.left + body.right) * 0.5, (body.front + body.back) * 0.5, reach)
  let moved = false
  for (const rock of rocks) {
    const { x, z, r, top, h } = rock
    if (
      body.bottom > top ||
      body.left > x + r ||
      body.right < x - r ||
      body.back > z + r ||
      body.front < z - r
    )
      continue
    const cap = Math.min(h * 0.32, r * 0.52)
    const scale = (r + radius) / (cap + radius)
    const y = top - cap
    scaled.radius = radius
    scaled.start.set(start.x, (start.y - y) * scale, start.z)
    scaled.end.set(end.x, (end.y - y) * scale, end.z)
    scaled.before.set(before.x, before.y * scale, before.z)
    scaled.arm.set(arm.x, arm.y * scale, arm.z)
    column.radius = r
    column.end.set(x, -10 * scale, z)
    column.arm.set(0, 10 * scale, 0)
    column.begin()
    const depth = cast(scaled, column, n)
    if (depth < 1e-7) continue
    n.y *= scale
    if (velocity) velocity.addScaledVector(n, -Math.min(0, velocity.dot(n)) / n.lengthSq())
    if (surfaceNormal) {
      const len = n.length()
      body.slide(n.multiplyScalar(1 / len), depth / len, surfaceNormal)
    } else {
      end.addScaledVector(n, depth / n.lengthSq())
      body.bounds()
    }
    moved = true
  }
  return moved
}

// A correction along one ledge may hit its neighbour.
function clearLedges(habitat, body, velocity) {
  wall.setScalar(0)
  for (let i = 0; i < 4; i++) if (!slideRocks(habitat, body, velocity, wall)) return true
  return false
}

// Preserve the space between a jellyfish's flexible arms and let mouths
// reach their food. Collision volumes track the solid parts of each animal.
function pose(body, a) {
  body.end.copy(a.bell || a.p)
  body.arm.copy(a.axis).multiplyScalar(body.half)
}

// A narrow gap may allow translation but not a turn. Try the previous
// heading before letting a wall correction force a body through its neighbour.
function unturn(body) {
  const a = body.animal
  if (a.anchored || a.bell) return
  a.yaw = body.yaw
  a.pitch = body.pitch
  a.yawRate = 0
}

// A push down a normal can actually close the gap when the animal at
// the bottom would have to climb a steep bank. Look ahead on that bank
// before reprojecting either body. Let the upper animal yield instead.
function pinned(habitat, body, amount, walk) {
  const a = body.animal
  const { p } = a
  const x = p.x,
    z = p.z
  const scale = walk ? Math.max(0.0625, 1 - n.y * n.y) : 1
  p.x += (amount * n.x) / scale
  p.z += (amount * n.z) / scale
  const floor = a.low
    ? habitat.height(p.x, p.z) + (a.length * a.profile.clearance + 0.025) * 0.82
    : clearanceFloor(habitat, a)
  p.x = x
  p.z = z
  const rise = floor - p.y - (walk ? 0 : n.y * amount)
  // Even a nearly horizontal push can lift the tail of a short swimmer
  // onto the next shelf. Respect the step limit used on approach.
  if (floor - body.start.y > a.length * (walk ? 0.13 : 0.17)) return true
  return (
    n.y * amount < 0 &&
    rise > a.length * (walk ? 0.01 : 0.071) &&
    rise * Math.abs(n.y) > 0.7 * Math.abs(amount) + skin
  )
}

// Return the first body's share when only one neighbour can yield.
// A small swimmer can be pinned even above a larger one if its tail
// is close to a ledge. Test each side before applying the normal push.
function ledgeShare(w, first, second, depth, share, jammed) {
  const a = first.animal,
    b = second.animal
  if (a.anchored || b.anchored) return null
  const walk = a.low && b.low
  const slope = Math.abs(n.y)
  if (jammed && walk && slope > 0.5) return n.y > 0 ? 1 : 0
  if (!w.ticks || !w.habitat || w.habitat.pelagic) return null
  // On a steep shelf, horizontal separation can push the lower
  // walker uphill and close the gap further. Lift the upper one.
  if (walk && (slope > 0.9 || (slope > 0.45 && depth > Math.min(a.radius, b.radius) * 0.38)))
    return n.y > 0 ? 1 : 0
  const stopA = share > 0 && (!a.low || n.y < 0) && pinned(w.habitat, first, depth * share, walk)
  const stopB = share < 1 && (!b.low || n.y > 0) && pinned(w.habitat, second, depth * (share - 1), walk)
  if (stopA === stopB) return null
  return stopA ? 0 : 1
}

export class DiveContacts {
  constructor(animals) {
    this.animals = animals
    this.bodies = animals.map((a) => {
      const body = new Capsule(a.radius + 0.005)
      body.animal = a
      // The cutting plate and tooth whorl sit behind the tip of the head.
      // Leave the same jaw clearance as the anatomical trunk in bodies.js.
      const tip = a.id === 'dunkleo' || a.id === 'helicoprion' ? 0.395 : 0.44
      body.half = a.bell ? 0 : Math.max(0, a.length * tip - a.radius)
      return body
    })
    this.order = this.bodies.slice()
    for (const a of animals) this.begin(a)
  }
  begin(a) {
    const body = this.bodies[a.slot]
    pose(body, a)
    body.yaw = a.yaw
    body.pitch = a.pitch
    body.begin()
  }
  // A sheltered passenger can be inside the host's padded hull. Only
  // restore normal collisions once it has crawled to an open spot.
  canLand(a, point) {
    const body = this.bodies[a.slot]
    landing.radius = body.radius
    landing.end.copy(point)
    landing.arm.copy(a.axis).multiplyScalar(body.half)
    landing.begin()
    landing.bounds()
    for (const other of this.bodies) {
      const b = other.animal
      if (b === a || b.riding || b.respawn > 0 || landing.misses(other)) continue
      if (cast(landing, other, n) > skin) return false
    }
    return true
  }
  terrain(habitat, a, moving = true) {
    const body = this.bodies[a.slot]
    if (habitat.pelagic) return
    const bottom = Math.min(body.start.y, a.p.y)
    if (moving && bottom < habitat.maxRelief + body.radius && !a.bell) {
      const gap = a.low ? (a.length * a.profile.clearance + 0.025) * 0.82 : a.radius
      sweepBed(habitat, body.start, a.p, gap)
    }
    if (bottom > habitat.maxOccluder + body.half + body.radius) return
    body.end.copy(a.p)
    if (a.bell) body.end.addScaledVector(a.axis, a.length * 0.349)
    body.arm.copy(a.axis).multiplyScalar(body.half)
    body.bounds()
    if (slideRocks(habitat, body, a.vel)) {
      if (!clearLedges(habitat, body, a.vel) && body.half && !body.arm.equals(body.before)) {
        // A turn can wedge both ends of a long body across a crevice.
        // Keep the incoming heading and slide just the requested travel.
        unturn(body)
        a.axis.copy(body.before).normalize()
        body.arm.copy(body.before)
        body.end.copy(a.p)
        body.bounds()
        if (!clearLedges(habitat, body, a.vel) && moving) body.end.copy(body.start)
      }
      a.p.copy(body.end)
      if (a.bell) a.p.addScaledVector(a.axis, -a.length * 0.349)
    }
  }
  // Insertion sorting the previous order is nearly linear at fixed steps.
  // Re-sort only after a correction to catch chains of contacts at a wall.
  solve(w, constrain) {
    const order = this.order
    for (const body of order) {
      pose(body, body.animal)
      body.bounds()
    }
    // Two extra sweeps propagate pressure back along a blocked chain.
    // Only if that fails, settle the actual trunks without the padding.
    const passes = 6
    const sweeps = passes + 2
    for (let pass = 0; pass < sweeps + 3; pass++) {
      for (let i = 1; i < order.length; i++) {
        const body = order[i]
        let j = i
        while (j && order[j - 1].left > body.left) {
          order[j] = order[j - 1]
          j--
        }
        order[j] = body
      }
      let changed = false
      // Reverse late passes so pressure also travels back from a wall
      // at the positive end of the sorted axis.
      const reverse = pass === passes
      for (let k = 0; k < order.length; ++k) {
        const i = reverse ? order.length - 1 - k : k
        const first = order[i],
          a = first.animal
        if (a.respawn > 0 || a.riding) continue
        for (let j = i + 1; j < order.length; ++j) {
          const second = order[j]
          if (second.left > first.right) break
          if (first.misses(second)) continue
          const b = second.animal
          if (b.respawn > 0 || b.riding || (a.anchored && b.anchored)) continue
          let depth
          if (pass < sweeps) {
            depth = cast(first, second, n)
            if (depth < (pass >= passes ? 0.0005 : 1e-7)) continue
          } else {
            // The padded envelopes may never fit between a rock and a
            // rooted animal. Resolve only the remaining solid overlap,
            // then recheck the terrain and both neighbours.
            depth = trunkOverlap(a, b, n)
            if (depth <= 0) continue
            if (n.lengthSq() < 1e-12) n.subVectors(first.start, second.start)
            if (n.lengthSq() < 1e-12) n.set(1, 0, 0)
            n.normalize()
            depth += skin
          }
          let share = b.length ** 2 / (a.length ** 2 + b.length ** 2)
          if (a.low && !b.low) share = 0
          if (b.low && !a.low) share = 1
          if (a.anchored) share = 0
          if (b.anchored) share = 1
          // A swimmer pinned to the bed cannot absorb a downward push.
          // A crawler on a ledge may also be above a swimmer. Let it
          // step over the swimmer instead of squeezing it up the slope.
          if (pass >= 2 && !a.anchored && !b.anchored) {
            if (!a.low && n.y < (b.low ? -0.5 : -0.25) && a.p.y <= clearanceFloor(w.habitat, a) + 0.001)
              share = 0
            if (!b.low && n.y > (a.low ? 0.5 : 0.25) && b.p.y <= clearanceFloor(w.habitat, b) + 0.001)
              share = 1
          }
          // A crawler normally keeps its footing while a swimmer yields.
          // Let it back up along the bed if the swimmer is pinned sideways.
          const jammed = pass >= passes && !a.anchored && !b.anchored
          const ledge = ledgeShare(w, first, second, depth, share, jammed)
          const sideways = jammed && (a.low || b.low) && Math.abs(n.y) < 0.9
          if (ledge !== null) share = ledge
          else if (sideways || ((a.low || a.anchored) && (b.low || b.anchored))) {
            n.y = 0
            const horizontal = n.length()
            if (horizontal < 0.25) {
              // On dismount the two trunks can be directly above one
              // another. Leave sideways instead of pushing along the host.
              const u = first.arm,
                v = second.arm
              const line = u.x * u.x + u.z * u.z > v.x * v.x + v.z * v.z ? u : v
              n.set(-line.z, 0, line.x)
              if (n.lengthSq() < 1e-10) n.set(1, 0, 0)
              n.normalize()
              if (n.dot(first.start) < n.dot(second.start)) n.negate()
              const span = first.radius + second.radius + Math.abs(n.dot(u)) + Math.abs(n.dot(v))
              depth = span + skin - n.dot(first.end) + n.dot(second.end)
              if (depth <= 0) continue
            } else {
              depth /= horizontal
              n.multiplyScalar(1 / horizontal)
            }
          }
          // A wall (or another swimmer) can cancel a normal push. After
          // repeated contacts, undo only motion into this plane. A resting
          // body pinned against a ledge cannot yield to a heavier one.
          if (jammed && ledge === null && (sideways || (share > 0 && share < 1))) {
            const da = Math.max(0, n.dot(first.start) - n.dot(first.end))
            const db = Math.max(0, n.dot(second.end) - n.dot(second.start))
            if (da + db > skin) share = da / (da + db)
          }
          const closing = Math.max(0, n.dot(b.vel) - n.dot(a.vel))
          a.vel.addScaledVector(n, closing * share)
          b.vel.addScaledVector(n, -closing * (1 - share))
          if (pass === 3 && w.ticks && depth > 0.0005) {
            if (share) unturn(first)
            if (share < 1) unturn(second)
          }
          a.p.addScaledVector(n, depth * share)
          b.p.addScaledVector(n, -depth * (1 - share))
          if (share) constrain(w, a, 0)
          if (share < 1) constrain(w, b, 0)
          pose(first, a)
          pose(second, b)
          first.bounds()
          second.bounds()
          changed = true
        }
      }
      if (!changed) break
    }
  }
}
