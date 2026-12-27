import { Matrix4, Quaternion, Vector3 } from 'three'

// Both viewers retain the last WebGL buffer for photographs. When motion
// stops, reuse that same frame until a camera, light, asset or view changes.
// Compare against the last RENDERED camera so small input deltas accumulate.
export class FrameCache {
  projection = new Matrix4()
  position = new Vector3()
  rotation = new Quaternion()
  values = null

  clear() {
    this.values = null
  }

  reusable(camera, ...values) {
    if (
      this.values &&
      this.values.length === values.length &&
      values.every((v, i) => v === this.values[i]) &&
      camera.position.distanceToSquared(this.position) < 1e-11 &&
      1 - Math.abs(camera.quaternion.dot(this.rotation)) < 1e-12 &&
      camera.projectionMatrix.equals(this.projection)
    )
      return true
    this.values = values
    this.position.copy(camera.position)
    this.rotation.copy(camera.quaternion)
    this.projection.copy(camera.projectionMatrix)
    return false
  }
}
