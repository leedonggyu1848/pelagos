import { Quaternion } from 'three'
import { vec, randomSource, cos, sin } from '../geometry.js'
import { clearanceFloor, trunkOverlap } from './bodies.js'
import { downwelling } from './counterlight.js'
import { makeIntakes } from './salps.js'
import { profiles } from './traits.js'

// Fit the local tangent of a low, wide holdfast. Ignore the edge of
// a cliff beyond the shell when it would imply an extreme inclination.
function fitShell(habitat, a) {
  const d = 0.193 * a.length
  const { x, z } = a.p
  const u = d * cos(a.yaw),
    v = d * sin(a.yaw)
  const slope = (dx, dz) => {
    const incline = Math.atan2(habitat.height(x + dx, z + dz) - habitat.height(x - dx, z - dz), 2 * d)
    return Math.abs(incline) < 0.52 ? incline : 0
  }
  a.pitch = slope(u, -v)
  a.bank = -slope(v, u)
}

export function population(zone, habitat, seed) {
  const layout = randomSource(712 + zone.index),
    traits = randomSource(seed)
  const animals = [],
    school = []
  const alternate = randomSource(12035 + zone.index)
  function spawn(id, x, y, z, length, yaw, group = 0) {
    const spec = profiles[id],
      slot = animals.length
    const p = vec(x, y, z)
    const radius = length * spec.radius
    if (spec.low || spec.anchored)
      p.y = (spec.strategy === 'chimney' ? y : habitat.height(x, z)) + length * spec.clearance + 0.025
    if (spec.strategy === 'root' && habitat.boneSites) {
      const bone = habitat.boneSites.get(x + ',' + z)
      p.y = bone + length * spec.clearance
    }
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
      anchored: spec.anchored,
      hold: 0,
      leanX: 0,
      leanZ: 0,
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
      axis: spec.anchored ? vec(0, 1, 0) : vec(cos(yaw), 0, -sin(yaw)),
      mouth: vec(),
      pincers:
        spec.strategy === 'pincer' ? [-1, 1].map((side) => ({ side, tip: vec(), previous: vec() })) : null,
      lastMouth: vec(),
      lastPosition: p.clone(),
      bell: id === 'phantom' ? p.clone().addScaledVector(vec(cos(yaw), 0, -sin(yaw)), length * 0.349) : null,
      bait: id === 'angler' ? vec() : null,
      sieve: spec.sieve
        ? {
            frame: new Quaternion(),
            previous: new Quaternion(),
            scale: vec(...spec.sieve.map((halfSpan) => 1 / (length * halfSpan))),
          }
        : null,
      exchange: 0,
      grip: 0,
      inflation: 0,
      gaze: 0,
      radiance: spec.countershade ? downwelling(habitat, p) : 0,
      vel: vec(),
      steer: vec(),
      stream: vec(),
      avoid: vec(),
      alarmDirection: vec(),
      satiety: slot ? 0.35 + 0.43 * traits() : 0.44,
      endurance: 0.92 + 0.08 * traits(),
      mode: spec.anchored ? '물살 감지' : spec.low ? '해저 탐색' : spec.school ? '무리 유영' : '유영 중',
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
    if (a.strategy === 'stilts') a.supportBed = habitat
    if (a.strategy === 'chain') a.sieve.ports = makeIntakes(a.sieve.scale, length)
    if (a.strategy === 'valve') fitShell(habitat, a)
    if (!a.low && !a.anchored) {
      p.y = Math.max(p.y, clearanceFloor(habitat, a))
      for (const dst of [a.home, a.goal, a.roam, a.lastPosition]) dst.copy(p)
    }
    animals.push(a)
    return a
  }
  for (const row of zone.layout) {
    if (!row.count) {
      spawn(row.id, row.x, row.y, row.z, row.length, row.yaw, row.group)
      continue
    }
    for (let i = 0; i < row.count; i++) {
      const side = i % 2 === 0 ? 1 : -1
      const x = side * (2.9 + layout() * 4.2)
      const y = side === 1 ? 0.33 : 1.17
      const member = spawn(
        row.id,
        x,
        row.layer + y + layout() * 1.55 - 0.8,
        -3.1 - layout() * 5.8,
        row.smallest + layout() * row.spread,
        side === 1 ? 3.05 : -0.17,
        side === 1 ? 1 : 2
      )
      school.push({ member, row, side, y })
    }
  }
  // Resample only the overlapping member. A separate random stream keeps
  // the positions and traits of all its schoolmates stable.
  const normal = vec()
  for (const { member: a, row, side, y } of school) {
    for (let pass = 0; pass < 32; pass++) {
      if (
        a.p.y >= clearanceFloor(habitat, a) &&
        !animals.some((b) => b !== a && trunkOverlap(a, b, normal) > 0)
      )
        break
      a.p.set(
        side * (2.9 + alternate() * 4.2),
        row.layer + y + alternate() * 1.55 - 0.8,
        -3.1 - alternate() * 5.8
      )
    }
    for (const p of [a.home, a.goal, a.roam, a.lastPosition]) p.copy(a.p)
  }
  return animals
}
