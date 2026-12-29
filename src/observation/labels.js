import { clamp } from '../ecology/habitat.js'
import { name } from './captions.js'
import { $, setText } from './dom.js'

const margin = 100
const clearance = 19
const visible = (a) => a && a.respawn <= 0 && a.mesh.visible

// Live observation and playback share the same pair of labels.
export class EncounterLabels {
  constructor(ocean) {
    this.ocean = ocean
    const header = document.querySelector('.replayTop')
    const footer = document.querySelector('.replayControls')
    const sequence = $('huntSequence')
    // Read bounds on layout changes, outside the animation loop.
    const measure = () => {
      this.trackingTop = $('tracking').getBoundingClientRect().top
      this.titleBox = $('title').getBoundingClientRect()
      this.cameraLeft = $('camera').getBoundingClientRect().left
      this.replayTop = header.getBoundingClientRect().bottom
      this.replayBottom = (sequence.hidden ? footer : sequence).getBoundingClientRect().top
    }
    const observer = new ResizeObserver(measure)
    for (const node of [$('tracking'), $('title'), $('camera'), header, footer, sequence])
      observer.observe(node)
    window.addEventListener('resize', measure)
    measure()
  }
  locate(a) {
    if (!visible(a)) return null
    const p = this.ocean.project(a)
    if (p.z >= 1 || p.x < 5 || p.x > innerWidth - 5 || p.y < 10 || p.y > innerHeight - 8) return null
    const cam = this.ocean.camera
    const focal = (0.5 * innerHeight) / Math.tan((cam.fov * Math.PI) / 360)
    const radius = (a.radius * focal) / Math.max(0.1, cam.position.distanceTo(a.mesh.position))
    return { ...p, gap: clamp(1.32 * radius + 36, 48, innerHeight * 0.24) }
  }
  show(actor, other) {
    const first = $('actorPin')
    const second = $('otherPin')
    if (this.ocean.macro) {
      first.hidden = !visible(actor)
      second.hidden = true
      if (!first.hidden) setText(first, name(actor) + ' · ' + actor.mode)
      return
    }
    const a = this.locate(actor)
    const b = this.locate(other)
    // Place the names outside the pair. Hold their order while they swim level.
    if (!a || !b) this.below = false
    else if (actor !== this.actor || other !== this.other || Math.abs(a.y - b.y) > 28) this.below = a.y > b.y
    this.actor = actor
    this.other = other
    const occupied = this.pin(first, actor, a, this.below ? 1 : -1)
    this.pin(second, other, b, this.below ? -1 : 1, occupied)
  }
  pin(node, a, p, side, occupied) {
    const point = p && this.position(p, side, occupied)
    node.hidden = !point
    if (!point) return
    node.style.transform = `translate(${point.x}px,${point.y}px) translate(-50%,-50%)`
    setText(node, name(a) + ' · ' + a.mode)
    return point
  }
  position(p, side, occupied) {
    const replay = this.ocean.replay
    const right = !replay && this.cameraLeft > innerWidth / 2 ? this.cameraLeft : innerWidth
    let x = clamp(p.x, margin, right - margin)
    const top = replay
      ? this.replayTop + clearance
      : x < this.titleBox.right + margin
        ? this.titleBox.bottom + clearance
        : Math.min(112, innerHeight * 0.22)
    const bottom = (replay ? this.replayBottom : this.trackingTop) - clearance
    if (bottom < top) return
    let y = clamp(p.y + side * p.gap, top, bottom)
    // In short landscapes there may only be space to the side.
    if (replay && (y - p.y) * side < 36) {
      const dir = p.x < right / 2 ? 1 : -1
      x = clamp(p.x + dir * (margin + p.gap), margin, right - margin)
      if (Math.abs(x - p.x) < margin) return
    }
    if (occupied && Math.abs(occupied.x - x) < 2 * margin && Math.abs(occupied.y - y) < 34) {
      y = occupied.y + side * 35
      if (y < top || y > bottom) return
    }
    return { x, y }
  }
}
