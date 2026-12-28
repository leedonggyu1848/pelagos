import { Vector3 } from 'three'
import { keyOf } from '../behavior/events.js'

export function liveView(o) {
  return !!(o.world.isLive && !o.world.lab && !o.world.experiment && !o.replay && !o.preparing)
}
const center = new Vector3(),
  section = new Vector3(),
  sight = new Vector3(),
  screen = new Vector3(),
  axis = new Vector3()

// Approximate a foreground body with three sections along the displayed
// mesh. Avoid raycasting every triangle or reading WebGL pixels each frame.
function hidden(o, actor, point) {
  const eye = o.camera.position
  if (o.habitat.occluded(eye, point)) return true
  sight.subVectors(point, eye)
  const range = sight.length()
  sight.normalize()
  for (const b of o.animals) {
    if (b === actor || b.respawn > 0 || !b.mesh.visible) continue
    const radius = Math.max(b.radius * 0.89, b.length * 0.053)
    for (let i = -1; i <= 1; i++) {
      if (b.anchored) section.set(0, (i + 1) * b.length * 0.36, 0)
      else section.set(i * b.length * 0.258, 0, 0)
      section.applyQuaternion(b.mesh.quaternion).add(b.mesh.position).sub(eye)
      const depth = section.dot(sight)
      if (depth <= 0 || depth >= range) continue
      if (section.addScaledVector(sight, -depth).lengthSq() < radius ** 2) return true
    }
  }
  return false
}

export function screenMasks(selectors) {
  const masks = []
  for (const selector of selectors) {
    const el = document.querySelector(selector)
    if (!el || el.hidden) continue
    if (el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) continue
    const box = el.getBoundingClientRect()
    if (box.height && box.width) masks.push(box)
  }
  return masks
}

export function inFrame(o, width, height, masks = []) {
  const result = []
  if (!liveView(o) || !width || !height) return result
  const { camera } = o
  const focal = height * 0.5 * camera.projectionMatrix.elements[5]
  const minSize = Math.max(32, Math.min(width, height) * 0.075)
  for (const a of o.animals) {
    const { mesh, length } = a
    if (!mesh.visible || a.respawn > 0 || a.entering > 0.7) continue
    center.copy(mesh.position)
    if (a.anchored) center.lerp(a.mouth, 0.59)
    screen.copy(center).applyMatrix4(camera.matrixWorldInverse)
    const depth = -screen.z
    if (depth <= camera.near || depth >= Math.min(17, camera.far)) continue
    screen.applyMatrix4(camera.projectionMatrix)
    if (Math.abs(screen.x) > 0.94 || Math.abs(screen.y) > 0.93) continue
    const x = (screen.x + 1) * width * 0.5,
      y = (1 - screen.y) * height * 0.5
    if (masks.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) continue
    axis.set(a.anchored ? 0 : 1, a.anchored ? 1 : 0, 0).applyQuaternion(mesh.quaternion)
    const headOn = Math.abs(sight.subVectors(center, camera.position).normalize().dot(axis))
    const span = Math.max(length * Math.sqrt(Math.max(0, 1 - headOn * headOn)), 2 * a.radius)
    const pixels = (span * focal) / depth
    if (pixels < minSize || (a.radius * focal) / depth < 2 || hidden(o, a, center)) continue
    const offset = Math.hypot(screen.x, screen.y)
    const score = offset - 0.21 * Math.min(1, pixels / height)
    result.push({ a, key: keyOf(a), x, y, pixels, score })
  }
  return result.sort((a, b) => a.score - b.score)
}
