import { particleMeal } from '../ecology/meal-events.js'
import { activities } from '../behavior/activities.js'
import { prey, species } from '../data.js'
import { profiles } from '../ecology/traits.js'
import { descriptors, explanation } from '../observation/captions.js'

// The guide suggests a small set of field observations per species. Other
// real events can still be recorded, even if they aren't on its checklist.
function feeding(s) {
  if (prey[s.id]) return 'capture'
  // Prefer a specialized feeding site, then food commonly encountered
  // at this height. Pelagic plankton seldom reach a bottom crawler.
  const order = profiles[s.id].low ? ['snow', 'plankton'] : ['plankton', 'snow']
  const food = ['film', 'microbes', ...order].find((f) => s.foods.includes(f)) ?? s.foods[0]
  if (food) return particleMeal(s, food)
}
function goals(id) {
  const { life, anchored, passive } = profiles[id]
  const { fieldEvent } = species[id]
  if (fieldEvent && !Object.hasOwn(descriptors, fieldEvent)) throw Error(id + ': unknown journal event')
  const tasks = new Set([fieldEvent, feeding(species[id])])
  if (anchored) tasks.add('retract')
  if (life.court) tasks.add('court')
  if (life.territorial) tasks.add('territory')
  if (life.molt) tasks.add('molt')
  if (life.sleep) tasks.add('sleep')
  if (life.vent) tasks.add('egest')
  if (!passive && !anchored) tasks.add('startle')
  return [...tasks].filter(Boolean)
}
export const topics = Object.fromEntries(Object.keys(species).map((id) => [id, goals(id)]))
const records = { ...descriptors, fracture: ['먹이 파쇄', 'hunter', 5] }
export const label = (kind) => records[kind]?.[0] ?? '관찰 중'
export const priority = (kind) => records[kind]?.[2] ?? 0
const unusual = new Set([
  'fracture',
  'slip',
  'court',
  'pair',
  'refuse',
  'interrupt',
  'territory',
  'molt',
  'ink',
  'spray',
  'ride',
  'shelter',
  'flash',
  'display',
  'lure',
  'wood',
  'snare',
  'jelly',
  'jump',
  'scent',
])
export const rare = (kind) => unusual.has(kind)
export const recordable = (kind) => Object.hasOwn(records, kind) && kind !== 'arrive' && kind !== 'meet'
export const social = new Set(['court', 'pair', 'refuse', 'interrupt', 'territory'])

// Starting a molt or a bowel movement is a preparation. The action
// unlocks when the cuticle/pellet is actually released.
export function ongoing(a, visible) {
  const job = a.routine
  if (job && activities[job.kind] && recordable(job.kind)) {
    if (job.kind === 'egest' && !job.released) return null
    if (job.kind === 'molt' && !job.shed) return null
    if (job.pair && !visible.has(job.partner)) return null
    return job.kind
  }
  if (a.handling) return 'capture'
  if (a.riding) return 'ride'
  if (a.hiddenAmongArms) return 'shelter'
  if (a.anchored && a.hold > 0) return 'retract'
  if (a.display > 0) return 'display'
  if (a.flash > 0 && (a.profile.senses.evasionFlash || a.profile.senses.alarmRing)) return 'flash'
  return null
}

export function noteText(sample) {
  const { behavior: type, species: id, origin, reason, target, detail: kind } = sample
  if (type === 'fracture')
    return kind === 'cut'
      ? '턱이 맞물리며 먹이가 잘리고 작은 조각이 물살에 흩어졌습니다.'
      : '단단한 껍데기를 부숴 먹이를 잘게 나눴습니다.'
  const a = species[id],
    b = Object.hasOwn(species, target) ? species[target] : null
  if (type === 'capture' && !b) return '입이나 포획 기관으로 먹이를 붙잡았습니다.'
  return explanation({ type, a, b, origin, reason, kind }) || sample.mode || label(type)
}
