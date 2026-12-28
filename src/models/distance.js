import { BufferGeometry } from 'three'

// A far mesh reuses the very same vertices, skin attributes and articulation.
// Only the index buffer changes. The boundary of each loft, its poles and
// the two sides of its seam remain at the same coordinates at each level.
const mid = new WeakMap()
const far = new WeakMap()

export function reduced(mesh, tiny = false) {
  const cache = tiny ? far : mid
  if (cache.has(mesh)) return cache.get(mesh)
  const index = []
  for (const [first, n, m, kind, range] of mesh.userData.patches) {
    if (range === 'near' || (tiny && range === 'mid')) continue
    const k = m + 1
    const step = tiny ? (kind === 5 ? 0.39 : 0.205) : kind === 5 ? 0.66 : 0.428
    // Flat setae remain continuous strips even with a single segment.
    // Short narrow tubes need three radial samples to remain volumetric.
    const minimum = m === 1 ? (tiny ? 1 : 2) : n <= (tiny ? 5 : 4) ? 2 : tiny ? 3 : 4
    const ni = Math.min(n, Math.max(minimum, Math.round(n * step)))
    const nj =
      tiny && m >= 5 && m <= 9 && n <= 9 ? 3 : Math.min(m, Math.max(4, Math.ceil(m * step * 0.5) * 2))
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
  cache.set(mesh, low)
  return low
}

// Camera zoom does not change the area a body covers in the orthographic
// shadow map. Keep a fixed silhouette there, independent of camera LOD.
export function shadowDetail(mesh, texelsPerUnit) {
  const full = mesh.userData.full
  const size = 2 * full.boundingSphere.radius * mesh.scale.x * texelsPerUnit
  if (size >= 178) return full
  return reduced(full, size < 68)
}

export function releaseDetail(mesh) {
  for (const cache of [mid, far]) {
    cache.get(mesh)?.dispose()
    cache.delete(mesh)
  }
  mesh.dispose()
}

export function selectDetail(actors, camera, target, partner, deviceHeight) {
  const scale = deviceHeight * 0.5 * camera.projectionMatrix.elements[5]
  for (const animal of actors) {
    const { mesh } = animal
    if (!mesh.visible) continue
    const full = mesh.userData.full
    const size =
      (2 * full.boundingSphere.radius * mesh.scale.x * scale) /
      Math.max(0.01, camera.position.distanceTo(mesh.position))
    // Do not reduce either animal being followed. Use separate entry and
    // exit distances for the other animals, including long upright jellies.
    if (animal === target || animal === partner || size > (mesh.geometry === full ? 312 : 360)) {
      mesh.geometry = full
    } else {
      const cutoff = mesh.geometry === far.get(full) ? 150 : 128
      mesh.geometry = reduced(full, size < cutoff)
    }
    const surfaces = mesh.userData.surfaces
    if (surfaces) mesh.material = mesh.geometry === far.get(full) ? surfaces.small : surfaces.full
  }
}
