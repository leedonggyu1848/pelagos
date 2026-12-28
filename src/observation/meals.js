import { $, eventTime, updateTimes } from './dom.js'
import { thumbnail } from '../resources.js'
import { mealHighlights } from '../ecology/highlights.js'
import { recentMeals } from '../ecology/meal-events.js'
import { name, descriptors, shortLine } from './captions.js'
import { cards, linkCards } from './cards.js'

export class Meals {
  constructor(ocean, ui, play, showExample, lab) {
    this.ocean = ocean
    this.ui = ui
    this.play = play
    this.showExample = showExample
    this.lab = lab
  }
  openMeals() {
    const o = this.ocean
    const { icon } = this.ui
    const items = mealHighlights(o.zone)
    const lab = o.zone.slug === 'cambrian'
    this.ui.open(
      'meals',
      '섭식 확대',
      `
      <div class="mealIntro">${icon('focus')}입과 먹이를 따라가는 근접 카메라</div>
      <button class="primary" id="liveMouth">${o.macro ? '근접 촬영 끝내기' : '지금 ' + name(o.focus) + ' 가까이 보기'}</button>
      <div id="mealHistory" hidden>
        <div class="logTitle">최근 섭식</div>
        <div id="recentMeals"></div>
      </div>
      <div class="logTitle">${o.zone.name} · 추천 장면</div>
      <div id="examples"><span id="exampleStatus">관찰 기록을 유지하며 별도 환경에서 재현합니다.</span>
        ${cards(icon, items).join('')}
      </div>
      ${
        lab
          ? `<button id="crushLab" class="exampleCard"><img src="${thumbnail('trilobite')}" alt="">
      <span><b>삼엽충 껍데기를 부순다면?</b><small>가상 실험 · 아노말로카리스</small></span><span class="watchIcon">${icon('play')}</span></button>
      <button id="slipLab" class="exampleCard"><img src="${thumbnail('anomalocaris')}" alt="">
      <span><b>단단한 껍데기를 놓치는 경우</b><small>비교 실험 · 앞부속지의 한계</small></span><span class="watchIcon">${icon('play')}</span></button>
      <p class="note labNote">두 실험은 같은 조건에서 시작합니다. 일반 해역에서는 아노말로카리스가 삼엽충을 사냥하지 않습니다.</p>`
          : ''
      }`
    )
    $('liveMouth').onclick = () => {
      this.ui.close()
      const closeup = !o.macro
      o.track(o.focus)
      if (closeup) o.setMacro(true)
      this.ui.focus()
    }
    this.refreshMeals(true)
    linkCards(items, (item) => this.showExample(item, 'meals'))
    if (lab) {
      $('crushLab').onclick = () => this.lab('meals', 'crush')
      $('slipLab').onclick = () => this.lab('meals', 'slip')
    }
  }
  refreshMeals(force = false) {
    const o = this.ocean,
      box = $('recentMeals')
    const second = Math.floor(o.time)
    if (!force && second === this.mealTime) return
    this.mealTime = second
    updateTimes(box, o.time)
    if (
      !force &&
      ($('panel').scrollTop > 0 ||
        $('panel').querySelector('.content :is(button,a):is(:hover,:focus)') ||
        o.preparing)
    )
      return
    const recent = recentMeals(o.recording, 5)
    const key = recent.map((e) => e.number).join('-')
    if (!force && this.mealKey === key) return
    this.mealKey = key
    const { icon } = this.ui
    $('mealHistory').hidden = !recent.length
    box.innerHTML = recent
      .map(
        (e, i) =>
          `<button class="logEntry" data-meal="${i}"><img alt="" src="${thumbnail(e.a.id)}"><span><b>${shortLine(e)}</b><small class="forage">${descriptors[e.type][0]}${eventTime(o.time, e.time)}</small></span><span class="watchIcon">${icon('play')}</span></button>`
      )
      .join('')
    box
      .querySelectorAll('[data-meal]')
      .forEach((button, i) => (button.onclick = () => this.play(recent[i], 'meals')))
    this.ui.paint()
  }
}
