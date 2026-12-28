import { vec } from '../geometry.js'
import { orientation } from '../ecology/anatomy.js'
import { isMeal } from '../ecology/meal-events.js'
import { clearView } from '../ecology/camera.js'

// A playback owns its clock, the viewed recording and the camera pose to
// restore on exit. Seeking never advances the simulation that made it.
export class Playback {
  constructor(o, event, linked, r) {
    const start = Math.max(r.earliest, event.time - (event.type === 'arrive' ? 0.27 : linked ? 1.44 : 4.8))
    const knot = event.a.strategy === 'knot' && event.type === 'scavenge'
    const end = Math.min(r.latest, event.time + (knot ? 5.24 : 2.45))
    Object.assign(this, {
      recording: r,
      event,
      start,
      end,
      at: start,
      playing: true,
      angle: 0,
      loop: false,
      loopStart: Math.max(start, event.time - 0.81),
      rate: 0.5,
      actor: r.objects[event.a.slot],
      other: event.b ? r.objects[event.b.slot] : null,
      position: o.camera.position.clone(),
      target: o.controls.target.clone(),
      turn: o.turn,
      current: o.ocean.current.value,
      manual: o.manual,
      zoomGoal: o.zoomGoal,
      fitSubject: o.fitSubject,
      macro: o.macro,
    })
    this.closeup = (isMeal(event) || event.type === 'slip') && !knot
    // Pick the visible side of the mouth once at contact. Keep that side
    // when seeking back and forth, even as the animal turns.
    this.nearSide = 1
    if (this.other && this.closeup && event.type === 'capture' && !r.world.experiment) {
      this.nearSide = clearerSide(r, this.actor, this.other, event.time)
      if (this.actor.strategy === 'envelop') {
        // A chimney can force a view down onto the web, hiding the prey.
        // Keep the lower contact azimuth while the octopus turns above it.
        r.read(event.time)
        const a = this.actor
        const at = a.p.clone().lerp(this.other.p, 0.39)
        at.y -= a.length * 0.08
        let lowest = Infinity
        for (const sign of [this.nearSide, -this.nearSide]) {
          const flank = vec(Math.sin(a.yaw) * sign, -0.46, Math.cos(a.yaw) * sign)
          const eye = flank
            .clone()
            .setLength(1.2 * a.length)
            .add(at)
          clearView(r.world.habitat, eye, at)
          if (eye.y < lowest) {
            lowest = eye.y
            this.nearSide = sign
            this.coverView = flank
          }
        }
      }
    }
    if (event.particle && this.closeup && !event.a.low && !event.a.anchored) {
      r.read(event.time)
      const a = this.actor
      const side = vec(0, 0, 1).applyEuler(orientation(a, event.time, a.yaw, a.pitch, a.bank))
      if (side.dot(vec().subVectors(event.p, a.p)) < 0) this.nearSide = -1
    }
    if (this.closeup) this.at = Math.max(start, event.time - 1.43)
    this.reframe = true
  }
  sample(dt) {
    if (this.playing) this.at = Math.min(this.end, this.at + dt * this.rate)
    if (this.at >= this.end && this.loop && this.playing) {
      this.at = this.loopStart
      this.reframe = true
    } else if (this.at >= this.end) this.playing = false
    return this.recording.read(this.at)
  }
  restore(o) {
    o.setMacro(this.macro)
    o.turn = this.turn
    o.manual = this.manual
    o.zoomGoal = this.zoomGoal
    o.fitSubject = this.fitSubject
    o.controls.target.copy(this.target)
    o.camera.position.copy(this.position)
    o.ocean.current.value = this.current
    o.controls.update()
  }
}

// Decide on the approach side once. Sponges and fronds are permeable
// so they don't occur in the collision map. Score their projected
// silhouettes across the approach and the contact without side-switching.
function clearerSide(track, actor, other, time) {
  const { screening } = track.world.habitat
  const lateral = vec(),
    delta = vec(),
    mouth = vec()
  let weight = 0
  for (const offset of [-0.48, -0.22, 0]) {
    track.read(time + offset)
    const pose = orientation(actor, time + offset, actor.yaw, actor.pitch, actor.bank)
    lateral.set(0, 0, 1).applyEuler(pose)
    if (actor.id === 'dunkleo') weight += delta.subVectors(other.p, actor.p).dot(lateral)
    if (!screening.length) continue
    mouth
      .copy(actor.p)
      .addScaledVector(actor.axis, 0.34 * actor.length)
      .lerp(other.p, 0.39)
    for (const item of screening) {
      delta.copy(item).sub(mouth)
      const depth = delta.dot(lateral)
      if (Math.abs(depth) > 0.83 * actor.length || Math.abs(depth) < 0.08) continue
      const distance = delta.addScaledVector(lateral, -depth).length()
      const margin = item.radius + 0.19 * actor.length - distance
      if (margin > 0) weight -= Math.sign(depth) * margin
    }
  }
  return weight < -0.04 ? -1 : 1
}
