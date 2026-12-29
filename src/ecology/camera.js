import { Quaternion } from 'three'
import { clamp, smoothstep } from './habitat.js'
import { vec, sin, cos, PI } from '../geometry.js'

const offset = vec()

// Trace a line of sight from the orbit centre out to the camera. If a ridge or
// a chimney intersects the ray, raise the view along the same spherical orbit.
// Keeping the radius fixed avoids a sudden zoom when an animal turns uphill.
export function clearView(habitat, eye, target, low = false) {
  if (habitat.pelagic) return
  offset.subVectors(eye, target)
  const radius = offset.length()
  const flat = Math.hypot(offset.x, offset.z)
  if (radius < 0.1) return
  if (flat < 0.001) {
    eye.y = Math.max(eye.y, habitat.cameraFloor(eye.x, eye.z) + 0.15)
    return
  }
  if (!low && !habitat.vents.length && Math.min(eye.y, target.y) > habitat.maxRelief + 0.35) return
  const dx = offset.x / flat,
    dz = offset.z / flat
  const start = Math.atan2(offset.y, flat)
  let pitch = start
  if (low) pitch = Math.max(pitch, 0.247)
  // The minimum inclination is computed from the silhouette along this
  // azimuth. Near the animal, let small pebbles overlap its feet.
  // Looking up at a ventral mouth starts with a negative pitch.
  // Raising that orbit *extends* its horizontal reach. Check the new
  // endpoint against the bed as well as the original sightline.
  let checked = 0
  for (let pass = 0; pass < 5; pass++) {
    const span = radius * cos(pitch)
    const samples = Math.max(1, Math.ceil((span - checked) / 0.105))
    for (let i = 1; i <= samples; i++) {
      const dist = checked + ((span - checked) * i) / samples
      if (dist < 0.21 && i !== samples) continue
      const y = habitat.cameraFloor(target.x + dx * dist, target.z + dz * dist)
      const pad = i === samples ? clamp(radius * 0.114, 0.16, 0.35) : clamp(dist * 0.19, 0.04, 0.35)
      const height = y + pad - target.y
      const angle =
        i === samples && height < 0 ? Math.asin(clamp(height / radius, -1, 0)) : Math.atan2(height, dist)
      pitch = Math.max(pitch, Math.min(PI * 0.408, angle))
    }
    checked = span
    if (radius * cos(pitch) <= span + 0.005) break
  }
  if (pitch > start + 0.00001) {
    const reach = radius * cos(pitch)
    eye.set(target.x + reach * dx, target.y + radius * sin(pitch), target.z + reach * dz)
  }
  eye.y = Math.max(eye.y, habitat.cameraFloor(eye.x, eye.z) + 0.15)
}

// Gently return to a broadside view after passing a high obstacle.
export function settlePitch(vector, preferred, dt) {
  const d = vector.length()
  if (!d) return
  const angle = Math.asin(clamp(vector.y / d, -1, 1))
  const diff = clamp(preferred - angle, -0.65, 0.65)
  const pitch = angle + diff * (1 - Math.exp(-dt * 1.9))
  const horizontal = Math.max(0.0001, Math.hypot(vector.x, vector.z))
  const scale = (d * cos(pitch)) / horizontal
  vector.set(vector.x * scale, d * sin(pitch), vector.z * scale)
}

const axis = vec(),
  relative = vec()
// Pose has restored visibility and sampled each arrival's fade for this
// frame. Skip drawing bodies lost in the fog, in all three render passes.
// The water shader already mixes in 90–96% fog over this interval.
export function makeRoom(animals, camera, target, focus, other, guided, closeup = false) {
  axis.subVectors(target, camera.position)
  const length = axis.length()
  axis.normalize()
  for (const a of animals) {
    if (a === focus || a === other || !a.mesh.visible) continue
    relative.subVectors(a.mesh.position, camera.position)
    const range = relative.length()
    const nearest = range - 0.5 * a.length
    if (nearest >= 34) {
      a.mesh.visible = false
      continue
    }
    if (nearest > 26) a.mesh.material.uniforms.fade.value *= 1 - smoothstep(nearest, 26, 34)
    if ((!guided && !closeup) || a.respawn > 0) continue
    // A large head or tail can eclipse the mouth even if its centre is
    // behind it. Test the whole central body against the close-up sightline.
    if (closeup) {
      for (let j = -1; j <= 1; j++) {
        relative
          .set(a.anchored ? 0 : j * a.length * 0.31, a.anchored ? (j + 1) * a.length * 0.39 : 0, 0)
          .applyQuaternion(a.mesh.quaternion)
          .add(a.mesh.position)
          .sub(camera.position)
        const plane = relative.dot(axis)
        if (plane < -a.radius || plane > length * 1.65 + a.radius) continue
        const width = Math.max(a.radius * 1.56, a.length * 0.17) + length * 0.22
        if (relative.addScaledVector(axis, -plane).lengthSq() < width * width) {
          a.mesh.visible = false
          break
        }
      }
      if (!a.mesh.visible) continue
      relative.subVectors(a.mesh.position, camera.position)
    }
    const depth = relative.dot(axis)
    if (depth <= 0 || depth > length - 0.28) continue
    const lateral = relative.addScaledVector(axis, -depth).length()
    const size = a.length
    const threshold = guided ? 1.17 : 0.78
    const close = range / size
    const blocking = guided && depth < length * 0.78 && lateral < size * 0.38 && close < 1.96
    if (close < threshold || blocking) a.mesh.visible = false
  }
}

// Estimate occlusion on the sightline to each subject. Sample three
// sections of long bodies so a thin tail at the edge of the image doesn't
// block a whole shot. Also avoid a large animal right behind a small one.
const sight = vec(),
  section = vec()
function obstruction(eye, subject, partner, animals) {
  sight.subVectors(subject.mesh.position, eye)
  const distance = Math.max(0.001, sight.length())
  sight.multiplyScalar(1 / distance)
  let cost = 0
  for (const a of animals) {
    if (a === subject || a.respawn > 0) continue
    const radius = Math.max(a.radius, a.length * 0.068)
    let worst = 0
    for (let i = -1; i <= 1; i++) {
      section.subVectors(a.mesh.position, eye)
      if (a.anchored) section.y += (i + 1) * a.length * 0.38
      else section.addScaledVector(a.axis, i * a.length * 0.284)
      const depth = section.dot(sight)
      if (depth <= 0 || depth > distance + 1.7 * a.length) continue
      const gap = section.addScaledVector(sight, -depth).length()
      const spread =
        radius * (i ? 0.94 : 1.26) +
        (Math.min(0.27 * subject.length, subject.radius * 1.24) * depth) / distance
      if (gap > spread) continue
      const foreground = depth < distance ? 1 : a === partner ? 0 : 0.18
      const size = Math.min(1, (radius * distance) / (Math.max(subject.radius, 0.04) * depth))
      worst = Math.max(worst, foreground * size * (1 - gap / spread))
    }
    cost += worst
  }
  return cost
}

// Only evaluated when entering a shot or seeking. Favor broadside views
// with a low horizon. Move higher for a ledge or a cluster of animals.
export function encounterView(habitat, animals, actor, other, target, distance, pitch, previous) {
  let best,
    score = Infinity
  const pair = other && other.respawn <= 0 ? other : null
  const prior = previous && previous.clone().sub(target).normalize()
  const separation = pair && pair.mesh.position.clone().sub(actor.mesh.position)
  const direction = vec()
  for (const [delta, lift, bias] of [
    [0.24, 0, 0],
    [-0.32, 0, 0.092],
    [0.62, 0.224, 0.186],
    [-0.63, 0.31, 0.218],
  ]) {
    const heading = actor.yaw + delta
    const elevation = pitch + lift
    for (const side of [1, -1]) {
      const eye = vec(
        side * sin(heading) * cos(elevation),
        sin(elevation),
        side * cos(heading) * cos(elevation)
      )
        .multiplyScalar(distance)
        .add(target)
      clearView(habitat, eye, target, actor.low)
      direction.subVectors(eye, target).normalize()
      let cost = bias + (side < 0 ? 0.038 : 0) + 0.47 * Math.max(0, direction.y - sin(pitch))
      if (prior) cost += 0.175 * (1 - direction.dot(prior))
      cost += obstruction(eye, actor, pair, animals)
      if (pair) {
        cost += 0.68 * obstruction(eye, pair, actor, animals)
        cost += 0.42 * (separation.dot(direction) ** 2 / (separation.lengthSq() + 0.16))
      }
      if (cost < score) {
        score = cost
        best = eye
      }
    }
  }
  return best
}

// Project the body ellipsoid onto the upper and lower frustum planes.
// Pitch matters when a long animal points towards a raised camera.
// Using the support radius along each normal also accounts for the
// perspective enlargement of the end closer to the observer.
const inverse = new Quaternion(),
  up = vec(),
  back = vec()
export function verticalFit(camera, mesh, height, depth, halfY) {
  up.set(0, 1, 0).applyQuaternion(camera.quaternion)
  back.set(0, 0, 1).applyQuaternion(camera.quaternion)
  const q = mesh.quaternion
  const inv = inverse.copy(q).invert()
  up.applyQuaternion(inv).multiplyScalar(1 / (halfY * 0.66))
  back.applyQuaternion(inv)
  let fit = 0
  for (const side of [-1, 1]) {
    const x = 0.557 * (back.x + side * up.x)
    const y = 0.555 * height * (back.y + side * up.y)
    const z = 0.57 * depth * (back.z + side * up.z)
    fit = Math.max(fit, x * x + y * y + z * z)
  }
  return Math.sqrt(fit)
}
// As the hagfish threads the tail through its loop, the occupied
// length falls to 46% of the swimming span. Keep some room for the
// return stroke: the camera itself eases into and out of this view.
const folded = (a) => (a.strategy === 'knot' ? smoothstep(a.grip, 0.063, 0.974) : 0)
export function framingLength(a) {
  return a.length * (1 - 0.406 * folded(a))
}
// A single fixed orbit radius can put the lens between the arms or
// inside the fins of a large subject. Use the full mesh even while the
// renderer is switching detail levels. Keep room to zoom in from the
// normal view of animals with particularly long appendages.
export function closestOrbit(o) {
  if (o.macro) return 0.28
  if (o.orbitOverride != null) return o.orbitOverride
  if (!o.follow || o.replay || o.pair) return 1.1
  const { mesh } = o.focus
  const radius = mesh.userData.full.boundingSphere.radius * mesh.scale.x
  return Math.max(1.1, Math.min(radius * 1.4, framingLength(o.focus) * 0.85))
}

// Frame the volume of the specimen, including the long tentacles of a jelly.
// In portrait orientation the horizontal field of view is usually limiting.
export function framingDistance(camera, a) {
  const box = a.mesh.geometry.boundingBox
  const width = a.anchored ? 4 : box.max.x - box.min.x
  const height = (box.max.y - box.min.y) / width
  const depth = (box.max.z - box.min.z) / width
  const halfY = Math.tan((camera.fov * PI) / 360)
  const halfX = halfY * Math.min(camera.aspect, 1.78)
  const horizontal = 0.57 / (halfX * 0.77) + 0.11
  const vertical = (height + 0.09) / (2 * halfY * 0.65) + depth * 0.37
  const reach = a.anchored || a.id === 'vampire' ? 2.35 : 1.33
  return clamp(
    framingLength(a) *
      Math.max(horizontal, vertical, reach, verticalFit(camera, a.mesh, height, depth, halfY)),
    1.65,
    12.8
  )
}
export function framingPoint(a) {
  const p = a.mesh.position.clone()
  const box = a.mesh.geometry.boundingBox
  const y = (box.max.y + box.min.y) * 0.5 * a.mesh.scale.y
  p.y +=
    a.strategy === 'hover' ? -0.062 * a.length * Math.abs(a.axis.y) : y * (a.id === 'crown' ? 0.89 : 0.66)
  if (a.strategy === 'stilts') {
    p.y += y * (0.637 - 1.091 * a.grip)
    p.addScaledVector(a.axis, -0.105 * a.length)
  }
  if (a.strategy === 'knot' && a.grip > 0) {
    // Midpoint of the exposed volume of the open overhand curve, in model space.
    p.add(
      offset
        .set(2.335 * folded(a), 0.516 * smoothstep(a.grip, 0, 0.28), 0)
        .multiplyScalar(a.mesh.scale.x)
        .applyQuaternion(a.mesh.quaternion)
    )
  }
  if (a.id === 'vampire') p.addScaledVector(a.axis, 0.18 * a.length)
  return p
}

const vertical = vec(0, 1, 0)
// Button zoom and rotation use the same damping in wide and mouth views.
export function applyOrbit(o, offset, dt) {
  if (o.turn) offset.applyAxisAngle(vertical, dt * 0.22)
  if (o.zoomGoal == null) return
  const distance = o.zoomGoal + (offset.length() - o.zoomGoal) * Math.exp(-dt * 6)
  offset.setLength(distance)
  if (Math.abs(distance - o.zoomGoal) < 0.003) o.zoomGoal = null
}
