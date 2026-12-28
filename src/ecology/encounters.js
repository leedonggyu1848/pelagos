import { overBed, carrionBias, searchesForCarrion, swallowAmphipod } from './benthic.js'
import { alarmSchool } from './alerts.js'
import { ejectInk, obscured, inkBlocked } from './ink.js'
import { releaseGlow } from './gossamer.js'
import { silhouette } from './counterlight.js'
import { senseShear } from './antennules.js'
import { rememberThreat } from './reunion.js'
import { impact, byContact } from './contacts.js'
import { beginMeal } from './handling.js'
import { mouthPosition } from './anatomy.js'
import { vec, sin, cos } from '../geometry.js'
import { prey } from '../data.js'
import { clamp } from './habitat.js'
const temp = vec()

export function direction(a, out = a.axis) {
  if (a.anchored) return out.set(0, 1, 0)
  return out.set(cos(a.yaw) * cos(a.pitch), sin(a.pitch), -sin(a.yaw) * cos(a.pitch))
}
export function updateMouth(a, time = 0) {
  direction(a)
  mouthPosition(a, time)
}

function canEat(a, b) {
  return (
    b.respawn <= 0 &&
    !b.swallow &&
    b.entering < 0.6 &&
    (a.experimentalPrey ? a.experimentalPrey === b : prey[a.id]?.includes(b.id)) &&
    b.length < a.length * (a.id === 'opabinia' ? 0.95 : 0.84)
  )
}

// Direct steering still uses the ordinary swept contact test. Give
// the animal time to prepare the jaw or web as a reachable prey item
// enters the opening. A speed boost alone cannot initiate suction.
export function preparePilotStrike(world, a) {
  let target = null
  if (world.hunt && prey[a.id] && !a.feeding && !a.display && !a.riding) {
    const wrap = a.strategy === 'envelop'
    const reach = a.length * (wrap ? 0.53 : a.strategy === 'suction' ? 0.31 : 0.29)
    let best = Infinity
    for (const b of world.animals) {
      if (b.riding || !canEat(a, b)) continue
      temp.subVectors(b.p, a.mouth)
      const d = temp.length()
      if (d >= best || d > reach + 0.56 * b.radius + 0.128) continue
      if (wrap) {
        if (b.p.y > a.p.y - 0.045 * a.length || !overBed(world, a, b.p, true)) continue
      } else if (temp.dot(a.axis) < Math.min(0.28 * d, d * 0.87 - 0.13 * a.length)) continue
      if (obscured(world, a.mouth, b.p)) continue
      best = d
      target = b
    }
  }
  if (!target) a.strike = 0
  else if (a.strike <= 0 && a.strikeDelay <= 0) {
    a.strike =
      a.strategy === 'suction' ? 0.465 : a.strategy === 'lure' ? 0.67 : a.strategy === 'envelop' ? 0.81 : 0.68
    a.strikeDelay = a.strike + 0.22
  }
  return target
}

function scoreTarget(world, a, b) {
  if (!canEat(a, b)) return Infinity
  const to = temp.subVectors(b.p, a.mouth),
    d = to.length()
  const front = a.axis.dot(to) / Math.max(0.01, d)
  const behavior = a.strategy
  const sight =
    behavior === 'ambush' ? 3.14 : behavior === 'probe' ? 2.62 : behavior === 'envelop' ? 3.93 : 4.53
  const light = world.zone.deep ? 0.95 : 0.56 + 0.44 * world.habitat.sun
  const glow = b.profile.countershade ? silhouette(world.habitat, b, to.y / Math.max(d, 0.001)) : 1
  const exposed = b.strategy === 'valve' ? 1 - 0.56 * b.grip : 1
  if (d > sight * light * glow * exposed || obscured(world, a.mouth, b.p)) return Infinity
  if (b.riding || (b.hiddenAmongArms && d > 0.743)) return Infinity
  if (behavior === 'stilts') {
    const speed = b.vel.distanceTo(a.stream)
    if (d > 1.05 + Math.min(speed, 0.96) * 0.71 || (front < -0.33 && d > 0.48)) return Infinity
    return d - 0.163 * speed + 0.11 * (1 - front)
  }
  if (behavior === 'upward') {
    // Search for silhouettes in the cone above the head. A selected
    // animal may subsequently move outside this cone and be tracked.
    const up = to.y / Math.max(0.01, d)
    if (up < 0.293 || front < -0.6) return Infinity
    return d + 0.88 * (1 - up) - 0.23 * front + (b.claimed ? 0.97 : 0)
  }
  if (behavior === 'hover') {
    // A suspended oarfish can tip the head down to the krill layer.
    // Prefer nearby plankton that approach the mouth from above.
    if (front < -0.72 && d > 1.7 && b.p.y < a.p.y - 0.71) return Infinity
    return (
      0.85 * d + 0.41 * (1 - front) + 0.49 * Math.max(0, a.p.y - b.p.y) - 0.191 * Math.min(b.neighbors, 5)
    )
  }
  if (front < -0.34 && d > 1.03 && behavior !== 'envelop') return Infinity
  if (behavior === 'envelop') {
    if (b.p.y > a.p.y + 0.18 || !overBed(world, a, b.p, true)) return Infinity
    return d + 0.74 * (b.p.y - world.habitat.height(b.p.x, b.p.z)) + (b.claimed ? 1.23 : 0)
  }
  if (a.id === 'grenadier' && d > 4.41 - 2.72 * carrionBias(a)) return Infinity
  // Isolated, tired animals stand out. Other hunters compete for the same prey.
  return (
    d +
    0.66 * (1 - front) +
    0.114 * b.neighbors +
    0.39 * b.endurance +
    (b.claimed ? 1.23 : 0) -
    0.32 * b.length
  )
}

export function choosePrey(world, a) {
  let pick = null,
    score = Infinity
  for (const b of world.animals) {
    const s = scoreTarget(world, a, b)
    if (s < score) {
      pick = b
      score = s
    }
  }
  return pick
}
function startChase(world, a, b) {
  if (a.lureTarget !== b || !a.pursuitId) a.pursuitId = ++world.nextPursuit
  a.hunting = b
  a.unseen = 0
  a.observed.copy(b.p)
  a.observedVelocity.copy(b.vel)
  b.claimed = true
  a.attackTime = 0
  a.attempt = 0
  a.strike = 0
  a.strikeDelay = 0
  a.lureTarget = null
  world.stats.attempts++
  world.emit('chase', a, b, { pursuit: a.pursuitId })
}
export function stopChase(world, a, reason, detail) {
  const b = a.hunting
  if (!b) return
  a.hunting = null
  a.unseen = 0
  a.strike = 0
  a.cooldown = reason === 'capture' ? 12 + world.rng() * 6 : 4.7 + world.rng() * 6.2
  if (reason === 'escape' && b.respawn <= 0) {
    a.misses++
    b.escapes++
    world.stats.escapes++
    world.emit('escape', b, a, { reason: detail, pursuit: a.pursuitId })
  }
  a.pursuitId = 0
}
function lureFish(world, a, dt) {
  // Pelagic anglerfishes are usually seen drifting with a folded
  // illicium. Give the speculative lure short opportunities and allow
  // a nearby fish to trigger a strike without first visiting the light.
  const ready =
    world.hunt &&
    !a.hunting &&
    a.satiety < 0.6 &&
    a.cooldown <= 0 &&
    a.endurance > 0.35 &&
    !a.display &&
    !a.panic &&
    !a.warning &&
    !a.feeding
  if (ready && world.isLive && !a.lureTarget) {
    const passing = choosePrey(world, a)
    if (passing && a.mouth.distanceToSquared(passing.p) < 1.67) startChase(world, a, passing)
  }
  const searching = (world.time + 7 * a.instinct) % 24 < 4.7
  const fishing = ready && !a.hunting && (a.lureTarget || !world.isLive || searching)
  const pulse = 0.82 + 0.14 * sin(world.time * 3.1) + 0.04 * cos(world.time * 6.3)
  a.lure = fishing ? pulse : 0.15 + 0.069 * sin(world.time * 2.31)
  if (!fishing) {
    a.lureTarget = null
    return
  }
  let b = a.lureTarget
  if (b && (!canEat(a, b) || b.p.distanceTo(a.bait) > 5.4 || b.panic > 0 || a.inspection > 9)) {
    b.distraction = 11
    a.lureTarget = null
    b = null
  }
  if (!b) {
    let score = 4.92
    for (const other of world.animals) {
      if (!canEat(a, other) || other.distraction > 0 || other.panic > 0 || other.satiety > 0.91) continue
      const d = other.p.distanceTo(a.bait) + 0.56 * other.instinct + 0.32 * other.satiety
      if (d < score && !obscured(world, a.bait, other.p)) {
        b = other
        score = d
      }
    }
    if (!b) return
    a.lureTarget = b
    a.inspection = 0
    a.pursuitId = ++world.nextPursuit
    world.emit('lure', a, b, { pursuit: a.pursuitId, p: a.bait })
  }
  a.inspection += dt
  b.enticed = a
  if (b.p.distanceTo(a.bait) < 0.86 || b.p.distanceTo(a.mouth) < 1.33) {
    b.enticed = null
    b.distraction = 16
    startChase(world, a, b)
  }
}

export function senseHunting(world, dt, nearby) {
  // All predators select from the same positions before any animals move.
  for (const a of world.animals) {
    a.claimed = false
    a.enticed = null
    a.neighbors = 0
    if (a.respawn > 0) continue
    if (a.shoal)
      for (const b of nearby?.[a.slot] ?? world.animals) {
        if (a !== b && a.id === b.id && b.respawn <= 0 && a.p.distanceToSquared(b.p) < 3.3) a.neighbors++
      }
  }
  for (const a of world.animals) {
    if (a.respawn > 0 || !prey[a.id]) continue
    if (
      !world.hunt ||
      (world.player === a && !(world.playerHunting && a.id === 'angler')) ||
      a.entering > 0.5
    ) {
      stopChase(world, a, 'cancel')
      a.lureTarget = null
      if (a.id === 'angler') a.lure = 0.28
      continue
    }
    if (a.strategy === 'lure') lureFish(world, a, dt)
    if (a.display > 0 || (!a.hunting && a.strategy === 'upward' && world.field.select(a, false))) continue
    if (a.hunting) {
      const b = a.hunting
      b.claimed = true
      if (!canEat(a, b)) stopChase(world, a, 'cancel')
      else if (a.endurance < 0.13) stopChase(world, a, 'escape', 'tired')
      else if (a.attackTime > (a.strategy === 'stilts' ? 1.638 : 5.35))
        stopChase(world, a, 'escape', 'timeout')
      else if (a.mouth.distanceTo(b.p) > 6.22) stopChase(world, a, 'escape', 'distance')
      else if (a.attempt > 1 && a.strike <= 0) stopChase(world, a, 'escape', 'miss')
      else if (a.strategy === 'envelop' && !overBed(world, a, b.p, true))
        stopChase(world, a, 'escape', 'ascent')
      else if (b.riding) stopChase(world, a, 'escape', 'ride')
      else if (b.hiddenAmongArms && a.mouth.distanceToSquared(b.p) > 0.552) {
        a.unseen += dt
        a.strike = 0
        if (a.unseen > 0.46) stopChase(world, a, 'escape', 'shelter')
      } else if (obscured(world, a.mouth, b.p)) {
        // Broken line of sight. Extrapolate the last seen heading for a
        // short interval rather than steering through a rock toward the prey.
        a.unseen += dt
        a.strike = 0
        if (a.unseen > 0.64) stopChase(world, a, 'escape', inkBlocked(world, a.mouth, b.p) ? 'ink' : 'cover')
      } else {
        a.unseen = 0
        a.observed.copy(b.p)
        a.observedVelocity.copy(b.vel)
      }
      continue
    }
    if (a.cooldown > 0 || a.satiety > 0.57 || a.endurance < 0.59 || a.strategy === 'lure' || a.panic > 0)
      continue
    if (searchesForCarrion(world, a)) continue
    const b = choosePrey(world, a)
    if (b) startChase(world, a, b)
  }
}

function danger(world, b) {
  let worst = null,
    urgency = 0
  // Copepods detect fluid deformation locally, including from an
  // approaching head that has not yet generated a strong wake.
  if (world.isLive && b.strategy === 'skip') return null
  const sensitive = b.id === 'crown' || b.strategy === 'paddle'
  for (const a of sensitive ? world.animals : world.predators) {
    if (a === b || a.respawn > 0 || a.entering > 0.6) continue
    const alarm = sensitive && a.length > b.length * 1.33
    const natural = canEat(a, b)
    if (a.strategy === 'stilts' && !a.hunting && a.grip < 0.2 && a.mouth.distanceToSquared(b.p) > 0.236)
      continue
    if (!natural && !alarm) continue
    const chasing = a.hunting === b || (world.player === a && natural && world.hunt)
    if (!chasing && b.enticed === a) continue
    const near = temp.subVectors(b.p, a.mouth),
      d = near.length()
    const approaching = near.dot(a.vel) / Math.max(d, 0.001)
    const dangerRange =
      b.strategy === 'skip'
        ? 0.873 + 0.376 * b.instinct + 0.25 * approaching
        : alarm
          ? 1.93
          : chasing
            ? a.strategy === 'lure'
              ? 1.04 + 0.65 * b.instinct
              : a.strategy === 'envelop'
                ? 1.09 + 0.36 * b.instinct
                : a.strategy === 'probe'
                  ? 0.96 + 0.65 * b.instinct
                  : 2.09 + 1.04 * b.instinct + 0.36 * approaching
            : 0.89 + 0.43 * b.instinct
    if (d >= dangerRange || world.habitat.occluded(b.p, a.mouth)) continue
    const score = (chasing ? 1.18 : 0.63) * (1 - d / dangerRange) + 0.12 * approaching
    if (score > urgency) {
      worst = a
      urgency = score
    }
  }
  return worst
}

// Small bottom dwellers can break the sightline behind nearby outcrops.
// Pick a rock in the escape hemisphere and aim past its near tangent.
function findCover(world, b, threat) {
  if (world.habitat.pelagic || b.p.y > -0.56) return null
  let best = 3.27,
    cover = null
  const away = temp.subVectors(b.p, threat.mouth).normalize()
  for (const rock of world.habitat.rocks) {
    if (rock.top < b.p.y - 0.68 || rock.r < 0.48 * b.length) continue
    const dx = rock.x - b.p.x,
      dz = rock.z - b.p.z
    const forward = dx * away.x + dz * away.z
    if (forward < -0.27) continue
    const d = Math.hypot(dx, dz)
    if (d > rock.r + 2.7 || d < rock.r * 0.5) continue
    const cost = d - rock.r + 0.53 * (d - forward)
    if (cost >= best) continue
    best = cost
    cover = rock
    const s = (dx * away.z - dz * away.x > 0 ? -1 : 1) * (rock.r + b.radius + 0.11)
    b.shelterPoint.set(
      rock.x + 0.52 * away.x - s * away.z,
      rock.top - 0.44,
      rock.z + 0.52 * away.z + s * away.x
    )
  }
  return cover
}

export function senseRisk(world, nearby) {
  const { animals, predators } = world
  predators.length = 0
  for (const a of animals) if (prey[a.id]) predators.push(a)
  for (const b of animals) {
    if (b.respawn > 0 || b.anchored) continue
    b.danger = b.riding ? null : danger(world, b)
    const a = b.danger
    if (!a) {
      if (b.strategy === 'skip') senseShear(world, b)
      continue
    }
    b.relays = 0
    b.pulseMemory = 0
    b.pulseGain = 1
    if (b.id === 'crown') {
      if (b.alarm <= 0) {
        b.flash = 2.7
        b.alarm = 7.8
        world.emit('flash', b, a)
        // The flash is documented. A close encounter can startle a
        // swimmer here, but no long-range rescue effect is presumed.
        if (world.player !== a && a.mouth.distanceToSquared(b.p) < (0.26 + 0.086 * a.length) ** 2) {
          a.warning = 0.53
          a.alarmDirection.subVectors(a.p, b.p).normalize()
          if (a.hunting) stopChase(world, a, 'escape', 'flash')
        }
      }
      continue
    }
    if (b.id === 'lantern' && !b.panic && a.hunting === b && a.strike > 0) b.flash = 0.28
    if (b.strategy === 'paddle') releaseGlow(world, b, a)
    if (b.id === 'glass' && a.hunting === b && a.mouth.distanceToSquared(b.p) < 3.61) ejectInk(world, b, a)
    if (b.hunting) stopChase(world, b, 'escape', 'threat')
    if (b.panic <= 0) {
      b.dodge = world.rng() > 0.5 ? 1 : -1
      b.startled = world.time
      b.cover = findCover(world, b, a)
      if (b.id === 'shrimp') b.flip = 0.32
      const reverse = b.profile.reverseJet || b.profile.tailFlip
      if (reverse && b.axis.dot(temp.subVectors(a.p, b.p)) > 0) b.flip = reverse
      if (b.alarm <= 0 && a.hunting === b) world.emit('evade', b, a)
    }
    if (b.host) b.cautiousUntil = world.time + 5.25
    rememberThreat(world, b, a.mouth)
    b.alarm = b.strategy === 'paddle' ? Math.max(1.18, b.alarm) : 1.18
    b.panic = Math.max(b.panic, a.hunting === b ? 1.35 : 0.64)
    b.alarmDirection.subVectors(b.p, a.mouth).normalize()
    b.enticed = null
  }
  if (world.isLive) return alarmSchool(world, nearby)
  // A short reaction delay prevents a whole school from turning on one tick.
  // Only directly frightened animals transmit the signal.
  for (const b of animals) {
    if (!b.shoal || b.respawn > 0 || b.panic > 0 || b.alarm > 0) continue
    for (const a of nearby?.[b.slot] ?? animals) {
      if (a.id !== b.id || !a.danger || a.panic <= 0 || a.respawn > 0) continue
      const d = a.p.distanceTo(b.p)
      if (d > 2.08 || world.habitat.occluded(a.p, b.p) || world.time - a.startled < 0.072 + d * 0.078)
        continue
      rememberThreat(world, b, a.riskPoint)
      b.alarmDirection.copy(a.alarmDirection)
      b.warning = 0.89
      b.alarm = 2.4
      b.dodge = world.rng() > 0.5 ? 1 : -1
      world.stats.alerts++
      world.emit('school', a, b)
      break
    }
  }
}

export function intercept(world, a) {
  const b = a.hunting,
    delta = temp.subVectors(b.p, a.mouth),
    d = delta.length()
  const front = delta.dot(a.axis) / Math.max(0.01, d)
  const aim = a.goal
  if (a.unseen > 0) {
    a.goal.copy(a.observed).addScaledVector(a.observedVelocity, Math.min(a.unseen, 0.45))
    a.action = 'search'
    a.mode = '시야에서 놓침'
    return a.profile.cruise * 1.42
  }
  if (a.strategy === 'suction') {
    const ready = (front > 0.469 || d < 0.463) && a.attackTime > 0.113
    if (a.strike <= 0 && a.strikeDelay <= 0 && d < 0.248 * a.length + 0.429 && ready) {
      a.strike = 0.465
      a.strikeDelay = 1.03
      a.attempt++
      world.emit('strike', a, b, { pursuit: a.pursuitId })
    }
    aim.copy(b.p).addScaledVector(b.vel, clamp(d / 3.198, 0.036, 0.599))
    aim.y -= a.profile.offset * a.length
    a.action = a.strike > 0 ? 'strike' : 'chase'
    a.mode = a.strike > 0 ? '입을 벌려 흡입' : '가슴지느러미로 접근'
    return a.profile.burst * (a.strike > 0 ? 0.915 : 0.583)
  }
  if (a.strategy === 'stilts') {
    if (a.attempt === 0 && a.attackTime > 0.111 && (front > 0.14 || d < 0.61)) {
      a.attempt++
      a.strike = 0.624
      world.emit('strike', a, b, { pursuit: a.pursuitId })
    }
    aim.copy(b.p).addScaledVector(b.vel, clamp(d / 2.79, 0.035, 0.328))
    a.action = a.strike > 0 ? 'strike' : 'chase'
    a.mode = a.strike > 0 ? '짧은 돌진' : '지느러미 접기'
    return a.strike > 0 ? a.profile.burst : a.profile.cruise
  }
  if (a.strategy === 'upward') {
    const ready = a.gaze > 0.716 && (front > 0.34 || d < 0.52)
    if (a.strike <= 0 && a.strikeDelay <= 0 && d < 1.187 && ready) {
      a.strike = 0.548
      a.strikeDelay = 1.14
      a.attempt++
      world.emit('strike', a, b, { pursuit: a.pursuitId })
    }
    aim.copy(b.p).addScaledVector(b.vel, clamp(d / 2.86, 0.043, 0.55))
    aim.y -= a.profile.offset * a.length
    a.action = a.strike > 0 ? 'strike' : 'chase'
    a.mode = a.strike > 0 ? '먹이 흡입' : a.gaze < 0.71 ? '위쪽을 주시' : '눈을 앞으로 회전'
    return a.profile.burst * (a.strike > 0 ? 0.948 : 0.468)
  }
  if (a.strategy === 'crush') {
    aim.copy(b.p)
    const ready = (front > 0.36 || d < 0.295) && a.attackTime > 0.19
    if (a.strike <= 0 && a.strikeDelay <= 0 && d < 0.52 && ready) {
      a.strike = 0.85
      a.strikeDelay = 1.34
      a.attempt++
      world.emit('strike', a, b, { pursuit: a.pursuitId })
    }
    a.action = a.strike > 0 ? 'strike' : 'chase'
    a.mode = a.strike > 0 ? '껍데기 깨물기' : '완족동물 접근'
    return a.profile.burst * clamp(0.94 * d, 0.31, 0.861)
  }
  if (a.strategy === 'hover') {
    if (
      a.strike <= 0 &&
      a.strikeDelay <= 0 &&
      d < 1.414 &&
      (front > 0.416 || d < 0.55) &&
      a.attackTime > 0.17
    ) {
      a.strike = 0.558
      a.strikeDelay = 1.046
      a.attempt++
      world.emit('strike', a, b, { pursuit: a.pursuitId })
    }
    aim.copy(b.p).addScaledVector(b.vel, clamp(d / 2.7, 0.076, 0.64))
    a.action = a.strike > 0 ? 'strike' : 'chase'
    a.mode = a.strike > 0 ? '먹이 흡입' : '먹이층 접근'
    return a.profile.burst * (a.strike > 0 ? 0.914 : 0.597)
  }
  const wrap = a.strategy === 'envelop'
  const ambush = a.strategy === 'ambush' || a.strategy === 'lure'
  const gulp = a.strategy === 'gulp'
  const zone = gulp ? 1.686 : wrap ? 1.48 : ambush ? 2.65 : 1.03 + 0.23 * a.length
  const ready = wrap
    ? b.p.y < a.p.y - 0.07 * a.length && overBed(world, a, b.p) && a.attackTime > 0.28
    : (front > 0.58 || d < 0.56) && a.attackTime > (ambush ? 0.09 : 0.28)
  if (a.strike <= 0 && a.strikeDelay <= 0 && d < zone && ready) {
    a.strike = gulp ? 0.819 : wrap ? 0.81 : ambush ? 0.67 : a.strategy === 'jet' ? 0.79 : 0.61
    a.strikeDelay = 1.57
    a.attempt++
    world.emit('strike', a, b, { pursuit: a.pursuitId })
  }
  const attacking = a.strike > 0
  const lead = clamp(d / (a.profile.burst + 0.5), 0.04, 0.83)
  aim.copy(b.p).addScaledVector(b.vel, lead * 0.81)
  aim.y -= a.profile.offset * a.length
  if (gulp) aim.y += 0.071 * a.length * a.grip
  if (wrap) {
    aim.y = b.p.y + a.length * (attacking ? 0.18 : 0.32)
    a.action = attacking ? 'strike' : 'chase'
    a.mode = attacking ? '팔 사이 막으로 덮기' : '먹이 위로 하강'
    return a.profile.burst * (attacking ? 0.87 : 0.56)
  }
  if (ambush && !attacking && d > zone) aim.lerp(a.p, 0.54)
  a.action = attacking ? 'strike' : ambush ? 'wait' : 'chase'
  a.mode = attacking
    ? a.strategy === 'lure'
      ? '턱을 내밀어 흡입'
      : gulp
        ? '큰입으로 삼키기'
        : '돌진'
    : ambush
      ? '매복 중'
      : '추적 중'
  return attacking ? a.profile.burst : ambush ? 0.32 : a.profile.burst * 0.67
}

function capture(world, a, b) {
  // Snapshot the victim's position for a brief physical draw into the jaws.
  const pursuit = a.hunting === b && a.pursuitId ? a.pursuitId : ++world.nextPursuit
  // Same contact in both isolated trials. A resistant exoskeleton
  // escapes the grasp without receiving a capture or nutrition credit.
  if (world.experiment === 'slip' && a.experimentalPrey === b) {
    stopChase(world, a, 'cancel')
    a.experimentalPrey = null
    a.misses++
    a.cooldown = 12
    a.release = 0.93
    a.releaseGrip = a.grip
    a.vel.multiplyScalar(0.19)
    a.mode = '부속지에서 미끄러짐'
    b.danger = null
    b.alarmDirection.subVectors(b.p, a.p).normalize()
    b.panic = 1.51
    b.startled = world.time
    b.slipped = world.time
    b.contactSide = (a.mouth.x - b.p.x) * sin(b.yaw) + (a.mouth.z - b.p.z) * cos(b.yaw) < 0 ? -1 : 1
    b.escapes++
    world.stats.escapes++
    world.emit('slip', a, b, { p: b.p, pursuit })
    return
  }
  b.from = b.p.clone()
  beginMeal(world, a, b, pursuit)
  b.captor = a
  b.respawn = 19 + world.rng() * 29
  b.danger = null
  b.mode = '포획됨'
  b.vel.setScalar(0)
  b.food = null
  b.lureTarget = null
  stopChase(world, b, 'cancel')
  stopChase(world, a, 'capture')
  a.bite = a.biteSpan = 0.56
  a.mode = a.strategy === 'crush' ? '껍데기 물어 떼기' : a.strategy === 'envelop' ? '먹이 감싸기' : '섭식 중'
  // Allow time to detach a bulky shell. There is no evidence that a
  // closed valve by itself determined the handling time.
  a.feeding = a.strategy === 'crush' ? 2.1 + (4.1 * b.length) / a.length : 2.1
  if (a.strategy === 'suction') swallowAmphipod(world, a, b)
  else {
    a.satiety = clamp(a.satiety + 0.32 + (0.49 * b.length) / a.length, 0, 1)
    a.cooldown = Math.max(9, a.cooldown)
  }
  a.captures++
  a.meals++
  world.catches++
  world.emit('capture', a, b, { pursuit })
  const { cut, chips } = a.handling.profile
  if (
    !cut &&
    !chips &&
    a.strategy !== 'lure' &&
    a.strategy !== 'crush' &&
    a.strategy !== 'suction' &&
    a.strategy !== 'gulp'
  )
    world.field.patch(a.mouth, 'remains', b.length > 1.25 ? 3 : 1, 'hunt', pursuit)
  for (const other of world.animals) {
    if (other.hunting === b) stopChase(world, other, 'cancel')
    if (other.lureTarget === b) other.lureTarget = null
    if (other.returning === b) other.returning = null
  }
}

const jawAtContact = vec(),
  preyAtContact = vec(),
  centerAtContact = vec()

export function resolveHunts(world) {
  if (!world.hunt) return
  const claims = world.huntClaims
  claims.length = 0
  for (const a of world.animals) {
    const pilot = world.player === a
    if (a.respawn > 0 || a.feeding > 0 || (!pilot && (!a.hunting || a.strike <= 0))) continue
    for (const b of pilot ? world.animals : [a.hunting]) {
      if (b.riding || !canEat(a, b)) continue
      if (a.strategy === 'lure' && (a.display > 0 || a.grip > -0.18)) continue
      if (a.strategy === 'suction' && a.grip < 0.423) continue
      if (a.strategy === 'gulp' && a.grip < 0.363) continue
      const contact = a.mouth.distanceTo(b.p)
      // A cutting plate or tooth whorl must engage the prey itself.
      // The broader grasp radius would include the brow and the chin.
      const reach =
        a.id === 'dunkleo' || a.id === 'helicoprion'
          ? 0.045 * a.length + 0.51 * b.radius
          : a.strategy === 'suction'
            ? 0.062 * a.length + 0.453 * b.radius
            : a.strategy === 'gulp'
              ? a.length * (0.058 + 0.077 * a.grip) + 0.48 * b.radius
              : a.strategy === 'envelop'
                ? 0.258 * a.length + b.radius * 0.59
                : a.strategy === 'probe'
                  ? 0.218 * a.length + 0.5 * b.radius
                  : clamp(0.11 + 0.085 * a.length + 0.57 * b.radius, 0.21, 0.81)
      const at = impact(a.mouth, b.p, a.lastMouth, b.lastPosition, reach)
      if (at === Infinity) continue
      const through = contact > reach
      const jaw = through ? jawAtContact.lerpVectors(a.lastMouth, a.mouth, at) : a.mouth
      const victim = through ? preyAtContact.lerpVectors(b.lastPosition, b.p, at) : b.p
      const center = through ? centerAtContact.lerpVectors(a.lastPosition, a.p, at) : a.p
      if (world.habitat.occluded(jaw, victim) || world.habitat.occluded(center, jaw)) continue
      if (temp.subVectors(victim, center).dot(a.axis) < 0 && a.strategy !== 'envelop') continue
      if (a.strategy === 'envelop' && (victim.y > center.y - 0.06 * a.length || !overBed(world, a, victim)))
        continue
      claims.push({ actor: a, b, at, distance: contact })
    }
  }
  if (claims.length > 1) claims.sort(byContact)
  for (const { actor: a, b } of claims) {
    if (a.respawn <= 0 && a.feeding <= 0 && b.respawn <= 0) capture(world, a, b)
  }
}
