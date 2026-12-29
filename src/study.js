import { Gallery, closeups } from './models/gallery.js'
import { returnToZone } from './links.js'
import { species } from './data.js'
import { art } from './resources.js'
import './study.css'
const ids = Object.keys(species)
const byId = (id) => document.getElementById(id)
export const illustration = (info, icon) => `
  <button type="button" class="portrait" id="openStudy" aria-label="${info.name} 3D 표본 보기">
    <img src="${art(info.id)}" alt="${info.name} 도감 그림">
    <span>${icon('orbit')}3D 표본 보기</span>
  </button>`

export class Study {
  constructor(ocean, { icon, paint, setIcon }) {
    this.ocean = ocean
    this.setIcon = setIcon
    const dlg = (this.dialog = document.createElement('dialog'))
    dlg.id = 'study'
    dlg.setAttribute('aria-labelledby', 'studyName')
    const button = (id, label, name) =>
      `<button id="${id}" title="${label}" aria-label="${label}">${icon(name)}</button>`
    dlg.innerHTML = `
      <div class="studyHead">
        <div class="studyIndex">${icon('shell')}<span>3D 표본실</span><b id="number"></b></div>
        <div class="studyTitle" aria-live="polite"><h2 id="studyName"></h2><i id="studyLatin"></i></div>
        <div class="studyActions"><button id="compare" aria-pressed="false">${icon('book-open')}<span>도감 비교</span></button>
        ${button('studyClose', '표본실 닫기 · Esc', 'x')}</div>
      </div>
      <div class="comparison">
        <div class="reference"><span>도감 그림</span><img id="guideImage" alt=""></div>
        <div class="modelField" id="stage" aria-label="3D 모델. 드래그하여 회전하고 휠이나 두 손가락으로 확대하세요.">
          <span>3D 모델</span>
          <button id="sectionView" aria-pressed="false" title="단면 전환 · X" hidden>${icon('blend')}<b></b></button>
        </div>
      </div>
      <div class="studyBottom">
        <div class="studyInfo"><span>드래그하여 회전</span><em></em><span>휠 또는 두 손가락으로 확대</span></div>
        <div class="studyTools glass">
          <div class="studyTransport">
            ${button('studyMotion', '움직임 정지', 'pause')}
            ${button('studyOrbit', '자동 회전', 'orbit')}
            ${button('studyLight', '조명 낮추기 · L', 'flashlight')}
            ${button('studyFit', '기본 시점 · R', 'scan')}
          </div>
          <em></em>
          <div class="studyAngles">
            <button data-angle="side">옆면</button><button data-angle="head">앞면</button>
            <button data-angle="above">윗면</button><button data-angle="under">아랫면</button>
          </div>
          <em></em>
          <div class="studyDetail">
            <button data-angle="detail" id="detailZoom">${icon('focus')}<span></span></button>
            ${button('studySave', '표본 사진 저장 · C', 'camera')}
          </div>
        </div>
      </div>
      <div class="studyNavigation">
        ${button('previousStudy', '이전 생물 · ←', 'chevron-left')}
        ${button('nextStudy', '다음 생물 · →', 'chevron-right')}
      </div>`
    document.body.append(dlg)
    const pick = (id, fn) => (byId(id).onclick = fn)
    pick('studyClose', () => this.close())
    pick('compare', () => this.compare())
    pick('previousStudy', () => this.advance(-1))
    pick('nextStudy', () => this.advance(1))
    pick('studyMotion', () => {
      this.viewer.moving = !this.viewer.moving
      this.updatePlay()
    })
    pick('studyLight', () => {
      const dim = (this.viewer.dim = !this.viewer.dim)
      this.setIcon(
        'studyLight',
        dim ? 'flashlight-off' : 'flashlight',
        dim ? '관찰 조명 복원 · L' : '조명 낮추기 · L'
      )
      byId('studyLight').setAttribute('aria-pressed', dim)
    })
    pick('studyOrbit', () => this.viewer.orbit())
    const cut = byId('sectionView')
    for (const name of ['pointerdown', 'dblclick']) cut.addEventListener(name, (e) => e.stopPropagation())
    pick('sectionView', () => this.section())
    pick('studyFit', () => this.viewer.view('guide'))
    pick('studySave', () => this.save())
    for (const btn of dlg.querySelectorAll('[data-angle]')) {
      btn.onclick = () =>
        this.viewer.view(btn.dataset.angle === this.viewer.angle ? 'guide' : btn.dataset.angle)
    }
    dlg.oncancel = (e) => {
      e.preventDefault()
      this.close()
    }
    byId('stage').ondblclick = () => this.viewer.view(this.viewer.angle === 'detail' ? 'guide' : 'detail')
    window.addEventListener('resize', () => {
      if (this.active) this.viewer.resize()
    })
    paint()
  }
  get active() {
    return this.dialog.open
  }
  updatePlay() {
    if (this.viewer.moving) this.setIcon('studyMotion', 'pause', '움직임 정지 · Space')
    else this.setIcon('studyMotion', 'play', '움직임 재생 · Space')
  }
  update() {
    for (const btn of this.dialog.querySelectorAll('[data-angle]')) {
      btn.setAttribute('aria-pressed', btn.dataset.angle === this.viewer.angle)
    }
    byId('studyOrbit').setAttribute('aria-pressed', this.viewer.controls.autoRotate)
    byId('studyFit').setAttribute('aria-pressed', this.viewer.angle === 'guide')
  }
  section() {
    if (!species[this.current].section) return
    const enabled = this.viewer.section()
    byId('sectionView').setAttribute('aria-pressed', enabled)
  }
  show(id) {
    this.current = id
    const info = species[id]
    const pad = (n) => String(n).padStart(2, '0')
    byId('number').textContent = pad(ids.indexOf(id) + 1) + ' / ' + pad(ids.length)
    byId('studyName').textContent = info.name
    byId('studyLatin').textContent = info.latin
    byId('guideImage').src = art(id)
    byId('guideImage').alt = info.name + ' 도감 그림'
    byId('detailZoom').querySelector('span').textContent = closeups[id][0] + ' 확대'
    const cut = byId('sectionView')
    cut.hidden = !info.section
    cut.querySelector('b').textContent = info.section || ''
    cut.setAttribute('aria-pressed', false)
    this.viewer.display(id)
    this.updatePlay()
  }
  open(id) {
    if (this.active || !species[id]) return
    const ocean = this.ocean
    ocean.controls.enabled = false
    ocean.restoreResolution()
    document.body.classList.add('inStudy')
    this.dialog.showModal()
    if (!this.viewer) {
      this.viewer = new Gallery(ocean, byId('stage'))
      this.viewer.onChange = () => this.update()
    }
    this.show(id)
    this.last = performance.now()
    this.viewer.step(0)
    byId('stage').tabIndex = -1
    byId('stage').focus({ preventScroll: true })
  }
  compare() {
    const compare = this.dialog.classList.toggle('split')
    byId('compare').setAttribute('aria-pressed', compare)
    this.viewer.resize()
    this.viewer.step(0)
  }
  advance(step) {
    this.show(ids[(ids.indexOf(this.current) + step + ids.length) % ids.length])
  }
  close(navigating = false) {
    if (!navigating) returnToZone(this.ocean.zone, 'compare', 'model', 'section')
    this.dialog.close()
    document.body.classList.remove('inStudy')
    this.ocean.controls.enabled = true
    this.ocean.still.clear()
    this.ocean.last = performance.now()
    this.ocean.frame(this.ocean.last)
  }
  frame(now) {
    const dt = Math.min(0.125, Math.max(0, (now - this.last) / 1000))
    this.viewer.step(dt)
    this.last = now
  }
  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const actions = {
      Escape: 'studyClose',
      ArrowLeft: 'previousStudy',
      ArrowRight: 'nextStudy',
      Space: 'studyMotion',
      KeyC: 'studySave',
      KeyV: 'compare',
      KeyL: 'studyLight',
      KeyR: 'studyFit',
      KeyD: 'detailZoom',
      KeyX: 'sectionView',
    }
    if (e.code === 'Space' && e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible')) return
    if (e.code === 'Equal' || e.code === 'Minus') {
      e.preventDefault()
      this.viewer.zoom(e.code === 'Equal' ? 0.84 : 1.19)
    } else if (actions[e.code]) {
      e.preventDefault()
      if (!e.repeat) byId(actions[e.code]).click()
    }
  }
  save() {
    this.viewer.step(0)
    const src = this.ocean.canvas,
      dst = document.createElement('canvas')
    // Loading the gallery font can move the toolbar after the initial fit.
    const r = this.viewer.stage.getBoundingClientRect(),
      f = this.ocean.renderer.getPixelRatio()
    dst.width = Math.round(r.width * f)
    dst.height = Math.round(r.height * f)
    dst
      .getContext('2d')
      .drawImage(src, r.left * f, r.top * f, dst.width, dst.height, 0, 0, dst.width, dst.height)
    const anchor = document.createElement('a')
    anchor.download = 'Pelagos-' + species[this.current].name + '-' + Date.now() + '.png'
    anchor.href = dst.toDataURL('image/png')
    anchor.click()
  }
}
