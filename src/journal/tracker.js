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
    this.tracks.clear()
    this.serial = null
  }
  scan(o, rows, now, date = Date.now()) {
    const w = o.world
    if (this.world !== w) {
      this.world = w
      this.reset()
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
        path = { a, first: now, from: w.time, pending: new Map(), fresh: new Map() }
      }
      path.last = now
      tracks.set(key, path)
    }
    const previous = this.serial ?? w.serial
    this.serial = w.serial
    for (const e of w.events) {
      if (e.number <= previous) break
      const path = tracks.get(e.first)
      if (!path || path !== this.tracks.get(e.first) || !recordable(e.type) || e.time < path.from) continue
      if (social.has(e.type) && (!visible.has(e.b) || keyOf(e.b) !== e.second)) continue
      const moment = observation(w, path.a, { event: e, date })
      if (moment) {
        path.pending.set(e.type, moment)
        path.fresh.set(e.type, moment)
      }
    }
    this.tracks = tracks
    const actions = []
    for (const [key, path] of tracks) {
      const { a } = path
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
    const state = ongoing(subject, new Set(rows.map((row) => row.a)))
    const types = new Set()
    if (state) types.add(state)
    if (path)
      for (const [kind, sample] of path.fresh) {
        if (w.time - sample.simulationTime <= 0.36 && (!social.has(kind) || kind === state)) types.add(kind)
      }
    const point = observation(w, subject, { date })
    const moments = [...types].map((behavior) => ({ ...point, behavior })).sort(byPriority)
    return { point, moments }
  }
}
