import { Quaternion } from 'three'
import { clamp } from './habitat.js'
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
  if (flat < 0.001 || radius < 0.1) return
  if (!low && !habitat.vents.length && Math.min(eye.y, target.y) > habitat.maxRelief + 0.35) return
  const dx = offset.x / flat,
    dz = offset.z / flat
  const start = Math.atan2(offset.y, flat)
  let pitch = start
  if (low) pitch = Math.max(pitch, 0.247)
  // The minimum inclination is computed from the silhouette along this
  // azimuth. Near the animal, let small pebbles overlap its feet.
  const span = radius * cos(pitch)
  const samples = Math.max(12, Math.ceil(span / 0.14))
  for (let i = 1; i <= samples; i++) {
    const dist = (span * i) / samples
    if (dist < 0.21) continue
    const x = target.x + dx * dist,
      z = target.z + dz * dist
    const y = habitat.cameraFloor(x, z)
    const pad = clamp(dist * 0.19, 0.04, 0.35)
    const angle = Math.atan2(y + pad - target.y, dist)
    if (angle > pitch) pitch = Math.min(PI * 0.408, angle)
  }
  if (pitch <= start + 0.00001) return
  const reach = radius * cos(pitch)
  eye.set(target.x + reach * dx, target.y + radius * sin(pitch), target.z + reach * dz)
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
// Large animals between the camera and the subject can fill the whole
// viewport, especially when steering from a low, trailing camera.
export function makeRoom(animals, camera, target, focus, other, guided) {
  axis.subVectors(target, camera.position)
  const length = axis.length()
  axis.normalize()
  for (const a of animals) {
    if (a === focus || a === other || !a.mesh.visible || a.respawn > 0) continue
    relative.subVectors(a.mesh.position, camera.position)
    const depth = relative.dot(axis)
    if (depth <= 0 || depth > length - 0.28) continue
    const range = relative.length()
    const lateral = relative.addScaledVector(axis, -depth).length()
    const size = a.length
    const threshold = guided ? 1.17 : 0.78
    const close = range / size
    const blocking = guided && depth < length * 0.78 && lateral < size * 0.38 && close < 1.96
    if (close < threshold || blocking) a.mesh.visible = false
  }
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
    a.length * Math.max(horizontal, vertical, reach, verticalFit(camera, a.mesh, height, depth, halfY)),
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
  if (a.id === 'vampire') p.addScaledVector(a.axis, 0.18 * a.length)
  return p
}
