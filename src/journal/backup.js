// A short JSON manifest followed by the original JPEG/PNG blobs. Slicing
// blobs keeps a large library out of the JS heap (no base64 conversion).
import { species, scenes } from '../data.js'
import { recordable } from './notes.js'
import { collection } from './ledger.js'

const magic = 'PELAGOS\n'
const encoder = new TextEncoder()
export function backup(book) {
  const images = []
  function pack(blob) {
    images.push(blob)
    return [blob.size, blob.type]
  }
  const photos = [...book.photos.values()].map(({ id, species, shot, moments, image, thumb }) => ({
    id,
    species,
    shot,
    moments,
    image: pack(image),
    thumb: pack(thumb),
  }))
  const manifest = encoder.encode(JSON.stringify({ version: 1, entries: [...book.entries.values()], photos }))
  const size = new DataView(new ArrayBuffer(4))
  size.setUint32(0, manifest.length)
  return new Blob([magic, size, manifest, ...images], { type: 'application/octet-stream' })
}
function check(ok) {
  if (!ok) throw Error('읽을 수 없는 탐사 일지입니다. 원본 백업 파일을 확인해 주세요.')
}
const label = (text) =>
  text === null || (typeof text === 'string' && text.length <= 128 && !/[<>&]/.test(text))
function point(row, id) {
  const {
    zone,
    depth,
    temperature,
    species: subject,
    individual,
    behavior,
    mode,
    target,
    origin,
    reason,
    detail,
    simulationTime,
    clock,
    date,
  } = row
  check(id === subject && scenes.some((z) => z.slug === zone && z.list.includes(id)))
  check(
    Number.isFinite(depth) &&
      Number.isFinite(temperature) &&
      Number.isFinite(simulationTime) &&
      simulationTime >= 0
  )
  check([origin, reason, detail].every((text) => text == null || label(text)))
  check(typeof individual === 'string' && /^\d+:\d+$/.test(individual))
  check(typeof behavior === 'string' && /^[a-zA-Z]{1,40}$/.test(behavior) && label(mode) && label(target))
  check(typeof clock === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(clock))
  check(Number.isSafeInteger(date) && date > 0 && date < 8640000000000000)
  return {
    zone,
    depth,
    temperature,
    species: id,
    individual,
    behavior,
    mode,
    target,
    origin,
    reason,
    detail,
    simulationTime,
    clock,
    date,
  }
}
const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,96}$/.test(id)
function readEntry(row) {
  const { species: id, visits, cover } = row
  check(validId(id) && Object.hasOwn(species, id) && Number.isSafeInteger(visits) && visits > 0)
  check(cover === null || validId(cover))
  const first = point(row.first, id),
    last = point(row.last, id)
  check(first.date <= last.date)
  const sites = {},
    notes = {}
  for (const [key, item] of Object.entries(row.sites)) {
    const sample = point(item, id)
    check(key === sample.zone)
    sites[key] = sample
  }
  check(sites[first.zone] && sites[last.zone])
  for (const [key, item] of Object.entries(row.notes)) {
    const sample = point(item, id)
    check(key === sample.behavior && recordable(key) && sites[sample.zone])
    notes[key] = sample
  }
  return { species: id, visits, first, last, cover, sites, notes }
}

export async function restore(file) {
  const head = await file.slice(0, 12).arrayBuffer()
  check(head.byteLength === 12 && new TextDecoder().decode(head.slice(0, 8)) === magic)
  const end = 12 + new DataView(head).getUint32(8)
  check(end <= file.size && end <= 32 * 1024 * 1024)
  const raw = JSON.parse(await file.slice(12, end).text())
  check(raw.version === 1 && Array.isArray(raw.entries) && Array.isArray(raw.photos))
  const book = collection()
  for (const row of raw.entries) {
    const entry = readEntry(row)
    check(!book.entries.has(entry.species))
    book.entries.set(entry.species, entry)
  }
  let offset = end
  async function photo([size, type]) {
    check(Number.isSafeInteger(size) && size > 8 && size <= 64 * 1024 * 1024 && offset + size <= file.size)
    check(type === 'image/jpeg' || type === 'image/png')
    const blob = file.slice(offset, offset + size, type)
    offset += size
    const signature = new DataView(await blob.slice(0, 4).arrayBuffer())
    check(type === 'image/jpeg' ? signature.getUint16(0) === 0xffd8 : signature.getUint32(0) === 0x89504e47)
    if (globalThis.createImageBitmap) {
      const frame = await createImageBitmap(blob, { resizeWidth: 8, resizeHeight: 8 })
      frame.close()
    }
    return blob
  }
  for (const row of raw.photos) {
    const { id, species: who, moments } = row
    check(validId(id) && !book.photos.has(id) && book.entries.has(who))
    const entry = book.entries.get(who)
    const shot = point(row.shot, who)
    check(entry.sites[shot.zone] && Array.isArray(moments))
    check(moments.every((key) => typeof key === 'string' && Object.hasOwn(entry.notes, key)))
    const image = await photo(row.image),
      thumb = await photo(row.thumb)
    book.photos.set(id, { id, species: who, shot, moments, image, thumb })
  }
  check(offset === file.size)
  for (const entry of book.entries.values()) {
    if (entry.cover) check(book.photos.get(entry.cover)?.species === entry.species)
  }
  return book
}
