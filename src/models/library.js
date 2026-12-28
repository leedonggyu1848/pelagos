import { species } from '../data.js'
import { ambientFor } from './occlusion.js'
import { releaseDetail } from './distance.js'
import { radiodont } from './radiodonts.js'
import { trilobite, isopod } from './benthos.js'
import { arthropod } from '../arthropods.js'
import { gelatinous } from '../gelatinous.js'
import { fish } from '../fish.js'
import { mollusc } from '../molluscs.js'
import { hallucigenia } from './lobopod.js'
import { wiwaxia } from './wiwaxia.js'
import { aegirocassis } from './aegirocassis.js'
import { eurypterus } from './eurypterus.js'
import { birkenia, loganellia } from './silurian-fish.js'
import { gogonasus } from './gogonasus.js'
import { symmoriiform } from './symmoriiforms.js'
import { canobius } from './canobius.js'
import { belantsea } from './belantsea.js'
import { platycrinites } from './platycrinites.js'
import { helicoprion } from './helicoprion.js'
import { stenoconites } from './stenoconites.js'
import { palaeoniscum } from './palaeoniscum.js'
import { neospirifer } from './neospirifer.js'
import { janassa } from './janassa.js'
import { oarfish } from './oarfish.js'
import { krill } from './krill.js'
import { copepod } from './copepod.js'
import { salp } from './salp.js'
import { barreleye } from './barreleye.js'
import { hatchet } from './hatchet.js'
import { tomopteris } from './tomopteris.js'
import { pelican } from './pelican.js'
import { glass } from './glass.js'
import { phantom } from './phantom.js'
import { brotula } from './brotula.js'
import { riftia } from './riftia.js'
import { kiwa } from './kiwa.js'
import { scalyfoot } from './scalyfoot.js'
import { pompeii } from './pompeii.js'
import { grenadier } from './grenadier.js'
import { osedax } from './osedax.js'
import { hagfish } from './hagfish.js'
import { seapig } from './seapig.js'
import { kingcrab } from './kingcrab.js'
import { tripod } from './tripod.js'
import { alicella, hirondellea } from './amphipods.js'
import { snailfish } from './snailfish.js'
import { elpidia } from './elpidia.js'

// Every species must have an explicit mesh builder. Some share a body plan.
const builders = {
  elpidia,
  snailfish,
  hirondellea,
  alicella,
  tripod,
  kingcrab,
  seapig,
  hagfish,
  osedax,
  grenadier,
  pompeii,
  scalyfoot,
  kiwa,
  riftia,
  brotula,
  phantom,
  glass,
  pelican,
  tomopteris,
  hatchet,
  barreleye,
  salp,
  copepod,
  krill,
  oarfish,
  janassa,
  neospirifer,
  palaeoniscum,
  stenoconites,
  helicoprion,
  platycrinites,
  belantsea,
  canobius,
  stethacanthus: symmoriiform,
  falcatus: symmoriiform,
  gogonasus,
  eurypterus,
  birkenia,
  loganellia,
  aegirocassis,
  hallucigenia,
  wiwaxia,
  anomalocaris: radiodont,
  opabinia: radiodont,
  trilobite,
  isopod,
  marrella: arthropod,
  shrimp: arthropod,
  comb: gelatinous,
  crown: gelatinous,
  vampire: gelatinous,
  ortho: mollusc,
  dumbo: mollusc,
  ammonite: mollusc,
  pikaia: fish,
  conodont: fish,
  saca: fish,
  shark: fish,
  dunkleo: fish,
  bothrio: fish,
  lantern: fish,
  viper: fish,
  angler: fish,
}

const models = new Map()
// A tube ends in a ring. Its lowest point can be on the opposite side
// of a crevice from the nominal endpoint of the centreline.
function seatToes(id, geometry) {
  const feet = geometry.userData.feet
  if (!feet || feet.length < 6) return
  const { position, joint, kind } = geometry.attributes
  const lowest = new Float32Array(feet.length).fill(Infinity)
  for (let i = 0; i < position.count; i++) {
    if (joint.getW(i) > -64 || joint.getX(i) !== 1) continue
    if (id === 'kiwa' && kind.getX(i) !== 1) continue // bristles carry no weight
    const index = -64 - joint.getW(i)
    if (position.getY(i) < lowest[index]) {
      lowest[index] = position.getY(i)
      feet[index].tip.fromBufferAttribute(position, i)
    }
  }
}

export function modelFor(id, active = null) {
  if (!models.has(id)) {
    if (!Object.hasOwn(builders, id)) throw new Error('Missing model for ' + id)
    const geometry = ambientFor(id, builders[id](id))
    seatToes(id, geometry)
    models.set(id, geometry)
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
export const bendFor = (id) => species[id].bend
