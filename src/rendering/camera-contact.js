import { vec } from '../geometry.js'
import { Capsule, cast, slideRocks, sweepBed } from '../ecology/collision.js'

// Each stage is reached only if the previous passes failed to find room.
const STOP = 4,
  SETTLE = 8,
  TIGHT = 12,
  EXIT = 14

const normal = vec(),
  previous = vec(),
  tangent = vec(),
  route = new Capsule(),
  obstacle = vec()

function clearBed(habitat, eye, tight) {
  if (habitat.pelagic) return false
  // Keep the full lens sphere solid. Only the extra viewing clearance
  // above the ground can yield when a swimmer closes the gap overhead.
  const padding = tight ? 0.0001 : 0.03
  const { start, end } = eye
  if (sweepBed(habitat, start, end, eye.radius, true)) {
    end.y += padding
    return true
  }
  const floor = habitat.cameraFloor(end.x, end.z) + (eye.radius + padding)
  if (end.y >= floor) return false
  end.y = floor
  return true
}

// A moving flank can close the last gap between the eye and a rock
// (or a second fish). Opposite normals give no sliding direction. Step
// around the flank, perpendicular to its spine, by the missing chord.
function escapeFlank(eye, body, depth) {
  tangent.crossVectors(normal, body.arm)
  if (tangent.lengthSq() < 1e-8) {
    if (Math.abs(normal.y) > 0.9) tangent.set(1, 0, 0)
    else tangent.set(0, 1, 0)
    tangent.addScaledVector(normal, -tangent.dot(normal))
  }
  tangent.normalize()
  const slope = tangent.dot(previous)
  if (slope < -0.001 || (Math.abs(slope) <= 0.001 && tangent.y < 0)) tangent.negate()
  const r = eye.radius + body.radius
  eye.end.addScaledVector(tangent, Math.sqrt(depth * (2 * r - Math.min(depth, r))))
}

// Two parallel flanks can close a channel against the seabed. If the
// lens no longer fits across it, try leaving along the nearer end of the
// trapped capsule. Sweep both possible exits against the rest of the scene.
function leaveChannel(habitat, actors, bodies, eye, body) {
  const half = body.arm.length()
  if (half < 1e-6) return false
  tangent.copy(body.arm).multiplyScalar(1 / half)
  const along = tangent.dot(eye.end) - tangent.dot(body.end)
  const r = eye.radius + body.radius + 0.0001
  const cap = Math.sqrt(Math.max(0, r * r + along * along - eye.end.distanceToSquared(body.end)))
  route.radius = eye.radius
  route.start.copy(eye.end)
  let side = along < 0 ? -1 : 1
  for (let i = 0; i < 2; ++i, side = -side) {
    route.end.copy(route.start).addScaledVector(tangent, side * (half + cap) - along)
    route.bounds()
    if (slideRocks(habitat, route) || clearBed(habitat, route, true)) continue
    let blocked = false
    for (const a of actors) {
      const other = bodies[a.slot]
      if (a.respawn > 0 || other === body || route.misses(other)) continue
      if (cast(route, other, obstacle) > 1e-7 && side * tangent.dot(obstacle) < -1e-6) {
        blocked = true
        break
      }
    }
    if (blocked) continue
    eye.end.copy(route.end)
    eye.bounds()
    return true
  }
  return false
}

// A camera cut has no path through the old scene. Continuous orbit, zoom,
// follow and piloting all start at the last eye actually presented.
export class CameraContact {
  constructor() {
    this.eye = new Capsule(0.12)
    this.bodies = []
    this.reset()
  }
  reset() {
    this.actors = null
  }
  resolve(habitat, actors, position) {
    const eye = this.eye
    const cut = this.actors !== actors
    this.actors = actors
    eye.begin()
    eye.end.copy(position)
    if (cut) eye.begin()
    eye.bounds()

    // Use the interpolated poses, including fish outside the view frustum.
    // A replay and a live dive may share meshes but have different slots.
    for (const a of actors) {
      const b = (this.bodies[a.slot] ??= new Capsule())
      if (a.respawn > 0) {
        b.generation = null
        continue
      }
      b.begin()
      b.radius = Math.max(a.radius, a.length * 0.07)
      b.end.copy(a.mesh.position)
      if (a.anchored) b.arm.set(0, a.length * 0.4, 0)
      else {
        b.arm.set(1, 0, 0).applyQuaternion(a.mesh.quaternion)
        if (a.bell) {
          b.end.addScaledVector(b.arm, 0.349 * a.length)
          b.arm.setScalar(0)
        } else b.arm.multiplyScalar(Math.max(0, a.length * 0.5 - b.radius))
      }
      if (cut || b.generation !== a.generation) b.begin()
      b.generation = a.generation
      b.bounds()
    }
    previous.setScalar(0)
    for (let pass = 0; pass < EXIT + 4; pass++) {
      // A closing gap can leave no room for the requested motion. Stay
      // on the approach side and resolve only motion of the obstacles.
      if (pass === STOP && !cut) {
        eye.end.copy(eye.start)
        previous.setScalar(0)
        eye.bounds()
      }
      // Only a closing pinch survives both sweeps. Release it at the
      // displayed poses so the old contact plane cannot block the route.
      if (pass === SETTLE) {
        for (const a of actors) if (a.respawn <= 0) this.bodies[a.slot].begin()
      }
      if (pass === TIGHT) previous.setScalar(0)
      if (pass >= SETTLE) {
        eye.begin()
        eye.bounds()
      }
      let moved = slideRocks(habitat, eye, null, previous)
      for (const a of actors) {
        const b = this.bodies[a.slot]
        if (a.respawn > 0 || eye.misses(b)) continue
        if (pass >= SETTLE) eye.begin()
        const depth = cast(eye, b, normal)
        if (depth < 1e-7) continue
        if (pass === EXIT && depth > 0.0001 && leaveChannel(habitat, actors, this.bodies, eye, b)) {
          previous.setScalar(0)
          moved = true
          continue
        }
        if (pass >= SETTLE && previous.dot(normal) <= -0.98) escapeFlank(eye, b, depth)
        eye.slide(normal, depth, previous)
        moved = true
      }
      if (clearBed(habitat, eye, pass >= TIGHT)) {
        previous.set(0, 1, 0)
        // In a pinch the next slide must follow the actual slope. A
        // horizontal escape can run straight back into a rising ridge.
        if (pass >= STOP) {
          const { x, z } = eye.end
          const step = 0.04
          previous
            .set(
              habitat.cameraFloor(x - step, z) - habitat.cameraFloor(x + step, z),
              2 * step,
              habitat.cameraFloor(x, z - step) - habitat.cameraFloor(x, z + step)
            )
            .normalize()
        }
        eye.bounds()
        moved = true
      }
      if (!moved) break
    }
    if (eye.end.equals(position)) return false
    position.copy(eye.end)
    return true
  }
}
