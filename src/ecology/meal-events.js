// Used by food consumption and by the journal's suggested observations.
// Both an individual and its species record have a strategy and a sieve.
export function particleMeal({ strategy, sieve }, kind) {
  if (kind === 'jelly' || kind === 'wood') return kind
  if (kind === 'film' || kind === 'microbes') return 'scrape'
  if (strategy === 'veil') return 'snare'
  if (sieve) return 'filter'
  if (kind === 'remains') return 'scavenge'
  if (kind === 'snow') return 'collect'
  return 'graze'
}

const mealEvents = new Set([
  'capture',
  'jelly',
  'scrape',
  'filter',
  'collect',
  'scavenge',
  'snare',
  'wood',
  'graze',
  'glean',
  'rediscover',
])
export function isMeal(event) {
  return mealEvents.has(event.type)
}

// Gleaning or finding a patch again can annotate the same bite. Keep
// those causes in the event log, but offer a single replay per particle.
export function recentMeals(recording, limit, id) {
  const result = []
  const shown = new Set()
  for (const e of recording.world.events) {
    if (!isMeal(e) || !recording.available(e) || recording.latest - e.time < 2.2) continue
    if (id && e.a.id !== id && e.b?.id !== id) continue
    if (e.particle != null) {
      if (shown.has(e.particle)) continue
      shown.add(e.particle)
    }
    result.push(e)
    if (result.length === limit) break
  }
  return result
}
