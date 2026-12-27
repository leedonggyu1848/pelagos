import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './style.css'
import { Study, illustration } from './study.js'
import './ecology/observe.css'
import { highlights } from './ecology/highlights.js'
import { Observatory, bodyPanel } from './ecology/observatory.js'
import { WaterSound } from './audio.js'
import { Pilot } from './pilot.js'
import { withdraw } from './ecology/sessile.js'
import { markZone } from './links.js'
import { FieldGuide, locations, relatedLinks } from './guide.js'
import { relatedAnimal, sameIndividual } from './ecology/relations.js'
import { habitats } from './catalogue.js'
import { thumbnail } from './resources.js'
import {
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
  RotateCcw,
  Activity,
  Sun,
  Moon,
  Route,
  Flashlight,
  FlashlightOff,
  Download,
} from 'lucide'
import { species, prey, regions, linkedScene } from './data.js'
import { Ocean } from './engine.js'
import { vec } from './geometry.js'
import { provisions, connectProvisions, updateMeals, foodLabel } from './ecology/provisions.js'
const icons = {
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
function toast(text) {
  $('toast').textContent = text
  $('toast').classList.add('visible')
  clearTimeout(toastId)
  toastId = setTimeout(() => $('toast').classList.remove('visible'), 2100)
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
let labels = true,
  mode = '',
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
  $('english').textContent = zone.en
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
  $('tag').querySelector('small').textContent = info.latin
  $('rotate').classList.toggle('on', ocean.turn)
}
function updateTag() {
  const a = ocean.focus
  const p = ocean.project(a, vec(0.33, a.id === 'angler' ? 0.8 : a.id === 'dumbo' ? 0.69 : 0.26, 0.28))
  const tag = $('tag')
  const flip = innerWidth > 710 && p.x > innerWidth - 360
  tag.style.visibility =
    labels &&
    p.z < 1 &&
    p.x > 25 &&
    p.x < innerWidth - 35 &&
    p.y > Math.max(114, innerHeight * 0.21) &&
    p.y < innerHeight - 124 &&
    mode !== 'detail'
      ? 'visible'
      : 'hidden'
  if (tag.matches(':hover') && matchMedia('(hover:hover)').matches) return
  tag.classList.toggle('flip', flip)
  const px = innerWidth <= 710 ? Math.min(innerWidth - 205, Math.max(25, p.x)) : p.x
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
  a.href = $('world').toDataURL('image/png')
  a.click()
  toast('관찰 사진을 저장했습니다')
})
for (const btn of document.querySelectorAll('button[aria-label]')) btn.title = btn.getAttribute('aria-label')
setIcon('play', 'pause', '일시정지')
setIcon('audio', 'volume-x', '소리 켜기')
const study = new Study(ocean, { icon, paint, setIcon })
function frame(now) {
  if (study.active) {
    study.frame(now)
    requestAnimationFrame(frame)
    return
  }
  ocean.frame(now)
  observatory.update(now, labels)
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
  if (!ocean.replay) updateTag()
  const behavior = ocean.running ? ocean.focus.mode : '일시정지'
  if (mode === 'detail' && $('behavior').textContent !== behavior) $('behavior').textContent = behavior
  const tracking = ocean.follow && !mode && !ocean.pilot.active
  $('interface').classList.toggle('following', tracking)
  const state = (ocean.director ? '자동 관찰 · ' : '') + behavior
  if (tracking && $('trackMode').textContent !== state) $('trackMode').textContent = state
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
// A shared encounter starts from the same simulation as a normal dive.
// Warm up the model, then use only interactions that actually occurred.
function viewEncounter(id, zone, type) {
  if (!zone || !zone.list.includes(id)) return
  const item = highlights(zone).find((h) => h.id === id && h.type === type)
  if (!item && !Object.hasOwn(prey, id)) return
  if (study.active) study.close()
  if (ocean.pilot.active) ocean.pilot.exit()
  if (ocean.replay) observatory.exit(true)
  changeScene(zone.index)
  if (item) {
    observatory.open()
    return observatory.showExample(item)
  }
  if (ocean.time < 28) {
    const running = ocean.running
    ocean.running = true
    ocean.step((28 - ocean.time) / ocean.speed)
    ocean.running = running
  }
  const candidates = ocean.world.events
    .filter((e) => (e.a?.id === id || e.b?.id === id) && ocean.recording.available(e))
    .reverse()
  const event =
    candidates.find((e) => e.type === 'capture' && e.a.id === id) ||
    candidates.find((e) => e.type === 'escape' && e.b.id === id) ||
    candidates.find((e) => e.type === 'chase')
  if (event) observatory.play(event, false)
  else observatory.open()
}
function openSharedModel() {
  ocean.preparing = null
  const launch = new URLSearchParams(location.hash.slice(1))
  const place = linkedScene(launch)
  if (launch.has('encounter')) return viewEncounter(launch.get('encounter'), place, launch.get('event'))
  if (place && (launch.has('zone') || launch.has('observe'))) {
    if (study.active) study.close()
    if (ocean.pilot.active) ocean.pilot.exit()
    if (ocean.replay) observatory.exit(true)
    changeScene(place.index)
    const animal = ocean.animals.find((a) => a.id === launch.get('observe') && a.respawn <= 0)
    if (animal) {
      ocean.track(animal, true)
      updateFocus()
    }
  }
  if (ocean.replay) observatory.exit(true)
  const selected = launch.get('section') || launch.get('model') || launch.get('compare')
  if (!selected || !Object.hasOwn(species, selected)) {
    if (study.active) study.close()
    return
  }
  if (study.active) study.show(selected)
  else study.open(selected)
  if (launch.has('compare') !== study.dialog.classList.contains('split')) study.compare()
  if (launch.has('section')) study.section()
}
Promise.all([ocean.loaded, document.fonts.ready]).then(() =>
  requestAnimationFrame(() => {
    $('loading').style.opacity = 0
    setTimeout(() => $('loading').remove(), 540)
    window.addEventListener('hashchange', openSharedModel)
    openSharedModel()
  })
)

const audio = new WaterSound()
on('audio', async () => {
  audio.deep = ocean.zone.deep
  const active = await audio.toggle()
  setIcon('audio', active ? 'volume-2' : 'volume-x', active ? '소리 끄기' : '소리 켜기')
})
const panel = $('panel')
function closePanel() {
  ocean.preparing = null
  panel.hidden = true
  mode = ''
  $('book').classList.remove('on')
  $('settings').classList.remove('on')
  $('observe').classList.remove('on')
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
    ${illustration(info, icon)}
    <h3>${info.name}</h3><i class="latin">${info.latin}</i>
    <div class="traits"><span>${info.group}</span><span>${info.diet}</span></div>
    ${locations(info.id, ocean.zone)}
    <p>${info.text}</p>
    ${relatedLinks(a.id, ocean.zone, icon)}<div class="live"><span>현재 행동</span><strong id="behavior">${a.mode}</strong></div>
    ${bodyPanel(a)}
    <button class="primary" id="pilotStart">${icon('orbit')}${a.anchored ? '자극 주기' : '직접 조종하기'}</button>
    <button class="secondary" id="follow">${icon('focus')}${a.anchored ? '가까이 관찰하기' : '이 개체 따라가기'}</button>
  `,
    true
  )
  on('openStudy', () => study.open(info.id))
  connectLocations(info.id)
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
const library = new FieldGuide({ icon, paint, openPanel, follow: followSpecies, study })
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
      '</p><p class="note">관찰 구역에 이 생물이 없습니다. 외부에서 개체가 들어오면 다시 관찰할 수 있습니다.</p><button id="waiting" class="secondary" disabled>유입 기다리는 중</button>',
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
function toggleCurrent() {
  ocean.showCurrent = !ocean.showCurrent
  $('currents')?.setAttribute('aria-checked', ocean.showCurrent)
  if (mode !== 'settings')
    toast(ocean.showCurrent ? '물살 표시 · 청록은 느린 흐름, 금빛은 빠른 흐름' : '물살 표시 끔')
}
function settings() {
  const sw = (id, name, value) =>
    `<button role="switch" aria-checked="${value}" class="switch" id="${id}">${name}<b></b></button>`
  const slider = (id, name, value, min, max) =>
    `<label class="slider">${name}<output id="${id}Val">${Math.round(value * 100)}%</output><input type="range" id="${id}" min="${min}" max="${max}" value="${Math.round(value * 100)}" step="5"></label>`
  openPanel(
    'settings',
    '환경 설정',
    `
    <div class="summary">
      <span>개체 수<b id="num"></b></span><span>먹이 섭취<b id="meals"></b></span><span>사냥 성공<b id="kills"></b></span>
    </div>
    ${slider('light', '관찰 조명', ocean.ocean.lightLevel.value, 15, 160)}
    ${ocean.zone.deep ? sw('darkness', '발광 관찰', ocean.dim) : ''}
    ${slider('flow', '해류 세기', ocean.ocean.current.value, 0, 200)}
    ${sw('currents', '물살 흐름선 표시', ocean.showCurrent)}
    <div class="clockNote flowNote"><span></span>빛이 물살을 따라 움직입니다. 빠를수록 금빛에 가까워집니다. <kbd>G</kbd></div>
    <label class="slider">모의 시각<output id="localHour">${ocean.habitat.clock}</output><input id="hour" type="range" value="${ocean.habitat.minutes}" min="0" max="1439" step="1"></label>
    <div class="clockNote">1배속에서 4분이 하루입니다. 시각을 직접 바꾸면 자동 전환이 멈춥니다.</div>
    ${sw('cycle', '낮과 밤 자동 전환', ocean.habitat.cycle)}
    ${provisions()}
    ${sw('signals', '상호작용 알림', ocean.signals)}
    ${sw('labels', '생물 이름 표시', labels)}
    ${sw('dust', '부유물 표시', ocean.particles)}
    ${sw('hunt', '포식 행동', ocean.autoHunt)}
    ${sw('quality', '고해상도 렌더링', ocean.quality > 1)}
    <button id="clean" class="secondary">${icon('eye-off')}관찰 화면만 보기 <kbd>H</kbd></button>
    <button id="restart" class="secondary">${icon('rotate-ccw')}현재 장면 다시 시작</button>
    <p class="note">드래그로 회전하고 두 손가락이나 휠로 확대하세요. 생물을 누르면 자세히 볼 수 있습니다. 빈 물을 두 번 누르면 그곳에 먹이가 떨어집니다.</p>
    <p class="note keys">[ ] 해역 이동 · / 도감 검색 · Space 재생 · O 생태 관찰 · P 직접 조종 · V 표본 보기 · F 먹이 · R 시점 초기화 · Esc 닫기</p>`
  )
  on('currents', toggleCurrent)
  if (ocean.zone.deep) on('darkness', () => $('bio').click())
  connectProvisions(ocean)
  $('hour').oninput = (e) => {
    ocean.hour = Number(e.target.value) / 60
    ocean.dayCycle = ocean.habitat.cycle = false
    ocean.habitat.setHour(ocean.hour)
    $('cycle').setAttribute('aria-checked', 'false')
    $('localHour').textContent = ocean.habitat.clock
  }
  on('cycle', () => {
    ocean.dayCycle = ocean.habitat.cycle = !ocean.habitat.cycle
    ocean.hour = ocean.habitat.dayPhase * 24
    $('cycle').setAttribute('aria-checked', ocean.dayCycle)
  })
  stats()
  for (const [key, obj, prop] of [
    ['dust', ocean, 'particles'],
    ['signals', ocean, 'signals'],
    ['hunt', ocean, 'autoHunt'],
  ]) {
    on(key, () => {
      obj[prop] = !obj[prop]
      $(key).setAttribute('aria-checked', obj[prop])
    })
  }
  on('labels', () => {
    labels = !labels
    $('labels').setAttribute('aria-checked', labels)
  })
  on('quality', () => {
    ocean.quality = ocean.quality > 1 ? 0.8 : 1.6
    ocean.resize()
    $('quality').setAttribute('aria-checked', ocean.quality > 1)
  })
  for (const [key, target] of [
    ['light', 'lightLevel'],
    ['flow', 'current'],
  ])
    $(key).oninput = (e) => {
      const v = +e.target.value
      ocean.ocean[target].value = v / 100
      $(key + 'Val').textContent = v + '%'
    }
  on('clean', clean)
  on('restart', () => {
    ocean.setZone(ocean.zone.index)
    closePanel()
    updateFocus()
    toast('현재 장면을 다시 시작했습니다')
  })
}
function stats() {
  if (mode !== 'settings') return
  if (ocean.habitat.cycle) {
    $('localHour').textContent = ocean.habitat.clock
    $('hour').value = ocean.habitat.minutes
  }
  $('num').textContent = ocean.animals.filter((a) => a.respawn <= 0).length
  updateMeals(ocean)
  $('meals').textContent = ocean.eaten
  $('kills').textContent = ocean.catches
}
setInterval(stats, 350)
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
world.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) {
    startPoint = null
    return
  }
  startPoint = [e.clientX, e.clientY]
})
world.addEventListener('pointerup', (e) => {
  $('rotate').classList.toggle('on', ocean.turn)
  if (
    ocean.replay ||
    ocean.pilot.active ||
    !startPoint ||
    Math.hypot(e.clientX - startPoint[0], e.clientY - startPoint[1]) > 5
  )
    return
  startPoint = null
  if ($('interface').classList.contains('clean')) return
  const hit = ocean.pick(e.clientX, e.clientY)
  if (hit) detail(hit)
  else closePanel()
})
world.ondblclick = (e) => {
  if (ocean.replay || ocean.pilot.active || ocean.pick(e.clientX, e.clientY)) return
  if (!ocean.running) togglePlay()
  ocean.feed(e.clientX, e.clientY)
  audio.bubbles(5)
}
window.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return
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
    e.target.tagName !== 'INPUT'
  ) {
    toggleCurrent()
    return
  }
  if (ocean.replay) {
    if (e.key === 'Escape') observatory.exit()
    if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && e.target !== $('replaySeek')) {
      e.preventDefault()
      if (!e.repeat) observatory.jump(e.code === 'ArrowLeft' ? -1 : 1)
    }
    if (e.code === 'Space') {
      e.preventDefault()
      observatory.toggle()
    }
    if (e.code === 'KeyC') $('photo').click()
    if (e.code === 'KeyT') $('paths').click()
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
  if (e.code === 'Space' && e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible')) return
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
    KeyB: 'book',
    KeyO: 'observe',
    KeyL: 'bio',
    KeyH: 'showUI',
    Equal: 'zoomIn',
    Minus: 'zoomOut',
    KeyC: 'photo',
  }[e.code]
  if (action) {
    e.preventDefault()
    $(action).click()
  }
})
ocean.signals = true
const observatory = new Observatory(ocean, {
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
  hoverInfo.style.left = Math.min(e.clientX + 14, innerWidth - 130) + 'px'
  hoverInfo.style.top = Math.max(10, e.clientY - 35) + 'px'
  if (e.timeStamp - hoverTime < 65) return
  hoverTime = e.timeStamp
  const hit = ocean.pick(e.clientX, e.clientY)
  clearHover()
  if (hit) {
    world.style.cursor = 'pointer'
    if (hit !== ocean.focus || !labels || $('tag').style.visibility === 'hidden') {
      hoverInfo.textContent = species[hit.id].name
      hoverInfo.classList.add('active')
    }
  }
})
world.addEventListener('pointerleave', clearHover)
world.addEventListener('pointerdown', clearHover)
