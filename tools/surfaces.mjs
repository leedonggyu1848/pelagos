import sharp from 'sharp'
import { species } from '../src/data.js'

// The shader samples a small rectangle of a plate for its grain. Package
// just those texels for the live dive. A border keeps linear interpolation
// and the first mip levels away from the edge of each WebGL texture.
function textureWindow(id, width, height) {
  const [x, y, w, h] = species[id].patch
  const pad = 8
  const left = Math.floor((x - w / 2) * width) - pad
  const top = Math.floor((y - h / 2) * height) - pad
  const right = Math.ceil((x + w / 2) * width) + pad
  const bottom = Math.ceil((y + h / 2) * height) + pad
  if (left < 0 || top < 0 || right > width || bottom > height)
    throw new Error('Skin patch exceeds the plate for ' + id)
  const columns = right - left
  const rows = bottom - top
  const sample = [
    (x * width - left) / columns,
    (y * height - top) / rows,
    (w * width) / columns,
    (h * height) / rows,
  ]
  return {
    rect: { left, top, width: columns, height: rows },
    sample: sample.map((value) => +value.toFixed(7)),
  }
}

export function surfaceTextures() {
  const patches = new Map()
  return {
    name: 'pelagos-surface-textures',
    apply: 'build',
    async config(_, env) {
      // The portable edition already embeds every plate for the guide.
      if (env.mode === 'standalone') return
      const samples = {}
      for (const id of Object.keys(species)) {
        const source = sharp('public/art/' + id + '.webp')
        const { width, height } = await source.metadata()
        const { rect, sample } = textureWindow(id, width, height)
        patches.set(id, { source, rect })
        samples[id] = sample
      }
      return { define: { __PELAGOS_SKIN_WINDOWS__: JSON.stringify(samples) } }
    },
    async generateBundle() {
      const assets = await Promise.all(
        Array.from(patches, async ([id, { source, rect }]) => ({
          type: 'asset',
          fileName: 'skin/' + id + '.webp',
          source: await source.clone().extract(rect).webp({ lossless: true, effort: 2 }).toBuffer(),
        }))
      )
      for (const asset of assets) this.emitFile(asset)
    },
  }
}
