import { species, regions, habitatFor } from './data.js'
import { tactics } from './ecology/traits.js'

const initial = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const initials = (text) =>
  text.replace(/[가-힣]/g, (ch) => initial[Math.floor((ch.charCodeAt(0) - 44032) / 588)])
const clean = (s) => s.normalize('NFC').toLowerCase().replace(/[,·]/g, '').trim()
const zones = regions.flat()
const order = Object.keys(species)
const depth = /^(\d+)(?:m|미터)$/
const keywords = new Map(
  zones.map((zone) => [
    zone,
    clean([zone.name, zone.slug, zone.age, zone.en, zone.deep ? '심해' : '고생대'].join(' ')),
  ])
)
const index = new Map(
  order.map((id) => {
    const info = species[id]
    return [
      id,
      {
        names: [info.name, info.latin, initials(info.name), id].map(clean),
        facts: clean([info.group, info.diet, info.text, tactics[info.strategy], info.detail[0]].join(' ')),
        zones: zones.filter((zone) => zone.list.includes(id)),
      },
    ]
  })
)
export const habitats = (id) => index.get(id).zones
export const habitatLabel = (zone) => (zone.deep ? zone.depth.toLocaleString('en-US') + ' m' : zone.name)

// A species can be present in several dives. A query such as "900m 오징어"
// must lead to the matching dive even when that animal also lives elsewhere.
export function findSpecies(query, current) {
  const key = clean(query).replace(/(\d)\s+(m|미터)/g, '$1$2')
  const words = key.split(/\s+/)
  const results = []
  for (const id of order) {
    const item = index.get(id)
    const matches = item.zones.filter((zone) =>
      words.every((word) => {
        const metres = depth.exec(word)
        if (metres) return zone.depth === Number(metres[1])
        return (
          item.names.some((name) => name.includes(word)) ||
          item.facts.includes(word) ||
          keywords.get(zone).includes(word)
        )
      })
    )
    if (!matches.length) continue
    const local = matches.includes(current)
    const zone = local ? current : matches.find((z) => z === habitatFor(id)) || matches[0]
    const rank = item.names.includes(key)
      ? 0
      : item.names.some((name) => name.startsWith(key))
        ? 1
        : item.names.some((name) => name.includes(key))
          ? 2
          : 3
    results.push({ id, rank, local, zone })
  }
  return results.sort((a, b) => a.rank - b.rank)
}
