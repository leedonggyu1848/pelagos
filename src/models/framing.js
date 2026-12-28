import { PI, vec } from '../geometry.js'
import { strides } from '../ecology/gait.js'
import { species } from '../data.js'

const worldUp = vec(0, 1, 0)

// Joint rotations can carry a tip outside the rest box. Extra points on
// these arcs are in unscaled model coordinates, measured in the gallery
// vertex pass. Fit the whole demonstration once to avoid zooming on a kick.
const reach = {
  opabinia: [
    [2.1, -1.54, 0],
    [3.81, -0.11, 0],
  ],
  hallucigenia: [
    [1.68, -0.86, -0.44],
    [1.68, -0.86, 0.44],
  ],
  eurypterus: [
    [-0.1, -0.27, -2.31],
    [-0.1, -0.27, 2.31],
  ],
  helicoprion: [
    [1.58, -1.16, 0],
    [-0.7, -0.56, -1.86],
    [-0.7, -0.56, 1.86],
  ],
  angler: [
    [0.82, 2.89, 0.12],
    [2.41, 2.13, 0],
  ],
  shrimp: [
    [-1.05, -2.19, -0.38],
    [-1.05, -2.19, 0.38],
    [2.75, -0.83, 0.88],
    [2.75, -0.83, -0.88],
  ],
  krill: [
    [-0.64, -1.65, -0.51],
    [-0.64, -1.65, 0.51],
  ],
  pelican: [
    [1.13, -1.37, 0],
    [1.49, -0.42, -0.69],
    [1.49, -0.42, 0.69],
  ],
  dumbo: [
    [0.76, -1.42, -0.76],
    [-0.48, 1.4, 1.31],
    [0, -0.44, -2.56],
    [0, -0.68, 2.29],
    [2.6, -0.39, 0],
    [-2.5, -0.49, 0],
    [-1.77, -0.45, 1.84],
    [1.77, -0.45, -1.84],
  ],
  riftia: [
    [0.79, 1.72, 0.2],
    [-0.79, 1.72, -0.2],
  ],
  hagfish: [
    [2.18, 1.24, 0.25],
    [-3.4, 0.07, 1.41],
    [-3.4, 0.07, -1.41],
  ],
  tripod: [
    [-5.33, -0.75, 0.53],
    [-5.33, -0.75, -0.53],
  ],
}

export function studioCenter(geometry, id) {
  const box = geometry.boundingBox.clone()
  for (const point of reach[id] || []) box.expandByPoint(vec(...point))
  return box.getCenter(vec())
}

export function studioAngles(id, angle) {
  return (
    { side: [0, 0], head: [PI / 2, 0.006], above: [0, 1.543], under: [0, -1.543] }[angle] ||
    species[id].view || [0.189, 0.104]
  )
}

export function studioRotation(id, rotation) {
  return rotation.set(
    id === 'anomalocaris' ? 0.226 : id === 'opabinia' ? 0.162 : 0,
    0,
    id === 'vampire' ? -0.398 : 0
  )
}

export function studioFit(mesh, dir, camera, id) {
  return studioDistance(mesh, dir, camera, id) * 1.121 + 0.219
}

// Convert the four frustum side planes to model space once. Every vertex
// moves along its own joint vector; on a plane its maximum projection is
// reached at one of the two extrema, regardless of its animation phase.
// The result is a distance in unscaled model units from the box centre.
export function studioDistance(mesh, direction, camera, id) {
  const { geometry, quaternion } = mesh
  const inv = quaternion.clone().invert()
  const center = studioCenter(geometry, id)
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
  const span = geometry.boundingBox.max.x - geometry.boundingBox.min.x
  const p = vec(),
    excursion = vec()
  let distance = 0
  for (const point of reach[id] || []) {
    p.fromArray(point).sub(center)
    for (const n of normals) distance = Math.max(distance, p.dot(n))
  }
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).sub(center)
    excursion.fromBufferAttribute(joint, i)
    if (joint.getW(i) <= -64) {
      // Walking joints encode the foot index, side and phase. Only the
      // first component weights the actual displacement of the tip.
      const weight = span * excursion.x
      excursion.set(0.34 * (strides[id] || 0.18), 0.036, 0.011).multiplyScalar(weight)
    }
    for (let j = 0; j < 4; j++) {
      const n = normals[j]
      const d = p.dot(n) + 1.22 * Math.abs(excursion.dot(n))
      distance = Math.max(distance, d)
    }
  }
  return distance
}
