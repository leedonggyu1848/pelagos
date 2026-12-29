import { DEFAULT_POPULATION, MIN_POPULATION, MAX_POPULATION } from './range.js'
import { species } from '../data.js'

const $ = (id) => document.getElementById(id)
export function populationControls(ocean) {
  return `<div class="stock">
    <div class="slider"><label for="population">개체 수</label> <span id="stockCounts"></span><output id="populationVal" for="population" aria-hidden="true">목표 ${ocean.population}마리</output></div>
    <input id="population" type="range" aria-describedby="stockCounts" min="${MIN_POPULATION}" max="${MAX_POPULATION}" step="1" value="${ocean.population}">
    <div class="populationChoices" role="group" aria-label="개체 수 빠른 선택">
    ${[MIN_POPULATION, 32, DEFAULT_POPULATION, 76, MAX_POPULATION].map((n) => `<button data-count="${n}" aria-pressed="${n === ocean.population}">${n === DEFAULT_POPULATION ? '기본' : n}</button>`).join('')}
    </div>
    <p id="populationWarning" hidden>다시 시작하면 관찰 기록이 초기화됩니다. 바꾼 목표는 다른 해역에도 적용됩니다.</p>
    <button id="applyPopulation" class="primary" aria-describedby="populationWarning" hidden></button>
    <details id="census"><summary>종별 개체 수</summary><div id="speciesCounts"></div></details>
  </div>`
}
export function connectPopulation(ocean, restart) {
  const slider = $('population')
  const choices = document.querySelectorAll('[data-count]')
  const apply = $('applyPopulation')
  const update = () => {
    const n = Number(slider.value)
    $('populationVal').textContent = '목표 ' + n + '마리'
    slider.setAttribute('aria-valuetext', n + '마리')
    choices.forEach((btn) => btn.setAttribute('aria-pressed', Number(btn.dataset.count) === n))
    apply.disabled = n === ocean.population
    apply.hidden = $('populationWarning').hidden = apply.disabled
    apply.textContent = n + '마리로 다시 시작'
  }
  slider.oninput = update
  choices.forEach(
    (btn) =>
      (btn.onclick = () => {
        slider.value = btn.dataset.count
        update()
      })
  )
  apply.onclick = () => {
    ocean.population = Number(slider.value)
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
