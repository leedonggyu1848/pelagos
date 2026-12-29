import { thumbnail } from '../resources.js'
import { habitats } from '../catalogue.js'
import { species } from '../data.js'
import { backup, restore } from './backup.js'
import { storageMessage } from './storage.js'
import { date, home, icon, manage, profile, photograph, results } from './pages.js'

const $ = (id) => document.getElementById(id)
export function download(blob, name) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
export function downloadPhoto(photo) {
  const ext = photo.image.type === 'image/png' ? '.png' : '.jpg'
  download(photo.image, `Pelagos-${species[photo.species].name}-${photo.shot.date}${ext}`)
}

// Keep original photos out of the grid. URLs belong to the current view,
// including the file: edition where the plates are embedded data URIs.
export class Pictures {
  urls = new Map()
  clear() {
    for (const url of this.urls.values()) URL.revokeObjectURL(url)
    this.urls.clear()
  }
  attach(root, photos) {
    this.clear()
    for (const el of root.querySelectorAll('[data-plate]')) el.src = thumbnail(el.dataset.plate)
    for (const el of root.querySelectorAll('[data-picture]')) {
      const p = photos.get(el.dataset.picture)
      if (!p) continue
      const blob = el.hasAttribute('data-full') ? p.image : p.thumb
      if (!this.urls.has(blob)) this.urls.set(blob, URL.createObjectURL(blob))
      el.src = this.urls.get(blob)
    }
  }
}

export class BookView {
  pictures = new Pictures()
  constructor(store, ui) {
    this.store = store
    this.ui = ui
    const el = (this.el = $('fieldBook'))
    el.addEventListener(
      'toggle',
      ({ target }) => {
        if (target.matches('.j-note')) this.toggleNote(target)
      },
      true
    )
    el.addEventListener('cancel', (e) => {
      e.preventDefault()
      this.back()
    })
    el.onclick = (e) => {
      const button = e.target.closest('[data-j]')
      if (button && !this.busy) this.activate(button.dataset.j, button.dataset.id)
      else if (e.target === el) {
        const r = el.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          this.close()
      }
    }
  }
  async toggleNote(note) {
    const screen = note.querySelector('.j-screen')
    if (!note.open) {
      if (screen === this.player?.screen) this.player.stop()
      return
    }
    const { species, behavior } = note.dataset
    const sample = this.store.book.entries.get(species)?.notes[behavior]
    if (!sample) return
    screen.innerHTML = '<span role="status">행동 시뮬레이션 준비 중…</span>'
    screen.scrollIntoView({ block: 'nearest' })
    try {
      const { WitnessPlayer } = await import('./player.js')
      if (!note.open || !note.isConnected) return
      this.player ??= new WitnessPlayer(this.ui.ocean, this.ui.paint)
      await this.player.show(screen, sample)
    } catch (error) {
      console.warn('Could not show journal simulation', error)
      if (screen === this.player?.screen) this.player.stop()
      screen.textContent = '행동 시뮬레이션을 불러오지 못했습니다.'
    }
  }
  get open() {
    return this.el.open
  }
  get page() {
    return this.history.at(-1)
  }
  show(id, tab = 'catalog', behavior) {
    this.history = [{ type: 'home', filters: { tab, zone: 'all', search: '', filter: 'all' } }]
    if (id) this.history.push({ type: 'species', id })
    if (!this.open) this.el.showModal()
    this.render()
    if (behavior) {
      const note = this.el.querySelector(`.j-note[data-behavior="${behavior}"]`)
      if (note) {
        note.open = true
        note.querySelector('summary').focus()
      }
    }
  }
  close() {
    this.player?.stop()
    this.el.close()
    this.el.replaceChildren()
    this.pictures.clear()
    this.ui.closed()
  }
  back() {
    if (this.page.deleting) this.page.deleting = false
    else if (this.history.length > 1) this.history.pop()
    else return this.close()
    this.render()
  }
  goto(type, id) {
    this.page.scroll = this.el.querySelector('.j-scroll').scrollTop
    this.page.returnTo = document.activeElement?.dataset?.id
    this.history.push({ type, id })
    this.render()
  }
  notify(message, error = false) {
    if (!this.open) return
    const el = $('j-message')
    el.textContent = message
    el.classList.toggle('problem', error)
  }
  async activate(key, id) {
    const page = this.page
    const store = this.store
    const p = store.book.photos.get(page.id)
    switch (key) {
      case 'close':
        return this.close()
      case 'back':
        return this.back()
      case 'manage':
      case 'species':
      case 'photo':
        return this.goto(key, id)
      case 'tab':
        page.filters.tab = id
        page.filters.filter = 'all'
        page.scroll = page.returnTo = null
        this.render()
        this.el.querySelector('.j-tabs [aria-pressed=true]').focus()
        return
      case 'visit': {
        const zone = this.ui.zone()
        const places = habitats(page.id)
        const target = places.includes(zone) ? zone : places[0]
        this.close()
        return this.ui.visit(page.id, target)
      }
      case 'camera':
      case 'focusCamera':
        this.close()
        return this.ui.camera(key === 'focusCamera' ? page.id : null)
      case 'download':
        return downloadPhoto(p)
      case 'delete':
      case 'cancelDelete':
        page.deleting = key === 'delete'
        this.render()
        this.el.querySelector(page.deleting ? '[data-j=cancelDelete]' : '[data-j=delete]').focus()
        return
      case 'backup':
        download(backup(store.book), 'Pelagos-' + date(Date.now()) + '.pelagos')
        return this.notify('사진과 기록이 담긴 백업 파일을 만들었습니다.')
      case 'restore':
        return $('j-file').click()
    }
    if (key !== 'confirmDelete' && key !== 'cover') return
    this.busy = true
    try {
      await store.submit({ type: key === 'cover' ? 'cover' : 'delete', id: p.id })
      if (!this.open || this.page !== page) return
      if (key === 'cover') this.render()
      else {
        this.history.pop()
        this.render()
      }
      this.ui.updated()
      this.notify(key === 'cover' ? '내 도감 대표 사진으로 지정했습니다.' : '사진을 삭제했습니다.')
    } catch (error) {
      this.notify(storageMessage(error), true)
    } finally {
      this.busy = false
    }
  }
  async load(file) {
    if (!file || this.busy) return
    this.busy = true
    this.notify('사진과 기록을 확인하고 있습니다.')
    try {
      const book = await restore(file)
      await this.store.submit({ type: 'restore', book })
      this.ui.updated()
      if (!this.open) return
      this.render()
      this.notify(
        `복원 완료 · 생물 ${book.entries.size}종과 사진 ${book.photos.size}장을 기존 기록과 합쳤습니다.`
      )
    } catch (error) {
      this.notify(
        error.name === 'QuotaExceededError'
          ? storageMessage(error)
          : '복원할 수 없는 파일입니다. 기존 기록은 그대로 유지됩니다.',
        true
      )
    } finally {
      this.busy = false
    }
  }
  list() {
    this.player?.stop()
    const target = $('j-results')
    target.innerHTML = results(this.store.book, this.page.filters, this.ui.zone())
    target.scrollTop = 0
    this.pictures.attach(target, this.store.book.photos)
    this.ui.paint()
  }
  render() {
    this.player?.stop()
    const { book, warning } = this.store,
      page = this.page,
      { type, id } = page
    const root = type === 'home'
    let main = ''
    if (root) main = home(book, page.filters)
    if (type === 'species') main = profile(book, id, this.ui.zone())
    if (type === 'manage') main = manage(this.store)
    if (type === 'photo') main = photograph(book, book.photos.get(id), page.deleting)
    const section = { home: '해양 탐사 일지', species: '내 도감', manage: '일지 관리', photo: '내 사진' }[
      type
    ]
    this.el.innerHTML = `
      <div class="j-head">
        ${root ? '<span class="j-mark">' + icon('notebook-tabs') + '</span>' : '<button class="j-round" aria-label="이전 화면" data-j="back">' + icon('chevron-left') + '</button>'}
        <h2 id="j-title">${section}</h2>
        ${root ? `<button class="j-button fill" data-j="camera">${icon('camera')}촬영 모드</button>` : ''}
        <button class="j-round" aria-label="일지 닫기" data-j="close">${icon('x')}</button>
      </div>
      ${root ? main : '<div class="j-scroll">' + main + '</div>'}
      <div id="j-message" role="status"></div>
      <div class="j-foot">
        <span class="${warning ? 'problem' : ''}">${icon(warning ? 'triangle-alert' : 'hard-drive')}${warning ? (this.store.status === 'partial' ? '일부 기록 임시 보관' : '탭에 임시 보관') : '이 브라우저에 저장'}</span>
        ${type === 'manage' ? '' : `<button data-j="manage">일지 관리 · 백업 ${icon('chevron-right')}</button>`}
      </div>`
    if (root) {
      $('j-search').oninput = (e) => {
        page.filters.search = e.target.value
        this.list()
      }
      $('j-zone').onchange = (e) => {
        page.filters.zone = e.target.value
        this.list()
      }
      $('j-filter').onchange = (e) => {
        page.filters.filter = e.target.value
        this.list()
      }
      this.list()
    } else {
      this.pictures.attach(this.el, book.photos)
      if (type === 'manage') $('j-file').onchange = (e) => this.load(e.target.files[0])
      this.ui.paint()
    }
    const scroll = this.el.querySelector('.j-scroll')
    scroll.scrollTop = page.scroll ?? 0
    const prior = page.returnTo && scroll.querySelector('[data-id="' + page.returnTo + '"]')
    ;(prior || this.el.querySelector(root ? '[data-j=close]' : '[data-j=back]')).focus({
      preventScroll: true,
    })
    page.returnTo = null
  }
}
