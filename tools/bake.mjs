// Integrate cosine-weighted visibility over a Fibonacci sphere of directions.
// Two sides are tested independently for thin fins, open gills and tentacles.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { species } from '../src/data.js'
import { modelFor } from '../src/models/library.js'
import { signature } from '../src/models/occlusion.js'

const size = 560,
  directions = 64
function bake(g) {
  const pos = g.attributes.position.array,
    nor = g.attributes.normal.array
  const n = pos.length / 3,
    faces = g.index.array
  const kinds = g.attributes.kind.array
  const front = new Float32Array(n),
    back = new Float32Array(n),
    total = new Float32Array(n)
  const depth = new Float32Array(size * size)
  const p = new Float32Array(n),
    q = new Float32Array(n),
    z = new Float32Array(n)
  const center = g.boundingSphere.center
  const zoom = (size * 0.5 - 3) / g.boundingSphere.radius
  for (let k = 0; k < directions; k++) {
    const azimuth = 2.399963229728653 * k
    const y = 1 - (2 * k + 1) / directions
    const r = Math.sqrt(1 - y * y),
      ux = Math.cos(azimuth),
      uz = Math.sin(azimuth)
    const ax = r * ux,
      az = r * uz
    depth.fill(-1e4)
    for (let i = 0; i < n; i++) {
      const x = pos[3 * i] - center.x,
        H = pos[3 * i + 1] - center.y,
        d = pos[3 * i + 2] - center.z
      const R = x * ux + d * uz
      p[i] = size * 0.5 + zoom * (d * ux - x * uz)
      q[i] = size * 0.5 + zoom * (H * r - R * y)
      z[i] = zoom * (R * r + H * y)
    }
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i],
        b = faces[i + 1],
        c = faces[i + 2]
      // Optically clear test or dome. Its opaque organs still cast shadows.
      if (kinds[a] === 43) continue
      const l = p[a],
        h = q[a],
        v = z[a]
      const dx = p[b] - l,
        dy = q[b] - h,
        dz = z[b] - v
      const sx = p[c] - l,
        sy = q[c] - h,
        sz = z[c] - v
      const determinant = dx * sy - dy * sx
      if (Math.abs(determinant) < 0.005) continue
      const i0 = Math.ceil(Math.min(l, p[b], p[c])),
        i1 = Math.floor(Math.max(l, p[b], p[c]))
      const j0 = Math.ceil(Math.min(h, q[b], q[c])),
        j1 = Math.floor(Math.max(h, q[b], q[c]))
      const da = sy / determinant,
        db = -dy / determinant
      for (let j = j0; j <= j1; j++) {
        let u = ((i0 - l) * sy - (j - h) * sx) / determinant
        let t = (dx * (j - h) - dy * (i0 - l)) / determinant
        for (let l0 = j * size + i0, m = j * size + i1; l0 <= m; l0++, u += da, t += db) {
          if (u >= 0 && t >= 0 && u + t <= 1) {
            const v0 = v + dz * u + sz * t
            if (v0 > depth[l0]) depth[l0] = v0
          }
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const nx = nor[i * 3],
        ny = nor[i * 3 + 1],
        nz = nor[i * 3 + 2]
      const cos = nx * ax + ny * y + nz * az
      const incidence = Math.abs(cos)
      const x = Math.round(p[i]),
        j = Math.round(q[i]) * size + x
      const delta = depth[j] - z[i]
      const bias = 1.25 + 1.05 / (incidence + 0.1)
      const light = Math.max(0, Math.min(1, 1 - (delta - bias) / 1.65))
      total[i] += incidence
      if (cos > 0) front[i] += light * incidence
      else back[i] += light * incidence
    }
  }
  let ao = new Float32Array(n)
  for (let i = 0; i < n; i++)
    ao[i] = total[i] > 0.1 ? Math.min(1, (Math.max(front[i], back[i]) * 1.97) / total[i]) : 0.66
  const sums = new Float32Array(n),
    num = new Float32Array(n)
  for (let pass = 0; pass < 2; pass++) {
    sums.fill(0)
    num.fill(0)
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i],
        b = faces[i + 1],
        c = faces[i + 2]
      sums[a] += ao[b] + ao[c]
      num[a] += 2
      sums[b] += ao[c] + ao[a]
      num[b] += 2
      sums[c] += ao[a] + ao[b]
      num[c] += 2
    }
    for (let i = 0; i < n; i++) if (num[i] > 0) ao[i] = ao[i] * 0.58 + (0.42 * sums[i]) / num[i]
  }
  return Buffer.from(Uint8Array.from(ao, (v) => Math.round(v * 255)))
}
const directory = 'public/visibility/'
mkdirSync(directory, { recursive: true })
for (const id of Object.keys(species)) {
  const file = directory + id + '.bin'
  const g = modelFor(id)
  for (const [attribute, values] of Object.entries(g.attributes)) {
    if (!values.array.every(Number.isFinite)) throw new Error(id + ' cannot bake non-finite ' + attribute)
  }
  const hash = signature(g)
  const label = Buffer.from(id)
  if (existsSync(file) && !process.argv.includes('--all')) {
    const record = readFileSync(file)
    const offset = 1 + label.length
    if (
      record.length === offset + 8 + g.attributes.position.count &&
      record[0] === label.length &&
      record.subarray(1, offset).equals(label) &&
      record.readUInt32LE(offset) === hash &&
      record.readUInt32LE(offset + 4) === g.attributes.position.count
    )
      continue
  }
  const meta = Buffer.alloc(8)
  const bytes = bake(g)
  meta.writeUInt32LE(hash)
  meta.writeUInt32LE(bytes.length, 4)
  writeFileSync(file, Buffer.concat([Buffer.from([label.length]), label, meta, bytes]))
  console.log('Baked', id, bytes.length, 'vertices')
}
