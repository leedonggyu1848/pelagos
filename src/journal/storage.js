import { changes, collection, commit } from './ledger.js'

const tables = ['entries', 'photos']
const dbName = 'pelagos-journal'
const version = 2
function openStore(indexed) {
  return new Promise((resolve, reject) => {
    const request = indexed.open(dbName, version)
    let expired = false,
      timer
    // A closing tab may have a final transaction in flight. Chrome can
    // report this as blocked for just a few milliseconds during upgrade.
    request.onblocked = () => {
      timer = setTimeout(() => {
        expired = true
        reject(Error('다른 탭에서 일지를 사용 중입니다.'))
      }, 2000)
    }
    request.onerror = () => {
      clearTimeout(timer)
      reject(request.error)
    }
    request.onupgradeneeded = ({ oldVersion }) => {
      const db = request.result
      if (oldVersion < 1) db.createObjectStore('entries', { keyPath: 'species' })
      if (oldVersion < 2) db.createObjectStore('photos', { keyPath: 'id' })
    }
    request.onsuccess = () => {
      clearTimeout(timer)
      if (expired) request.result.close()
      else resolve(request.result)
    }
  })
}

// Some private browser sessions support IndexedDB but reject Blob values.
// Keep ordinary libraries as lazy Blobs. Only the failing browser needs a
// byte copy, prepared before the transaction so it cannot auto-commit.
async function encodePhotos(action) {
  const rows = action.photo ? [action.photo] : action.book.photos.values()
  const encode = async (blob) => ({ type: blob.type, bytes: await blob.arrayBuffer() })
  const encoded = new Map()
  for (const row of rows) {
    const image = await encode(row.image)
    const thumb = await encode(row.thumb)
    encoded.set(row.id, { ...row, image, thumb })
  }
  return encoded
}
function decodePhoto(row) {
  if (row.image instanceof Blob) return row
  const decode = ({ bytes, type }) => new Blob([bytes], { type })
  return { ...row, image: decode(row.image), thumb: decode(row.thumb) }
}

// Read, combine and write in one transaction. Two tabs can discover the
// same species at the same time without overwriting each other's photos.
function transact(db, action, encoded) {
  return new Promise((resolve, reject) => {
    const sighting = action?.type === 'see'
    const stores = sighting ? ['entries'] : tables
    const tx = db.transaction(stores, action ? 'readwrite' : 'readonly')
    const snapshot = collection()
    let pending = stores.length,
      delta
    tx.onabort = () => reject(tx.error ?? Error('저장이 중단됐습니다.'))
    tx.oncomplete = () => resolve({ snapshot, delta })
    const guard = (operation) => () => {
      try {
        operation()
      } catch (error) {
        reject(error)
        tx.abort()
      }
    }
    const write = (start) => {
      for (let i = start; i < delta.photos.length; i++) {
        const row = delta.photos[i]
        tx.objectStore('photos').put(encoded?.get(row.id) ?? row)
      }
      for (const row of delta.entries) tx.objectStore('entries').put(row)
      if (delta.remove) tx.objectStore('photos').delete(delta.remove)
    }
    for (const table of stores) {
      const store = tx.objectStore(table)
      const request = store.getAll(sighting ? action.point.species : undefined)
      request.onsuccess = guard(() => {
        for (const row of request.result)
          snapshot[table].set(row[store.keyPath], table === 'photos' ? decodePhoto(row) : row)
        if (--pending || !action) return
        delta = changes(snapshot, action)
        // WebKit can stall the abort if other writes are pending when it
        // rejects a Blob. Write the first photo alone before the remainder
        // of a backup and its covers, still in the same transaction.
        if (delta.photos.length && !encoded)
          tx.objectStore('photos').put(delta.photos[0]).onsuccess = guard(() => write(1))
        else write(0)
      })
    }
  })
}
export function storageMessage(error) {
  if (error?.name === 'QuotaExceededError') return '저장 공간이 부족합니다. 백업 후 사진을 정리해 주세요.'
  return '저장소를 사용할 수 없습니다. 이 탭을 닫기 전에 백업해 주세요.'
}

export class JournalStore {
  constructor() {
    this.book = collection()
    this.status = 'loading'
    this.queue = Promise.resolve()
    this.unsaved = collection()
  }
  async open() {
    try {
      const db = (this.db = await openStore(globalThis.indexedDB))
      db.onversionchange = () => {
        db.close()
        this.memory()
      }
      db.onclose = () => this.memory()
      this.book = (await transact(db)).snapshot
      this.status = 'saved'
    } catch (error) {
      this.memory(error)
    }
    return this
  }
  memory(error) {
    this.db?.close()
    this.db = null
    this.status = 'memory'
    this.warning = storageMessage(error)
  }
  enqueue(run) {
    const result = this.queue.then(run)
    this.queue = result.catch(() => {})
    return result
  }
  submit(action) {
    return this.enqueue(() => this.write(action))
  }
  // A tab may have spent a whole dive open while another replaced a
  // cover. Read both tables together, after any pending sightings, before
  // showing the book or exporting its photos. Keep quota-limited entries.
  refresh() {
    return this.enqueue(async () => {
      if (!this.db) return
      try {
        const { snapshot } = await transact(this.db)
        if (this.unsaved.entries.size)
          commit(snapshot, changes(snapshot, { type: 'restore', book: this.unsaved }))
        this.book = snapshot
      } catch (error) {
        this.memory(error)
      }
    })
  }
  async persist(action) {
    if (!action.photo && !action.book?.photos.size) return transact(this.db, action)
    if (!this.useBytes) {
      try {
        return await transact(this.db, action)
      } catch (error) {
        if (error.name !== 'UnknownError' && error.name !== 'DataCloneError') throw error
      }
    }
    const encoded = await encodePhotos(action)
    const saved = await transact(this.db, action, encoded)
    this.useBytes = true
    return saved
  }
  async write(action) {
    if (!this.db) {
      const delta = changes(this.book, action)
      commit(this.book, delta)
      return delta
    }
    try {
      const { snapshot, delta } = await this.persist(action)
      // A photo transaction has also seen the latest state of other tabs.
      if (action.type !== 'see') this.book = snapshot
      commit(this.book, delta)
      if (this.unsaved.entries.size) {
        const retry = await transact(this.db, { type: 'restore', book: this.unsaved }).catch(() => null)
        if (retry) {
          this.book = commit(retry.snapshot, retry.delta)
          this.unsaved = collection()
          this.status = 'saved'
          this.warning = null
        } else commit(this.book, changes(this.book, { type: 'restore', book: this.unsaved }))
      }
      return delta
    } catch (error) {
      // A failed shutter write must keep the preview open. Auto-sightings
      // still work in memory and can be exported or retried after deletion.
      if (action.type !== 'see') throw error
      const delta = changes(this.book, action)
      commit(this.book, delta)
      for (const entry of delta.entries) this.unsaved.entries.set(entry.species, { ...entry, cover: null })
      this.status = 'partial'
      this.warning = storageMessage(error)
      return delta
    }
  }
  close() {
    this.db?.close()
  }
}
