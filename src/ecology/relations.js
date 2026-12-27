import { prey } from '../data.js'

// Show possible relationships only within the current dive. A hunter can
// itself be hunted, and sheltering inside a jelly is separate from feeding.
const shelters = { brotula: 'phantom', kingcrab: 'seapig' }
export function relations(zone, id) {
  const list = zone.list
  return [
    ['사냥감', list.filter((other) => prey[id]?.includes(other))],
    ['천적', list.filter((other) => prey[other]?.includes(id))],
    ['은신처', list.filter((other) => shelters[id] === other)],
    ['숨는 생물', list.filter((other) => shelters[other] === id)],
  ].filter(([, ids]) => ids.length)
}

export function sameIndividual(visit) {
  return visit.animal.respawn <= 0 && visit.animal.generation === visit.generation
}

function priority(a, b) {
  if (a.hunting === b || b.hunting === a || a.passenger === b || b.passenger === a) return 3
  if (a.host === b || b.host === a || a.carrier === b || b.carrier === a) return 2
  if (a.danger === b || a.lureTarget === b || b.lureTarget === a || b.danger === a) return 1
  return 0
}

// Resolve on activation, as the individual shown when the panel opened
// may already have escaped, been eaten, or found a different host.
export function relatedAnimal(animals, from, id) {
  let choice
  let score = -1
  let distance = Infinity
  for (const b of animals) {
    if (b.id !== id || b.respawn > 0 || b === from) continue
    const rank = priority(from, b)
    const d = from.p.distanceToSquared(b.p)
    if (rank > score || (rank === score && d < distance)) {
      choice = b
      score = rank
      distance = d
    }
  }
  return choice
}
