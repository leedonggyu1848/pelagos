import { keyOf, observation } from '../behavior/events.js'
import { liveView } from './sight.js'
import { priority, ongoing, recordable, social } from './notes.js'

const dwell = 500,
  continuity = 540,
  returnAfter = 15000
const byPriority = (a, b) => priority(b.behavior) - priority(a.behavior)

// Sample at display time. An event between two consecutive sightings may
// be recorded, but looking up an old event after moving the camera cannot
// turn it into a witnessed action. Sustained poses can be seen midway.
export class FieldObserver {
  constructor() {
    this.recent = new Map()
    this.tracks = new Map()
  }
  reset() {
    if (this.world?.onActivity === this.receive) this.world.onActivity = null
    this.tracks.clear()
  }
  receive = (event) => {
    const path = this.tracks.get(event.first)
    if (path && recordable(event.type)) path.signals.set(event.type, event)
  }
  // Only the previous view can receive a signal. Require the same
  // generation in this view as well before crediting the observation.
  collect(w, path, visible, date) {
    for (const e of path.signals.values()) {
      if (social.has(e.type) && (!visible.has(e.b) || keyOf(e.b) !== e.second)) continue
      const moment = observation(w, path.a, { event: e, date })
      if (moment) {
        path.pending.set(e.type, moment)
        path.fresh.set(e.type, moment)
      }
    }
    path.signals.clear()
  }
  scan(o, rows, now, date = Date.now()) {
    const w = o.world
    if (this.world !== w) {
      this.reset()
      this.world = w
      this.recent.clear()
    }
    if (!liveView(o)) {
      this.reset()
      return []
    }
    const visible = new Set(rows.map((row) => row.a))
    const tracks = new Map()
    for (const { a, key } of rows) {
      if (key !== keyOf(a)) continue
      let path = this.tracks.get(key)
      if (!path || now - path.last > continuity) {
        path = { a, first: now, signals: new Map(), pending: new Map(), fresh: new Map() }
      }
      path.last = now
      tracks.set(key, path)
    }
    this.tracks = tracks
    w.onActivity = tracks.size ? this.receive : null
    const actions = []
    for (const [key, path] of tracks) {
      const { a } = path
      this.collect(w, path, visible, date)
      const state = ongoing(a, visible)
      if (state !== path.state) {
        if (state && !path.pending.has(state))
          path.pending.set(state, observation(w, a, { behavior: state, date }))
        path.state = state
      }
      if (now - path.first < dwell) continue
      const encounter = now - (this.recent.get(a.id) ?? -Infinity) > returnAfter
      this.recent.set(a.id, now)
      if (!encounter && !path.pending.size) continue
      const moments = [...path.pending.values()].sort(byPriority)
      path.pending.clear()
      const point = observation(w, a, { date })
      actions.push({ type: 'see', point, moments, encounter, key })
    }
    return actions
  }
  shutter(o, rows, subject, date = Date.now()) {
    if (!liveView(o) || !rows.some((row) => row.a === subject && row.key === keyOf(subject))) return null
    const w = o.world
    const path = this.world === w && this.tracks.get(keyOf(subject))
    const visible = new Set(rows.map((row) => row.a))
    const state = ongoing(subject, visible)
    const point = observation(w, subject, { date })
    const moments = new Map()
    if (state) moments.set(state, { ...point, behavior: state })
    if (path) {
      // The shutter can fall between two visibility samples.
      this.collect(w, path, visible, date)
      for (const [kind, sample] of path.fresh) {
        if (w.time - sample.simulationTime > 0.36 || (social.has(kind) && kind !== state)) continue
        const { target, origin, reason, detail } = sample
        moments.set(kind, { ...point, behavior: kind, target, origin, reason, detail })
      }
    }
    return { point, moments: [...moments.values()].sort(byPriority) }
  }
}
