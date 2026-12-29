// A specimen has no moving ground, live prey or flowing water. Evaluate
// a repeatable bout directly from gallery time so pausing never changes a
// pose, including the turn between a power stroke and recovery.
import { cos, sin, PI, tau } from '../geometry.js'
import { smoothstep } from '../ecology/habitat.js'
import { profiles } from '../ecology/traits.js'
import { strides } from '../ecology/gait.js'
import { probeBed } from '../ecology/tentacles.js'
import { flexion, reverseSpan } from '../ecology/propulsion.js'
import { knotProgress } from './knot.js'

const pulse = (t, start, peak, end, rest) => smoothstep(t, start, peak) * (1 - smoothstep(t, end, rest))

function tread(id, geometry, u, t, cycle) {
  const walk = pulse(t, 0, 0.73, 3.25, 4.08)
  if (id === 'scalyfoot' || id === 'wiwaxia') {
    const wave = cycle * 1.47
    u.sole.value.set(sin(wave), cos(wave), sin(wave + 0.41), cos(wave + 0.41)).multiplyScalar(walk)
    return
  }
  const stride = strides[id]
  if (!stride || id === 'bothrio') return
  // Stand on an imaginary belt. During stance all feet travel backwards
  // at the same speed. Each one has its own shorter, raised return arc.
  const { boundingBox: box, userData } = geometry
  const span = box.max.x - box.min.x
  const cadence = Math.min(1.58, profiles[id].cruise / stride)
  for (const [i, foot] of userData.feet.entries()) {
    const phase = (t * cadence + foot.phase / tau + 8) % 1
    const swing = Math.max(0, (phase - 0.61) / 0.39)
    const lift = sin(PI * swing) ** 2
    const x = 0.305 - phase + smoothstep(swing, 0, 1)
    const offsets = u.feet.value
    offsets[i * 3] = span * stride * walk * x
    offsets[i * 3 + 1] = span * 0.036 * walk * lift
    offsets[i * 3 + 2] = Math.sign(foot.tip.z) * span * 0.011 * walk * lift
  }
}

export function locomotion(id, geometry, u, time) {
  const profile = profiles[id]
  const { strategy, anchored, passive, low, cruise } = profile
  const t = time % 6.4
  const beat = anchored ? 1.29 : passive ? 1.83 : low ? 2.12 : 2.3 + 2.28 * cruise
  const cycle = 1.136 + beat * time + 0.52 * sin((tau * time) / 6.4)
  const surge = pulse(t, 0.24, 0.86, 1.83, 2.61)
  const trail = pulse(t, 0.42, 1.04, 2.01, 2.79)
  const brake = pulse(t, 2.09, 2.61, 2.78, 3.41)
  const rest = passive ? 0.37 : 0.19
  const power = passive ? 0.18 : 0.61
  u.time.value = time
  u.cycle.value = cycle
  u.drive.value = anchored ? 0 : 0.13 + 0.54 * trail
  u.stroke.value.set(rest + power * surge, rest + power * trail, brake, 0)
  u.turns.value.set(0.31 * brake, 0.24 * brake, 0.47 * sin(t * 1.34), 0.24 * cos(t * 1.7))
  u.curve.value = anchored || low || passive ? 0 : 0.61 * brake
  u.shine.value = 0.77 + 0.214 * sin(cycle)
  u.bite.value = 0
  if (anchored) {
    u.lean.value.set(0.041 * sin(0.67 * time), 0.022 * cos(0.88 * time))
    if (strategy === 'fan') u.fan.value.set(0.83, 0.56)
    return
  }
  if (passive) return
  if (low) tread(id, geometry, u, t, cycle)
}

export function demonstrate(id, geometry, u, time) {
  locomotion(id, geometry, u, time)
  const profile = profiles[id]
  const { strategy, anchored, passive } = profile
  const t = time % 6.4
  if (anchored) {
    // Start with an open crown, retract quickly and reopen in the flow.
    const close = strategy === 'valve' ? 0.24 : 0.59
    u.bite.value = pulse(t, 2.61, 2.61 + close, 3.77, 5.76)
    return
  }
  if (passive) return
  const skip = strategy === 'skip'
  const reverse = skip ? 0.481 : reverseSpan({ id, profile })
  if (reverse) {
    // Slow down the short flick for inspection. Keep the same envelope
    // as live motion, including the pause between copepod jumps.
    const age = (t - 4.32) / 1.84
    if (age < 0) u.stroke.value.w = (skip ? 0.28 : 0.24) * smoothstep(age, -0.09, 0)
    else if (age < reverse * (skip ? 2 : 1))
      u.stroke.value.w = flexion(skip ? age % reverse : age / reverse, skip)
  }
  const gather = pulse(t, 3.45, 3.91, 4.05, 4.73)
  const open = pulse(t, 2.42, 3.17, 3.3, 3.63)
  if (id === 'hagfish') u.bite.value = knotProgress((time % 9.81) - 2.294)
  else if (id === 'pelican') {
    u.bite.value = 0.049 + 0.947 * pulse(t, 1.52, 2.74, 3.03, 3.87)
    u.inflation.value = 0.16 + 0.824 * pulse(t, 2.01, 3.16, 3.69, 5.52)
  } else if (id === 'barreleye') {
    u.gaze.value = 0.076 + 1.207 * pulse(t, 1.27, 2.67, 3.53, 4.72)
    u.bite.value = -0.31 * open
  } else if (id === 'helicoprion') {
    u.bite.value = -0.329 * pulse(t, 1.39, 2.77, 3.08, 3.38) + 0.87 * pulse(t, 3.38, 3.57, 3.65, 3.98)
  } else if (id === 'anomalocaris') {
    u.bite.value = -0.34 * open + 0.94 * gather
    u.chew.value = pulse(t, 3.91, 4.24, 4.33, 4.69)
  } else if (strategy === 'pincer') {
    const side = Math.floor(time / 6.4) % 2 ? -1 : 1
    u.bite.value = pulse(t, 4, 4.31, 4.95, 5.32)
    u.claw.value.set(side, pulse(t, 4.27, 4.86, 5.12, 5.83))
  } else if (strategy === 'ride') u.bite.value = pulse(t, 4.1, 4.72, 5.36, 6.12)
  else if (strategy === 'stilts') u.bite.value = pulse(t, 0.74, 1.46, 2.78, 3.94)
  else if (strategy === 'suction') u.bite.value = 0.04 + 0.96 * pulse(t, 2.56, 2.86, 3.04, 3.37)
  else if (strategy === 'envelop' || strategy === 'probe') {
    u.bite.value = -0.43 * open + pulse(t, 3.63, 4.56, 4.89, 5.89)
  } else if (profile.foods.includes('film')) {
    u.brace.value = pulse(t, 3.18, 3.84, 5.57, 6.22)
    u.bite.value = u.brace.value * (0.57 + 0.4 * cos((t - 4.27) * 8.3))
  } else if (['pursuit', 'ambush', 'lure', 'crush', 'ink', 'jet'].includes(strategy)) {
    u.bite.value = -0.4 * open + 0.83 * gather
    if (strategy === 'crush') u.brace.value = pulse(t, 2.08, 2.57, 4.58, 5.51)
    if (strategy === 'lure') u.extension.value = 1 - 0.86 * pulse(t, 3.47, 4.26, 4.68, 6.02)
  } else if (strategy !== 'seep' && !skip) {
    u.bite.value = 0.78 * gather
    if (strategy === 'collector') u.brace.value = pulse(t, 2.42, 3.61, 3.83, 4.46)
  }
  if (strategy === 'deposit') probeBed(geometry, u, time)
}
