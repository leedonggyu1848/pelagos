import { $, setText } from './dom.js'
import { returnToZone } from '../links.js'
import { clamp } from '../ecology/habitat.js'
import { isMeal } from '../ecology/meal-events.js'
import { elapsed, name, outcome, descriptors, explanation, describe } from './captions.js'

const views = ['자동 구도', '옆면', '입 앞', '반대편']
export class Player {
  constructor(ocean, ui, returnTo, refresh) {
    this.ocean = ocean
    this.ui = ui
    this.returnTo = returnTo
    this.refresh = refresh
    // Read the HUD bounds on layout changes, outside the animation loop.
    const measure = () => {
      this.trackingTop = $('tracking').getBoundingClientRect().top
      this.titleBox = $('title').getBoundingClientRect()
      this.cameraLeft = $('camera').getBoundingClientRect().left
    }
    const observer = new ResizeObserver(measure)
    for (const id of ['tracking', 'title', 'camera']) observer.observe($(id))
    window.addEventListener('resize', measure)
    measure()
    $('backToLive').onclick = () => this.exit()
    $('macro').onclick = () => {
      if (!ocean.replay) return
      ocean.setMacro(!ocean.macro)
      this.cameraTools()
    }
    $('mealAngle').onclick = () => {
      const r = ocean.replay
      if (!r) return
      r.angle = (r.angle + 1) % views.length
      ocean.setMacro(true)
      this.cameraTools()
    }
    $('loopMeal').onclick = () => {
      const r = ocean.replay
      if (!r) return
      r.loop = !r.loop
      if (r.loop) {
        if (r.at < r.loopStart || r.at >= r.end - 0.05) r.at = r.loopStart
        r.playing = true
        r.reframe = true
        this.audioCursor = r.at
      }
      this.cameraTools()
    }
    $('repeatMeal').onclick = () => {
      const r = ocean.replay
      if (!r) return
      r.at = r.loopStart
      r.playing = true
      ocean.setMacro(true)
      this.audioCursor = r.at
      this.cameraTools()
    }
    $('paths').onclick = () => {
      if (ocean.macro) {
        ocean.replay.macroTrails = !ocean.replay.macroTrails
        ocean.still.clear()
      } else ocean.showTrails = !ocean.showTrails
      this.cameraTools()
    }
    $('replayPlay').onclick = () => this.toggle()
    $('replaySeek').oninput = (e) => {
      const r = ocean.replay
      if (!r) return
      this.seek(r.start + ((r.end - r.start) * Number(e.target.value)) / 1000)
    }
    $('replayRate').onclick = () => {
      const r = ocean.replay
      if (!r) return
      r.rate = r.rate === 0.25 ? 0.5 : r.rate === 0.5 ? 1 : 0.25
      setText($('replayRate'), r.rate + '×')
    }
  }
  cameraTools() {
    const o = this.ocean
    const r = o.replay
    $('macro').setAttribute('aria-pressed', o.macro)
    $('paths').setAttribute('aria-pressed', o.macro ? !!r.macroTrails : o.showTrails)
    $('macro').hidden = $('repeatMeal').hidden =
      !isMeal(r.event) && !['strike', 'slip'].includes(r.event.type)
    $('loopMeal').hidden = $('repeatMeal').hidden
    $('loopMeal').setAttribute('aria-pressed', r.loop)
    $('mealAngle').hidden = !o.macro
    setText($('mealAngle').querySelector('span'), views[r.angle])
    $('mealAngle').setAttribute('aria-label', '근접 구도 바꾸기 · 현재 ' + views[r.angle])
    $('paths').setAttribute('aria-label', '이동 경로')
    document.body.classList.toggle('macroReplay', o.macro)
  }
  seek(time) {
    const r = this.ocean.replay
    r.playing = false
    r.reframe = true
    r.at = clamp(time, r.start, r.end)
    this.audioCursor = r.at
  }
  step(direction) {
    this.seek(this.ocean.replay.at + direction / 30)
  }
  markBites(r) {
    const marks = $('biteMarks')
    marks.replaceChildren()
    if (!r.event.pursuit) return
    for (const e of r.recording.world.events) {
      if (e.type !== 'fracture' || e.pursuit !== r.event.pursuit || e.time < r.start || e.time > r.end)
        continue
      const mark = document.createElement('i')
      mark.style.left = (100 * (e.time - r.start)) / (r.end - r.start) + '%'
      marks.append(mark)
    }
  }
  sequence(e) {
    const recording = this.ocean.replay.recording
    const nav = $('huntSequence')
    nav.replaceChildren()
    this.stage = -1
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
      btn.setAttribute('aria-pressed', entry === e)
      btn.onclick = () => this.play(entry, this.back, true)
      nav.append(btn)
    }
    const selected = nav.querySelector('[aria-pressed=true]')
    nav.scrollLeft = selected.offsetLeft + (selected.offsetWidth - nav.clientWidth) / 2
    this.updateStage(this.ocean.replay.at)
  }
  updateStage(at) {
    const nav = $('huntSequence')
    if (nav.hidden) return
    const next = this.related.findLastIndex((e) => e.time <= at)
    if (this.stage === next) return
    nav.children[this.stage]?.removeAttribute('aria-current')
    this.stage = next
    const current = nav.children[next]
    if (!current) return
    current.setAttribute('aria-current', 'step')
    if (
      current.offsetLeft < nav.scrollLeft ||
      current.offsetLeft + current.offsetWidth > nav.scrollLeft + nav.clientWidth
    )
      nav.scrollLeft = current.offsetLeft + (current.offsetWidth - nav.clientWidth) / 2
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
      this.refresh()
      return
    }
    this.back = back
    this.isExample = recording !== o.recording
    this.cameraTools()
    setText(
      $('replayType'),
      recording.world.experiment ? '가상 실험' : this.isExample ? '대표 행동' : '다시 보기'
    )
    if (!linked) {
      this.scroll = back ? $('panel').scrollTop : 0
      this.statsOpen = $('statistics')?.open
      this.examplesOpen = $('examples')?.open
    }
    if (linked) o.replay.rate = rate
    this.ui.close()
    document.body.classList.add('replaying')
    setText(
      $('replayName'),
      recording.world.experiment && e.type === 'capture' ? '아노말로카리스 · 삼엽충 파쇄 가정' : describe(e)
    )
    this.sequence(e)
    setText($('replayReason'), outcome(e, this.related) || explanation(e))
    setText($('replayStamp'), '사건 ' + elapsed(e.time))
    const r = o.replay
    setText($('replayRate'), r.rate + '×')
    setText($('replayTotal'), (r.end - r.start).toFixed(1) + 's')
    $('replayMark').style.left = clamp((100 * (e.time - r.start)) / (r.end - r.start), 0, 100) + '%'
    this.markBites(r)
    $('replayHelp').open = false
    $('biteLegend').hidden = !$('biteMarks').childElementCount
    $('stageLegend').hidden = $('huntSequence').hidden
    $('mealLegend').hidden = $('repeatMeal').hidden
    $('mealKeys').hidden = $('repeatMeal').hidden
    this.wasPlaying = null
    this.audioCursor = r.at
  }
  toggle() {
    const r = this.ocean.replay
    if (!r) return
    if (r.at >= r.end) {
      r.at = r.loop ? r.loopStart : r.start
      r.reframe = true
    }
    r.playing = !r.playing
  }
  exit(navigating = false) {
    if (!this.ocean.replay) return
    if ($('replayBar').contains(document.activeElement)) document.activeElement.blur()
    this.ocean.finishReplay()
    if (!navigating) returnToZone(this.ocean.zone, 'encounter')
    document.body.classList.remove('replaying', 'macroReplay', 'cleanReplay')
    this.related = []
    $('huntSequence').hidden = true
    if (this.back && !navigating) {
      this.returnTo(this.back)
      if ($('examples')?.tagName === 'DETAILS') $('examples').open = this.isExample || this.examplesOpen
      if ($('statistics')) $('statistics').open = this.statsOpen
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
    this.updateStage(r.at)
    const now = (r.at - r.start).toFixed(1)
    setText($('replayNow'), now + 's')
    $('replaySeek').setAttribute('aria-valuetext', now + '초 / ' + (r.end - r.start).toFixed(1) + '초')
    $('replaySeek').value = (1000 * (r.at - r.start)) / (r.end - r.start)
  }
  pin(node, a, other) {
    if (!a || a.respawn > 0 || !a.mesh.visible) {
      node.hidden = true
      return
    }
    if (this.ocean.macro) {
      node.hidden = other
      if (!other) setText(node, name(a) + ' · ' + a.mode)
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
    const replay = this.ocean.replay
    const right = !replay && this.cameraLeft > innerWidth / 2 ? this.cameraLeft : innerWidth
    const margin = replay ? 84 : 100
    const x = clamp(p.x, margin, right - margin)
    const top = replay
      ? Math.min(193, innerHeight * 0.31)
      : x < this.titleBox.right + margin
        ? this.titleBox.bottom + 18
        : Math.min(112, innerHeight * 0.22)
    const bottom = replay
      ? innerHeight - ($('huntSequence').hidden ? 102 : innerHeight < 500 ? 134 : 166)
      : this.trackingTop - 20
    // Keep the live controls legible even when only the tracking bar fits.
    if (!replay && bottom < top) {
      node.hidden = true
      return
    }
    const y = clamp(p.y + (other ? dy : -dy), top, replay ? Math.max(top + 20, bottom) : bottom)
    node.hidden = false
    node.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)'
    setText(node, name(a) + ' · ' + a.mode)
    if (
      other &&
      !$('actorPin').hidden &&
      Math.abs(this.pinX - x) < (replay ? 160 : 200) &&
      Math.abs(this.pinY - y) < 34
    ) {
      const moved = this.pinY + 35 < bottom ? this.pinY + 35 : this.pinY - 35
      if (!replay && (moved < top || moved > bottom)) node.hidden = true
      else node.style.transform = 'translate(' + x + 'px,' + moved + 'px) translate(-50%,-50%)'
    }
    if (!other) {
      this.pinX = x
      this.pinY = y
    }
  }
}
