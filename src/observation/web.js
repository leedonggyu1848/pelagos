import { researchNote } from './evidence.js'
import { species } from '../data.js'
import { thumbnail } from '../resources.js'
import { profiles, resources } from '../ecology/traits.js'
import { relations } from '../ecology/relations.js'
import { recentMeals } from '../ecology/meal-events.js'
import { $, setText } from './dom.js'
import { describe, elapsed } from './captions.js'

function node(id) {
  const spec = species[id]
  return `<button data-node="${id}"><img alt="" src="${thumbnail(id)}">${spec.name}<b data-stock="${id}"></b></button>`
}
function foodNames(id, field) {
  const profile = profiles[id]
  if (profile.strategy === 'root') return ['고래 뼛속 영양분']
  if (profile.symbiosis) return ['공생 세균의 유기물']
  return profile.foods.filter((k) => k !== 'phyto' || field.hasPhyto).map((k) => resources[k].name)
}

// A relationship listed in the scenario is only a possibility. Playback
// links below it come solely from resolved encounters in this live dive.
export class FoodWeb {
  constructor(ocean, ui) {
    this.ocean = ocean
    this.ui = ui
  }
  open(id) {
    const { zone } = this.ocean
    const edges = relations(zone, id)
    const relation = (role, ids) =>
      `<div class="webRow"><h4>${role}</h4><div>${ids.map(node).join('')}</div></div>`
    const top = edges
      .filter(([role]) => role === '천적')
      .map(([role, ids]) => relation(role, ids))
      .join('')
    const lower = edges
      .filter(([role]) => role !== '천적')
      .map(([role, ids]) => relation(role, ids))
      .join('')
    const food = foodNames(id, this.ocean.world.field)
    this.id = id
    this.ui.open(
      'web',
      '먹이망',
      `
      <div class="webPicker"><span>${zone.name}</span><select id="webSpecies" aria-label="먹이 관계를 볼 생물">${zone.list.map((k) => `<option value="${k}" ${id === k ? 'selected' : ''}>${species[k].name}</option>`).join('')}</select></div>
      <div class="foodWeb">
        ${top}
        <button id="webSubject"><img alt="" src="${thumbnail(id)}"><span>${species[id].name}<small data-stock="${id}"></small></span><span>도감 ${this.ui.icon('chevron-right')}</span></button>
        ${lower}
        ${food.length ? `<div class="webRow"><h4>영양원</h4><div>${food.map((n) => `<span>${n}</span>`).join('')}</div></div>` : ''}
      </div>
      <p class="note">이 해역에서 설정한 관계입니다. ${zone.assembly || '서식 깊이와 지역이 다른 종도 함께 볼 수 있습니다.'} 생물 이름을 눌러 관계를 따라가세요.</p>
      ${researchNote(id)}
      <div class="logTitle">이번 관찰의 섭식 기록</div>
      <div id="webRecord"></div>
      <button class="primary" id="webFollow">${this.ui.icon('focus')}이 종 따라가기</button>
    `,
      true
    )
    $('back').setAttribute('aria-label', '해역 지도로 돌아가기')
    $('back').onclick = this.ui.map
    $('webSpecies').onchange = (e) => {
      this.open(e.target.value)
      $('webSpecies').focus({ preventScroll: true })
    }
    for (const button of document.querySelectorAll('[data-node]'))
      button.onclick = () => {
        this.open(button.dataset.node)
        $('webSubject').focus({ preventScroll: true })
      }
    $('webSubject').onclick = () => this.ui.guide(id, zone)
    $('webFollow').onclick = () => {
      const a = this.subject()
      if (!a) return this.update(performance.now(), true)
      this.ocean.track(a, true)
      this.ui.focus()
      this.ui.close()
    }
    this.update(performance.now(), true)
  }
  subject() {
    const active = this.ocean.animals.filter((a) => a.id === this.id && a.respawn <= 0)
    return active.find((a) => a.handling || a.feeding || a.hunting) || active.find((a) => a.food) || active[0]
  }
  update(now, force = false) {
    if (!force && now - this.last < 400) return
    this.last = now
    const { world, recording } = this.ocean
    const counts = new Map()
    for (const a of world.animals) if (a.respawn <= 0) counts.set(a.id, (counts.get(a.id) || 0) + 1)
    for (const label of document.querySelectorAll('[data-stock]')) {
      const n = counts.get(label.dataset.stock) || 0
      setText(label, n ? n + '마리' : '유입 대기')
    }
    $('webFollow').disabled = !counts.has(this.id)
    const box = $('webRecord')
    if (!force && box.matches(':hover,:focus-within')) return
    const records = recentMeals(recording, 4, this.id)
    const key = records.map((e) => e.number).join()
    if (!force && this.key === key) return
    this.key = key
    box.innerHTML = records.length
      ? records
          .map(
            (e, i) =>
              `<button data-web-event="${i}"><span>${describe(e)}</span><time>${elapsed(e.time)}</time>${this.ui.icon('play')}</button>`
          )
          .join('')
      : '<p class="note">이 종과 관련된 섭식이 기록되면 여기에서 다시 볼 수 있습니다.</p>'
    for (const b of box.querySelectorAll('button'))
      b.onclick = () => this.ui.play(records[Number(b.dataset.webEvent)])
    this.ui.paint()
  }
}
