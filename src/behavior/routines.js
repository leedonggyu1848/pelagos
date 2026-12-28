import { sin, PI } from '../geometry.js'
import { clamp } from '../ecology/habitat.js'
import { digest, releasePellet } from './digestion.js'

export const bodyControls = ['strain']
export function available(w, a) {
  return (
    a.respawn <= 0 &&
    !a.anchored &&
    a !== w.player &&
    !a.entering &&
    !a.riding &&
    !a.carrier &&
    !a.hunting &&
    !a.danger &&
    !a.panic &&
    !a.warning &&
    !a.display &&
    !a.release &&
    !a.feeding &&
    !a.handling &&
    !a.yieldTime &&
    !a.enticed &&
    !a.lureTarget &&
    !a.returning
  )
}
export function beginRoutine(w, a, kind, span, details) {
  a.food = a.odor = a.cue = null
  a.routine = { kind, start: w.time, span, ...details }
  return a.routine
}
export function endRoutine(w, a) {
  a.routine = null
}
export function stepRoutines(w, dt) {
  if (!w.isLive && !w.lab) return
  for (const a of w.animals) {
    if (a.respawn > 0) {
      a.routine = null
      continue
    }
    const l = a.life
    const ready = digest(w, a)
    const allowed = available(w, a)
    if (a.routine && (!allowed || w.time >= a.routine.start + a.routine.span)) endRoutine(w, a)
    if (!a.routine && allowed && ready && w.field.hasSpace())
      beginRoutine(w, a, 'egest', 1.75 / l.traits.tempo)
    const job = a.routine
    const t = job ? clamp((w.time - job.start) / job.span, 0, 1) : 0
    if (job?.kind === 'egest') {
      a.strain = sin(PI * t) ** 2 * (0.68 - 0.32 * Math.cos(4 * PI * t))
      if (!job.released && t >= 0.48) job.released = releasePellet(w, a)
    } else a.strain *= Math.exp(-dt * 12)
  }
}
export function routineMotion(w, a) {
  a.goal.copy(a.p).add(a.axis)
  a.action = 'rest'
  a.mode = '배설 중'
  return a.profile.cruise * (a.low ? 0.055 : 0.28)
}
