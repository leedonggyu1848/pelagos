import { framingDistance } from '../ecology/camera.js'

// Keep lab measurements still while stepping or looping. On narrow screens
// the controls stack above and below the tank instead of to its right.
export function fitTank(camera, actor, width, height, panel, controls) {
  const stacked = panel.bottom < height / 2
  const available = stacked ? width : panel.left
  const middle = stacked ? (panel.bottom + controls.top) / 2 : Math.min(height / 2, controls.top * 0.61)
  let center = available / 2
  const span = Math.min(width, height * 1.78)
  camera.zoom = Math.min(1, available / (0.76 * span))
  if (stacked)
    camera.zoom = Math.min(camera.zoom, Math.max(0.35, (controls.top - panel.bottom) / (0.57 * span)))

  // The held prey already has a respawn timer, so normal pair tracking
  // ignores it. Reserve the length extending past the mouth as it turns.
  const prey = actor.handling?.prey
  if (prey) {
    const pixels = height / (2 * framingDistance(camera, actor) * Math.tan((camera.fov * Math.PI) / 360))
    const tail = actor.length * 0.6
    const head = (Math.max(actor.p.distanceTo(actor.mouth), actor.length * 0.5) + prey.length) * 1.08
    camera.zoom = Math.min(camera.zoom, Math.max(1, available - 32) / ((tail + head) * pixels))
    const facing = actor.axis.clone().applyQuaternion(camera.quaternion.clone().invert()).x
    center -= Math.sign(facing) * (head - tail) * pixels * camera.zoom * 0.5
  }
  camera.setViewOffset(width, height, width / 2 - center, height / 2 - middle, width, height)
}
