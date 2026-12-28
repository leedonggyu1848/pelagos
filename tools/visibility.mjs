import { Frustum, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import assert from 'node:assert/strict'
import { scenes } from '../src/data.js'
import { Habitat } from '../src/ecology/habitat.js'
import { VisibleBed } from '../src/seafloor/visibility.js'
import { seabed } from '../src/terrain.js'
import { vents } from '../src/vents.js'

const camera = new PerspectiveCamera(43, 1.6, 0.035, 100)
const point = new Vector3()
const view = new Frustum()
const matrix = new Matrix4()
let original = 0,
  visible = 0,
  frames = 0

function check(mesh, zone) {
  const g = mesh.geometry
  const { position, joint } = g.attributes
  const present = new Uint8Array(position.count)
  const defines = mesh.material.defines
  const bed = new VisibleBed(g, defines)
  // Reject a missing vertex unless the shader has faded it away in
  // both a normal dive and the exploration view.
  function visiblePoint(p) {
    if (!view.containsPoint(p)) return false
    const dist = p.distanceTo(camera.position)
    const t = Math.max(0, Math.min(1, (camera.position.y - 1) / 4))
    const rise = t * t * (3 - 2 * t)
    if (defines.SEDIMENT) return dist < 16.75 + rise
    if (defines.VENT) return dist < 22
    if (defines.SHELF) return dist < 16 + rise * 3 || (camera.position.y - p.y) / dist > 0.35
    return true
  }
  const meadow = !!mesh.material.defines.MEADOW
  // Alternate desktop/portrait views, cross tile boundaries and seek
  // behind vegetation. Include the largest possible bend either way.
  for (let i = 0; i < 12; i++) {
    const phi = (i * Math.PI) / 6
    const distance = i % 3 === 2 ? 2.86 : 9
    const elevation = i % 3 === 1 ? 3.71 : 0
    camera.aspect = i % 2 === 0 ? 1.6 : 0.475
    camera.updateProjectionMatrix()
    camera.position.set(distance * Math.sin(phi), elevation, distance * Math.cos(phi))
    camera.lookAt(0, i % 3 === 2 ? -2.67 : -0.55, 0)
    camera.updateMatrixWorld()
    bed.update(camera)
    const version = g.index.version
    bed.update(camera)
    assert.equal(g.index.version, version, 'Re-uploaded an identical view')
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const count = g.drawRange.count
    assert(count > 0 && count <= g.index.count && count % 6 === 0)
    original += g.index.count
    visible += count
    frames++
    let source = 0
    present.fill(0)
    for (let j = 0; j < count; j += 6) {
      const v = g.index.array[j]
      // The first index of each cell uniquely identifies its strip.
      while (source < bed.source.length && bed.source[source] !== v) source += 6
      if (source >= bed.source.length) assert.fail('Draw order changed in ' + zone.slug)
      for (let k = 0; k < 6; k++) {
        const v = g.index.array[j + k]
        if (bed.source[source + k] !== v) assert.fail('Corrupt surface in ' + zone.slug)
        present[v] = 1
      }
      source += 6
    }
    for (let j = 0; j < present.length; j++) {
      if (present[j]) continue
      point.fromBufferAttribute(position, j)
      if (visiblePoint(point)) assert.fail(zone.slug + ' omitted a visible vertex')
      if (joint.getX(j) === 0 && joint.getY(j) === 0 && joint.getZ(j) === 0) continue
      for (const k of [-2, 2]) {
        const sway = k + (meadow ? 1.06 : 0)
        point.fromBufferAttribute(position, j)
        point.x += sway * joint.getX(j)
        point.y += k * joint.getY(j)
        point.z += sway * joint.getZ(j)
        if (visiblePoint(point)) assert.fail(zone.slug + ' clipped a swaying frond')
      }
    }
  }
  g.dispose()
  mesh.material.dispose()
}
for (const zone of scenes) {
  if (zone.pelagic) continue
  check(seabed({}, zone.index, new Habitat(zone)), zone)
  if (zone.bed === 'vents') {
    const plumes = vents({})
    plumes.traverse((m) => {
      if (m.isMesh) check(m, zone)
    })
  }
}
assert(visible < 0.84 * original)
console.log(
  frames +
    ' seabed views preserve geometry, maximum sway and transparent ordering. Submitted ' +
    ((100 * visible) / original).toFixed(1) +
    '% of triangles.'
)
