import './book.css'
import { species } from '../data.js'
import { JournalStore } from './storage.js'
import { Viewfinder } from './viewfinder.js'
import { BookView } from './view.js'
import { FieldObserver } from './tracker.js'
import { inFrame, liveView, screenMasks } from './sight.js'
import { label, rare } from './notes.js'

const $ = (id) => document.getElementById(id)
const blockers = [
  '#panel',
  '#dock',
  '#title',
  '#camera',
  '#tracking',
  '#tag .callout',
  '#interface nav',
  '.system',
  '#happening',
]
export class Expedition {
  store = new JournalStore()
  observer = new FieldObserver()
  covers = new Map()
  next = 0
  constructor(o, ui) {
    this.o = o
    this.ui = ui
    // The ordinary field guide and detail card can open before IDB resolves.
    this.ready = this.store.open().then(() => this.changed())
    this.camera = new Viewfinder(o, this.store, this.observer, {
      ...ui,
      updated: () => this.changed(),
      album: () => this.open(null, 'album'),
    })
    this.view = new BookView(this.store, {
      ...ui,
      ocean: o,
      zone: () => o.zone,
      camera: (id) => this.camera.enter(id),
      visit: (id, zone) => {
        this.camera.exit()
        ui.visit(id, zone)
      },
      closed: () => this.suspend(),
      updated: () => this.changed(),
    })
    $('fieldMode').onclick = async () => {
      await this.ready
      this.camera.enter()
    }
    $('journal').onclick = () => this.open()
    document.addEventListener('visibilitychange', () => this.suspend())
  }
  get frozen() {
    return !!this.opening || this.view.open || this.camera.frozen
  }
  suspend() {
    this.observer.reset()
    this.next = 0
  }
  async open(id, tab, behavior) {
    if (!liveView(this.o) || this.opening || this.camera.frozen) return
    const request = (this.opening = {})
    this.suspend()
    await this.ready
    await this.store.refresh()
    if (request !== this.opening) return
    this.opening = null
    if (!liveView(this.o)) return
    this.changed()
    $('journal').classList.remove('new')
    this.view.show(id, tab, behavior)
  }
  close() {
    this.opening = null
    this.camera.exit()
    if (this.view.open) this.view.close()
    this.suspend()
  }
  cover(id) {
    const entry = this.store.book.entries.get(id)
    const p = this.store.book.photos.get(entry?.cover)
    let current = this.covers.get(id)
    if (current && current.id !== p?.id) {
      URL.revokeObjectURL(current.src)
      this.covers.delete(id)
      current = null
    }
    if (!current && p) {
      current = { id: p.id, src: URL.createObjectURL(p.thumb) }
      this.covers.set(id, current)
    }
    return current?.src
  }
  changed() {
    this.ui.covers()
    this.detailStatus()
  }
  detailStatus() {
    const link = $('journalLink')
    if (!link) return
    const entry = this.store.book.entries.get(link.dataset.id)
    const value = entry ? '행동 ' + Object.keys(entry.notes).length + '건' : '미발견'
    if (link.querySelector('small').textContent !== value) link.querySelector('small').textContent = value
  }
  connect(id) {
    const link = $('journalLink')
    link.dataset.id = id
    link.onclick = () => this.open(id)
    this.detailStatus()
  }
  async record(actions) {
    const found = new Set(),
      writes = []
    let unlock
    for (const action of actions) {
      const id = action.point.species
      const entry = this.store.book.entries.get(id)
      action.moments = action.moments.filter((m) => !entry?.notes[m.behavior])
      if (!action.encounter && !action.moments.length) continue
      if (!entry) found.add(species[id].name)
      unlock ??= action.moments.find((m) => rare(m.behavior))
      writes.push(this.store.submit(action))
    }
    await Promise.all(writes)
    if (found.size || unlock) {
      $('journal').classList.add('new')
      const message = unlock
        ? '희귀 행동 기록 · ' + species[unlock.species].name + ' · ' + label(unlock.behavior)
        : '첫 발견 · ' + [...found].join(', ')
      $('journalLive').textContent = message
      if (
        unlock &&
        !this.frozen &&
        !this.camera.active &&
        !this.o.replay &&
        performance.now() > (this.noticeAfter ?? 0)
      ) {
        this.noticeAfter = performance.now() + 8500
        this.ui.toast(message, () => this.open(unlock.species, 'catalog', unlock.behavior))
      }
    }
    this.detailStatus()
  }
  observe(now) {
    if (now < this.next) return
    if (
      document.hidden ||
      $('loading') ||
      this.frozen ||
      !liveView(this.o) ||
      this.store.status === 'loading'
    ) {
      this.suspend()
      return
    }
    this.next = now + (this.camera.active ? 63 : 115)
    const rows = this.camera.active
      ? this.camera.visible()
      : inFrame(this.o, innerWidth, innerHeight, screenMasks(blockers))
    if (this.camera.active) this.camera.update(rows)
    const actions = this.observer.scan(this.o, rows, now)
    if (actions.length) this.record(actions)
  }
}
