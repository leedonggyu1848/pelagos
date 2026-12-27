import { highlights, referenceRun, matchingEvent } from './highlights.js'
import { returnToZone } from '../links.js'
import { saveObservations } from './export.js'
import { species } from '../data.js'
import { thumbnail } from '../resources.js'
import { clamp } from './habitat.js'
import { resources, profiles, tactics } from './traits.js'

const $ = (id) => document.getElementById(id)
const setText = (el, text) => {
  if (el && el.textContent !== String(text)) el.textContent = text
}
export function elapsed(time) {
  const secs = Math.max(0, Math.floor(time))
  return String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0')
}
const name = (a) => species[a.id].name
function subject(a) {
  const text = name(a)
  return text + ((text.charCodeAt(text.length - 1) - 0xac00) % 28 ? '이' : '가')
}
const descriptors = {
  capture: ['포획', 'hunter', 6],
  escape: ['탈출', 'safe', 5],
  retract: ['방어 수축', 'safe', 4],
  snare: ['구완 섭식', 'forage', 4],
  wood: ['목질 섭식', 'forage', 4],
  ride: ['동승', 'safe', 4],
  shelter: ['해파리 은신', 'safe', 4],
  ink: ['먹물 분사', 'safe', 5],
  spray: ['발광 물질 분비', 'safe', 5],
  flash: ['경계 발광', 'safe', 5],
  lure: ['빛으로 유인', 'hunter', 5],
  school: ['위험 전파', 'safe', 4],
  rejoin: ['무리 재합류', 'safe', 3],
  chase: ['추적', 'hunter', 4],
  strike: ['돌진', 'hunter', 3],
  compete: ['먹이 경쟁', 'forage', 3],
  scavenge: ['잔해 섭취', 'forage', 4],
  collect: ['유기물 섭취', 'forage', 2],
  filter: ['여과 섭식', 'forage', 3],
  graze: ['플랑크톤 섭취', 'forage', 1],
  jump: ['물살 감지', 'safe', 3],
  evade: ['회피', 'safe', 1],
  arrive: ['새 개체 유입', 'safe', 2],
}
const escapeCauses = {
  ride: '어린 왕게가 바다돼지 아래에 숨어 포식자가 추적을 멈췄습니다.',
  ink: '먹물 구름이 시야를 가려 포식자가 먹잇감을 놓쳤습니다.',
  shelter: '먹잇감이 해파리의 구완 사이로 숨어 포식자가 추격을 멈췄습니다.',
  cover: '바위에 시야가 가려져 포식자가 먹잇감을 놓쳤습니다.',
  tired: '포식자가 지쳐 추격을 멈췄습니다.',
  timeout: '추격이 길어지자 포식자가 사냥을 포기했습니다.',
  distance: '두 개체 사이의 거리가 벌어져 추격이 끝났습니다.',
  miss: '연속 돌진을 피한 먹잇감이 빠져나갔습니다.',
  flash: '경계 발광에 놀란 포식자가 추격을 멈췄습니다.',
  threat: '사냥하던 개체도 위협을 느껴 도망쳤습니다.',
}
const eventExplanations = {
  wood: '가라앉은 나무에서 떨어진 조각을 먹습니다. 해구옆새우는 소화관에서 식물의 섬유질을 분해할 수 있습니다.',
  ride: '어린 왕게가 긴 관족 사이로 들어가 바다돼지의 몸 아래에 매달렸습니다. 이 모형에서 왕게는 동승 중에 포식자의 눈을 피할 수 있습니다.',
  shelter:
    '브로툴라가 대왕유령해파리의 네 구완 사이로 들어갑니다. 이 모형에서는 이곳에 머무는 동안 포식자가 가까이 와야 발견할 수 있습니다.',
  snare: '넓은 구완에 작은 먹이가 닿았습니다. 입 주위를 둘러싼 네 팔은 움직이는 물을 따라 흔들립니다.',
  ink: '위협을 감지해 먹물을 뿜었습니다. 먹물은 주변 물살을 따라 흩어지며 잠시 시야를 가립니다.',
  capture: '입이나 포획 기관이 먹잇감에 닿았습니다. 흩어진 잔해는 다른 생물의 먹이가 됩니다.',
  retract:
    '주변의 움직임을 감지해 노출된 부분을 오므립니다. 자극이 사라지면 서서히 원래 모습으로 돌아갑니다.',
  spray:
    '큰 동물이 다가오자 다리 끝에서 노란 빛을 내는 점액을 분비합니다. 물살에 흩어지면서 빛이 희미해집니다.',
  flash: '큰 동물이 가까워지자 갓의 가장자리를 따라 푸른빛이 번집니다.',
  rejoin: '위험이 멀어지자 흩어졌던 개체가 주변 동료에게 접근해 함께 헤엄칩니다.',
  school: '위험을 먼저 감지한 개체를 따라 이웃이 잠시 뒤 방향을 틉니다.',
  lure: '먹잇감이 빛을 향해 접근하면 아귀가 돌진할 수 있습니다.',
  chase: '포식자가 먹잇감의 다음 위치를 예상해 거리를 좁힙니다.',
  strike: '순간적인 가속으로 거리를 좁힙니다. 공격을 반복하면 지구력이 줄어듭니다.',
  jump: '더듬이 양쪽에서 느껴지는 후류가 다릅니다. 가슴다리로 물을 밀며 자극이 작은 쪽으로 뛰어 피합니다.',
  evade: '포식자의 접근을 감지해 방향을 급히 바꿉니다.',
  compete: '같은 먹이를 먼저 차지한 개체는 먹이를 삼키고 다른 개체는 물러섭니다.',
  scavenge: '가라앉는 먹이 조각을 찾아 섭취합니다.',
  collect: '물속을 떠다니거나 바닥에 쌓인 유기물을 모아 먹습니다.',
  filter: '여과 기관으로 물속에 떠 있는 먹이 입자를 걸러 냅니다.',
  graze: '물살을 따라 흩어지는 플랑크톤을 먹습니다.',
  arrive:
    '새 개체가 관찰 구역에 들어오거나 비어 있는 해저에 정착합니다. 실제보다 짧은 시간에 개체가 보충됩니다.',
}
// Explain the actual mechanism used for this interaction. The event
// sequence and a recorded cause of escape take precedence over the profile.
const strategyNotes = {
  capture: ['upward', 'suction', 'envelop', 'crush', 'gulp', 'row', 'stilts', 'probe'],
  strike: ['row', 'crush', 'stilts'],
  filter: ['chain', 'fan', 'filter', 'valve'],
  collect: ['deposit', 'pincer', 'collector', 'browse'],
  retract: ['root', 'plume', 'fan', 'valve', 'chimney'],
  scavenge: ['knot', 'pincer'],
}
function explanation(e) {
  if (e.reason && escapeCauses[e.reason]) return escapeCauses[e.reason]
  if (strategyNotes[e.type]?.includes(e.a.strategy)) return tactics[e.a.strategy]
  if (e.type === 'scavenge' && e.origin === 'whale')
    return '고래 유해에서 떨어져 나온 먹이 조각을 삼켰습니다. 남은 연조직이 줄면 먹이를 구하기 어려워집니다.'
  return eventExplanations[e.type] || ''
}
function describe(e) {
  const a = name(e.a),
    b = e.b ? name(e.b) : ''
  switch (e.type) {
    case 'capture':
      return a + ' → ' + b + ' 포획'
    case 'escape':
      return a + ' · ' + b + '에게서 탈출'
    case 'retract':
      return a + ' · 방어 수축'
    case 'snare':
      return a + ' · 구완으로 먹이 모으기'
    case 'ride':
      return a + ' · ' + b + ' 아래로 동승'
    case 'shelter':
      return a + ' · 해파리 구완 사이로 진입'
    case 'ink':
      return a + ' · 먹물 분사'
    case 'spray':
      return a + ' · 노란 발광 물질 분비'
    case 'flash':
      return a + ' · 경계 발광'
    case 'rejoin':
      return a + ' · 무리 재합류'
    case 'school':
      return a + ' 무리 · 위험 신호 전파'
    case 'lure':
      return a + ' → ' + b + ' 유인'
    case 'chase':
      return a + ' → ' + b + ' 추적'
    case 'strike':
      return a + ' → ' + b + (e.a.strategy === 'crush' ? ' 깨물기' : ' 돌진')
    case 'jump':
      return a + ' · 물살 감지와 도약'
    case 'evade':
      return a + ' · 포식자 회피'
    case 'compete':
      return a === b ? a + ' 두 개체의 먹이 경쟁' : a + ' · ' + b + ' 먹이 경쟁'
    case 'scavenge':
      return a + (e.origin === 'whale' ? ' · 고래 유해 섭취' : ' · 먹이 잔해 섭취')
    case 'filter':
      return a + ' · 여과 섭식'
    case 'arrive':
      return a + (e.a.anchored ? ' · 새 개체 정착' : ' · 새 개체 유입')
    default:
      return a + ' · ' + resources[e.kind].name + ' 섭취'
  }
}
function shortLine(e) {
  if (!e.b) return name(e.a)
  if (e.type === 'compete') return name(e.a) + (e.a.id === e.b.id ? ' 두 개체' : ' · ' + name(e.b))
  if (e.type === 'school' || e.type === 'rejoin') return name(e.a) + ' 무리'
  if (e.type === 'escape' || e.type === 'evade') return name(e.a) + ' ← ' + name(e.b)
  return name(e.a) + ' → ' + name(e.b)
}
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
  const links = highlights(zone).map(
    ({ id, type, title, hash }) =>
      `<a href="${hash}" data-example="${id}-${type}" class="exampleCard">
      <img loading="lazy" src="${thumbnail(id)}" alt="">
      <span><b>${title}</b><small class="${descriptors[type][1]}">${species[id].name} · ${descriptors[type][0]}</small></span>
      <span class="watchIcon">${icon('play')}</span>
    </a>`
  )
  return `<details id="examples">
    <summary>${icon('play')}이 해역의 대표 행동 <b>${links.length}</b>${icon('chevron-right')}</summary>
    <span id="exampleStatus" role="status">기본 환경에서 따로 계산합니다. 지금까지 쌓인 관찰 기록은 유지됩니다.</span>
    ${links.join('')}
  </details>`
}
function panelHtml(icon, world) {
  return `
   <div class="liveStats">
     <div><small>현재 개체</small><b id="living"></b></div>
     <div><small>포획</small><b id="captures"></b></div>
     <div><small>탈출</small><b id="escapes"></b></div>
     <div><small>잔해 섭취</small><b id="cleanup"></b></div>
   </div>
   ${world.carcass ? '<div class="partner"><span>남은 연조직</span><b id="tissueStock"></b><span>뼛속 영양분</span><b id="boneStock"></b></div>' : ''}
   <div class="chart">
    <div class="chartHead"><span>최근 60초</span><span class="hunter">추격 <b id="huntCount"></b></span><span class="safe">회피 <b id="panicCount"></b></span></div>
    <svg viewBox="0 0 302 52" role="img" aria-label="최근 60초간 추격과 회피 중인 개체 수">
      <defs>${['#fcaa77', '#76efdb'].map((c, i) => '<linearGradient id="area' + i + '" x1="0" x2="0" y1="0" y2="1"><stop stop-color="' + c + '" stop-opacity=".3"/><stop offset="1" stop-color="' + c + '" stop-opacity=".015"/></linearGradient>').join('')}</defs>
      <path d="M0 6H300M0 27H300M0 49H300" stroke="#dbffff21" stroke-dasharray="3 4"/>
      <g id="ecoGraph"></g>
    </svg>
   </div>
   <button id="autoWatch" class="primary">${icon('focus')}상호작용 자동 추적</button>
   ${examples(icon, world.zone)}
   <div class="logTitle">관찰 기록 <time id="ecoTime"></time><button id="csv" title="선택한 분류의 최근 90초 기록 저장" aria-label="관찰 기록 CSV 저장">${icon('download')}CSV</button></div>
   <div class="logFilters">
     <button data-filter="all">전체</button><button data-filter="hunter">사냥</button>
     <button data-filter="safe">방어</button><button data-filter="forage">섭식</button>
   </div>
   <div id="logList"></div><button id="earlier" class="secondary" hidden>이전 기록 더 보기</button>
   <p class="note">최근 90초의 기록을 누르면 시점을 돌려 다시 볼 수 있습니다. 다시 보는 동안 현재 장면은 멈춥니다.</p>
   <p class="note">포획과 탈출은 사냥이 끝난 횟수입니다. 관찰 구역 밖에서 새 개체가 들어올 수 있습니다.</p>`
}
function interaction(a) {
  const b = a.hunting || a.danger || a.enticed || a.lureTarget || a.rival || a.returning
  if (b && b.respawn <= 0) {
    return [
      a.hunting
        ? '추적 대상'
        : a.danger
          ? '위험 요인'
          : a.enticed
            ? '발광 유인'
            : a.rival
              ? '경쟁 상대'
              : a.returning
                ? '합류할 동료'
                : '유인 대상',
      name(b),
    ]
  }
  if (a.strategy === 'gulp') return ['목주머니 팽창', Math.round(a.inflation * 100) + '%']
  if (a.profile.countershade) return ['배의 발광 세기', Math.round(a.radiance * 100) + '%']
  if (a.strategy === 'upward') return ['눈의 회전각', Math.round((180 * a.gaze) / Math.PI) + '°']
  if (a.carrier) return [a.riding ? '은신처' : '접근 중', name(a.carrier)]
  if (a.passenger) return ['함께 이동', name(a.passenger)]
  if (a.host) return [a.hiddenAmongArms ? '은신처' : '동행 생물', name(a.host)]
  if (a.anchored) return ['펼친 정도', Math.round(100 * (1 - a.grip)) + '%']
  if (a.food && !a.food.gone) return ['선택한 먹이', resources[a.food.kind].name]
  return ['섭식 횟수', a.meals + '회']
}
export function bodyPanel(a) {
  return `<div class="partner"><span id="relationKey"></span><b id="relationName"></b></div><div class="gauges">
    <div>${a.profile.symbiosis ? '영양 상태' : '포만감'} <div><i id="fullBar"></i></div><b id="fullVal"></b></div>
    <div>${a.profile.symbiosis ? '교환율' : '지구력'} <div><i id="energyBar"></i></div><b id="energyVal"></b></div>
    </div><p class="strategy">${tactics[profiles[a.id].strategy]}</p>`
}
function updateBody(a) {
  if (!$('fullVal')) return
  const [key, value] = interaction(a)
  setText($('relationKey'), key)
  setText($('relationName'), value)
  const f = Math.round(100 * a.satiety),
    e = Math.round(100 * (a.profile.symbiosis ? a.exchange : a.endurance))
  $('fullBar').style.width = f + '%'
  $('energyBar').style.width = e + '%'
  setText($('fullVal'), f + '%')
  setText($('energyVal'), e + '%')
}
function mostActive(world) {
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

export class Observatory {
  constructor(ocean, ui) {
    this.ocean = ocean
    this.ui = ui
    this.filter = 'all'
    this.pageSize = 10
    this.references = new WeakMap()
    this.latest = null
    this.lastDraw = -1000
    $('observe').onclick = () => (ui.mode() === 'observatory' ? ui.close() : this.open())
    $('happening').onclick = () => {
      if (this.latest) this.play(this.latest, false)
    }
    $('backToLive').onclick = () => this.exit()
    $('paths').onclick = () => {
      ocean.showTrails = !ocean.showTrails
      $('paths').setAttribute('aria-pressed', ocean.showTrails)
    }
    $('replayPlay').onclick = () => this.toggle()
    $('replaySeek').oninput = (e) => {
      const r = ocean.replay
      if (!r) return
      r.playing = false
      r.reframe = true
      r.at = r.start + ((r.end - r.start) * Number(e.target.value)) / 1000
    }
    $('replayRate').onclick = () => {
      const r = ocean.replay
      if (!r) return
      r.rate = r.rate === 0.25 ? 0.5 : r.rate === 0.5 ? 1 : 0.25
      setText($('replayRate'), r.rate + '×')
    }
    ocean.onEvent = (e) => this.event(e)
  }
  event(e) {
    const o = this.ocean,
      meta = descriptors[e.type]
    if (!meta) return
    if (o.director && o.time > o.nextCut && meta[2] >= 3 && !o.manual) {
      o.watch(e.a, e.b, true)
      this.ui.focus()
    }
    this.ui.sound(e)
    if (meta[2] < 3 || e.time < 6.1 || e.type === 'strike' || e.type === 'chase') return
    if (this.latest && e.time - this.latest.time < 5.2 && meta[2] <= descriptors[this.latest.type][2]) return
    this.latest = e
    setText($('eventTitle'), describe(e))
  }
  open() {
    this.ui.open('observatory', '생태 관찰', panelHtml(this.ui.icon, this.ocean.world))
    const items = highlights(this.ocean.zone)
    $('examples')
      .querySelectorAll('[data-example]')
      .forEach((link, i) => {
        link.onclick = (event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          if (!this.ocean.preparing) this.showExample(items[i], true)
        }
      })
    $('csv').onclick = () => {
      const rows = this.records()
      if (!rows.length) {
        this.ui.toast('이 분류에는 아직 기록이 없습니다')
        return
      }
      saveObservations(this.ocean.world, rows, descriptors, escapeCauses)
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
  async showExample(item, back = false) {
    const o = this.ocean
    const live = o.recording
    const list = $('examples')
    const link = list.querySelector('[data-example="' + item.id + '-' + item.type + '"]')
    list.open = true
    const job = {}
    o.preparing = job
    const ready = () =>
      o.preparing === job &&
      o.recording === live &&
      list.isConnected &&
      list.open &&
      !o.replay &&
      this.ui.mode() === 'observatory'
    const status = $('exampleStatus')
    const initial = status.textContent
    link.setAttribute('aria-busy', 'true')
    try {
      let recording = this.references.get(live)
      if (!recording) {
        status.textContent = '기본 환경을 계산하고 있습니다'
        recording = await referenceRun(live, async (fraction) => {
          if (!ready()) return false
          link.style.setProperty('--progress', Math.floor(100 * fraction) + '%')
          await new Promise(requestAnimationFrame)
          return ready()
        })
        if (!recording || !ready()) return
        this.references.set(live, recording)
      }
      await o.loaded
      if (!ready()) return
      const event = matchingEvent(recording, item)
      if (!event) {
        this.ui.toast('이 행동이 발생하지 않아 관찰 기록을 엽니다')
        return
      }
      history.replaceState(history.state, '', item.hash)
      this.play(event, back, false, recording)
    } finally {
      if (o.preparing === job) {
        o.preparing = null
        o.last = performance.now()
        status.textContent = initial
      }
      link.removeAttribute('aria-busy')
      link.style.removeProperty('--progress')
    }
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
      this.lastSecond = second
    }
    setText($('living'), w.count)
    setText($('captures'), w.catches)
    setText($('escapes'), w.stats.escapes)
    setText($('cleanup'), w.stats.scavenged)
    if (w.carcass) {
      setText($('tissueStock'), Math.round(w.carcass.tissue * 100) + '%')
      setText($('boneStock'), Math.round(w.carcass.lipids * 100) + '%')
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
      if (
        selected.some(
          (v) =>
            v.a === e.a && Math.abs(e.time - v.time) < 1.4 && descriptors[v.type][2] >= descriptors[e.type][2]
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
      row.className = 'logEntry'
      row.dataset.event = e.number
      row.setAttribute('aria-label', describe(e) + ' 다시 보기')
      row.innerHTML =
        '<img alt="" src="' +
        thumbnail(e.a.id) +
        '"><span><b>' +
        shortLine(e) +
        '</b><small class="' +
        kind +
        '">' +
        title +
        '<time>' +
        elapsed(e.time) +
        '</time></small></span><span class="watchIcon"><svg viewBox="0 0 18 18"><path d="M6 4l8 5-8 5Z" fill="currentColor"/></svg></span>'
      row.onclick = () => this.play(e, true)
      entries.appendChild(row)
    }
    if (selected.length) box.replaceChildren(entries)
  }
  sequence(e) {
    const recording = this.ocean.replay.recording
    const nav = $('huntSequence')
    nav.replaceChildren()
    this.related = e.pursuit
      ? recording.world.events
          .filter(
            (entry) => entry.pursuit === e.pursuit && descriptors[entry.type] && recording.available(entry)
          )
          .reverse()
      : []
    nav.hidden = this.related.length < 2
    if (nav.hidden) return
    const repeats = {}
    for (const entry of this.related) {
      const btn = document.createElement('button')
      const [title, kind] = descriptors[entry.type]
      const n = (repeats[entry.type] = (repeats[entry.type] || 0) + 1)
      btn.className = kind
      btn.dataset.stage = entry.type
      btn.textContent = title + (n > 1 ? ' ' + n : '')
      btn.title = elapsed(entry.time) + ' · ' + describe(entry)
      btn.setAttribute('aria-label', btn.title)
      btn.setAttribute('aria-current', entry === e ? 'step' : 'false')
      btn.onclick = () => this.play(entry, this.back, true)
      nav.append(btn)
    }
    const current = nav.querySelector('[aria-current=step]')
    if (current) nav.scrollLeft = current.offsetLeft + (current.offsetWidth - nav.clientWidth) / 2
  }
  jump(direction) {
    const pos = this.related.indexOf(this.ocean.replay.event)
    if (pos >= 0 && this.related[pos + direction]) this.play(this.related[pos + direction], this.back, true)
  }
  play(e, back, linked = false, recording = this.ocean.replay?.recording ?? this.ocean.recording) {
    const o = this.ocean
    const rate = o.replay?.rate
    if (linked) o.finishReplay()
    if (!o.beginReplay(e, linked, recording)) {
      this.ui.toast('다시 볼 수 있는 시간이 지났습니다')
      this.renderLog(true)
      return
    }
    this.back = back
    this.isExample = recording !== o.recording
    setText($('replayType'), this.isExample ? '대표 행동' : '다시 보기')
    if (!linked) this.scroll = back ? $('panel').scrollTop : 0
    if (linked) o.replay.rate = rate
    this.ui.close()
    document.body.classList.add('replaying')
    setText($('replayName'), describe(e))
    this.sequence(e)
    const source = this.related.find((x) => x.type === 'capture')
    const reason =
      source && e.type === 'scavenge'
        ? subject(source.a) +
          ' 사냥에 성공한 뒤 ' +
          (e.time - source.time).toFixed(1) +
          '초 만에 ' +
          subject(e.a) +
          ' 잔해를 먹었습니다.'
        : explanation(e)
    setText($('replayReason'), reason)
    setText($('replayStamp'), elapsed(e.time))
    const r = o.replay
    setText($('replayRate'), r.rate + '×')
    setText($('replayTotal'), (r.end - r.start).toFixed(1) + 's')
    $('replayMark').style.left = clamp((100 * (e.time - r.start)) / (r.end - r.start), 0, 100) + '%'
    this.wasPlaying = null
    this.audioCursor = r.at
  }
  toggle() {
    const r = this.ocean.replay
    if (!r) return
    if (r.at >= r.end) {
      r.at = r.start
      r.reframe = true
    }
    r.playing = !r.playing
  }
  exit(navigating = false) {
    if (!this.ocean.replay) return
    this.ocean.finishReplay()
    if (!navigating) returnToZone(this.ocean.zone, 'encounter')
    document.body.classList.remove('replaying')
    this.related = []
    $('huntSequence').hidden = true
    if (this.back && !navigating) {
      this.open()
      if (this.isExample) $('examples').open = true
      $('panel').scrollTop = this.scroll
    }
  }
  updateReplay() {
    const r = this.ocean.replay
    if (r.playing && r.at > this.audioCursor && r.at - this.audioCursor < 0.22) {
      for (const e of r.recording.world.events) {
        if (e.time <= this.audioCursor) break
        if (e.time <= r.at) this.ui.sound(e, r.rate)
      }
    }
    this.audioCursor = r.at
    if (r.playing !== this.wasPlaying) {
      this.wasPlaying = r.playing
      this.ui.setIcon('replayPlay', r.playing ? 'pause' : 'play', r.playing ? '일시정지' : '재생')
    }
    setText($('replayNow'), (r.at - r.start).toFixed(1) + 's')
    $('replaySeek').value = (1000 * (r.at - r.start)) / (r.end - r.start)
  }
  pin(node, a, other) {
    if (!a || a.respawn > 0 || !a.mesh.visible) {
      node.hidden = true
      return
    }
    const p = this.ocean.project(a)
    if (p.z >= 1 || p.x < 5 || p.x > innerWidth - 5 || p.y < 10 || p.y > innerHeight - 8) {
      node.hidden = true
      return
    }
    const cam = this.ocean.camera
    const focal = (0.5 * innerHeight) / Math.tan((cam.fov * Math.PI) / 360)
    const dy = clamp(
      (1.32 * a.radius * focal) / Math.max(0.1, cam.position.distanceTo(a.mesh.position)) + 36,
      48,
      innerHeight * 0.24
    )
    const top = this.ocean.replay ? Math.min(193, innerHeight * 0.31) : Math.min(112, innerHeight * 0.22)
    const bottom =
      innerHeight -
      (this.ocean.replay
        ? $('huntSequence').hidden
          ? 102
          : innerHeight < 500
            ? 134
            : 166
        : innerWidth < 711 && innerHeight > innerWidth
          ? 260
          : innerHeight < 600
            ? 123
            : 196)
    const y = clamp(p.y + (other ? dy : -dy), top, Math.max(top + 20, bottom))
    const x = clamp(p.x, 84, innerWidth - 84)
    node.hidden = false
    node.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)'
    setText(node, name(a) + ' · ' + a.mode)
    if (other && !$('actorPin').hidden && Math.abs(this.pinX - x) < 160 && Math.abs(this.pinY - y) < 34) {
      const dir = this.pinY + 35 < bottom ? 1 : -1
      node.style.transform = 'translate(' + x + 'px,' + (this.pinY + dir * 35) + 'px) translate(-50%,-50%)'
    }
    if (!other) {
      this.pinX = x
      this.pinY = y
    }
  }
  update(now, labels) {
    const o = this.ocean,
      mode = this.ui.mode(),
      w = o.world
    if (this.world !== w) {
      this.world = w
      this.latest = null
      this.lastSecond = -1
      this.filter = 'all'
      this.pageSize = 10
      this.iconDay = null
    }
    const replay = o.replay
    if (replay) this.updateReplay()
    if (o.director && !replay && o.manual && w.time > o.manualUntil) o.manual = false
    if (o.director && !o.manual && !replay && w.time > o.nextCut + 2) {
      const [a, b] = mostActive(w)
      o.watch(a, b, true)
      this.ui.focus()
    }
    const pins =
      (replay || o.director) &&
      labels &&
      !mode &&
      !o.pilot?.active &&
      !$('interface').classList.contains('clean')
    $('encounterTags').hidden = !pins
    if (pins) {
      const a = replay?.actor || o.focus
      this.pin($('actorPin'), a, false)
      this.pin(
        $('otherPin'),
        replay ? replay.other : a.hunting || a.lureTarget || a.danger || a.returning || a.host || o.pair,
        true
      )
    }
    setText($('clockFace'), o.habitat.clock)
    if (now - this.lastDraw < 160) return
    this.lastDraw = now
    const daytime = o.habitat.sun > 0.49
    if (daytime !== this.iconDay) {
      this.iconDay = daytime
      $('clockIcon').innerHTML = this.ui.icon(daytime ? 'sun' : 'moon')
      this.ui.paint()
    }
    if (mode === 'observatory') this.renderLog()
    if (mode === 'detail') updateBody(o.focus)
    const active = !!(
      this.latest &&
      o.signals &&
      !mode &&
      !o.follow &&
      !o.pilot.active &&
      !replay &&
      w.time - this.latest.time < 6 &&
      w.time - this.latest.time > 0.66
    )
    $('happening').hidden = !active
    $('interface').classList.toggle('announcement', active)
    $('interface').classList.toggle('directing', o.director)
  }
}
