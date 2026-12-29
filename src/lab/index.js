import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './lab.css'
import { Ocean } from '../engine.js'
import { scenes, species } from '../data.js'
import { resources } from '../ecology/traits.js'
import { STEP } from '../ecology/world.js'
import { exercises, partners, tank } from './tank.js'
import { frameSubject } from '../rendering/view.js'
import { fitTank } from './framing.js'
import { overlays } from './overlay.js'

const $ = (id) => document.getElementById(id)
const form = $('lab')
const fields = form.elements
const rows = {
  x: ['주체 X', -2, -9, 9],
  y: ['주체 Y', 0, -3, 3],
  z: ['주체 Z', 0, -9, 9],
  yaw: ['방향 (rad)', 0, -3.14, 3.14],
  dx: ['상대 ΔX', 3.5, -9, 9],
  dy: ['상대 ΔY', -0.4, -4, 4],
  dz: ['상대 ΔZ', 0, -9, 9],
  turn: ['상대 방향', 0, -3.14, 3.14],
  satiety: ['포만감', 0.3, 0, 1],
  endurance: ['지구력', 1, 0, 1],
  fatigue: ['피로도', 0.12, 0, 1],
  hour: ['시각', 12, 0, 23.99],
  current: ['해류', 1, 0, 2],
  seed: ['시드', 737, 1, 99999],
}
for (const [key, [name, value, min, max]] of Object.entries(rows)) {
  const row = document.createElement('div')
  row.className = 'lab-row'
  const step = key === 'seed' ? 1 : 0.01
  row.innerHTML = `<label id="${key}-label" for="${key}-range">${name}</label>
    <input type="range" id="${key}-range">
    <input required type="number" name="${key}" aria-labelledby="${key}-label">`
  const inputs = row.querySelectorAll('input')
  for (const el of inputs) {
    Object.assign(el, { min, max, step, value })
    el.oninput = () => {
      if (el.checkValidity()) for (const other of inputs) if (other !== el) other.value = el.value
    }
  }
  $(Object.keys(rows).indexOf(key) < 8 ? 'placement' : 'vitals').append(row)
}
const zone = () => scenes.find((z) => z.slug === fields.zone.value)
function menu(key, options, preferred) {
  const select = fields[key]
  const value = preferred ?? select.value
  select.replaceChildren(...Object.entries(options).map(([id, text]) => new Option(text, id)))
  if (Object.hasOwn(options, value)) select.value = value
}
const names = (ids) => Object.fromEntries(ids.map((id) => [id, id ? species[id].name : '없음']))
menu('zone', Object.fromEntries(scenes.map((z) => [z.slug, z.name])))
function refresh(saved = {}) {
  menu('id', names(zone().list), saved.id)
  const id = fields.id.value
  menu('task', exercises(zone(), id), saved.task)
  const task = fields.task.value
  menu('other', names(partners(zone(), id, task)), saved.other)
  menu('food', Object.fromEntries(species[id].foods.map((k) => [k, resources[k].name])), saved.food)
  fields.food.closest('label').hidden = task !== 'particle'
}
refresh({ task: 'hunt', other: 'marrella' })
for (const name of ['zone', 'id', 'task']) fields[name].onchange = () => refresh()
function values() {
  const c = Object.fromEntries(new FormData(form))
  for (const key of Object.keys(rows)) c[key] = Number(c[key])
  return c
}
let config = values()
const o = new Ocean($('world'), zone().index, (z, h) => tank(z, h, config))
const update = overlays($('landmarks'), $('readout'), form)
o.fixedViewport = true
const playing = (active) => {
  o.running = active
  o.inspectTick = !active
  $('play').textContent = active ? '정지' : '재생'
  o.still.clear()
}
function playback() {
  o.freeOrbit = !fields.follow.checked
  o.controls.enablePan = o.freeOrbit
  o.showCurrent = fields.currents.checked
  o.still.clear()
}
fields.follow.onchange = fields.currents.onchange = playback
function frameTank() {
  const panel = form.getBoundingClientRect()
  const controls = $('readout').parentElement.getBoundingClientRect()
  fitTank(o.camera, o.animals[0], innerWidth, innerHeight, panel, controls)
}
window.addEventListener('resize', frameTank)
function reset(build = true) {
  if (build) o.setZone(scenes.find((z) => z.slug === config.zone).index)
  o.habitat.cycle = false
  o.habitat.setHour(config.hour)
  o.ocean.current.value = config.current
  const [actor, partner] = o.animals
  if (actor.routine?.pair || config.task === 'hunt') {
    o.watch(actor, partner)
    frameSubject(o, actor, partner)
  } else o.track(actor, true)
  frameTank()
  o.orbitOverride = 0.35
  playing(false)
  playback()
  $('notice').textContent =
    config.task === 'contact' && !o.world.catches ? '접촉 조건 미충족 · 배치와 해저 높이를 확인하세요.' : ''
}
reset(false)
form.onsubmit = (e) => {
  e.preventDefault()
  config = values()
  reset()
}
$('play').onclick = () => playing(!o.running)
$('step').onclick = () => {
  playing(false)
  o.accumulator = 0
  o.advanceTick()
}
const storage = 'pelagos:lab:v1'
$('save').onclick = () => {
  if (!form.reportValidity()) return
  try {
    localStorage.setItem(storage, JSON.stringify(values()))
    $('notice').textContent = '실험 조건을 이 브라우저에 저장했습니다.'
  } catch {
    $('notice').textContent = '브라우저 저장소를 사용할 수 없습니다.'
  }
}
$('restore').onclick = () => {
  try {
    const c = JSON.parse(localStorage.getItem(storage))
    if (!scenes.some((z) => z.slug === c?.zone)) throw Error()
    fields.zone.value = c.zone
    refresh(c)
    for (const key of Object.keys(rows)) {
      fields[key].value = c[key]
      fields[key].oninput()
    }
    for (const e of form.querySelectorAll('input[type=checkbox]')) e.checked = !!c[e.name]
    if (!form.checkValidity()) throw Error()
    form.requestSubmit()
    $('notice').textContent = '저장한 조건으로 돌아왔습니다.'
  } catch {
    $('notice').textContent = '복원할 수 있는 실험이 없습니다.'
  }
}
function frame(time) {
  o.speed = parseFloat($('rate').value)
  const endTick = $('loop').checked
    ? Math.round(Math.max(1, Math.min(60, Number($('duration').value) || 8)) / STEP)
    : Infinity
  if (o.running && o.world.ticks >= endTick) {
    reset()
    playing(true)
  }
  o.frame(time, endTick)
  update(o)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
