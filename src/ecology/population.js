import { vec, randomSource, cos, sin } from '../geometry.js'
import { profiles } from './traits.js'

export function population(zone, habitat, seed) {
  const layout = randomSource(712 + zone.index),
    traits = randomSource(seed)
  const animals = []
  function spawn(id, x, y, z, length, yaw, group = 0) {
    const spec = profiles[id],
      slot = animals.length
    const p = vec(x, y, z)
    const radius = length * spec.radius
    if (spec.low) p.y = habitat.height(x, z) + length * spec.clearance + 0.025
    const a = {
      id,
      slot,
      generation: 1,
      hero: !slot,
      length,
      profile: spec,
      strategy: spec.strategy,
      radius,
      low: spec.low,
      shoal: spec.school,
      group,
      neighbors: 0,
      phase: traits() * 6.28,
      variation: 0.9 + 0.2 * traits(),
      spawnYaw: yaw,
      yaw,
      pitch: 0,
      bank: 0,
      yawRate: 0,
      p,
      home: p.clone(),
      goal: p.clone(),
      roam: p.clone(),
      axis: vec(cos(yaw), 0, -sin(yaw)),
      mouth: vec(),
      lastMouth: vec(),
      lastPosition: p.clone(),
      bait: id === 'angler' ? vec() : null,
      grip: 0,
      vel: vec(),
      steer: vec(),
      stream: vec(),
      avoid: vec(),
      alarmDirection: vec(),
      satiety: slot ? 0.35 + 0.43 * traits() : 0.44,
      endurance: 0.92 + 0.08 * traits(),
      mode: spec.low ? '해저 탐색' : spec.school ? '무리 유영' : '유영 중',
      action: 'cruise',
      cooldown: slot ? 5 + traits() * 9 : 7.2,
      roamTime: 0,
      rest: 0,
      alarm: 0,
      panic: 0,
      instinct: traits(),
      distraction: 0,
      warning: 0,
      riskPoint: vec(),
      cautiousUntil: 0,
      returning: null,
      pursuitId: 0,
      flash: 0,
      respawn: 0,
      entering: 0,
      swallow: 0,
      feeding: 0,
      bite: 0,
      yieldTime: 0,
      rival: null,
      cover: null,
      shelterPoint: vec(),
      observed: vec(),
      observedVelocity: vec(),
      unseen: 0,
      hunting: null,
      danger: null,
      food: null,
      attackTime: 0,
      attempt: 0,
      strike: 0,
      strikeDelay: 0,
      flip: 0,
      lure: 0,
      lureTarget: null,
      inspection: 0,
      captures: 0,
      escapes: 0,
      meals: 0,
      misses: 0,
      heartbeat: traits() * 6.28,
    }
    animals.push(a)
    return a
  }
  spawn(
    zone.main,
    0,
    0,
    0,
    zone.deepFloor ? 3.21 : 5.25,
    zone.slug === 'cambrian' ? -0.633 : zone.deepFloor ? -1.14 : -0.38
  )
  if (zone.slug === 'cambrian') {
    spawn('opabinia', -4.25, -0.63, -0.5, 1.91, -0.16)
    spawn('opabinia', 4.31, 1.28, -2.36, 1.68, 3.47)
    spawn('trilobite', -2.72, -2.72, -2.63, 1.65, -0.7)
    spawn('trilobite', 2.88, -2.68, -2.14, 1.31, 3.5)
    spawn('marrella', 3.95, -1.48, 0.35, 1.49, 3.41)
    spawn('marrella', -4.79, 0.54, -3.4, 1.21, -0.37)
    spawn('marrella', -2.68, -1.27, -4.11, 1.02, -0.14)
  } else {
    zone.list.slice(1).forEach((id, i) => {
      const low = profiles[id].low
      if (id === 'crown' || id === 'comb') {
        spawn(id, 4.21, -0.72, -1.84, 1.19, -0.6)
        spawn(id, -4.47, 1.07, -4, 0.81, -1.2)
        return
      }
      if (id === 'vampire') {
        spawn(id, -3.88, -0.74, -0.44, 1.98, -0.58)
        return
      }
      if (zone.deep && id === 'shrimp' && i > 1) {
        spawn(id, 2.63, -1.83, -1.36, 1.2, 3.57)
        spawn(id, -4.6, -0.2, -5.1, 0.8, 0)
        spawn(id, 2.7, 1.2, 0.9, 0.83, 2.73)
        return
      }
      if (zone.deep && id === 'lantern') {
        spawn(id, 4.17, 1.49, -2.88, 1.54, 3.21, 1)
        if (zone.slug === 'twilight') spawn(id, -4.3, -0.94, -1.11, 1.6, -0.54, 2)
        return
      }
      spawn(
        id,
        i % 2 === 0 ? 4.1 : -4.21,
        low ? -2.67 : i === 0 ? 1.27 : -0.88,
        low ? -2.5 : -0.85,
        low ? 1.86 : 2.03,
        i % 2 === 0 ? 3.36 : -0.31
      )
      spawn(
        id,
        i % 2 === 0 ? -3.22 : 3.55,
        low ? -2.71 : i === 0 ? -1.49 : 0.72,
        -3.6,
        1.56,
        i % 2 === 0 ? -0.26 : 3.66
      )
    })
  }
  const shoal = zone.list.find((id) => profiles[id].school) || 'shrimp'
  for (let i = 0; i < (zone.deepFloor ? 10 : 20); i++) {
    const side = i % 2 === 0 ? 1 : -1
    const x = side * (2.9 + layout() * 4.2),
      y = side === 1 ? 0.33 : 1.17
    const layer = zone.deepFloor ? -1.9 : 0
    spawn(
      shoal,
      x,
      layer + y + layout() * 1.55 - 0.8,
      -3.1 - layout() * 5.8,
      0.56 + layout() * 0.6,
      side === 1 ? 3.05 : -0.17,
      side === 1 ? 1 : 2
    )
  }
  if (!zone.deep) {
    spawn(zone.main, -4.2, 2.88, -9, 2.78, -0.124)
    spawn(shoal, 2.47, -1.42, -0.62, 1.1, 3.34, 1)
  } else if (zone.deepFloor) {
    spawn('shrimp', 1.36, -1.31, -0.82, 1.03, 3.47)
  }
  return animals
}
