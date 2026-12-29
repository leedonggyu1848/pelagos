import { $, setText } from './dom.js'
import { referenceRun, matchingEvent } from '../ecology/highlights.js'
import { shellExperiment } from '../ecology/experiment.js'
import { describe, descriptors, eventContext } from './captions.js'
import { updateBody } from './vitals.js'
import { EventLog, mostActive } from './log.js'
import { Meals } from './meals.js'
import { Player } from './player.js'
import { EncounterLabels } from './labels.js'

export class Observatory {
  constructor(ocean, ui) {
    this.ocean = ocean
    this.ui = ui
    this.references = new WeakMap()
    this.latest = null
    this.lastDraw = -1000
    this.labels = new EncounterLabels(ocean)
    this.player = new Player(
      ocean,
      ui,
      (back) =>
        back === 'web' ? ui.returnWeb() : back === 'meals' ? this.meals.openMeals() : this.log.open(),
      () => this.log.renderLog(true)
    )
    const play = this.player.play.bind(this.player),
      show = this.showExample.bind(this)
    this.meals = new Meals(ocean, ui, play, show, this.lab.bind(this))
    this.log = new EventLog(ocean, ui, play, show)
    $('observe').onclick = () => (ui.mode() === 'observatory' ? ui.close() : this.log.open())
    $('happening').onclick = () => {
      if (this.latest) play(this.latest, false)
    }
    $('mealWatch').onclick = () => (ui.mode() === 'meals' ? ui.close() : this.meals.openMeals())
    ocean.onEvent = (e) => this.event(e)
  }
  lab(back = false, result = 'crush') {
    const track = shellExperiment(this.ocean.recording, result)
    const type = result === 'slip' ? 'slip' : 'capture'
    const e = track?.world.events.find((e) => e.type === type && e.b.id === 'trilobite')
    if (!e) return this.ui.toast('접촉이 일어나지 않았습니다')
    history.replaceState(history.state, '', '#zone=cambrian&encounter=anomalocaris&event=' + result)
    this.player.play(e, back, false, track)
  }
  event(e) {
    const o = this.ocean,
      meta = descriptors[e.type]
    if (e.type === 'fracture') return this.ui.sound(e)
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
    setText($('eventCause'), eventContext(e, o.world.events) || '')
  }
  async showExample(item, back = false) {
    if (this.ocean.preparing) return
    const o = this.ocean
    const live = o.recording
    const list = $('examples')
    const link = list.querySelector('[data-example="' + item.id + '-' + item.type + '"]') || list
    if (list.tagName === 'DETAILS') list.open = true
    const job = {}
    o.preparing = job
    const ready = () =>
      o.preparing === job &&
      o.recording === live &&
      list.isConnected &&
      (list.tagName !== 'DETAILS' || list.open) &&
      !this.ui.studying() &&
      !o.replay &&
      (this.ui.mode() === 'observatory' || this.ui.mode() === 'meals')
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
      this.player.play(event, back, false, recording)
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
  update(now, labels) {
    const o = this.ocean,
      mode = this.ui.mode(),
      w = o.world
    if (this.world !== w) {
      this.world = w
      this.latest = null
      this.log.reset()
      this.iconDay = null
    }
    const replay = o.replay
    if (replay) this.player.updateReplay()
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
      const other = replay
        ? replay.other
        : a.hunting || a.lureTarget || a.danger || a.returning || a.host || o.pair
      this.labels.show(a, other)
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
    if (mode === 'observatory') this.log.renderLog()
    if (mode === 'meals') this.meals.refreshMeals()
    if (mode === 'detail') updateBody(o.focus, o.running)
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
