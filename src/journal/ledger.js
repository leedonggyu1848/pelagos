// One entry per species. Count encounters separately from one-off note
// unlocks and photos. All records are plain values (no live references).
export function record(entry, point, encounter = false, moments = []) {
  const { species, zone } = point
  const next = {
    species,
    first: entry?.first ?? point,
    last: entry?.last ?? point,
    visits: (entry?.visits ?? 0) + Number(encounter || !entry || !entry.sites[zone]),
    sites: { ...entry?.sites },
    notes: { ...entry?.notes },
    cover: entry?.cover ?? null,
  }
  for (const sample of [point, ...moments]) {
    if (sample.species !== species || sample.zone !== zone) throw Error('관찰 대상이 일치하지 않습니다.')
    if (sample.date < next.first.date) next.first = sample
    if (sample.date >= next.last.date) next.last = sample
    if (!next.sites[zone] || sample.date < next.sites[zone].date) next.sites[zone] = sample
  }
  for (const sample of moments) {
    const first = next.notes[sample.behavior]
    if (!first || sample.date < first.date) next.notes[sample.behavior] = sample
  }
  return next
}

export function mergeEntry(current, incoming) {
  if (!current) return incoming
  // Backups can overlap. Combining the earliest sightings and keeping
  // the larger visit count makes a second import idempotent.
  const next = record(current, incoming.first)
  if (incoming.last.date > next.last.date) next.last = incoming.last
  for (const key of ['sites', 'notes']) {
    for (const [id, sample] of Object.entries(incoming[key])) {
      if (!next[key][id] || sample.date < next[key][id].date) next[key][id] = sample
    }
  }
  next.visits = Math.max(current.visits, incoming.visits, Object.keys(next.sites).length)
  next.cover ??= incoming.cover
  return next
}
export const newest = (a, b) => b.shot.date - a.shot.date
export const collection = () => ({ entries: new Map(), photos: new Map() })
export function gallery(book, id) {
  return [...book.photos.values()].filter((p) => !id || p.species === id).sort(newest)
}

export function summary(book) {
  const sites = new Set(),
    notes = new Set(),
    captured = new Set()
  let visits = 0
  for (const entry of book.entries.values()) {
    visits += entry.visits
    for (const site of Object.keys(entry.sites)) sites.add(site)
    for (const kind of Object.keys(entry.notes)) notes.add(entry.species + '/' + kind)
  }
  for (const p of book.photos.values()) for (const kind of p.moments) captured.add(p.species + '/' + kind)
  return {
    species: book.entries.size,
    sites: sites.size,
    photos: book.photos.size,
    visits,
    notes: notes.size,
    captured: captured.size,
  }
}

// Produce a write set, leaving the library unchanged until the database
// transaction has committed. Only the relevant species is read for sightings.
export function changes(book, action) {
  let entries = [],
    photos = [],
    remove
  const { type, point, moments, photo, id } = action
  if (type === 'see' || type === 'save') {
    const entry = record(book.entries.get(point.species), point, action.encounter, moments)
    if (type === 'save') {
      if (photo.species !== entry.species || book.photos.has(photo.id))
        throw Error('사진 정보가 일치하지 않습니다.')
      if (action.cover || !entry.cover) entry.cover = photo.id
      photos = [photo]
    }
    entries = [entry]
  } else if (type === 'cover' || type === 'delete') {
    const saved = book.photos.get(id)
    if (!saved) throw Error('사진을 찾을 수 없습니다.')
    const current = book.entries.get(saved.species)
    if (type === 'delete') {
      remove = id
      if (current.cover === id)
        entries = [{ ...current, cover: gallery(book, saved.species).find((p) => p.id !== id)?.id ?? null }]
    } else entries = [{ ...current, cover: id }]
  } else if (type === 'restore') {
    for (const item of action.book.photos.values()) {
      const existing = book.photos.get(item.id)
      if (!existing) photos.push(item)
      else if (existing.species !== item.species || existing.shot.date !== item.shot.date)
        throw Error('같은 번호의 다른 사진이 있습니다.')
    }
    entries = [...action.book.entries.values()].map((e) => mergeEntry(book.entries.get(e.species), e))
  } else throw Error('지원하지 않는 기록 작업입니다.')
  return { entries, photos, remove }
}

export function commit(book, delta) {
  for (const entry of delta.entries) book.entries.set(entry.species, entry)
  for (const p of delta.photos) book.photos.set(p.id, p)
  if (delta.remove) book.photos.delete(delta.remove)
  return book
}
