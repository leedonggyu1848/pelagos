import { populationControls, connectPopulation, updateCensus } from './ecology/stocking.js'
import { provisions, connectProvisions, updateMeals } from './ecology/provisions.js'

const $ = (id) => document.getElementById(id)
const on = (id, fn) => ($(id).onclick = fn)

export function environmentSettings(
  ocean,
  { openPanel, closePanel, visitOffshore, updateFocus, clean, icon, toast, mode }
) {
  function toggleCurrent() {
    ocean.showCurrent = !ocean.showCurrent
    $('currents')?.setAttribute('aria-checked', ocean.showCurrent)
    if (mode() !== 'settings')
      toast(ocean.showCurrent ? '물살 표시 · 청록은 느린 흐름, 금빛은 빠른 흐름' : '물살 표시 끔')
  }
  function showValue(id, value, output = id + 'Val') {
    $(output).textContent = value
    $(id).setAttribute('aria-valuetext', value)
  }
  function settings() {
    const sw = (id, name, value) =>
      `<button role="switch" aria-checked="${value}" class="switch" id="${id}">${name}<b></b></button>`
    const slider = (id, name, value, min, max) => {
      const percent = Math.round(value * 100)
      return `<div class="slider"><label for="${id}">${name}</label>
        <output id="${id}Val" for="${id}" aria-hidden="true">${percent}%</output>
        <input type="range" id="${id}" min="${min}" max="${max}" value="${percent}" step="5" aria-valuetext="${percent}%"></div>`
    }
    openPanel(
      'settings',
      '환경 설정',
      `
    ${populationControls(ocean, icon)}
    ${slider('light', '관찰 조명', ocean.ocean.lightLevel.value, 15, 160)}
    ${ocean.zone.deep ? sw('darkness', '발광 관찰', ocean.dim) : ''}
    ${slider('flow', '해류 세기', ocean.ocean.current.value, 0, 200)}
    ${sw('currents', '물살 흐름선 표시', ocean.showCurrent)}
    <div class="clockNote flowNote"><span></span>빛이 물살을 따라 움직입니다. 빠를수록 금빛에 가까워집니다. <kbd>G</kbd></div>
    <div class="slider"><label for="hour">모의 시각</label>
      <output id="localHour" for="hour" aria-hidden="true">${ocean.habitat.clock}</output>
      <input id="hour" type="range" value="${ocean.habitat.minutes}" min="0" max="1439" step="1" aria-valuetext="${ocean.habitat.clock}"></div>
    <div class="clockNote">1배속에서 4분이 하루입니다. 시각을 직접 바꾸면 자동 전환이 멈춥니다.</div>
    ${sw('cycle', '낮과 밤 자동 전환', ocean.habitat.cycle)}
    ${slider('productivity', '자연 먹이 발생량', ocean.productivity, 0, 200)}
    <p class="clockNote">플랑크톤과 유기물이 새로 모이는 빈도를 바꿉니다. 사냥 잔해와 해저 자원은 별도로 순환합니다.</p>
    ${provisions()}
    ${sw('signals', '상호작용 알림', ocean.signals)}
    ${sw('labels', '생물 이름 표시', ocean.labels)}
    ${sw('dust', '부유물 표시', ocean.particles)}
    ${sw('hunt', '포식 행동', ocean.autoHunt)}
    ${sw('quality', '고해상도 렌더링', ocean.quality > 1)}
    ${sw('adaptive', '재생 중 해상도 자동 조절', ocean.resolution.enabled)}
    <button id="clean" class="secondary">${icon('eye-off')}관찰 화면만 보기 <kbd>H</kbd></button>
    <button id="restart" class="secondary">${icon('rotate-ccw')}현재 장면 다시 시작</button>
    <p class="note">다시 시작하면 현재 해역의 관찰 기록이 초기화됩니다.</p>
    <p class="note">드래그로 회전하고 두 손가락이나 휠로 확대하세요. 생물을 누르면 자세히 볼 수 있습니다. 빈 물을 두 번 누르면 먹이가 떨어집니다. Shift를 누르고 한 번 클릭하면 그곳에 물결을 보냅니다.</p>
    <p class="note keys">[ ] 해역 이동 · / 도감 검색 · Space 재생 · M 해역 지도 · N 먹이망 · W 물결 · Z 섭식 확대 · O 생태 관찰 · P 직접 조종 · V 표본 보기 · F 먹이 · R 시점 초기화 · Esc 닫기</p>`
    )
    connectPopulation(ocean, () => {
      ocean.setZone(ocean.zone.index)
      updateFocus()
      settings()
      toast(ocean.world.count + '마리로 시작했습니다')
    })
    on('viewResidents', visitOffshore)
    $('productivity').oninput = (e) => {
      ocean.world.field.productivity = ocean.productivity = Number(e.target.value) / 100
      showValue('productivity', e.target.value + '%')
    }
    on('currents', toggleCurrent)
    if (ocean.zone.deep) on('darkness', () => $('bio').click())
    connectProvisions(ocean)
    $('hour').oninput = (e) => {
      ocean.hour = Number(e.target.value) / 60
      ocean.dayCycle = ocean.habitat.cycle = false
      ocean.habitat.setHour(ocean.hour)
      $('cycle').setAttribute('aria-checked', 'false')
      showValue('hour', ocean.habitat.clock, 'localHour')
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
      ocean.labels = !ocean.labels
      $('labels').setAttribute('aria-checked', ocean.labels)
    })
    on('adaptive', () => {
      const resolution = ocean.resolution
      resolution.enabled = !resolution.enabled
      ocean.restoreResolution()
      $('adaptive').setAttribute('aria-checked', resolution.enabled)
    })
    on('quality', () => {
      ocean.resolution.reset()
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
        showValue(key, v + '%')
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
    if (mode() !== 'settings') return
    if (ocean.habitat.cycle) {
      showValue('hour', ocean.habitat.clock, 'localHour')
      $('hour').value = ocean.habitat.minutes
    }
    updateMeals(ocean)
    updateCensus(ocean)
  }
  setInterval(stats, 350)
  return { settings, toggleCurrent }
}
