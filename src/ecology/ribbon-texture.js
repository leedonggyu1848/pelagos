import { DataTexture, RGBAFormat, FloatType, Quaternion } from 'three'
import { vec } from '../geometry.js'
import { segments, restPoint, armCount } from './ribbons.js'

const rest = vec(),
  p = vec(),
  rotation = new Quaternion()
export function ribbonTexture() {
  const pixels = new Float32Array(4 * (segments + 1) * armCount)
  return new DataTexture(pixels, segments + 1, armCount, RGBAFormat, FloatType)
}

// One small texture per jelly drives both visible and shadow vertices.
// The scene and replay can share the texture but never share the live chains.
export function updateRibbons(a, alpha) {
  const m = a.mesh
  const data = m.material.uniforms.ribbons.value
  rotation.copy(m.quaternion).invert()
  let offset = 0
  for (let k = 0; k < armCount; k++) {
    const arm = a.arms[k]
    for (let i = 0; i <= segments; i++) {
      restPoint(rest, i / segments, k)
      p.lerpVectors(arm.previous[i], arm.current[i], alpha)
        .sub(m.position)
        .applyQuaternion(rotation)
        .divideScalar(m.scale.x)
        .sub(rest)
      p.toArray(data.image.data, offset)
      offset += 4
    }
  }
  data.needsUpdate = true
}
