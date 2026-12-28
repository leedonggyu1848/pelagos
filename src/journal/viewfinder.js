import './camera.css'
import { species } from '../data.js'
import { keyOf } from '../behavior/events.js'
import { liveView, inFrame, screenMasks } from './sight.js'
import { Pictures, downloadPhoto } from './view.js'
import { icon, photoPreview } from './pages.js'
import { expose } from './photograph.js'
import { storageMessage } from './storage.js'
import { setText } from '../observation/dom.js'

const $ = (id) => document.getElementById(id)
const control = (id, symbol, name) =>
  `<button id="${id}" class="round glass" aria-label="${name}" title="${name}">${icon(symbol)}</button>`
const controls = `<div id="frameLines" aria-hidden="true"></div>
  <div id="frameMark" hidden aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div id="frameTop">
    ${control('frameExit', 'x', '촬영 종료 · Esc')}
    <div class="frame-data"><b id="frameZone"></b><small id="frameMeta"></small></div>
    ${control('frameGrid', 'grid-3x3', '격자 표시 전환')}
    ${control('framePause', 'pause', '일시정지')}
    ${control('frameAlbum', 'images', '사진첩 · J')}
  </div>
  <div id="frameZoom">
    ${control('framePlus', 'plus', '확대')}
    ${control('frameMinus', 'minus', '축소')}
    ${control('frameHome', 'scan', '전체 해역 보기')}
  </div>
  <div id="frameBottom">
    <div id="frameStatus" role="status"></div>
    <div class="frame-subject glass">
      ${control('framePrev', 'chevron-left', '이전 생물')}
      <button id="frameSubject" aria-label="선택한 생물에 초점 맞추기">
        <span id="frameName"></span><small id="frameMode"></small>
      </button>
      ${control('frameNext', 'chevron-right', '다음 생물')}
    </div>
    <div class="frame-actions">
      <button id="frameFocus" class="glass">${icon('focus')}초점</button>
      <button id="shutter" aria-label="촬영 · Space" title="촬영 · Space"></button>
      <button id="frameMacro" class="glass">${icon('scan-search')}접사</button>
    </div>
    <span class="frame-tip">생물을 눌러 선택 · 드래그로 회전<span> · 스페이스로 촬영</span></span>
  </div>`

export class Viewfinder {
  active = false
  frozen = false
  pictures = new Pictures()
  session = 0
  constructor(o, store, observer, ui) {
    Object.assign(this, { o, store, observer, ui })
    this.el = $('viewfinder')
    this.proof = $('photoProof')
    this.el.innerHTML = controls
    $('frameExit').onclick = () => this.exit()
    $('frameGrid').onclick = () => {
      $('frameLines').hidden = !$('frameLines').hidden
      $('frameGrid').setAttribute('aria-pressed', !$('frameLines').hidden)
    }
    $('frameGrid').setAttribute('aria-pressed', 'true')
    $('framePause').onclick = () => {
      ui.togglePlay()
      this.playIcon()
    }
    $('frameAlbum').onclick = ui.album
    $('framePlus').onclick = () => o.zoom(0.77)
    $('frameMinus').onclick = () => o.zoom(1.29)
    $('frameHome').onclick = () => {
      this.lock = null
      o.resetView()
      ui.updateFocus()
      this.notice('화면 가운데에 가까운 생물을 선택합니다.')
    }
    $('framePrev').onclick = () => this.cycle(-1)
    $('frameNext').onclick = () => this.cycle(1)
    $('frameFocus').onclick = $('frameSubject').onclick = () => this.focus()
    $('frameMacro').onclick = () => this.focus(true)
    $('shutter').onclick = () => this.shutter()
    // After a pointer adjustment Space should fire the shutter, not
    // toggle pause or zoom again. Preserve keyboard users' Tab focus.
    this.el.addEventListener('click', (e) => {
      if (!e.detail || !this.active || this.frozen) return
      // Changing the pause icon has already detached the clicked SVG.
      const button = e.composedPath().find((el) => el instanceof HTMLButtonElement)
      if (!button) return
      if ($('shutter').disabled) button.blur()
      else $('shutter').focus({ preventScroll: true })
    })
    this.proof.oncancel = (e) => {
      e.preventDefault()
      if (!this.saving) this.retake()
    }
  }
  playIcon() {
    const running = this.o.running,
      button = $('framePause')
    button.innerHTML = icon(running ? 'pause' : 'play')
    button.title = running ? '일시정지' : '재생'
    button.setAttribute('aria-label', button.title)
    this.ui.paint()
  }
  enter(id) {
    const o = this.o
    if (!liveView(o) || o.pilot.active) return
    const fixed = id && o.animals.find((a) => a.id === id && a.respawn <= 0)
    if (id && !fixed) {
      this.exit()
      return this.ui.visit(id, o.zone)
    }
    this.ui.closePanel()
    if (!this.active) {
      this.returnFocus = document.activeElement
      this.previous = {
        current: o.showCurrent,
        trails: o.showTrails,
        turn: o.turn,
        director: o.director,
        focus: keyOf(o.focus),
      }
      this.active = true
      this.session++
      this.el.hidden = false
      document.body.classList.add('photographing')
      o.turn = o.director = o.showTrails = o.showCurrent = false
      o.still.clear()
      this.lock = o.follow ? keyOf(o.focus) : null
    }
    if (fixed) this.select(fixed, true)
    this.playIcon()
    setText($('frameZone'), o.zone.name)
    this.update(this.visible())
    $('shutter').focus({ preventScroll: true })
  }
  exit() {
    if (!this.active) return
    this.session++
    this.retake()
    this.active = false
    this.el.hidden = true
    this.o.showTrails = this.previous.trails
    this.o.showCurrent = this.previous.current
    if (this.previous.focus === keyOf(this.o.focus)) {
      this.o.turn = this.previous.turn
      this.o.director = this.previous.director
    }
    this.o.controls.minDistance = this.o.macro ? 0.28 : 1.1
    this.o.still.clear()
    document.body.classList.remove('photographing')
    this.ui.updateFocus()
    this.returnFocus?.focus({ preventScroll: true })
    clearTimeout(this.timer)
    setText($('frameStatus'), '')
  }
  notice(message) {
    clearTimeout(this.timer)
    setText($('frameStatus'), message)
    this.timer = setTimeout(() => setText($('frameStatus'), ''), 2800)
  }
  select(a, track = false) {
    this.lock = keyOf(a)
    if (track) {
      this.o.track(a, true)
      this.ui.updateFocus()
    }
  }
  visible() {
    return inFrame(this.o, innerWidth, innerHeight, screenMasks(['#frameTop', '#frameZoom', '#frameBottom']))
  }
  target(rows) {
    return this.lock ? rows.find((row) => row.key === this.lock) : rows[0]
  }
  update(rows) {
    const { o } = this
    const chosen = this.target(rows)
    const a = chosen?.a
    this.rows = rows
    if (!a && this.lock && !o.animals.some((b) => keyOf(b) === this.lock && b.respawn <= 0)) {
      this.lock = null
      this.notice('선택한 개체가 떠나 초점을 자동으로 전환합니다.')
    }
    const marker = $('frameMark')
    marker.hidden = !a
    if (a) {
      const size = Math.min(innerWidth * 0.57, Math.max(72, Math.min(320, chosen.pixels * 0.82)))
      marker.style.width = size + 'px'
      marker.style.height = Math.min(size * 0.78, innerHeight * 0.36) + 'px'
      marker.style.transform = 'translate(' + chosen.x + 'px,' + chosen.y + 'px) translate(-50%,-50%)'
    }
    const d = o.zone.depth - (a?.mesh.position.y ?? 0)
    setText(
      $('frameMeta'),
      d.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) +
        ' m · ' +
        o.zone.temp +
        ' °C · ' +
        o.habitat.clock
    )
    setText(
      $('frameName'),
      a ? species[a.id].name : this.lock ? '대상이 시야를 벗어났습니다' : '생물이 보이도록 확대하세요'
    )
    setText($('frameMode'), a ? a.mode : this.lock ? '초점을 눌러 다시 찾기' : '가까운 생물을 선택하세요')
    $('shutter').disabled = !a
    $('frameSubject').disabled = $('frameFocus').disabled = $('frameMacro').disabled = !a && !this.lock
    $('framePrev').disabled = $('frameNext').disabled = rows.length < (a ? 2 : 1)
  }
  pick(x, y) {
    const rows = this.visible()
    const actor = this.o.pick(x, y)
    const row = rows.find((r) => r.a === actor) ?? rows.find((r) => Math.hypot(r.x - x, r.y - y) < 27)
    if (row) this.select(row.a)
    else this.lock = null
    this.update(rows)
  }
  cycle(direction) {
    const rows = this.rows.slice().sort((a, b) => a.a.slot - b.a.slot)
    const index = rows.indexOf(this.target(this.rows))
    const row =
      index < 0 ? rows.at(direction > 0 ? 0 : -1) : rows[(index + direction + rows.length) % rows.length]
    if (row) this.select(row.a)
    this.update(this.rows)
  }
  focus(macro = false) {
    const o = this.o
    const actor = this.target(this.rows)?.a ?? o.animals.find((a) => keyOf(a) === this.lock && a.respawn <= 0)
    if (!actor) return
    this.select(actor, true)
    if (macro) {
      o.controls.minDistance = 0.38
      o.zoom(0.6)
    }
  }
  key(e) {
    if (this.frozen || e.metaKey || e.altKey || e.ctrlKey) return
    if (e.code === 'Space' && e.target.matches('button:focus-visible') && e.target.id !== 'shutter') return
    const action = {
      Escape: 'frameExit',
      KeyK: 'frameExit',
      Space: 'shutter',
      KeyC: 'photo',
      KeyJ: 'frameAlbum',
      ArrowLeft: 'framePrev',
      ArrowRight: 'frameNext',
      Minus: 'frameMinus',
      Equal: 'framePlus',
      KeyG: 'frameGrid',
      KeyZ: 'frameMacro',
      KeyR: 'frameHome',
      KeyF: 'feed',
      KeyL: 'bio',
    }[e.code]
    if (action) {
      e.preventDefault()
      if (!e.repeat) $(action).click()
      if (action === 'feed') this.playIcon()
    }
  }

  async shutter() {
    if (!this.active || this.frozen || document.hidden) return
    const rows = this.visible()
    // Never relabel a frame if two subjects trade places between the
    // last viewfinder update and the shutter press.
    const chosen = this.target(this.rows)
    const row = rows.find((r) => r.key === chosen?.key)
    const shot = row && this.observer.shutter(this.o, rows, row.a)
    if (!shot) return this.notice('생물이 화면 안에 보이도록 초점을 맞춰 주세요.')
    this.frozen = true
    const session = this.session
    try {
      const photo = await expose(this.o, row, shot)
      if (session !== this.session) return
      this.preview(photo, shot)
    } catch {
      if (session !== this.session) return
      this.retake()
      this.notice('사진을 만들 수 없습니다. 다시 촬영해 주세요.')
    }
  }
  preview(photo, shot) {
    const first = !this.store.book.entries.get(photo.species)?.cover
    const actions = `
      <label class="j-make-cover"><input type="checkbox" id="setCover" ${first ? 'checked disabled' : ''}>내 도감 대표 사진으로 지정</label>
      <button class="j-button fill" id="saveShot">${icon('check')}일지에 저장</button>
      <div class="j-together"><button class="j-button" id="retake">${icon('rotate-ccw')}다시 촬영</button>
        <button class="j-button" id="printShot">${icon('download')}사진 저장</button></div>`
    this.proof.innerHTML = `<div class="j-head"><h2 id="proofTitle">촬영한 사진</h2>
      <button class="j-round" id="proofClose" aria-label="미리보기 닫기">${icon('x')}</button></div>
      <div class="j-scroll">${photoPreview(photo, { kicker: '사진 정보', actions })}</div>
      <div id="proofMessage" role="status"></div>`
    this.pictures.attach(this.proof, new Map([[photo.id, photo]]))
    $('proofClose').onclick = $('retake').onclick = () => this.retake()
    $('printShot').onclick = () => downloadPhoto(photo)
    $('saveShot').onclick = () => this.save(photo, shot)
    this.ui.paint()
    this.proof.showModal()
    $('saveShot').focus({ preventScroll: true })
    if (this.store.warning) this.message(this.store.warning)
  }
  message(text) {
    $('proofMessage').textContent = text
    $('proofMessage').classList.add('problem')
  }
  retake() {
    this.proof.close()
    this.proof.replaceChildren()
    this.pictures.clear()
    this.saving = this.frozen = false
    this.observer.reset()
  }
  async save(photo, shot) {
    if (this.saving) return
    this.saving = true
    const session = this.session
    const disable = (flag) => {
      for (const id of ['saveShot', 'retake', 'proofClose']) $(id).disabled = flag
    }
    disable(true)
    if (this.store.status === 'saved' && !this.requested) {
      this.requested = true
      navigator.storage?.persist?.().catch(() => {})
    }
    try {
      await this.store.submit({ type: 'save', photo, ...shot, cover: $('setCover').checked })
      this.ui.updated()
      if (session !== this.session) return
      this.observer.recent.set(photo.species, performance.now())
      this.retake()
      this.notice(
        this.store.status === 'memory'
          ? '이 탭에만 보관 중 · 일지 관리에서 백업하세요.'
          : '탐사 일지에 사진을 저장했습니다.'
      )
    } catch (error) {
      if (session !== this.session) return
      this.saving = false
      disable(false)
      this.message(storageMessage(error) + ' 사진 저장으로 파일을 내려받을 수 있습니다.')
    }
  }
}
