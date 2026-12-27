import { BufferGeometry } from 'three'

// A far mesh reuses the very same vertices, skin attributes and articulation.
// Only the index buffer changes. The boundary of each loft, its poles and
// the two sides of its seam remain at the same coordinates at either level.
const coarse = new WeakMap()
export function reduced(mesh) {
  if (coarse.has(mesh)) return coarse.get(mesh)
  const index = []
  for (const [first, n, m, kind] of mesh.userData.patches) {
    const k = m + 1
    const step = kind === 5 ? 0.66 : 0.428
    const ni = Math.min(n, Math.max(n <= 4 ? 2 : 4, Math.round(n * step)))
    const nj = Math.min(m, Math.max(4, Math.ceil(m * step * 0.5) * 2))
    for (let i = 0; i < ni; i++) {
      const a = first + Math.round((n * i) / ni) * k
      const c = first + Math.round((n * (i + 1)) / ni) * k
      let left = 0
      for (let j = 0; j < nj; j++) {
        const right = Math.round((m * (j + 1)) / nj)
        index.push(a + left, a + right, c + left, a + right, c + right, c + left)
        left = right
      }
    }
  }
  const low = new BufferGeometry()
  for (const [name, attr] of Object.entries(mesh.attributes)) low.setAttribute(name, attr)
  low.setIndex(index)
  low.boundingBox = mesh.boundingBox
  low.boundingSphere = mesh.boundingSphere
  coarse.set(mesh, low)
  return low
}

export function selectDetail(actors, camera, target, partner, deviceHeight) {
  const scale = deviceHeight * 0.5 * camera.projectionMatrix.elements[5]
  for (const animal of actors) {
    const { mesh } = animal
    if (!mesh.visible) continue
    const full = mesh.userData.full
    const size = (animal.length * scale) / Math.max(0.01, camera.position.distanceTo(mesh.position))
    // Keep the current level inside a transition band to avoid flicker.
    const threshold = mesh.geometry === full ? 192 : 228
    mesh.geometry = animal === target || animal === partner || size > threshold ? full : reduced(full)
  }
}
