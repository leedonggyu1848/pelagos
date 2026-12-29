// The original reef and four feeding grounds remain in the inner basin.
// Beyond each one is a second foraging area, inside the live dive limit.
// In the trench they follow the canyon floor, clear of the cliff faces.
export const INNER_LIMIT = 16
export const LIMIT = 36
export const BED_EXTENT = LIMIT + 8
export const MIN_POPULATION = 12
export const MAX_POPULATION = 96
export const DEFAULT_POPULATION = 56
// Additional residents, distributed evenly over the four offshore grounds.
export const OFFSHORE_COUNTS = [0, 16, 32, 48]
export const grounds = [
  { x: -10.5, z: -8.2, name: '북서쪽 먹이터', outer: { x: -30, z: -22 } },
  { x: 10.2, z: 7.5, name: '남동쪽 먹이터', outer: { x: 28, z: 23 } },
  { x: 10.7, z: -9.5, name: '북동쪽 먹이터', outer: { x: 24, z: -30 } },
  { x: -9.7, z: 9.6, name: '남서쪽 먹이터', outer: { x: -25, z: 29 } },
]
const canyon = [
  { x: -1.8, z: -12.7, name: '북쪽 해구', outer: { x: -1.4, z: -31 } },
  { x: 1.9, z: 11.8, name: '남쪽 해구', outer: { x: 1.3, z: 30 } },
  { x: 2.4, z: -9.5, name: '북동쪽 사면', outer: { x: 1.4, z: -26 } },
  { x: -2.2, z: 8, name: '남서쪽 사면', outer: { x: -1.3, z: 26 } },
]
export function feedingGrounds(zone) {
  return zone.bed === 'hadal' ? canyon : grounds
}

export const GROUND_RADIUS = 4
// The circles overlap in a narrow canyon. Assign each active animal to
// the closest center within the survey radius, breaking ties by map order.
export function groundCounts(sites, animals, outer = false) {
  const counts = sites.map(() => 0)
  for (const a of animals) {
    if (a.respawn > 0) continue
    let best = GROUND_RADIUS ** 2,
      nearest = -1
    for (let i = 0; i < sites.length; i++) {
      const point = outer ? sites[i].outer : sites[i]
      const d2 = (a.p.x - point.x) ** 2 + (a.p.z - point.z) ** 2
      if (d2 < best) {
        best = d2
        nearest = i
      }
    }
    if (nearest >= 0) counts[nearest]++
  }
  return counts
}
