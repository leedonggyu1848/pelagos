import { MirroredRepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import { loadVisibility } from './models/occlusion.js'

// The downloadable edition is self-contained. Only the web edition needs
// separate thumbnails for lists of species from places we haven't visited.
export const art = (name) => window.pelagosResources?.[name] ?? './art/' + name + '.webp'
export const thumbnail = (id) =>
  import.meta.env?.PROD && !window.pelagosResources ? './thumb/' + id + '.webp' : art(id)

// Only the site build has individually packed WebGL textures. In dev
// and in the self-contained file the atlas rectangles refer to the plates.
const skinWindows = typeof __PELAGOS_SKIN_WINDOWS__ === 'undefined' ? null : __PELAGOS_SKIN_WINDOWS__

export class OceanAssets {
  loader = new TextureLoader()
  cache = new Map()
  active = new Set()
  revision = 0

  prepare(zone) {
    this.active = new Set([zone.bg, ...zone.list])
    return Promise.all([...this.active].map((id) => this.get(id, id === zone.bg).ready))
  }

  get(id, backdrop = false) {
    let entry = this.cache.get(id)
    if (entry) {
      this.cache.delete(id)
      this.cache.set(id, entry)
      return entry
    }
    const crop = !backdrop && skinWindows?.[id]
    const src = crop ? './skin/' + id + '.webp' : art(id)
    let texture
    const image = new Promise((resolve) => {
      texture = this.loader.load(src, resolve, undefined, resolve)
    })
    if (crop) texture.userData.sampleWindow = crop
    if (backdrop) {
      texture.colorSpace = SRGBColorSpace
      texture.wrapS = MirroredRepeatWrapping
    }
    const ready = Promise.all([image, backdrop ? null : loadVisibility(id)]).then(() => {
      this.revision++
    })
    entry = { texture, ready }
    this.cache.set(id, entry)
    // Browsing the full specimen gallery shouldn't hold all the textures on
    // the GPU. Never evict a skin from the live dive behind the dialog.
    if (this.cache.size > this.active.size + 6) {
      for (const [key, item] of this.cache) {
        if (this.active.has(key)) continue
        item.texture.dispose()
        this.cache.delete(key)
        break
      }
    }
    return entry
  }
}
