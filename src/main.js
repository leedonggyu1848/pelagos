import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './style.css'
import './ecology/survey.css'
import './observation/web.css'
import { Expedition } from './journal/index.js'
import { FoodWeb } from './observation/web.js'
import { Survey } from './ecology/survey.js'
import { environmentSettings } from './settings.js'
import { Study, illustration } from './study.js'
import './ecology/observe.css'
import { highlights, mealHighlights } from './ecology/highlights.js'
import { Observatory } from './observation/observatory.js'
import { liveAction } from './observation/captions.js'
import { setText } from './observation/dom.js'
import { bodyPanel, updateBody } from './observation/vitals.js'
import { WaterSound } from './audio.js'
import { Pilot } from './pilot.js'
import { withdraw } from './ecology/sessile.js'
import { markZone } from './links.js'
import { FieldGuide, locations, relatedLinks } from './guide.js'
import { relatedAnimal, sameIndividual } from './ecology/relations.js'
import { habitats } from './catalogue.js'
import { thumbnail } from './resources.js'
import {
  Map as MapIcon,
  createIcons,
  Shell,
  Waves,
  SlidersHorizontal,
  Maximize,
  Minimize,
  Thermometer,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  Scan,
  Blend,
  Camera,
  Orbit,
  Mouse,
  Play,
  Pause,
  BookOpen,
  Wheat,
  Eye,
  EyeOff,
  CirclePlus,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  Focus,
  Repeat,
  RotateCcw,
  Activity,
  Sun,
  Moon,
  Route,
  Flashlight,
  FlashlightOff,
  Download,
  NotebookTabs,
  LockKeyhole,
  Star,
  Trash2,
  Upload,
  TriangleAlert,
  HardDrive,
  Grid3x3,
  Images,
  ScanSearch,
  Check,
} from 'lucide'
import { species, prey, regions, linkedScene } from './data.js'
import { Ocean } from './engine.js'
import { vec } from './geometry.js'
import { foodLabel } from './ecology/provisions.js'
const icons = {
  Repeat,
  Map: MapIcon,
  Shell,
  Waves,
  SlidersHorizontal,
  Maximize,
  Minimize,
  Thermometer,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  Scan,
  Blend,
  Camera,
  Orbit,
  Mouse,
  Play,
  Pause,
  BookOpen,
  Wheat,
  Eye,
  EyeOff,
  CirclePlus,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  Focus,
  RotateCcw,
  Activity,
  Sun,
  Moon,
  Route,
  Flashlight,
  FlashlightOff,
  Download,
  NotebookTabs,
  LockKeyhole,
  Star,
  Trash2,
  Upload,
  TriangleAlert,
  HardDrive,
  Grid3x3,
  Images,
  ScanSearch,
  Check,
}
const $ = (id) => document.getElementById(id)
const paint = () => createIcons({ icons })
const icon = (name) => '<i data-lucide="' + name + '"></i>'
const setIcon = (id, name, label) => {
  $(id).innerHTML = icon(name)
  $(id).setAttribute('aria-label', label)
  $(id).title = label
  paint()
}
const on = (id, fn) => ($(id).onclick = fn)
let toastId
let pendingNotice
function toast(text, watch) {
  const status = $('toast')
  status.textContent = text
  if (watch) {
    const button = document.createElement('button')
    button.textContent = '영상 보기'
    button.onclick = () => {
      status.classList.remove('visible')
      button.remove()
      watch()
    }
    status.append(button)
  }
  status.classList.add('visible')
  clearTimeout(toastId)
  toastId = setTimeout(
    () => {
      toastId = null
      const next = pendingNotice
      pendingNotice = null
      if (next) toast(next.text, next.watch)
      else {
        status.classList.remove('visible')
        status.querySelector('button')?.remove()
      }
    },
    watch ? 5200 : 2100
  )
}

// A discovery can be saved in the same frame as a key press. Let the
// player read the result of that input before showing the latest discovery.
function discoveryNotice(text, watch) {
  if (toastId) pendingNotice = { text, watch }
  else toast(text, watch)
}
let ocean
try {
  const start = linkedScene(new URLSearchParams(location.hash.slice(1)))
  ocean = new Ocean($('world'), start?.index)
} catch (error) {
  $('loading').innerHTML =
    '<b>PELAGOS</b><span>3D 화면을 열 수 없습니다. WebGL 2와 하드웨어 가속이 켜져 있는지 확인하세요.</span>'
  throw error
}
ocean.labels = true
let mode = '',
  lastIndex = [0, 4]
function selectScene(index) {
  changeScene(index)
  markZone(ocean.zone)
}
function changeScene(index) {
  if (index !== ocean.zone.index) ocean.setZone(index)
  closePanel()
  audio.deep = ocean.zone.deep
  const zone = ocean.zone
  updateLamp()
  lastIndex[Number(zone.deep)] = index
  for (const k of ['name', 'age']) $(k).textContent = zone[k]
  $('depth').textContent = zone.depth.toLocaleString('en-US') + ' m'
  $('temp').textContent = zone.temp + ' °C'
  $('ancient').classList.toggle('active', !zone.deep)
  $('ancient').setAttribute('aria-pressed', !zone.deep)
  $('modern').setAttribute('aria-pressed', zone.deep)
  $('modern').classList.toggle('active', zone.deep)
  $('places').replaceChildren()
  const places = regions[Number(zone.deep)]
  $('places').classList.toggle('expanded', places.length > 3)
  for (const place of places) {
    const btn = document.createElement('button')
    btn.className = 'place' + (zone === place ? ' active' : '')
    btn.innerHTML =
      '<img alt="" src="' +
      thumbnail(place.main) +
      '"><span>' +
      (place.deep ? place.depth.toLocaleString('en-US') + ' m' : place.name) +
      '</span>'
    btn.dataset.zone = place.slug
    btn.title = place.name + ' · ' + place.age
    btn.setAttribute('aria-label', btn.title)
    btn.onclick = (event) => {
      selectScene(place.index)
      if (event.detail === 0) $('places').querySelector('.active').focus({ preventScroll: true })
    }
    btn.setAttribute('aria-pressed', zone === place)
    $('places').append(btn)
  }
  updateFocus()
}
function updateFocus() {
  const info = species[ocean.focus.id]
  $('trackName').textContent = info.name
  $('drive').textContent = info.anchored ? '자극 주기' : '직접 조종'
  $('tag').querySelector('b').textContent = info.name
  $('tag').setAttribute('aria-label', info.name + ' 상세 정보')
  $('tag').title = info.name + ' 상세 정보'
  updateRotation()
}
function updateRotation() {
  $('rotate').classList.toggle('on', ocean.turn)
  $('rotate').setAttribute('aria-pressed', ocean.turn)
}
let titleBottom = 0
const measureTitle = () => {
  titleBottom = $('title').getBoundingClientRect().bottom
}
new ResizeObserver(measureTitle).observe($('title'))
window.addEventListener('resize', measureTitle)
function updateTag() {
  const a = ocean.focus
  const p = ocean.project(a, vec(0.33, a.id === 'angler' ? 0.8 : a.id === 'dumbo' ? 0.69 : 0.26, 0.28))
  const tag = $('tag')
  const narrow = innerWidth <= 710 && innerWidth < innerHeight
  const below = narrow && p.y < titleBottom + Math.max(78, innerHeight * 0.1 + 28)
  const hasBar = ocean.follow || !$('happening').hidden
  const flip = innerWidth > 710 && p.x > innerWidth - 360
  tag.style.visibility =
    ocean.labels &&
    !ocean.destination &&
    !ocean.macro &&
    p.z < 1 &&
    p.x > 25 &&
    p.x < innerWidth - 35 &&
    p.y > Math.max(114, innerHeight * 0.21, narrow ? titleBottom + 12 : 0) &&
    (!narrow || p.y < innerHeight - (hasBar ? 254 : 207) - (below ? 78 : 0)) &&
    p.y < innerHeight - 124 &&
    mode !== 'detail'
      ? 'visible'
      : 'hidden'
  if (tag.matches(':hover') && matchMedia('(hover:hover)').matches) return
  tag.classList.toggle('flip', flip)
  tag.classList.toggle('below', below)
  const px = innerWidth <= 710 ? Math.min(innerWidth - (narrow ? 205 : 272), Math.max(25, p.x)) : p.x
  tag.style.transform = 'translate(' + px + 'px,' + p.y + 'px)'
}
function togglePlay() {
  ocean.running = !ocean.running
  $('clockFace').textContent = ocean.habitat.clock
  setIcon('play', ocean.running ? 'pause' : 'play', ocean.running ? '일시정지' : '재생')
}
on('ancient', () => selectScene(lastIndex[0]))
on('modern', () => selectScene(lastIndex[1]))
on('zoomIn', () => ocean.zoom(0.79))
on('zoomOut', () => ocean.zoom(1.26))
on('rotate', () => {
  ocean.turn = !ocean.turn
  if (ocean.macro) ocean.manual = true
  updateFocus()
})
on('home', () => {
  ocean.resetView()
  updateFocus()
})
function updateLamp() {
  $('bio').hidden = !ocean.zone.deep
  $('bio').classList.toggle('on', ocean.dim)
  $('bio').setAttribute('aria-pressed', ocean.dim)
  setIcon(
    'bio',
    ocean.dim ? 'flashlight-off' : 'flashlight',
    ocean.dim ? '관찰 조명 복원 · L' : '발광 관찰 · L'
  )
  if ($('darkness')) $('darkness').setAttribute('aria-checked', ocean.dim)
}
on('bio', () => {
  if (!ocean.zone.deep) return
  ocean.dim = !ocean.dim
  updateLamp()
  toast(ocean.dim ? '발광 관찰 · L을 누르면 조명이 돌아옵니다' : '관찰 조명을 복원했습니다')
})
on('environment', () => {
  const conditions = $('conditions')
  conditions.hidden = !conditions.hidden
  $('environment').setAttribute('aria-expanded', !conditions.hidden)
})
on('play', togglePlay)
on('speed', () => {
  const arr = [0.25, 0.5, 1, 2, 4]
  ocean.speed = arr[(arr.indexOf(ocean.speed) + 1) % arr.length]
  $('speed').textContent = ocean.speed + '×'
})
on('feed', () => {
  audio.bubbles(6)
  if (!ocean.running) togglePlay()
  ocean.feed()
  toast(foodLabel(ocean.foodType) + ' 공급 · 생태 관찰에서 섭식 확인')
})
on('screen', async () => {
  try {
    document.fullscreenElement
      ? await document.exitFullscreen()
      : await document.documentElement.requestFullscreen()
  } catch {
    toast('브라우저가 전체 화면을 지원하지 않습니다')
  }
})
document.onfullscreenchange = () =>
  setIcon(
    'screen',
    document.fullscreenElement ? 'minimize' : 'maximize',
    document.fullscreenElement ? '전체 화면 종료' : '전체 화면'
  )
on('photo', () => {
  const a = document.createElement('a')
  a.download = 'Pelagos-' + ocean.zone.name + '-' + Date.now() + '.png'
  a.href = ocean.photograph()
  a.click()
  toast('관찰 사진을 저장했습니다')
})
for (const btn of document.querySelectorAll('button[aria-label]')) btn.title = btn.getAttribute('aria-label')
setIcon('play', 'pause', '일시정지')
setIcon('audio', 'volume-x', '소리 켜기')
setIcon('replayAudio', 'volume-x', '소리 켜기')
const study = new Study(ocean, { icon, paint, setIcon })
function frame(now) {
  if (expedition.frozen) {
    ocean.last = now
    requestAnimationFrame(frame)
    return
  }
  if (study.active) {
    expedition.suspend()
    study.frame(now)
    requestAnimationFrame(frame)
    return
  }
  ocean.frame(now)
  if (ocean.turn !== $('rotate').classList.contains('on')) updateRotation()
  expedition.observe(now)
  observatory.update(now, ocean.labels)
  if (mode === 'survey') survey.update(now)
  if (mode === 'web') foodWeb.update(now)
  if (mode === 'absent') {
    const btn = $('waiting'),
      a = ocean.animals.find((a) => a.id === btn.dataset.id && a.respawn <= 0)
    btn.disabled = !a
    btn.textContent = a ? '이 개체 관찰' : '유입 기다리는 중'
    if (a)
      btn.onclick = () => {
        ocean.track(a)
        detail(a)
      }
  }
  const tracking = ocean.follow && !mode && !ocean.pilot.active && !ocean.replay
  $('interface').classList.toggle('following', tracking)
  if (!ocean.replay) {
    const behavior = liveAction(ocean.focus)
    setText($('tagAction'), tracking && ocean.running ? '' : behavior)
    if (tracking) {
      const state = (ocean.director ? '자동 관찰 · ' : '') + (ocean.running ? behavior : '일시정지')
      setText($('trackMode'), state)
    }
    updateTag()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
// Shared encounters are evaluated in a reference dive, independent of
// the visitor's population, food supply and live observation clock.
function viewEncounter(id, zone, type) {
  if (!zone || !zone.list.includes(id)) return
  // Keep previously published event URLs useful after a diet revision.
  if (zone.slug === 'twilight' && type === 'capture' && id === 'barreleye') type = 'jelly'
  if (zone.slug === 'twilight' && type === 'escape' && id === 'shrimp') id = 'lantern'
  const find = (item) => item.id === id && item.type === type
  const item = highlights(zone).find(find)
  const meal = mealHighlights(zone).find(find)
  const lab = zone.slug === 'cambrian' && id === 'anomalocaris' && ['crush', 'slip'].includes(type)
  if (!item && !meal && !lab && (type || !Object.hasOwn(prey, id))) return
  if (lab) return observatory.lab(false, type)
  if (!item && meal) observatory.meals.openMeals()
  else observatory.log.open()
  return observatory.showExample(item || meal || { id, hash: '#zone=' + zone.slug + '&encounter=' + id })
}
function openSharedView() {
  // Leaving the previous view must not rewrite the incoming fragment.
  expedition.close()
  if (study.active) study.close(true)
  if (ocean.pilot.active) ocean.pilot.exit()
  if (ocean.replay) observatory.player.exit(true)
  closePanel()
  $('interface').classList.remove('clean')
  const launch = new URLSearchParams(location.hash.slice(1))
  const place = linkedScene(launch)
  if (place && (launch.has('zone') || launch.has('observe') || launch.has('encounter'))) {
    changeScene(place.index)
    if (launch.has('encounter')) return viewEncounter(launch.get('encounter'), place, launch.get('event'))
    const animal = ocean.animals.find((a) => a.id === launch.get('observe') && a.respawn <= 0)
    if (animal) {
      ocean.track(animal, true)
      updateFocus()
    }
  }
  const selected = launch.get('section') || launch.get('model') || launch.get('compare')
  if (!selected || !Object.hasOwn(species, selected)) return
  study.open(selected)
  if (launch.has('compare') !== study.dialog.classList.contains('split')) study.compare()
  if (launch.has('section')) study.section()
}
Promise.all([ocean.loaded, document.fonts.ready]).then(() =>
  requestAnimationFrame(() => {
    $('loading').style.opacity = 0
    setTimeout(() => $('loading').remove(), 540)
    window.addEventListener('hashchange', openSharedView)
    openSharedView()
  })
)

const audio = new WaterSound()
for (const source of ['audio', 'replayAudio'])
  on(source, async () => {
    audio.deep = ocean.zone.deep
    const active = await audio.toggle()
    for (const id of ['audio', 'replayAudio'])
      setIcon(id, active ? 'volume-2' : 'volume-x', active ? '소리 끄기' : '소리 켜기')
  })
const panel = $('panel')
function closePanel() {
  ocean.preparing = null
  if (panel.contains(document.activeElement)) document.activeElement.blur()
  panel.hidden = true
  mode = ''
  $('book').classList.remove('on')
  $('settings').classList.remove('on')
  $('observe').classList.remove('on')
  $('survey').classList.remove('on')
  $('mealWatch').classList.remove('on')
  document.body.classList.remove('with-panel')
}
function openPanel(type, title, html, back = false) {
  mode = type
  panel.hidden = false
  panel.scrollTop = 0
  panel.className = 'glass ' + mode
  panel.innerHTML =
    '<div class="panelHead">' +
    (back ? '<button id="back" aria-label="목록으로">' + icon('chevron-left') + '</button>' : '') +
    '<h2>' +
    title +
    '</h2><button id="close" aria-label="닫기">' +
    icon('x') +
    '</button></div><div class="content">' +
    html +
    '</div>'
  $('book').classList.toggle('on', type === 'library')
  $('settings').classList.toggle('on', type === 'settings')
  $('observe').classList.toggle('on', type === 'observatory')
  $('survey').classList.toggle('on', type === 'survey' || type === 'web')
  $('mealWatch').classList.toggle('on', type === 'meals')
  document.body.classList.add('with-panel')
  on('close', closePanel)
  if (back) on('back', () => guide(true))
  paint()
}
function detail(a, trail = []) {
  if (!a || a.respawn > 0) return
  const info = species[a.id]
  ocean.focus = a
  ocean.director = false
  ocean.pair = null
  updateFocus()
  openPanel(
    'detail',
    '생물 정보',
    `
    <h3>${info.name}</h3>
    <div class="live"><span id="liveLabel">현재 행동</span><strong id="behavior">${a.mode}</strong></div>
    <div class="partner"><span id="relationKey"></span><b id="relationName"></b></div>
    <div class="detailActions">
      <button class="primary" id="follow">${icon('focus')}${a.anchored ? '가까이 보기' : '따라가기'}</button>
      <button class="secondary" id="pilotStart">${icon('orbit')}${a.anchored ? '자극 주기' : '직접 조종'}</button>
    </div>
    <button id="journalLink">${icon('notebook-tabs')}탐사 일지<small></small>${icon('chevron-right')}</button>
    ${bodyPanel(a)}
    ${relatedLinks(a.id, ocean.zone, icon)}
    ${illustration(info, icon)}
    <i class="latin">${info.latin}</i>
    <div class="traits"><span>${info.group}</span><span>${info.diet}</span></div>
    <p>${info.text}</p>
    ${locations(info.id, ocean.zone)}
  `,
    true
  )
  on('openStudy', () => study.open(info.id))
  connectLocations(info.id)
  expedition.connect(info.id)
  updateBody(a, ocean.running)
  connectRelations(a, trail)
  on('pilotStart', startPilot)
  on('follow', () => {
    ocean.track(a)
    closePanel()
  })
}
function connectRelations(a, trail) {
  for (const btn of panel.querySelectorAll('[data-related]')) {
    btn.onclick = () => {
      const id = btn.dataset.related
      const next = relatedAnimal(ocean.animals, a, id)
      if (!next) {
        toast(species[id].name + ' · 아직 관찰 구역에 없습니다')
        return
      }
      const visit = { animal: a, generation: a.generation, scroll: panel.scrollTop }
      ocean.track(next)
      detail(next, [...trail.slice(-15), visit])
      $('back').focus({ preventScroll: true })
    }
  }
  const last = trail.at(-1)
  if (!last) return
  const name = species[last.animal.id].name
  $('back').setAttribute('aria-label', name + ' 정보로 돌아가기')
  on('back', () => {
    // A slot may be reused after a kill. Never pass the new arrival off
    // as the animal the observer had originally selected.
    if (!sameIndividual(last)) {
      guide(true)
      toast(name + ' · 이전 개체가 관찰 구역을 떠났습니다')
      return
    }
    ocean.track(last.animal)
    detail(last.animal, trail.slice(0, -1))
    panel.scrollTop = last.scroll
    panel.querySelector('[data-related="' + a.id + '"]')?.focus({ preventScroll: true })
  })
}
function followSpecies(id, zone) {
  if (zone !== ocean.zone) selectScene(zone.index)
  const a = ocean.animals.find((a) => a.id === id && a.respawn <= 0)
  if (!a) return absent(id)
  ocean.track(a)
  detail(a)
}
function connectLocations(id) {
  for (const zone of habitats(id)) {
    const btn = panel.querySelector('[data-location="' + zone.slug + '"]')
    if (btn && zone !== ocean.zone) btn.onclick = () => followSpecies(id, zone)
  }
}
const library = new FieldGuide({
  icon,
  paint,
  openPanel,
  follow: followSpecies,
  study,
  cover: (id) => expedition.cover(id),
})
function guide(restore = false) {
  library.open(ocean.zone, restore)
}
function absent(id) {
  const info = species[id]
  openPanel(
    'absent',
    '생물 정보',
    illustration(info, icon) +
      '<h3>' +
      info.name +
      '</h3><i class="latin">' +
      info.latin +
      '</i>' +
      locations(info.id, ocean.zone) +
      '<p>' +
      info.text +
      '</p>' +
      '<p class="note">관찰 구역에 이 생물이 없습니다. 외부에서 개체가 들어오면 다시 관찰할 수 있습니다.</p><button id="waiting" class="secondary" disabled>유입 기다리는 중</button>',
    true
  )
  on('openStudy', () => study.open(info.id))
  connectLocations(info.id)
  $('waiting').dataset.id = id
}
ocean.onCapture = (event) => {
  updateFocus()
  if (mode === 'detail') closePanel()
  toast(species[event.a.id].name + ' · ' + species[event.b.id].name + ' 포획')
}
const { settings, toggleCurrent } = environmentSettings(ocean, {
  openPanel,
  closePanel,
  visitOffshore: () => survey.visitOffshore(),
  updateFocus,
  clean,
  icon,
  toast,
  mode: () => mode,
})
function clean() {
  closePanel()
  $('interface').classList.toggle('clean')
}
on('drive', startPilot)
on('untrack', () => $('home').click())
on('showUI', clean)
on('settings', () => (mode === 'settings' ? closePanel() : settings()))
on('book', () => (mode === 'library' ? closePanel() : guide()))
on('tag', () => detail(ocean.focus))
let startPoint = null
const world = $('world')
document.addEventListener('pointerdown', (event) => {
  const help = $('replayHelp')
  if (help.open && !help.contains(event.target)) help.open = false
})
const dismissGuide = () => $('guide')?.remove()
for (const type of ['pointerdown', 'wheel', 'keydown'])
  document.addEventListener(type, dismissGuide, { once: true, passive: true })
function sendPulse(point) {
  if (!ocean.world.pulse(point)) return toast('먼저 보낸 물결이 퍼지고 있습니다')
  if (!ocean.running) togglePlay()
  toast('물결이 퍼집니다')
}
world.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) {
    startPoint = null
    return
  }
  startPoint = [e.clientX, e.clientY]
})
world.addEventListener('pointerup', (e) => {
  if (
    ocean.replay ||
    ocean.pilot.active ||
    !startPoint ||
    Math.hypot(e.clientX - startPoint[0], e.clientY - startPoint[1]) > 5
  )
    return
  startPoint = null
  if (expedition.camera.active) return expedition.camera.pick(e.clientX, e.clientY)
  if ($('interface').classList.contains('clean')) return
  const hit = ocean.pick(e.clientX, e.clientY)
  if (e.shiftKey) {
    const point = hit
      ? hit.anchored
        ? hit.mouth
        : hit.p
      : ocean
          .pointerRay(e.clientX, e.clientY)
          .at(ocean.camera.position.distanceTo(ocean.controls.target), vec())
    sendPulse(point)
    return
  }
  if (hit) detail(hit)
  else closePanel()
})
world.ondblclick = (e) => {
  if (expedition.camera.active) return
  if (e.shiftKey || ocean.replay || ocean.pilot.active || ocean.pick(e.clientX, e.clientY)) return
  if (!ocean.running) togglePlay()
  ocean.feed(e.clientX, e.clientY)
  audio.bubbles(5)
}
window.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return
  if (expedition.frozen) return
  if (expedition.camera.active) return expedition.camera.key(e)
  if (e.target.tagName === 'SELECT' && e.key !== 'Escape') return
  if (study.active) {
    study.key(e)
    return
  }
  if (
    e.code === 'KeyG' &&
    !e.repeat &&
    !e.metaKey &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.target.matches('input:not([type=range])')
  ) {
    toggleCurrent()
    return
  }
  if (ocean.replay) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Escape') {
      if ($('replayHelp').open) $('replayHelp').open = false
      else if (document.body.classList.contains('cleanReplay')) document.body.classList.remove('cleanReplay')
      else observatory.player.exit()
      return
    }
    if (e.code === 'KeyH' && !e.repeat) document.body.classList.toggle('cleanReplay')
    if (e.code === 'KeyA' && !e.repeat && !$('mealAngle').hidden) $('mealAngle').click()
    if (e.code === 'KeyL' && !e.repeat && !$('loopMeal').hidden) $('loopMeal').click()
    if (e.code === 'Comma' || e.code === 'Period') {
      e.preventDefault()
      observatory.player.step(e.code === 'Comma' ? -1 : 1)
    }
    if (e.code === 'Minus' || e.code === 'Equal') ocean.zoom(e.code === 'Minus' ? 1.15 : 0.87)
    if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && e.target !== $('replaySeek')) {
      e.preventDefault()
      if (!e.repeat) observatory.player.jump(e.code === 'ArrowLeft' ? -1 : 1)
    }
    if (e.code === 'Space' && !e.target.matches('summary, button:focus-visible')) {
      e.preventDefault()
      if (!e.repeat) observatory.player.toggle()
    }
    if (e.repeat) return
    if (e.code === 'KeyC') $('photo').click()
    if (e.code === 'KeyT') $('paths').click()
    if (e.code === 'KeyZ' && !$('macro').hidden) $('macro').click()
    if (e.code === 'KeyD' && !$('repeatMeal').hidden) $('repeatMeal').click()
    return
  }
  if (
    ocean.pilot.active ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    (e.target.tagName === 'INPUT' && e.key !== 'Escape')
  )
    return
  if (e.key === '/' && !$('interface').classList.contains('clean')) {
    e.preventDefault()
    if (mode !== 'library') guide()
    $('guideSearch').focus()
    return
  }
  if (e.key === 'Escape') {
    if ($('interface').classList.contains('clean')) clean()
    else if (mode) closePanel()
    else $('home').click()
    return
  }
  if (e.code === 'Space' && (e.repeat || e.target.matches('summary, button:focus-visible'))) return
  if (e.code === 'KeyN' && !e.repeat) {
    if (mode === 'web') closePanel()
    else foodWeb.open(ocean.focus.id)
    return
  }
  if (e.code === 'KeyW' && !e.repeat) {
    const a = ocean.focus
    sendPulse(ocean.destination || (a.anchored ? a.mouth : a.p))
    return
  }
  if (e.code === 'KeyV' && !e.repeat) {
    study.open(ocean.focus.id)
    return
  }
  if (e.code === 'KeyP' && !e.repeat) {
    e.stopImmediatePropagation()
    startPilot()
    return
  }
  if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
    if (e.repeat) return
    const places = regions[Number(ocean.zone.deep)]
    const step = e.code === 'BracketLeft' ? -1 : 1
    selectScene(places[(places.indexOf(ocean.zone) + step + places.length) % places.length].index)
    return
  }
  const action = {
    Space: 'play',
    KeyF: 'feed',
    KeyR: 'home',
    KeyM: 'survey',
    KeyZ: 'mealWatch',
    KeyB: 'book',
    KeyJ: 'journal',
    KeyK: 'fieldMode',
    KeyO: 'observe',
    KeyL: 'bio',
    KeyH: 'showUI',
    Equal: 'zoomIn',
    Minus: 'zoomOut',
    KeyC: 'photo',
  }[e.code]
  if (action) {
    e.preventDefault()
    if (e.repeat && !['feed', 'zoomIn', 'zoomOut'].includes(action)) return
    $(action).click()
  }
})
const foodWeb = new FoodWeb(ocean, {
  open: openPanel,
  close: closePanel,
  map: () => survey.open(),
  guide: followSpecies,
  focus: updateFocus,
  play: (e) => observatory.player.play(e, 'web'),
  icon,
  paint,
})
const survey = new Survey(ocean, {
  web: (id) => foodWeb.open(id),
  focus: updateFocus,
  open: openPanel,
  close: closePanel,
  settings,
  play: togglePlay,
  toast,
  icon,
})
on('survey', () => (mode === 'survey' ? closePanel() : survey.open()))
ocean.signals = true
const observatory = new Observatory(ocean, {
  studying: () => study.active,
  returnWeb: () => foodWeb.open(foodWeb.id),
  mode: () => mode,
  open: openPanel,
  close: closePanel,
  icon,
  paint,
  setIcon,
  focus: updateFocus,
  toast,
  sound: (e, speed) => audio.wake(e, ocean.camera, speed),
})
changeScene(ocean.zone.index)
ocean.pilot = new Pilot(ocean, togglePlay, updateFocus)
const expedition = new Expedition(ocean, {
  paint,
  toast: discoveryNotice,
  closePanel,
  updateFocus,
  togglePlay,
  visit: followSpecies,
  covers: () => library.refreshCovers(),
})
function startPilot() {
  closePanel()
  $('interface').classList.remove('clean')
  ocean.pair = null
  ocean.director = false
  if (ocean.focus.anchored) {
    const a = ocean.focus
    if (!ocean.follow) ocean.track(a, true)
    if (!ocean.running) togglePlay()
    withdraw(ocean.world, a)
    toast('자극에 반응해 몸을 움츠립니다')
    return
  }
  ocean.pilot.begin()
}

const hoverInfo = document.createElement('span')
hoverInfo.id = 'hoverInfo'
$('interface').appendChild(hoverInfo)
let hoverTime = 0
function clearHover() {
  world.style.cursor = ''
  hoverInfo.classList.remove('active')
}
world.addEventListener('pointermove', (e) => {
  if (
    expedition.camera.active ||
    e.pointerType !== 'mouse' ||
    e.buttons ||
    ocean.pilot.active ||
    ocean.replay ||
    mode ||
    $('interface').classList.contains('clean')
  ) {
    clearHover()
    return
  }
  hoverInfo.style.left = Math.min(e.clientX + 14, innerWidth - 145) + 'px'
  hoverInfo.style.top = Math.max(10, e.clientY - 35) + 'px'
  if (e.timeStamp - hoverTime < 65) return
  hoverTime = e.timeStamp
  const hit = ocean.pick(e.clientX, e.clientY)
  clearHover()
  if (hit) {
    world.style.cursor = 'pointer'
    if (hit !== ocean.focus || !ocean.labels || $('tag').style.visibility === 'hidden') {
      hoverInfo.textContent = species[hit.id].name
      hoverInfo.classList.add('active')
    }
  }
})
world.addEventListener('pointerleave', clearHover)
world.addEventListener('pointerdown', clearHover)
