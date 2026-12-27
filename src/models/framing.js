import { PI, vec } from '../geometry.js'

const worldUp = vec(0, 1, 0)

// Convert the four frustum side planes to model space once. Every vertex
// moves along its own joint vector; on a plane its maximum projection is
// reached at one of the two extrema, regardless of its animation phase.
// The result is a distance in unscaled model units from the box centre.
export function studioDistance(mesh, direction, camera) {
  const { geometry, quaternion } = mesh
  const inv = quaternion.clone().invert()
  const center = geometry.boundingBox.getCenter(vec())
  const horizontal = vec().crossVectors(worldUp, direction)
  if (horizontal.lengthSq() < 1e-12) horizontal.set(1, 0, 0)
  horizontal.normalize()
  const vertical = vec().crossVectors(direction, horizontal)
  const tangent = Math.tan((camera.fov * PI) / 360)
  const normals = []
  for (const sign of [-1, 1]) {
    normals.push(
      direction
        .clone()
        .addScaledVector(horizontal, sign / (tangent * camera.aspect))
        .applyQuaternion(inv)
    )
    normals.push(
      direction
        .clone()
        .addScaledVector(vertical, sign / tangent)
        .applyQuaternion(inv)
    )
  }
  const { position, joint } = geometry.attributes
  const p = vec(),
    excursion = vec()
  let distance = 0
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).sub(center)
    excursion.fromBufferAttribute(joint, i)
    for (let j = 0; j < 4; j++) {
      const n = normals[j]
      const d = p.dot(n) + 1.22 * Math.abs(excursion.dot(n))
      distance = Math.max(distance, d)
    }
  }
  return distance
}
