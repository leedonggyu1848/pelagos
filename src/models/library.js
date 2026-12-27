import { ambientFor } from './occlusion.js'
import { releaseDetail } from './distance.js'
import { radiodont } from './radiodonts.js'
import { trilobite, isopod } from './benthos.js'
import { arthropod } from '../arthropods.js'
import { gelatinous } from '../gelatinous.js'
import { fish } from '../fish.js'
import { mollusc } from '../molluscs.js'

const models = new Map()
export function modelFor(id, active = null) {
  if (!models.has(id)) {
    let build = ['comb', 'crown', 'vampire'].includes(id) ? gelatinous : fish
    if (['opabinia', 'anomalocaris'].includes(id)) build = radiodont
    if (['shrimp', 'marrella'].includes(id)) build = arthropod
    if (id === 'isopod') build = isopod
    if (id === 'trilobite') build = trilobite
    if (['ortho', 'dumbo', 'ammonite'].includes(id)) build = mollusc
    models.set(id, ambientFor(id, build(id)))
  }
  const result = models.get(id)
  if (active) {
    // Keep the current dive and six recently inspected specimens. Dispose
    // all index buffers together because the detail levels share attributes.
    models.delete(id)
    models.set(id, result)
    for (const [key, mesh] of models) {
      if (models.size <= active.length + 6) break
      if (active.includes(key) || key === id) continue
      releaseDetail(mesh)
      models.delete(key)
    }
  }
  return result
}
export function bendFor(id) {
  if (['trilobite', 'isopod', 'ortho', 'ammonite', 'dumbo', 'crown', 'comb', 'vampire'].includes(id))
    return 0.025
  if (['anomalocaris', 'opabinia'].includes(id)) return 0.42
  if (['pikaia', 'conodont'].includes(id)) return 0.76
  return 0.57
}
