// The central reef is also the setting of the reproducible field guide.
// Live dives extend past it into four feeding grounds. The trench follows
// the axis of the canyon instead of placing schools above the walls.
export const LIMIT = 16
export const BED_EXTENT = 24
export const MIN_POPULATION = 12
export const MAX_POPULATION = 96
export const DEFAULT_POPULATION = 56
export const grounds = [
  { x: -10.5, z: -8.2, name: '북서쪽 먹이터' },
  { x: 10.2, z: 7.5, name: '남동쪽 먹이터' },
  { x: 10.7, z: -9.5, name: '북동쪽 먹이터' },
  { x: -9.7, z: 9.6, name: '남서쪽 먹이터' },
]
const canyon = [
  { x: -1.8, z: -12.7, name: '북쪽 해구' },
  { x: 1.9, z: 11.8, name: '남쪽 해구' },
  { x: 2.4, z: -9.5, name: '북동쪽 사면' },
  { x: -2.2, z: 8, name: '남서쪽 사면' },
]
export function feedingGrounds(zone) {
  return zone.bed === 'hadal' ? canyon : grounds
}
