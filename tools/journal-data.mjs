import assert from 'node:assert/strict'
import { test } from 'node:test'
import { backup, restore } from '../src/journal/backup.js'
import { JournalStore, storageMessage } from '../src/journal/storage.js'
import { collection, commit, changes, summary, gallery } from '../src/journal/ledger.js'
import { observation } from '../src/behavior/events.js'
import { Ecosystem } from '../src/ecology/world.js'
import { scenes } from '../src/data.js'
const w = new Ecosystem(scenes[0])
const animal = w.animals.find((a) => a.id === 'pikaia')
const at = (time, behavior = 'roam') => observation(w, animal, { date: 100000 + time, time, behavior })
const see = (point, moments = []) => ({ type: 'see', point, moments, encounter: true })
const image = new Blob([Uint8Array.of(255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 255, 217)], {
  type: 'image/jpeg',
})
function save(point, id, cover = false) {
  const moments = [point]
  const photo = { id, species: point.species, shot: point, moments: [point.behavior], image, thumb: image }
  return { type: 'save', point, cover, photo, moments }
}
function apply(book, action) {
  commit(book, changes(book, action))
}
test('A photo retains first sightings and notes, and deleting the cover keeps other entries intact', () => {
  const book = collection()
  const first = at(1),
    sleep = at(2, 'sleep')
  apply(book, see(first))
  apply(book, save(sleep, 'a'))
  apply(book, save(at(3, 'court'), 'b'))
  assert.deepEqual(summary(book), { species: 1, sites: 1, photos: 2, visits: 1, notes: 2, captured: 2 })
  const entry = () => book.entries.get('pikaia')
  assert.equal(entry().cover, 'a')
  assert.equal(entry().first, first)
  assert.equal(entry().notes.sleep, sleep)
  assert.deepEqual(
    gallery(book, 'pikaia').map((p) => p.id),
    ['b', 'a']
  )
  apply(book, { type: 'cover', id: 'b' })
  assert.equal(entry().cover, 'b')
  apply(book, { type: 'delete', id: 'b' })
  assert.equal(entry().cover, 'a')
  assert.equal(summary(book).captured, 1)
  apply(book, { type: 'delete', id: 'a' })
  assert.equal(entry().cover, null)
  assert.equal(summary(book).notes, 2)
  assert.throws(() => apply(book, { type: 'cover', id: 'a' }))
})
test('Versioned backup restores bytes, merges earliest records and is idempotent', async () => {
  const old = collection()
  apply(old, see(at(1)))
  apply(old, save(at(2, 'sleep'), 'a'))
  const copy = await restore(backup(old))
  assert.deepEqual(copy.entries, old.entries)
  assert.deepEqual(await copy.photos.get('a').image.arrayBuffer(), await image.arrayBuffer())
  const live = collection()
  apply(live, save(at(6, 'court'), 'b'))
  apply(live, see(at(7)))
  const replay = () => apply(live, { type: 'restore', book: copy })
  replay()
  const item = live.entries.get('pikaia')
  assert.equal(item.first.date, at(1).date)
  assert.equal(item.last.date, at(7).date)
  assert.equal(item.cover, 'b')
  assert.equal(item.visits, 2)
  replay()
  assert.equal(live.photos.size, 2)
  assert.deepEqual(live.entries.get('pikaia'), item)
})
test('Broken archives, alien observations, dangling references and unknown behaviors are rejected', async () => {
  const book = collection()
  apply(book, save(at(1, 'sleep'), 'x'))
  await assert.rejects(restore(backup(book).slice(0, -2)))
  for (const fail of [
    (e) => (e.cover = 'missing'),
    (e) => (e.first.individual = 'unknown'),
    (e) => (e.first.mode = '<img src=x>'),
    (e) => (e.first.zone = 'hadal'),
    (e) => (e.notes.constructor = e.first),
    (e) => (e.first.date = Number.NaN),
    (_, b) => (b.photos.get('x').image = new Blob(['<svg></svg>'], { type: 'image/svg+xml' })),
  ]) {
    const bad = structuredClone(book)
    fail(bad.entries.get('pikaia'), bad)
    await assert.rejects(restore(backup(bad)))
  }
})
test('Storage denied keeps an exportable in-memory journal and serializes edits', async () => {
  const store = await new JournalStore().open()
  assert.equal(store.status, 'memory')
  assert.match(store.warning, /백업/)
  assert.match(storageMessage({ name: 'QuotaExceededError' }), /공간/)
  await Promise.all([store.submit(see(at(1))), store.submit(save(at(3, 'court'), 'sample'))])
  await assert.rejects(store.submit(save(at(4, 'sleep'), 'sample')))
  await store.submit(see(at(5)))
  assert.equal(store.book.entries.get('pikaia').visits, 2)
  const snapshot = await restore(backup(store.book))
  assert.equal(snapshot.photos.get('sample').shot.behavior, 'court')
})
