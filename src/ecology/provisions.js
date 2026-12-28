import { species } from '../data.js'
import { profiles, resources } from './traits.js'
const $ = (id) => document.getElementById(id)
const labels = { mixed: '혼합', plankton: '플랑크톤', snow: '유기물', remains: '잔해' }
const instructions = {
  mixed: '여러 깊이에서 섭식하는 모습을 한 번에 관찰할 수 있습니다.',
  plankton: '가벼운 플랑크톤은 물살을 따라 흩어집니다.',
  snow: '작은 유기물 입자가 마린 스노처럼 천천히 가라앉습니다.',
  remains: '무거운 먹이 조각은 빠르게 가라앉고 냄새가 하류로 퍼집니다.',
}
export function provisions() {
  return (
    '<div class="foodSelector"><div class="foodTitle">뿌릴 먹이 <span id="offeredCount"></span></div>' +
    '<div class="foodOptions" role="group" aria-label="먹이 종류">' +
    Object.entries(labels)
      .map(([id, text]) => '<button data-food="' + id + '" aria-pressed="false">' + text + '</button>')
      .join('') +
    '</div><div id="foodTip"></div><div id="ateList"></div></div>'
  )
}
export function updateMeals(ocean) {
  const field = ocean.world.field
  if (!$('offeredCount')) return
  const eaten = ocean.world.stats.offered
  $('offeredCount').textContent = field.dropped ? '섭취 ' + eaten + ' / ' + field.dropped : ''
  const recipients = [...field.consumers]
    .sort((a, b) => b[1] - a[1])
    .map(([id, n]) => species[id].name + ' ' + n)
  $('ateList').textContent = recipients.length ? '뿌린 먹이 섭취　' + recipients.join(' · ') : ''
}
export function connectProvisions(ocean) {
  const buttons = [...document.querySelectorAll('[data-food]')]
  function select(kind) {
    ocean.foodType = kind
    const eaters = ocean.zone.list
      .filter((id) => profiles[id].foods.includes(kind))
      .map((id) => species[id].name)
    for (const btn of buttons) btn.setAttribute('aria-pressed', btn.dataset.food === kind)
    $('foodTip').textContent =
      (kind === 'plankton' && ocean.world.field.hasPhyto
        ? '미세조류와 작은 동물플랑크톤을 함께 뿌립니다.'
        : instructions[kind]) + (eaters.length ? ' 먹는 생물은 ' + eaters.join(' · ') + ' 등입니다.' : '')
    $('feed').title = labels[kind] + ' 먹이 주기 · F'
  }
  buttons.forEach((btn) => (btn.onclick = () => select(btn.dataset.food)))
  select(ocean.foodType)
  updateMeals(ocean)
}
export function foodLabel(kind) {
  return kind === 'plankton' ? labels.plankton : resources[kind]?.name || '혼합 먹이'
}
