import * as T from 'three'

// The bytes are indexed in mesh vertex order. Check the topology fingerprint
// before attaching a bake, so a model can be edited while Vite is running.
const bakes = new Map(),
  meshes = new Map()
export function signature(g) {
  let n = g.attributes.position.count ^ g.index.count
  for (const q of g.attributes.position.array) n = Math.imul(n ^ Math.round(q * 7000), 16777619)
  // A clear interface is omitted from the occluder pass.
  const kinds = g.attributes.kind.array
  for (let i = 0; i < kinds.length; i++) if (kinds[i] === 43) n = Math.imul(n ^ i, 16777619)
  return n >>> 0
}
function apply(id, mesh) {
  const attr = mesh.attributes.visibility
  const record = bakes.get(id)
  if (record?.bytes.length === attr.count && record.hash === signature(mesh)) {
    attr.array.set(record.bytes)
    attr.needsUpdate = true
  }
}
export function ambientFor(id, mesh) {
  const data = new Uint8Array(mesh.attributes.position.count)
  mesh.setAttribute('visibility', new T.Uint8BufferAttribute(data.fill(255), 1, true))
  meshes.set(id, mesh)
  mesh.addEventListener('dispose', () => {
    if (meshes.get(id) === mesh) meshes.delete(id)
  })
  apply(id, mesh)
  return mesh
}
export async function loadVisibility(id) {
  if (bakes.has(id)) return
  const embedded = window.pelagosVisibility
  if (embedded) {
    installVisibility(Uint8Array.from(atob(embedded), (c) => c.charCodeAt(0)))
    return
  }
  try {
    const result = await fetch('./visibility/' + id + '.bin')
    if (!result.ok) throw new Error('HTTP ' + result.status)
    installVisibility(new Uint8Array(await result.arrayBuffer()))
  } catch (error) {
    // New or modified models can be inspected even before running the bake.
    console.warn('Using neutral ambient lighting for ' + id, error)
  }
}
export function installVisibility(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  let offset = 0
  const decoder = new TextDecoder()
  while (offset < data.length) {
    const size = view.getUint8(offset++)
    const id = decoder.decode(data.subarray(offset, offset + size))
    offset += size
    const hash = view.getUint32(offset, true)
    const length = view.getUint32(offset + 4, true)
    offset += 8
    bakes.set(id, { hash, bytes: data.subarray(offset, offset + length) })
    offset += length
    if (meshes.has(id)) apply(id, meshes.get(id))
  }
}
