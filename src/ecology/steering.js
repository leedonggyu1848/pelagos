import { followRoute, INSHORE_START } from './migration.js'
import { routineMotion } from '../behavior/routines.js'
import { approachSpeed } from '../feeding/pursuit.js'
import { intent } from '../behavior/controller.js'
import { followOdor } from './odor.js'
import { INNER_LIMIT, LIMIT } from './range.js'
import { searchPatch, aimMeal } from './foraging.js'
import { vec, sin, cos } from '../geometry.js'
import { clamp, lerp, smoothstep } from './habitat.js'
import { clearanceFloor } from './bodies.js'
import { companionMotion, approachCarrier } from './companions.js'
import { perch } from './stilts.js'
import { grazeSeep } from './symbiosis.js'
import { jetThrust } from './salps.js'
import { regroupSpeed, formationPace } from './reunion.js'
import { direction } from './encounters.js'
import { intercept } from '../feeding/approach.js'
import { mouthPosition } from './anatomy.js'

const scratch = vec(),
  steer = vec(),
  center = vec(),
  alignment = vec(),
  separation = vec()
export function angleDiff(a, b) {
  return Math.atan2(sin(a - b), cos(a - b))
}

function wander(w, a) {
  const t = w.time,
    profile = a.profile,
    hero = a.hero
  if (a.roamTime <= 0 || a.roam.distanceToSquared(a.p) < 0.19) {
    const r = w.rng
    const bearing = a.yaw + (r() - 0.5) * 2.41
    const step = hero ? 1.2 + 2.41 * r() : a.low ? 0.57 + 1.6 * r() : 1.44 + 2.3 * r()
    const x = a.p.x + cos(bearing) * step
    const z = a.p.z - sin(bearing) * step
    const xa = hero ? 2.05 : 6.1
    const za = hero ? 1.67 : 4.41
    const bias = hero ? 0.34 : 0.24
    const goalY = a.low
      ? a.p.y
      : profile.layer + sin(t * 0.34 + a.phase) * 0.39 + (r() - 0.5) * (hero ? 0.64 : 1.32)
    a.roam.set(
      clamp(lerp(x, 0, bias), -xa, xa),
      goalY,
      clamp(lerp(z, hero ? -0.43 : -2.48, bias), -za - (hero ? 0 : 3.5), hero ? 0.71 : 1.18)
    )
    if (w.isLive) {
      const route = a.route?.active ? a.route : null
      const home = route || a.station || a.site || { x: 0, z: -1.75 }
      const weight = a.station ? 0.42 : a.site ? 0.27 : 0.12
      const width = w.habitat.trench ? 4.78 : LIMIT - 1.8
      a.roam.x = clamp(lerp(x, home.x, weight), -width, width)
      a.roam.z = clamp(lerp(z, home.z, weight), 1.8 - LIMIT, LIMIT - 1.8)
      if (a.roam.distanceToSquared(a.p) < 0.39) {
        const center = route || a.station
        a.roam.x = lerp(a.p.x, center?.x ?? 0, 0.37)
        a.roam.z = lerp(a.p.z, center?.z ?? 0, 0.37) + sin(a.phase)
      }
    } else if (a.roam.distanceToSquared(a.p) < 0.39) {
      a.roam.x = a.p.x > 0 ? -xa * 0.63 : xa * 0.63
      a.roam.z -= 0.69
    }
    a.roamTime = 4.1 + r() * 5.49
  }
  a.goal.copy(a.roam)
  if (!a.low) a.goal.y += 0.24 * sin(t * 0.4 + a.phase)
  a.action = 'cruise'
  a.mode = a.low ? '바닥 탐색' : a.strategy === 'collector' ? '유기물 탐색' : '유영 중'
  let speed = profile.cruise * (1.13 - 0.36 * a.satiety + 0.13 * cos(t * 0.65 + a.phase))
  if (a.rest > 0 || a.endurance < 0.19 || a.feeding > 0) {
    a.mode = a.feeding > 0 ? '섭식 중' : '휴식 중'
    a.action = 'rest'
    speed *= 0.15
  }
  speed = followRoute(w, a, speed)
  if (a.action === 'cruise' && a.strategy === 'envelop' && a.satiety < 0.61) {
    a.goal.y = w.habitat.height(a.goal.x, a.goal.z) + a.length * (0.49 + 0.128 * sin(0.43 * t + a.phase))
    a.mode = '해저 위 탐색'
  } else if (a.action === 'cruise' && a.profile.locomotion.nearBed && w.zone.deepFloor) {
    a.goal.y = w.habitat.height(a.goal.x, a.goal.z) + 0.53 + 0.32 * sin(t * 0.52 + a.phase)
    a.mode = '해저 먹이 탐색'
  }
  if (a.strategy === 'lure' || a.strategy === 'ambush') {
    if (a.lureTarget) {
      a.goal.copy(a.lureTarget.p)
      a.mode = '유인돌기 펼치기'
      a.action = 'lure'
      speed = 0.042
    } else if (a.satiety < 0.6 && a.feeding <= 0) {
      a.mode = '매복 중'
      a.action = 'wait'
      speed *= 0.45
    }
  } else if (a.profile.passive) {
    a.goal.y += 0.49 * sin(a.heartbeat)
    a.mode = a.flash > 0 ? '경계 발광' : '물살 따라 이동'
    a.action = 'drift'
    speed *= 0.69
  }
  if (a.strategy === 'upward' && a.action === 'cruise') {
    a.action = 'wait'
    a.mode = '위쪽 탐색'
    a.goal.y = a.profile.layer + 0.11 * sin(a.heartbeat * 0.1)
    speed *= 0.67
  }
  if (a.strategy === 'hover' && t > 5.2) {
    // Once hovering the dorsal fin can hold depth without the head
    // pointing down-current. Drift across the plankton layer.
    a.goal.y = -1.017 + 0.426 * sin(0.274 * t + a.phase)
    a.action = 'hover'
    a.mode = a.feeding > 0 ? '섭식 중' : a.pitch < 0.98 ? '머리 들어 올리기' : '수직 유영'
    speed = profile.cruise * 0.72
  }
  if (hero && w.time < 7.5 && !a.lureTarget) {
    const yaw = a.spawnYaw + sin(0.45 * t) * 0.093
    a.goal.copy(a.p).add(vec(cos(yaw) * 1.2, 0, -sin(yaw) * 1.2))
    a.goal.y = 0.14 * sin(0.55 * t)
    speed *= 0.18
  }
  return speed
}

function school(w, a, neighbors) {
  const p = a.p,
    g = a.group === 2 ? -1 : 1,
    t = w.time
  const migration = a.profile.locomotion.migration ?? a.profile.migration
  const elevation = migration
    ? (1 - w.habitat.sun) * migration - (a.profile.locomotion.migrationOffset ?? migration * 0.58)
    : 0
  const day = migration && w.habitat.cycle
  const baseX = g * (4.4 * cos(0.149 * t) + 0.31 * sin(0.37 * t))
  const baseZ = -3.83 + 1.67 * g * sin(0.18 * t) + 0.69 * cos(0.12 * t)
  a.goal.set(baseX + 0.67 * cos(a.phase), 0.49 + 0.54 * sin(0.23 * t + g) + elevation, baseZ + sin(a.phase))
  if (w.isLive) {
    const phase = t * (0.084 + 0.004 * a.group) + 1.78 * a.group
    const roaming = a.route?.active
    const site = roaming ? a.route : (a.station ?? a.site)
    const radius =
      roaming || a.station ? 1.85 : site ? 3.1 : 6.9 - 1.4 * smoothstep(t, INSHORE_START, INSHORE_START + 20)
    const x = (site?.x || 0) + radius * cos(phase) + 0.79 * sin(phase * 2.38)
    a.goal.x = (w.habitat.trench ? 0.52 : 1) * x + 0.83 * cos(a.phase)
    a.goal.z = (site?.z ?? -1.71) + 0.71 * radius * sin(phase * 1.39) + 0.86 * sin(a.phase)
    if (w.zone.deepFloor) a.goal.y += a.profile.layer
    else if (site) a.goal.y += 0.39 * sin(phase)
  }
  // Local alignment and cohesion use the neighborhood centroid, never a
  // hard-coded leader. Separation is applied after all behavior decisions.
  center.setScalar(0)
  alignment.setScalar(0)
  let weight = 0,
    rotation = 0,
    pace = 1
  for (const b of neighbors) {
    if (b === a || b.id !== a.id || b.respawn > 0) continue
    const d = p.distanceToSquared(b.p)
    if (d > 7.84 || d < 0.001) continue
    const f = 1 - d / 7.84
    center.addScaledVector(b.p, f)
    alignment.addScaledVector(b.vel, f)
    rotation += f * b.yawRate
    weight += f
  }
  if (weight > 0.01) {
    center.divideScalar(weight)
    alignment.divideScalar(weight)
    pace = formationPace(a, center, alignment, rotation / weight)
    a.goal.lerp(center, 0.49).addScaledVector(alignment, 1.08)
    a.goal.y += 0.19 * sin(t * 0.76 + a.phase)
  }
  a.action = 'school'
  a.mode = weight > 0.01 ? '무리 유영' : '무리 합류'
  if (day && w.habitat.sun > 0.06 && w.habitat.sun < 0.94)
    a.mode = w.habitat.dayPhase > 0.5 ? '상층 이동' : '하층 이동'
  return a.profile.cruise * (0.84 + clamp(p.distanceTo(a.goal) * 0.16, 0, 0.58)) * pace
}

function retreat(w, a) {
  const warning = a.panic <= 0
  const away = a.alarmDirection
  const side = (a.dodge || 1) * (warning ? 0.51 : 0.67 + 0.52 * sin((w.time - a.startled) * 4.1))
  a.goal.copy(a.p).addScaledVector(away, 1.84)
  a.goal.x -= away.z * side
  a.goal.z += away.x * side
  a.goal.y += 0.46 * sin(a.phase * 2)
  if (!warning && a.cover && a.shelterPoint.distanceToSquared(a.p) > 0.12) {
    a.goal.lerp(a.shelterPoint, 0.81)
    a.mode = '바위 뒤로 피신'
    a.action = 'flee'
    return a.profile.burst * 0.97
  }
  if (a.low) a.goal.y = a.p.y
  a.action = warning ? 'scatter' : 'flee'
  a.mode = warning
    ? '무리 경계'
    : a.flip > 0
      ? a.profile.reverseJet
        ? '분사 후퇴'
        : '꼬리로 급후퇴'
      : '도피 중'
  if (a.strategy === 'ink' && a.flash > 0) a.mode = '먹물 분사와 후퇴'
  if (a.strategy === 'paddle' && a.flash > 0) a.mode = '발광 물질 분비'
  if (a.strategy === 'skip') {
    const jump = (w.time - a.startled) % 0.481
    a.mode = jump < 0.184 ? '도약 회피' : '관성 활주'
    return a.profile.burst * (jump < 0.184 ? 1 : 0.091)
  }
  return a.profile.burst * (warning ? 0.74 : (a.pulseGain ?? 1))
}

function forage(w, a) {
  const f = a.food
  const dist = a.mouth.distanceTo(f.p)
  a.goal.copy(f.p)
  a.goal.y -= a.profile.offset * a.length
  if (w.isLive) aimMeal(a, f, a.goal, dist)
  else if (!f.settled) a.goal.y -= Math.min(0.46, f.sink * dist)
  a.action = 'forage'
  a.mode =
    f.kind === 'remains'
      ? dist > 1.48
        ? '냄새 추적'
        : '잔해 접근'
      : f.kind === 'snow'
        ? '유기물 수집'
        : f.pursuers > 1
          ? '먹이 경쟁'
          : '먹이 접근'
  if (f.kind === 'jelly') {
    a.mode = dist > 1.12 ? '위쪽의 해파리 추적' : '눈을 앞으로 회전'
    return clamp(0.67 * dist, 0.22, 0.843)
  }
  if (f.kind === 'film') {
    a.mode = '바닥 생물막 탐색'
    return a.profile.cruise * clamp(dist * 2.1, 0.51, 1.53)
  }
  if (f.kind === 'wood') a.mode = '나무 부스러기 수집'
  if (a.sieve) {
    a.mode = '부유 먹이 추적'
    a.goal.addScaledVector(f.advection, Math.min(1.14, dist))
    return a.profile.cruise * 1.27
  }
  if (a.strategy === 'deposit') {
    if (a.profile.harvest) {
      const feeding = dist < 0.912 * a.length
      a.mode = feeding ? '퇴적물 훑기' : '먹이터로 이동'
      return a.profile.cruise * (feeding ? a.profile.harvest : 1)
    }
    a.mode = '퇴적물 속 유기물 찾기'
    return a.profile.cruise * clamp(1.41 * dist, 0.437, 1.54)
  }
  if (a.strategy === 'browse' && f.settled) {
    a.mode = '바닥 훑기'
    return a.profile.cruise * clamp(1.6 * dist, 0.44, 1.54)
  }
  if (a.profile.passive) return 0.135
  if (a.pincers) {
    // Aim the nearer hand at the target by translating its current offset
    // back onto the body. Slow down while the food is within arm's length.
    const [left, right] = a.pincers
    const tip = left.tip.distanceToSquared(f.p) < right.tip.distanceToSquared(f.p) ? left.tip : right.tip
    a.goal.add(a.mouth).sub(tip)
    return a.profile.cruise * clamp(0.531 + 1.328 * dist, 0.67, 1.52)
  }
  if (a.low) return a.profile.cruise * 1.6
  if (a.strategy === 'collector') return 0.37
  return (
    Math.min(a.profile.burst * 0.62, Math.max(0.24, a.profile.cruise * 1.53)) * clamp(0.55 + dist, 0.46, 1)
  )
}

function chooseSpeed(w, a, neighbors) {
  const choice = intent(w, a)
  if (choice === a.routine?.kind) return routineMotion(w, a)
  if (choice === 'board') return approachCarrier(a)
  if (choice === 'escort') return companionMotion(w, a)
  if (choice === 'release') {
    a.goal.copy(a.p).addScaledVector(a.axis, 0.7)
    a.goal.y += 0.79
    a.mode = '앞부속지 거두기'
    a.action = 'release'
    return a.profile.cruise * 0.46
  }
  if (choice === 'display') {
    a.goal.copy(a.p).add(a.axis)
    a.action = 'display'
    a.mode =
      a.strategy === 'lure'
        ? a.flareLure
          ? '입과 유인돌기 펼치기'
          : '입 벌리고 멈추기'
        : '목주머니 부풀리기'
    return a.profile.cruise * 0.081
  }
  if (choice === 'escape') return retreat(w, a)
  if (choice === 'scrape') {
    a.action = 'rest'
    a.mode = '생물막 긁어 먹기'
    a.goal.copy(a.p).add(a.axis)
    return a.profile.cruise * 0.12
  }
  if (choice === 'knot') {
    a.action = 'wait'
    a.mode = a.feeding > 2.81 ? '꼬리로 매듭 만들기' : a.feeding > 1.66 ? '먹이 떼어 내기' : '매듭 풀기'
    a.goal.copy(a.p).add(a.axis)
    return 0.0091
  }
  if (choice === 'symbiosis') return grazeSeep(w, a)
  if (choice === 'hunt') return approachSpeed(w, a, intercept(w, a))
  if (choice === 'lift') {
    a.action = 'lift'
    a.mode = '먹이 들어 올리기'
    a.goal.copy(a.p).addScaledVector(a.axis, 0.51)
    a.goal.y += 1.76
    return a.profile.cruise * 1.36
  }
  if (choice === 'yield') {
    a.action = 'yield'
    a.mode = '먹이 양보'
    a.goal.copy(a.p).addScaledVector(a.alarmDirection, 0.74)
    return a.profile.cruise * 1.1
  }
  a.rival = null
  if (choice === 'inspect') {
    a.goal.copy(a.enticed.bait)
    a.action = 'inspect'
    a.mode = '빛에 접근'
    return 0.74 + a.profile.cruise * 0.54
  }
  if (choice === 'regroup') return regroupSpeed(w, a)
  if (choice === 'forage') return forage(w, a)
  if (a.odor) {
    const speed = followOdor(w, a)
    if (speed != null) return speed
  }
  if (w.isLive && (a.cue || a.patch)) {
    const speed = searchPatch(w, a)
    if (speed != null) return speed
  }
  if (choice === 'school') return school(w, a, neighbors)
  return wander(w, a)
}

// A three-sample capsule is a better proxy than one large bounding sphere:
// schools can swim alongside one another without a tail crossing a neighbor.
function avoidAnimals(a, neighbors) {
  const p = a.p
  separation.setScalar(0)
  for (const b of neighbors) {
    if (
      b === a ||
      a.carrier === b ||
      b.carrier === a ||
      a.host === b ||
      b.host === a ||
      b.respawn > 0 ||
      a.hunting === b ||
      a.enticed === b ||
      b.lureTarget === a ||
      b.hunting === a
    )
      continue
    const body = b.bell || b.p
    const x = p.x - body.x,
      y = p.y - body.y,
      z = p.z - body.z
    const reach = 0.52 * (a.length + b.length) + 0.46
    if (x * x + y * y + z * z > reach * reach) continue
    const near = b.bell
      ? 0
      : clamp(x * b.axis.x + y * b.axis.y + z * b.axis.z, -b.length * 0.29, b.length * 0.3)
    scratch.set(x, y, z).addScaledVector(b.axis, -near)
    const da = clamp(-scratch.dot(a.axis), -a.length * 0.22, a.length * 0.29)
    scratch.addScaledVector(a.axis, da)
    const d = scratch.length()
    const minGap = a.radius + b.radius + (a.shoal && b.shoal ? 0.42 : 0.29)
    if (d > minGap) continue
    const f = clamp((minGap - d) / minGap, 0, 1)
    const weight = clamp(b.length / a.length, 0.22, 1.7)
    separation.addScaledVector(scratch, (weight * f * 1.8) / Math.max(0.01, d))
  }
  return separation
}

// Ribs appear in the height field but not the rock index below. Check
// both the trunk and the spread of the feet before stepping over a rib.
const bearings = Array.from({ length: 8 }, (_, i) => vec(cos((i * Math.PI) / 4), 0, sin((i * Math.PI) / 4)))
function skirtBones(h, a) {
  const { p, length } = a
  const shortLegs = a.strategy === 'ride'
  const reach = length * (shortLegs ? 1.23 : 0.47)
  const bed = h.height(p.x, p.z)
  let x = 0,
    z = 0
  for (const axis of bearings) {
    const dx = reach * axis.x,
      dz = reach * axis.z
    const inner = h.height(p.x + dx * 0.5, p.z + dz * 0.5) - bed
    const rise = h.height(p.x + dx, p.z + dz) - bed
    // A juvenile cannot straddle an exposed rib. The forward foot can
    // encounter the visible surface well before the trunk reaches it.
    const lip = shortLegs ? h.toeHeight(p.x + dx, p.z + dz) - bed : 0
    const blocked = smoothstep(
      Math.max(Math.abs(lip), Math.abs(rise), Math.abs(inner) * 1.5),
      length * 0.18,
      length * 0.39
    )
    x += axis.x * blocked
    z += axis.z * blocked
  }
  const size = Math.hypot(x, z)
  if (size < 0.01) return
  x /= size
  z /= size
  const approach = Math.max(0, steer.x * x + steer.z * z)
  const side = steer.z * x - steer.x * z > 0 ? 1 : -1
  const brake = smoothstep(size, 0, 1.18)
  const across = side * approach * 0.56 * brake
  const retreat = approach + (shortLegs ? 0.74 : 0.32)
  steer.x -= retreat * x * brake + across * z
  steer.z -= retreat * z * brake - across * x
}

// A long animal can reach an outcrop before its centre enters the
// avoidance radius. Follow the actual path around it once several
// successive forward steps have been deflected to the same side.
export function trackDeflection(w, a, dt) {
  if (a.strategy !== 'bottom' && a.strategy !== 'deposit' && a.strategy !== 'seep') return
  if (a.entering > 0 || a.feeding > 0 || a.action === 'flee' || a.action === 'rest' || w.player === a) {
    a.edge = null
    return
  }
  const x = a.p.x - a.lastPosition.x,
    z = a.p.z - a.lastPosition.z
  const step = Math.hypot(x, z)
  const side = a.axis.z * x - a.axis.x * z
  if (
    step < dt * a.profile.cruise * 0.25 ||
    Math.abs(side) < 0.65 * step ||
    a.axis.x * x + a.axis.z * z < 0 ||
    Math.abs(a.yawRate) > 0.97 ||
    a.steer.dot(a.axis) < 0.68 * a.steer.length()
  )
    return
  const edge = (a.edge ??= { last: -Infinity, until: -Infinity })
  if (w.time - edge.last > 0.14 || side * edge.side < 0) {
    edge.start = w.time
    edge.dx = edge.dz = 0
  }
  edge.last = w.time
  edge.side = side
  edge.dx += x
  edge.dz += z
  const distance = Math.hypot(edge.dx, edge.dz)
  if (w.time - edge.start < 0.27 || distance < 0.018 * a.length) return
  edge.x = edge.dx / distance
  edge.z = edge.dz / distance
  edge.until = w.time + 1.46
}

function barriers(w, a) {
  const p = a.p,
    h = w.habitat,
    margin = a.radius + 0.14
  // Only the guide's staged panoramas must stay in front of a fixed
  // camera. The lab keeps its own bounds inside the reef.
  const full = w.isLive || w.lab
  const limit = w.isLive ? LIMIT : INNER_LIMIT
  const edge = full ? (h.trench ? 5.91 : limit - 0.87) : a.hero ? 4.6 : 8.01
  const front = full ? limit - 0.87 : a.hero ? 1.84 : 2.2
  const dist = 0.81 + a.length * 0.085
  const side = clamp((Math.abs(p.x) - edge + dist) / dist, 0, 1.8)
  const back = clamp((-p.z - (full ? front : a.hero ? 4.23 : 8.31) + dist) / dist, 0, 1.8)
  steer.x -= Math.sign(p.x) * side * 2.54
  steer.z += back * 2.53 - clamp((p.z - front + dist) / dist, 0, 1.8) * 2.84
  if (a.low) {
    if (w.carcass) skirtBones(h, a)
  } else {
    steer.y -= clamp((p.y - 2.05) / 0.96, 0, 2)
    let bed = h.pelagic ? -3.7 : h.height(p.x, p.z)
    if (!h.pelagic && p.y < h.maxRelief + margin + 0.74) {
      // Brake and lift before the next shelf instead of jumping at impact.
      const look = a.length * 0.32 + 0.39
      const x = p.x + a.axis.x * look + a.vel.x * 0.31
      const z = p.z + a.axis.z * look + a.vel.z * 0.31
      const ahead = h.height(x, z)
      const obstacle = clamp(ahead + margin + 0.27 - p.y, 0, 1)
      bed = Math.max(bed, ahead - 0.22)
      steer.x -= a.axis.x * obstacle * 0.71
      steer.z -= a.axis.z * obstacle * 0.71
    }
    const clearance = bed + margin + 0.24 - p.y
    if (clearance > 0) steer.y += 1.62 * clearance
  }
  if (p.y > h.maxOccluder + margin + 0.07) return
  for (const rock of h.nearRocks(p.x, p.z, margin + 0.34)) {
    if (rock.top + margin + 0.07 < p.y) continue
    const dx = p.x - rock.x,
      dz = p.z - rock.z
    const safe = rock.r + margin + 0.34
    if (dx * dx + dz * dz >= safe * safe) continue
    const d = Math.max(0.01, Math.hypot(dx, dz))
    const f = (safe - d) / safe
    const push = (2.2 * f) / d
    steer.x += dx * push
    steer.z += dz * push
    if (!a.low) steer.y += f * (rock.vent ? 0.7 : 1.75)
  }
}

// A grid of candidates for schooling and avoidance, rebuilt from the
// pre-integration positions. The contact solver uses its own swept bodies.
const CELL = 5
const cell = (x) => Math.floor((clamp(x, -LIMIT, LIMIT) + LIMIT) / CELL)
const columns = cell(LIMIT) + 1
export function nearPairs(animals, rows, grid = []) {
  for (const list of grid) if (list) list.length = 0
  let longest = 0
  for (const a of animals) {
    const row = rows[a.slot] ?? (rows[a.slot] = [])
    row.length = 0
    longest = Math.max(longest, a.length)
  }
  for (const b of animals) {
    if (b.respawn > 0) continue
    // Read one cell before inserting this body. Earlier candidates are
    // already in slot order. Each pair is tested once and both sums keep
    // the same order as a full scan, including across cell boundaries.
    const { x, z } = b.p
    const candidates = grid[cell(x) + columns * cell(z)]
    if (candidates)
      for (const a of candidates) {
        const d2 = a.p.distanceToSquared(b.p)
        const reach = 0.52 * (a.length + b.length) + 0.46
        if (d2 > reach * reach && !(d2 <= 7.84 && a.shoal && a.id === b.id)) continue
        rows[a.slot].push(b)
        rows[b.slot].push(a)
      }
    // Include even a possible encounter with the longest body. Pad the
    // inclusive range by a fraction to avoid rounding off a boundary.
    const radius = Math.max(2.8, 0.52 * (b.length + longest) + 0.46) + 1e-6
    const left = cell(x - radius),
      right = cell(x + radius),
      bottom = cell(z + radius)
    for (let j = cell(z - radius); j <= bottom; j++)
      for (let i = left; i <= right; i++) (grid[i + j * columns] ??= []).push(b)
  }
}

export function prepareMotion(w, a, neighbors = w.animals) {
  if (a.strategy === 'stilts' && !a.hunting && !a.entering && (!a.routine || a.still > 0)) return
  const { profile, p } = a
  let speed = chooseSpeed(w, a, neighbors)
  if (a.entering > 0) {
    a.mode = '서식지 유입'
    a.action = 'return'
    a.goal.copy(a.home)
    if (a.route?.active) {
      a.goal.x = a.route.x
      a.goal.z = a.route.z
    }
    speed = Math.max(speed, profile.cruise * 1.33)
  }
  const margin = w.habitat.height(a.goal.x, a.goal.z) + a.radius
  a.goal.y = clamp(a.goal.y, Math.max(-3.62, margin), 2.96)
  steer.subVectors(a.goal, p)
  if (a.low) steer.y = 0
  steer.normalize()
  steer.add(avoidAnimals(a, neighbors))
  barriers(w, a)
  const edge = a.edge
  if (edge && w.time < edge.until && a.action !== 'flee') {
    // Food just across a rock can lie a little behind the tangent.
    // Allow that detour, releasing it if the goal reverses.
    const magnitude = steer.length()
    const toward = (steer.x * edge.x + steer.z * edge.z) / Math.max(0.001, magnitude)
    const follow = 0.86 * smoothstep(edge.until - w.time, 0, 0.78) * smoothstep(toward, -0.62, 0)
    scratch.set(edge.x, 0, edge.z).multiplyScalar(magnitude)
    steer.lerp(scratch, follow)
  }
  if (
    !a.handling &&
    !a.carrier &&
    !a.host &&
    !a.routine &&
    w.time < 5.2 &&
    !a.hunting &&
    !a.food &&
    !a.danger &&
    !a.enticed &&
    !a.profile.passive
  ) {
    const ease = smoothstep(w.time, 1.45, 5.2)
    const k = a.hero ? 1 : 0.82 * (1 - ease)
    steer.lerp(scratch.set(cos(a.spawnYaw), 0.09 * sin(w.time * 0.97 + a.phase), -sin(a.spawnYaw)), k)
  }
  if (a.low) steer.y = 0
  const f = profile.passive ? 0.95 : a.low ? 0.036 : a.action === 'wait' || a.action === 'lure' ? 0.13 : 0.38
  w.habitat.flow(p, a.stream, a).multiplyScalar(f)
  if (a.action !== 'lift' && (a.rest > 0 || a.feeding > 0)) speed = Math.min(speed, profile.cruise * 0.51)
  const effortScale = 0.45 + 0.55 * smoothstep(a.endurance, 0.03, 0.48)
  speed *= a.variation * effortScale
  a.steer.copy(steer).normalize().multiplyScalar(strokeSpeed(a, speed))
}

export function strokeSpeed(a, speed, pilot = false) {
  const { profile } = a
  // Slower acceleration, stronger turning resistance and a glide between strokes.
  if (a.strategy === 'row') speed *= 1 + 0.32 * cos(a.heartbeat + a.phase)
  if (a.strategy === 'jet' || a.strategy === 'jetForage') {
    const pulse = Math.max(0, cos(a.heartbeat + a.phase)) ** 3
    speed *= 0.81 + 0.895 * pulse
  }
  if (a.strategy === 'browse') speed *= 1 + 0.218 * cos(a.heartbeat + a.phase + 1.769)
  if (a.strategy === 'skip' && a.action !== 'flee')
    speed *= 0.219 + 3.244 * Math.max(0, sin(a.heartbeat + a.phase)) ** 3
  if (a.strategy === 'chain') {
    a.mode = a.feeding ? '개체별 여과' : '군체 분사 유영'
    speed = pilot
      ? speed * jetThrust(a.heartbeat + a.phase)
      : profile.cruise * jetThrust(a.heartbeat + a.phase) * a.variation
  } else if (profile.passive) speed *= 1 + 0.42 * cos(a.heartbeat)
  return speed
}

export function constrain(w, a, dt) {
  if (a.anchored) return
  const { p } = a,
    hab = w.habitat
  if (w.isLive || w.lab) {
    const limit = w.isLive ? LIMIT : INNER_LIMIT
    p.x = clamp(p.x, -limit, limit)
    p.z = clamp(p.z, -limit, limit)
  } else {
    p.x = clamp(p.x, -9.8, 9.8)
    p.z = clamp(p.z, -10.12, w.player === a ? 9.8 : 3.48)
  }
  const ceiling = 3.36
  if (a.low) {
    let bed = hab.height(p.x, p.z)
    const gap = a.length * a.profile.clearance + 0.025
    if (dt && bed + gap * 0.82 - p.y > a.length * 0.1) {
      // Shorten the step on a sharp rise. Keep the horizontal toe travel
      // small enough for the legs to absorb the remaining height change.
      const start = w.contacts.bodies[a.slot].start
      const k = clamp((a.length * 0.085) / (bed + gap * 0.82 - p.y), 0.05, 1)
      p.x = lerp(start.x, p.x, k)
      p.z = lerp(start.z, p.z, k)
      a.vel.multiplyScalar(k)
      bed = hab.height(p.x, p.z)
    }
    const settling = lerp(p.y, bed + gap, 1 - Math.exp(-dt * 12))
    p.y = Math.max(p.y - dt * Math.min(2.4, a.length * 2.1), settling)
    p.y = Math.max(p.y, bed + gap * 0.82)
    const lead = a.length * 0.23
    const slope =
      hab.height(p.x + a.axis.x * lead, p.z + a.axis.z * lead) -
      hab.height(p.x - a.axis.x * lead, p.z - a.axis.z * lead)
    a.pitch = lerp(a.pitch, clamp(Math.atan2(slope, 2 * lead), -0.46, 0.46), 1 - Math.exp(-dt * 5))
  }
  direction(a)
  w.contacts.terrain(hab, a, dt > 0)
  if (!a.low) {
    let floor = clearanceFloor(hab, a)
    if (dt && !a.bell && floor - p.y > a.length * 0.17) {
      // A fast swimmer can meet a shelf between the centre and a tip.
      // Retry the approach in smaller increments instead of popping up.
      const body = w.contacts.bodies[a.slot]
      for (let i = 0; i < 4 && floor - body.start.y > a.length * 0.14; i++) {
        p.lerp(body.start, 0.5)
        a.yaw = lerp(body.yaw, a.yaw, 0.5)
        a.pitch = lerp(body.pitch, a.pitch, 0.5)
        direction(a)
        w.contacts.terrain(hab, a)
        floor = clearanceFloor(hab, a)
      }
      a.vel.y = Math.max(0, a.vel.y)
    }
    p.y = clamp(p.y, floor, ceiling)
  }
  mouthPosition(a, w.time)
}

export function integrate(w, a, dt) {
  if (a.strategy === 'stilts' && !a.hunting && !a.entering && (!a.routine || a.still > 0)) {
    perch(w, a, dt)
    if (a.routine) a.mode = a.routine.kind === 'sleep' ? '지느러미를 짚고 수면' : '지느러미를 짚고 휴식'
    constrain(w, a, dt)
    return
  }
  const { steer: desired, profile } = a
  const speed = desired.length()
  // Once the jaws have secured tissue the loop travels towards a fixed
  // head. Ease the approach velocity out, leaving the ordinary clearance
  // and contact passes free to displace an obstructed animal.
  if (a.strategy === 'knot' && a.action === 'wait' && a.knotAnchor && a.feeding > 0) {
    a.yawRate *= Math.exp(-dt * 14)
    a.yaw += dt * a.yawRate
    a.bank *= Math.exp(-dt * 6)
    mouthPosition(a, w.time)
    steer.subVectors(a.knotAnchor, a.mouth).multiplyScalar(9).clampLength(0, profile.cruise)
    a.vel.lerp(steer, 1 - Math.exp(-dt * 16))
    a.p.addScaledVector(a.vel, dt)
    a.heartbeat += dt * (1.8 + 2.74 * a.vel.length())
    constrain(w, a, dt)
    return
  }
  const fast = a.action === 'flee' || a.action === 'strike' || a.action === 'scatter'
  const t = w.time
  const targetHeading = Math.atan2(-desired.z, desired.x)
  let error = angleDiff(targetHeading, a.yaw)
  if (a.flip > 0) error = angleDiff(targetHeading + Math.PI, a.yaw)
  const turn = profile.turn * (fast ? 1.54 : 1) * (0.68 + 0.32 * a.endurance)
  const requested = clamp(error * (fast ? 6.7 : 3.89), -turn, turn)
  a.yawRate = lerp(a.yawRate, requested, 1 - Math.exp(-dt * (fast ? 10 : 6)))
  a.yaw += a.yawRate * dt
  const pitch = Math.atan2(desired.y, Math.hypot(desired.z, desired.x))
  if (a.strategy === 'hover') {
    hoverPitch(a, pitch, t, dt, fast)
  } else if (a.strategy === 'upward' && a.action === 'wait') {
    a.pitch = lerp(a.pitch, 0.048 * sin(t * 0.77 + a.phase), 1 - Math.exp(-dt * 3.35))
  } else if (!a.low)
    a.pitch = lerp(
      a.pitch,
      clamp(a.flip > 0 ? -pitch : pitch, fast ? -0.83 : -0.53, fast ? 0.83 : 0.53),
      1 - Math.exp(-dt * (fast ? 7 : 4))
    )
  const bank = clamp(
    -a.yawRate * 0.126 + (a.routine?.kind === 'rub' ? 0.36 : 0.16) * (a.preen || 0),
    -0.42,
    0.42
  )
  a.bank = lerp(a.bank, bank, 1 - Math.exp(-dt * 4.1))
  const forward = clamp((cos(error) + 0.24) * 0.86, 0.096, 1)
  const thrust = (a.flip > 0 ? -1 : 1) * speed * forward
  steer.set(cos(a.yaw) * cos(a.pitch), sin(a.pitch), -sin(a.yaw) * cos(a.pitch)).multiplyScalar(thrust)
  if (a.strategy === 'skip' && fast) steer.copy(desired)
  else if (a.action === 'hover') {
    steer.copy(desired)
    steer.y = clamp((a.goal.y - a.p.y) * 0.428, -0.341, 0.25)
  } else if (a.flip <= 0) steer.lerp(desired, a.profile.passive ? 0.5 : a.action === 'strike' ? 0.3 : 0.11)
  advanceBody(a, steer, dt, fast)
  advanceBeat(a, dt, speed)
  constrain(w, a, dt)
}

export function hoverPitch(a, pitch, t, dt, fast) {
  const upright = 1.463 + 0.084 * cos(0.671 * t + a.phase)
  const aim = a.action === 'hover' ? upright : clamp(pitch, -0.821, 1.548)
  const rate = a.action === 'hover' ? 0.774 : fast ? 5.6 : 2.146
  const maxChange = (fast ? 1.88 : 1.063) * dt
  a.pitch += clamp((aim - a.pitch) * (1 - Math.exp(-dt * rate)), -maxChange, maxChange)
}

export function advanceBody(a, relative, dt, fast) {
  steer.copy(relative).add(a.stream)
  a.vel.lerp(steer, 1 - Math.exp(-dt * (fast ? (a.strategy === 'skip' ? 14.7 : 7.2) : a.low ? 4.7 : 2.88)))
  if (a.low) a.vel.y = 0
  a.p.addScaledVector(a.vel, dt)
}

export function advanceBeat(a, dt, speed) {
  const { profile } = a
  const stride =
    profile.harvest && a.action === 'forage' && speed < 0.712 * profile.cruise
      ? profile.stride * 0.692
      : profile.stride
  const cadence = stride
    ? Math.min(9.4, (2 * Math.PI * a.vel.length()) / (stride * a.length))
    : (a.hero ? 2.18 : a.low ? 1.8 : 2.72) + a.vel.length() * 2.74
  a.heartbeat += dt * cadence * (1 - 0.63 * (a.still || 0))
}

// Resolve feeding first, then separate the remaining solid bodies.
export function contactPass(w) {
  w.contacts.solve(w, constrain)
}
