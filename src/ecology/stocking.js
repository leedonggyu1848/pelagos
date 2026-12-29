import { DEFAULT_POPULATION, MIN_POPULATION, MAX_POPULATION, OFFSHORE_COUNTS } from './range.js'
import { species } from '../data.js'

const $ = (id) => document.getElementById(id)
export function populationControls(ocean, icon) {
  return `<div class="stock">
    <div class="stockRow"><label for="population">기본 개체 수</label><b id="populationVal" aria-hidden="true"></b></div>
    <input id="population" type="range" aria-describedby="stockCounts" min="${MIN_POPULATION}" max="${MAX_POPULATION}" step="1" value="${ocean.population}">
    <div class="populationChoices" role="group" aria-label="개체 수 빠른 선택">
    ${[MIN_POPULATION, 32, DEFAULT_POPULATION, 76, MAX_POPULATION].map((n) => `<button data-count="${n}" aria-pressed="${n === ocean.population}">${n === DEFAULT_POPULATION ? '기본' : n}</button>`).join('')}
    </div>
    <div class="stockRow"><span id="residentLabel">외곽 상주 개체</span><span id="perSite"></span></div>
    <div class="populationChoices" role="group" aria-labelledby="residentLabel" aria-describedby="perSite">
    ${OFFSHORE_COUNTS.map((n) => `<button data-residents="${n}" aria-label="${n ? n + '마리 추가' : '추가 없음'}">${n ? '+' + n : '없음'}</button>`).join('')}
    </div>
    <div class="stockRow"><span id="stockCounts"></span><output id="stockTotal" for="population"></output></div>
    <p id="populationWarning" hidden>다시 시작하면 현재 해역의 관찰 기록이 초기화됩니다. 개체 수 설정은 다른 해역에도 적용됩니다.</p>
    <button id="applyPopulation" class="primary" aria-describedby="populationWarning" hidden></button>
    <button id="viewResidents" class="secondary" title="생물이 가장 많은 외곽 먹이터로 이동" hidden>${icon('scan')}외곽 바로 보기</button>
    <details id="census"><summary>종별 개체 수</summary><div id="speciesCounts"></div></details>
  </div>`
}
export function connectPopulation(ocean, restart) {
  const slider = $('population')
  const choices = document.querySelectorAll('[data-count]')
  const residents = document.querySelectorAll('[data-residents]')
  const apply = $('applyPopulation')
  let extra = ocean.offshore
  const update = () => {
    const n = Number(slider.value)
    const total = n + extra
    $('populationVal').textContent = n + '마리'
    slider.setAttribute('aria-valuetext', n + '마리')
    choices.forEach((btn) => btn.setAttribute('aria-pressed', Number(btn.dataset.count) === n))
    residents.forEach((btn) => btn.setAttribute('aria-pressed', Number(btn.dataset.residents) === extra))
    const sites = ocean.world.sites.length
    $('perSite').textContent = extra
      ? '먹이터마다 ' + extra / sites + '마리'
      : '먹이터 ' + sites + '곳에 분산'
    $('stockTotal').textContent = '목표 총 ' + total + '마리'
    apply.disabled = n === ocean.population && extra === ocean.offshore
    apply.hidden = $('populationWarning').hidden = apply.disabled
    $('viewResidents').hidden = !ocean.offshore || !apply.disabled
    apply.textContent = total + '마리로 다시 시작'
  }
  slider.oninput = update
  choices.forEach(
    (btn) =>
      (btn.onclick = () => {
        slider.value = btn.dataset.count
        update()
      })
  )
  residents.forEach((btn) => {
    btn.onclick = () => {
      extra = Number(btn.dataset.residents)
      update()
    }
  })
  apply.onclick = () => {
    ocean.population = Number(slider.value)
    ocean.offshore = extra
    restart()
  }
  update()
}
export function updateCensus(ocean) {
  const animals = ocean.animals
  $('stockCounts').textContent = '현재 ' + ocean.world.count + '마리'
  if (!$('census').open) return
  const el = $('speciesCounts')
  if (!el.children.length) {
    el.innerHTML = ocean.zone.list.map((id) => `<div><span>${species[id].name}</span><b></b></div>`).join('')
  }
  ocean.zone.list.forEach((id, i) => {
    const group = animals.filter((a) => a.id === id)
    const waiting = group.filter((a) => a.respawn > 0)
    const arrivals = waiting.length
      ? ' · ' + Math.ceil(Math.min(...waiting.map((a) => a.respawn))) + '초 뒤 유입'
      : ''
    el.children[i].lastElementChild.textContent =
      group.length - waiting.length + ' / ' + group.length + arrivals
  })
}
