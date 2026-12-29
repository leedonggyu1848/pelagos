import { controller } from '../behavior/controller.js'
import { MIN_POPULATION, MAX_POPULATION } from './range.js'
import { prey } from '../data.js'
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

export function population(zone, habitat, seed, target, sites, offshore = 0) {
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
    // Keep the same fields on every slot, even before the first meal,
    // chase or replay. Adding them in encounter order gives the hot tick
    // and recording loops dozens of different object layouts to read.
    const a = {
      id,
      slot,
      originalSlot: null,
      generation: 1,
      hero: !slot,
      life: null,
      length,
      profile: spec,
      strategy: spec.strategy,
      radius,
      low: spec.low,
      anchored: spec.anchored,
      hold: 0,
      leanX: 0,
      fanX: 0,
      fanZ: 0,
      leanZ: 0,
      shoal: spec.school,
      group,
      site: null,
      station: null,
      route: null,
      neighbors: 0,
      phase: traits() * 6.28,
      variation: 0.9 + 0.2 * traits(),
      spawnYaw: yaw,
      yaw,
      pitch: 0,
      bank: 0,
      yawRate: 0,
      p,
      supportBed: spec.strategy === 'stilts' ? habitat : null,
      edge: null,
      home: p.clone(),
      goal: p.clone(),
      roam: p.clone(),
      axis: spec.anchored ? vec(0, 1, 0) : vec(cos(yaw), 0, -sin(yaw)),
      mouth: vec(),
      pincers:
        spec.strategy === 'pincer' ? [-1, 1].map((side) => ({ side, tip: vec(), previous: vec() })) : null,
      lastAxis: vec(),
      lastMouth: vec(),
      lastPosition: p.clone(),
      bell:
        spec.strategy === 'veil'
          ? p.clone().addScaledVector(vec(cos(yaw), 0, -sin(yaw)), length * 0.349)
          : null,
      bait: spec.strategy === 'lure' ? vec() : null,
      sieve: spec.sieve
        ? {
            frame: new Quaternion(),
            previous: new Quaternion(),
            scale: vec(...spec.sieve.map((halfSpan) => 1 / (length * halfSpan))),
          }
        : null,
      exchange: 0,
      grip: 0,
      claw: 0,
      clawFold: 0,
      inflation: 0,
      gaze: 0,
      radiance: spec.countershade ? downwelling(habitat, p) : 0,
      vel: vec(),
      steer: vec(),
      stream: vec(),
      avoid: vec(),
      alarmDirection: vec(),
      nextWake: 0,
      swirl: 0,
      siltTravel: 0,
      satiety: slot ? 0.35 + 0.43 * traits() : 0.44,
      endurance: 0.92 + 0.08 * traits(),
      mode: spec.anchored ? '물살 감지' : spec.low ? '해저 탐색' : spec.school ? '무리 유영' : '유영 중',
      action: 'cruise',
      behavior: controller(),
      cooldown: slot ? 5 + traits() * 9 : 7.2,
      roamTime: 0,
      rest: 0,
      alarm: 0,
      panic: 0,
      startled: undefined,
      dodge: 0,
      relays: 0,
      pulseGain: 1,
      pulseMemory: 0,
      previousPulse: null,
      lastPulse: null,
      instinct: traits(),
      distraction: 0,
      warning: 0,
      riskPoint: vec(),
      cautiousUntil: 0,
      returning: null,
      pursuitId: 0,
      flash: 0,
      flashedPursuit: 0,
      respawn: 0,
      entering: 0,
      swallow: 0,
      portion: 1,
      cut: 0,
      fracture: 0,
      chew: 0,
      handling: null,
      captor: null,
      from: null,
      claimed: false,
      contactSide: 0,
      release: 0,
      releaseGrip: 0,
      slipped: undefined,
      feeding: 0,
      lastSuction: -Infinity,
      suctions: 0,
      bite: 0,
      biteSpan: 0.56,
      pickupHeight: null,
      scraping: false,
      knotAnchor: null,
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
      odor: null,
      cue: null,
      nextCue: 0,
      patch: null,
      skipped: null,
      bestApproach: Infinity,
      improvedAt: 0,
      tryAgain: 0,
      attackTime: 0,
      attempt: 0,
      windup: 0,
      routine: null,
      strain: 0,
      still: 0,
      preen: 0,
      flourish: 0,
      recoil: 0,
      gullet: 0,
      bolus: 0,
      retry: null,
      strike: 0,
      strikeDelay: 0,
      flip: 0,
      lure: 0,
      display: 0,
      extension: 1,
      enticed: null,
      flareLure: false,
      inkReady: 0,
      mucusAt: 0,
      emitSpray: null,
      arms: null,
      strands: null,
      host: null,
      hiddenAmongArms: false,
      carrier: null,
      passenger: null,
      riding: false,
      boarded: null,
      dismount: 0,
      retryRide: 0,
      forageUntil: 0,
      // The reference episode starts with the lure already presented.
      presentLure: target == null && spec.strategy === 'lure',
      lureTarget: null,
      inspection: 0,
      captures: 0,
      escapes: 0,
      meals: 0,
      misses: 0,
      heartbeat: traits() * 6.28,
      // Pose and drawing resources are attached only where needed.
      stroke: null,
      strokeGeneration: null,
      turnGeneration: null,
      foreTurn: 0,
      aftTurn: 0,
      lookAcross: 0,
      lookUp: 0,
      dip: 0,
      gait: null,
      previous: null,
      mesh: null,
      threadMesh: null,
      lamp: null,
      halo: null,
      scale: 0,
      beatOffset: 0,
    }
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
  if (target == null) return animals
  resizePopulation(zone, animals, target, sites, spawn, alternate, habitat)
  if (offshore) populateOffshore(zone, habitat, sites, offshore, animals, spawn)
  return animals
}

// Both the trunk and the rock footprint have to be clear, even when
// the bottom here is high enough to stand on a boulder.
function clearSpawn(habitat, animals, a, normal) {
  const { p, radius } = a
  for (const r of habitat.nearRocks(p.x, p.z, radius + 0.037)) {
    if (p.y - radius < r.top && (r.x - p.x) ** 2 + (r.z - p.z) ** 2 < (r.r + radius + 0.037) ** 2)
      return false
  }
  return !animals.some((b) => b !== a && trunkOverlap(a, b, normal) > 0)
}

function resizePopulation(zone, animals, target, sites, spawn, alternate, habitat) {
  if (!Number.isInteger(target) || target < MIN_POPULATION || target > MAX_POPULATION)
    throw new RangeError('Invalid dive population')
  for (const a of animals) a.originalSlot = a.slot
  if (target < animals.length) {
    // Keep one representative of every species. Thin the remaining
    // animals evenly, preserving the order and identity of retained slots.
    const first = new Set()
    const extras = animals.length - zone.list.length
    const keep = target - zone.list.length
    let n = 0
    const retained = animals.filter((a) => {
      if (!first.has(a.id)) {
        first.add(a.id)
        return true
      }
      return Math.floor((++n * keep) / extras) > Math.floor(((n - 1) * keep) / extras)
    })
    retained.forEach((a, i) => (a.slot = i))
    animals.splice(0, animals.length, ...retained)
    return
  }

  const normal = vec()
  const schools = zone.layout.filter((row) => row.count)
  const mobile = animals.filter(
    (a) =>
      !a.anchored &&
      !a.shoal &&
      !['ride', 'escort', 'seep', 'veil', 'lure', 'collector', 'crush'].includes(a.strategy)
  )
  const hunters = mobile.filter((a) => prey[a.id])
  const gatherers = mobile.filter((a) => !prey[a.id])
  const base = animals.length
  while (animals.length < target) {
    const i = animals.length - base
    const siteIndex = i % sites.length
    const wave = Math.floor(i / sites.length)
    const site = sites[siteIndex]
    const school = schools[(siteIndex + Math.floor(wave / 6)) % schools.length]
    const pool = wave % 8 === 4 ? hunters : wave % 4 === 2 ? gatherers : []
    const parent = pool.length ? pool[Math.floor(alternate() * pool.length)] : null
    const id = parent?.id ?? school.id
    const layer = parent?.profile.layer ?? school.layer
    const length = parent
      ? parent.length * (0.83 + 0.18 * alternate())
      : school.smallest + alternate() * school.spread
    const yaw = Math.atan2(site.z, -site.x) + (alternate() - 0.5) * 0.69
    let member
    for (let attempt = 0; attempt < 48; attempt++) {
      const radius = (parent ? 3.6 : 2.55) * Math.sqrt(alternate())
      const bearing = alternate() * 6.283
      const x = site.x + radius * cos(bearing)
      const z = site.z + radius * sin(bearing)
      member = spawn(id, x, layer + alternate() * 1.6 - 0.56, z, length, yaw, siteIndex + 3)
      if (attempt === 47 || clearSpawn(habitat, animals, member, normal)) break
      animals.pop()
    }
    member.site = site
  }
}

// A local school, a second forager and a predator with prey in this
// community. Use each habitat's own specimens for body sizes and layers.
const communities = {
  cambrian: ['pikaia', 'marrella', 'anomalocaris'],
  ordovician: ['conodont', 'saca', 'ortho'],
  silurian: ['birkenia', 'loganellia', 'eurypterus'],
  devonian: ['conodont', 'ammonite', 'shark'],
  carboniferous: ['canobius', 'conodont', 'falcatus'],
  permian: ['palaeoniscum', 'stenoconites', 'helicoprion'],
  edge: ['krill', 'copepod', 'oarfish'],
  twilight: ['lantern', 'hatchet', 'viper'],
  veil: ['lantern', 'shrimp', 'pelican'],
  midnight: ['lantern', 'shrimp', 'pelican'],
  vents: ['shrimp', 'isopod', 'dumbo'],
  fall: ['shrimp', 'alicella', 'grenadier'],
  hadal: ['hirondellea', 'alicella', 'snailfish'],
}

function populateOffshore(zone, habitat, sites, count, animals, spawn) {
  const rng = randomSource(51869 + zone.index)
  const normal = vec()
  const rows = communities[zone.slug].map((id) => {
    const native = zone.layout.filter((row) => row.id === id)
    return native.find((row) => row.count) ?? native.reduce((a, b) => (a.length < b.length ? a : b))
  })
  // Add one swimmer per site per round. Raising the setting preserves
  // earlier slots. The smallest groups share the shelf with two hunters.
  for (let i = 0; i < count; i++) {
    const index = i % sites.length
    const station = sites[index].outer
    const rank = Math.floor(i / sites.length)
    const hunter = rank === (index % 2 ? 3 : 7)
    const row = rows[hunter ? 2 : rank % 4 === 2 ? 1 : 0]
    const length = row.count
      ? row.smallest + rng() * row.spread
      : Math.min(3.8, row.length) * (0.76 + 0.2 * rng())
    const layer = row.layer ?? profiles[row.id].layer
    const yaw = Math.atan2(station.z, -station.x) + (rng() - 0.5) * 0.84
    for (let attempt = 0; ; attempt++) {
      if (attempt === 96) throw new Error('No safe offshore position for ' + row.id)
      const angle = rng() * Math.PI * 2
      const distance = (hunter ? 3.4 : 2.35) * Math.sqrt(rng())
      const x = station.x + cos(angle) * distance * (habitat.trench ? 0.52 : 1)
      const z = station.z + sin(angle) * distance
      const y = layer + 1.42 * (rng() - 0.39)
      const a = spawn(row.id, x, y, z, length, yaw, 3 + sites.length + index)
      if (clearSpawn(habitat, animals, a, normal)) {
        a.station = station
        break
      }
      animals.pop()
    }
  }
}
