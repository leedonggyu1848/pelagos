import { coordinate, socialMotion } from './social.js'
import { fatigue, chooseCare, updateCare, careMotion } from './maintenance.js'
import { sin, PI } from '../geometry.js'
import { clamp } from '../ecology/habitat.js'
import { digest, releasePellet } from './digestion.js'

export const bodyControls = ['strain', 'still', 'preen', 'flourish']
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
  if (a.routine?.kind === 'sleep' && !a.respawn)
    w.emit('wake', a, null, { p: a.p, reason: a.panic || a.warning ? 'danger' : 'rested' })
  a.routine = null
}
export function stepRoutines(w, dt) {
  if (!w.isLive && !w.lab) return
  coordinate(w, dt, available, beginRoutine)
  for (const a of w.animals) {
    if (a.respawn > 0) {
      a.routine = null
      continue
    }
    const l = a.life
    fatigue(w, a, dt)
    const ready = digest(w, a)
    const allowed = available(w, a)
    if (a.routine && !a.routine.pair && (!allowed || w.time >= a.routine.start + a.routine.span))
      endRoutine(w, a)
    if (!a.routine && allowed && ready && w.field.hasSpace())
      beginRoutine(w, a, 'egest', 1.75 / l.traits.tempo)
    if (!a.routine && allowed && w.ticks % 3 === 1) chooseCare(w, a, beginRoutine)
    const job = a.routine
    const t = job ? clamp((w.time - job.start) / job.span, 0, 1) : 0
    if (job?.kind === 'egest') {
      a.strain = sin(PI * t) ** 2 * (0.68 - 0.32 * Math.cos(4 * PI * t))
      if (!job.released && t >= 0.48) job.released = releasePellet(w, a)
    } else if (job?.kind !== 'molt') a.strain *= Math.exp(-dt * 12)
    updateCare(w, a, job, t, dt, beginRoutine)
  }
}
export function routineMotion(w, a) {
  return a.routine.pair ? socialMotion(w, a, a.routine) : careMotion(w, a, a.routine)
}
