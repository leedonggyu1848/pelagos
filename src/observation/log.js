import { $, setText, eventTime, updateTimes } from './dom.js'
import { thumbnail } from '../resources.js'
import { highlights } from '../ecology/highlights.js'
import { saveObservations } from '../ecology/export.js'
import { cards, linkCards } from './cards.js'
import {
  elapsed,
  descriptors,
  escapeCauses,
  describe,
  shortLine,
  name,
  liveAction,
  eventContext,
} from './captions.js'

function graph(history) {
  const series = history.slice(-61),
    max = Math.max(3, ...series.map((d) => Math.max(d.hunting, d.panic)))
  const line = (field) =>
    series
      .map(
        (s, i) =>
          (i === 0 ? 'M' : 'L') +
          (300 - (series.length - 1 - i) * 5) +
          ',' +
          (49 - (43 * s[field]) / max).toFixed(1)
      )
      .join(' ')
  setText($('graphScale'), '0–' + max + '마리')
  return ['hunting', 'panic']
    .map((field, i) => {
      const points = line(field)
      const start = 300 - (series.length - 1) * 5
      return (
        '<path d="' +
        points +
        ' L300,50 L' +
        start +
        ',50 Z" fill="url(#area' +
        i +
        ')"/><path d="' +
        points +
        '" class="curve' +
        i +
        '" fill="none"/><circle cx="300" cy="' +
        (49 - (43 * series.at(-1)[field]) / max) +
        '" r="2.4" fill="' +
        (i ? '#76efdb' : '#fcaa77') +
        '"/>'
      )
    })
    .join('')
}
function examples(icon, zone) {
  const links = cards(icon, highlights(zone))
  return `<details id="examples">
    <summary>${icon('play')}이 해역의 대표 행동 <b>${links.length}</b>${icon('chevron-right')}</summary>
    <span id="exampleStatus" role="status">기본 환경에서 따로 계산합니다. 지금까지 쌓인 관찰 기록은 유지됩니다.</span>
    ${links.join('')}
  </details>`
}
function panelHtml(icon, world) {
  return `
   <div class="nowHeading"><span id="ecoStatus"></span><span>현재 <b id="living"></b>마리</span></div>
   <div id="activity"><b id="activeName"></b><span id="activeAction"></span></div>
   <button id="autoWatch" class="primary">${icon('focus')}상호작용 자동 추적</button>
   ${examples(icon, world.zone)}
   <details id="statistics">
    <summary>누적 결과와 그래프 <span>경과 <time id="ecoTime"></time></span></summary>
    <div class="liveStats">
     <div><small>먹이 섭취</small><b id="meals"></b>회</div>
     <div><small>포획</small><b id="captures"></b>회</div>
     <div><small>탈출</small><b id="escapes"></b>회</div>
     <div><small>잔해 섭취</small><b id="cleanup"></b>회</div>
   </div>
   ${world.carcass ? '<div class="partner"><span>남은 연조직</span><b id="tissueStock"></b><span>뼛속 영양분</span><b id="boneStock"></b></div><p class="note" id="boneUse"></p>' : ''}
   <div class="chart">
    <div class="chartHead"><span>최근 60초</span><span id="graphScale"></span><span class="hunter">추격 <b id="huntCount"></b></span><span class="safe">회피 <b id="panicCount"></b></span></div>
    <svg viewBox="0 0 302 52" role="img" aria-label="최근 60초간 추격과 회피 중인 개체 수">
      <defs>${['#fcaa77', '#76efdb'].map((c, i) => '<linearGradient id="area' + i + '" x1="0" x2="0" y1="0" y2="1"><stop stop-color="' + c + '" stop-opacity=".3"/><stop offset="1" stop-color="' + c + '" stop-opacity=".015"/></linearGradient>').join('')}</defs>
      <path d="M0 6H300M0 27H300M0 49H300" stroke="#dbffff21" stroke-dasharray="3 4"/>
      <g id="ecoGraph"></g>
    </svg>
   </div>
    <p class="note">해역을 시작한 뒤의 누적 횟수입니다. 먹이 섭취는 잔해를 포함한 먹이 입자 수이며, 포획은 따로 셉니다. 그래프는 추격하거나 피하는 개체 수를 보여 줍니다.</p>
   </details>
   <div class="logTitle">최근 90초 기록<button id="csv" title="선택한 분류의 최근 90초 기록 저장" aria-label="관찰 기록 CSV 저장">${icon('download')}CSV</button></div>
   <div class="logFilters">
     <button data-filter="all">주요 사건</button><button data-filter="hunter">사냥</button>
     <button data-filter="safe">방어</button><button data-filter="forage">섭식</button><button data-filter="life">생활</button>
   </div>
   <div id="logList"></div><button id="earlier" class="secondary" hidden>이전 기록 더 보기</button>
   <p class="note">기록을 누르면 바다가 멈추고 다시 보기가 시작됩니다. CSV에는 목록에서 생략한 연속 행동도 포함됩니다. 주요 사건 탭에서는 모든 분류를 저장합니다.</p>`
}
export function mostActive(world) {
  let best = -Infinity,
    actor,
    other
  for (const a of world.animals) {
    if (a.respawn > 0) continue
    const b = a.hunting || a.lureTarget || a.danger || a.returning || a.rival
    const value = a.hunting
      ? 10
      : a.lureTarget
        ? 9
        : a.flash > 0
          ? 8
          : a.danger
            ? 6
            : a.returning
              ? 5.5
              : a.feeding > 0
                ? 5
                : a.food
                  ? 4
                  : a.hero
                    ? 3
                    : 0
    if (value > best) {
      best = value
      actor = a
      other = b
    }
  }
  return [actor, other]
}

export class EventLog {
  constructor(ocean, ui, play, showExample) {
    this.ocean = ocean
    this.ui = ui
    this.play = play
    this.showExample = showExample
    this.reset()
  }
  reset() {
    this.filter = 'all'
    this.pageSize = 10
    this.lastSecond = -1
  }
  open() {
    this.ui.open('observatory', '생태 관찰', panelHtml(this.ui.icon, this.ocean.world))
    const items = highlights(this.ocean.zone)
    linkCards(items, (item) => this.showExample(item, true))
    $('csv').onclick = () => {
      const { world } = this.ocean
      const rows = world.observations.rows(world.time, descriptors, this.filter)
      if (!rows.length) {
        this.ui.toast('이 분류에는 아직 기록이 없습니다')
        return
      }
      saveObservations(world, rows, descriptors, escapeCauses)
      this.ui.toast('관찰 기록 ' + rows.length + '건을 저장했습니다')
    }
    $('earlier').onclick = () => {
      this.pageSize += 10
      this.renderLog(true)
    }
    $('autoWatch').onclick = () => {
      this.ui.close()
      const [a, b] = mostActive(this.ocean.world)
      this.ocean.watch(a, b, true)
      this.ui.focus()
    }
    document.querySelectorAll('[data-filter]').forEach(
      (btn) =>
        (btn.onclick = () => {
          this.filter = btn.dataset.filter
          this.pageSize = 10
          this.renderLog(true)
        })
    )
    this.lastSecond = -1
    this.renderLog(true)
  }
  records() {
    const o = this.ocean
    return o.world.events.filter(
      (e) =>
        descriptors[e.type] &&
        o.recording.available(e) &&
        (this.filter === 'all' || descriptors[e.type][1] === this.filter)
    )
  }
  renderLog(force = false) {
    const o = this.ocean,
      w = o.world,
      box = $('logList')
    if (!box) return
    const second = Math.floor(w.time)
    if (second !== this.lastSecond || force) {
      $('ecoGraph').innerHTML = graph(w.history)
      updateTimes(box, w.time)
      this.lastSecond = second
    }
    const [actor] = mostActive(w)
    setText($('ecoStatus'), o.running ? '실시간 관찰' : '일시정지')
    setText($('activeName'), actor ? name(actor) : '관찰 대기')
    setText($('activeAction'), actor ? liveAction(actor) : '새 개체를 기다리는 중')
    $('autoWatch').disabled = !actor
    setText($('living'), w.count)
    setText($('meals'), w.eaten)
    setText($('captures'), w.catches)
    setText($('escapes'), w.stats.escapes)
    setText($('cleanup'), w.stats.scavenged)
    if (w.carcass) {
      setText($('tissueStock'), Math.round(w.carcass.tissue * 100) + '%')
      setText($('boneStock'), Math.round(w.carcass.lipids * 100) + '%')
      const { decomposed, absorbed } = w.carcass
      setText(
        $('boneUse'),
        '초기 뼛속 영양분 중 미생물 분해 ' +
          (decomposed * 100).toFixed(1) +
          '% · 뼈먹이벌레 흡수 ' +
          (absorbed * 100).toFixed(1) +
          '%'
      )
    }
    setText($('ecoTime'), elapsed(w.time))
    setText($('huntCount'), w.history.at(-1).hunting)
    setText($('panicCount'), w.history.at(-1).panic)
    if (
      !force &&
      (box.matches(':hover') || box.contains(document.activeElement) || $('panel').scrollTop > 145)
    )
      return
    const selected = []
    for (const e of this.records()) {
      if (this.filter === 'all' && ['strike', 'evade'].includes(e.type)) continue
      // The summary groups bursts of activity. In a category, keep
      // every available stage selectable even when the next strike is close.
      if (
        this.filter === 'all' &&
        selected.some(
          (v) =>
            v.first === e.first &&
            Math.abs(e.time - v.time) < 1.4 &&
            descriptors[v.type][2] >= descriptors[e.type][2]
        )
      )
        continue
      selected.push(e)
      if (selected.length > this.pageSize) break
    }
    $('earlier').hidden = selected.length <= this.pageSize
    if (selected.length > this.pageSize) selected.pop()
    const key = selected.map((e) => e.number).join()
    if (!force && this.logKey === key) return
    this.logKey = key
    document.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.filter === this.filter)
      btn.setAttribute('aria-pressed', btn.dataset.filter === this.filter)
    })
    const existing = new Map([...box.children].map((el) => [Number(el.dataset.event), el]))
    const entries = document.createDocumentFragment()
    if (!selected.length) box.innerHTML = '<div class="noLog">관찰 기록이 쌓이면 여기에 표시됩니다.</div>'
    for (const e of selected) {
      if (existing.has(e.number)) {
        entries.append(existing.get(e.number))
        continue
      }
      const [title, kind] = descriptors[e.type]
      const row = document.createElement('button')
      const reason = eventContext(e, w.events)
      row.className = 'logEntry'
      row.dataset.event = e.number
      row.setAttribute('aria-label', describe(e) + ' 다시 보기' + (reason ? ' · ' + reason : ''))
      row.innerHTML = `<img alt="" src="${thumbnail(e.a.id)}">
        <span><b>${shortLine(e)}</b>
          <small class="${kind}">${title}${eventTime(w.time, e.time)}</small>
          ${reason ? '<small class="outcome">' + reason + '</small>' : ''}
        </span>
        <span class="watchIcon"><svg viewBox="0 0 18 18"><path d="M6 4l8 5-8 5Z" fill="currentColor"/></svg></span>`
      row.onclick = () => this.play(e, true)
      entries.appendChild(row)
    }
    if (selected.length) box.replaceChildren(entries)
  }
}
