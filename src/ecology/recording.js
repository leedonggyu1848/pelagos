import { bodyControls } from '../behavior/routines.js'
import { feedingChannels } from '../feeding/load.js'
import { spines } from '../models/swimming.js'
import { turnChannels, trackTurn } from './attention.js'
import { direction } from './encounters.js'
import { processing } from '../feeding/processing.js'
import { profiles } from './traits.js'
import { prey } from '../data.js'
import { vec } from '../geometry.js'
import { clamp, lerp } from './habitat.js'
import { ribbonSize, ribbons, saveArms, loadArms } from './ribbons.js'
import { THREAD_SIZE, filaments, saveThreads, loadThreads } from './filaments.js'
import { createGait, advanceGait } from './gait.js'
import { newStroke, reverseSpan, advanceStroke, saveStroke, loadStroke, pickupBounds } from './propulsion.js'
import { STEP } from './world.js'

// Store transforms, animation phases, water and particles, not video. The
// viewing camera is independent, and playback cannot advance or rewind the
// random number stream. Slot generations prevent interpolation across arrivals.
const PERIOD = STEP * 2
export const HISTORY_SECONDS = 90
const CAPACITY = Math.round(HISTORY_SECONDS / PERIOD) + 1
const COMMON = [
  'yaw',
  'pitch',
  'bank',
  'heartbeat',
  'yawRate',
  'grip',
  'flash',
  'panic',
  'respawn',
  'entering',
  'generation',
  'satiety',
  'endurance',
]
const GENERATION = 6 + COMMON.indexOf('generation')
const RESPAWN = 6 + COMMON.indexOf('respawn')
const FLASH = 6 + COMMON.indexOf('flash')
// Grip blends between legs bearing weight and the carried or folded
// pose. In the latter the body, including a host's tilt, moves the toes.
const STANCE = ['yaw', 'pitch', 'bank', 'grip'].map((name) => ({ name, key: 6 + COMMON.indexOf(name) }))
const FOOD_SIZE = 4
const FOOT_SCALE = 16384
const next = vec()
const edible = new Set(Object.values(prey).flat())
const cutPrey = new Set(
  Object.entries(prey).flatMap(([id, targets]) =>
    processing[profiles[id].feeding.process].cut ? targets : []
  )
)

function hostSlot(a) {
  const host = a.carrier || a.host
  return host ? (host.slot + 1) * (a.riding || a.hiddenAmongArms ? 1 : -1) : 0
}

function restoreHost(animals, a, value) {
  const host = value ? animals[Math.abs(value) - 1] : null
  if (a.strategy === 'ride') {
    if (a.carrier?.passenger === a) a.carrier.passenger = null
    a.riding = value > 0
    a.carrier = host
    if (a.riding) host.passenger = a
  } else {
    a.host = host
    a.hiddenAmongArms = value > 0
  }
}

function saveBody(a, names, body, n) {
  a.p.toArray(body, n)
  a.vel.toArray(body, n + 3)
  for (let j = 0; j < names.length; j++) body[n + j + 6] = a[names[j]]
}

// Normalized joint controls use signed fixed point. The largest error in
// either direction is half a step (1 / 65534). Midpoints share the same
// layout at the end of an existing sparse sample, without another array.
const CONTROL_SCALE = 32767
function saveControls(a, names, values, start) {
  for (let i = 0; i < names.length; i++)
    values[start + i] = Math.round(clamp(a[names[i]], -1, 1) * CONTROL_SCALE)
}

function saveFeet(values, target, offset) {
  for (let j = 0; j < values.length; j++) target[offset + j] = Math.round(values[j] * FOOT_SCALE)
}

// A short swing can peak entirely between two 15 Hz samples. Keep its
// origin and heading with the feet so a planted toe stays in world space.
// Blend from the nearer full frame towards the step stored on the left.
function readStep(a, track, base, left, weight) {
  const { offset, step, feet } = track
  a.p.fromArray(base.body, offset).lerp(next.fromArray(left.body, step), weight)
  for (let i = 0; i < STANCE.length; i++) {
    const { name, key } = STANCE[i]
    a[name] = lerp(base.body[offset + key], left.body[step + 3 + i], weight)
  }
  const { current, previous } = a.gait
  const mid = feet + current.length
  for (let j = 0; j < current.length; j++)
    previous[j] = current[j] = lerp(base.feet[feet + j], left.feet[mid + j], weight) / FOOT_SCALE
}

// Add a full 30 Hz midpoint only for slots in rapid motion or crossing
// discrete boundaries. Ordinary swimming and particles stay at 15 Hz.
function needsMidpoint(w, a, body, n) {
  return (
    a.strike > 0 ||
    a.flip > 0 ||
    a.release > 0 ||
    a.swallow > 0 ||
    a.handling ||
    a.bite > 0 ||
    a === w.player ||
    (a.strategy === 'skip' && (a.panic > 0 || a.vel.lengthSq() > 0.49)) ||
    a.flash > body[n + FLASH] ||
    (a.profile.shellTrial && (w.experiment || w.time - a.slipped < 0.6)) ||
    a.generation !== body[n + GENERATION] ||
    a.respawn > 0 !== body[n + RESPAWN] > 0
  )
}

// A slot retains its anatomy across generations. Store each special
// movement only for the animals that use it, leaving a common prefix for
// quick access to position and generation when drawing a trail.
function channels(a) {
  const names = [...COMMON]
  if (edible.has(a.id)) names.push('swallow', 'cut')
  else if (a.profile.shellTrial) names.push('swallow') // shell experiment only
  if (cutPrey.has(a.id) || a.profile.shellTrial || a.strategy === 'valve') names.push('portion')
  if (a.profile.feeding.transfer === 'ventral') names.push('chew')
  if (reverseSpan(a)) names.push('flip')
  if (pickupBounds[a.id]) names.push('dip')
  if (a.pincers) names.push('claw', 'clawFold')
  if (a.profile.shellTrial || a.strategy === 'valve') names.push('fracture')
  if (a.strategy === 'gulp') names.push('inflation')
  if (a.strategy === 'upward') names.push('gaze')
  if (a.profile.countershade) names.push('radiance')
  if (a.bait) names.push('lure', 'extension')
  if (a.anchored) names.push('leanX', 'leanZ')
  if (a.strategy === 'fan') names.push('fanX', 'fanZ')
  if (a.profile.symbiosis) names.push('exchange')
  return names
}

export class Recording {
  constructor(world) {
    this.world = world
    this.frames = new Array(CAPACITY)
    this.particles = new WeakMap()
    this.bodySize = 0
    this.controlSize = 0
    this.tracks = world.animals.map((a) => {
      const offset = this.bodySize
      const names = channels(a)
      this.bodySize += 6 + names.length
      const control = this.controlSize
      const controls = spines[a.id] ? [...turnChannels] : []
      if (spines[a.id] && prey[a.id]) controls.push(...feedingChannels)
      if ((world.isLive || world.lab) && !a.anchored) controls.push(...bodyControls)
      this.controlSize += controls.length
      return { offset, names, control, controls }
    })
    this.last = -1
    this.objects = world.animals.map((a) => ({
      ...a,
      behavior: { state: a.behavior.state },
      life: null,
      routine: null,
      p: vec(),
      vel: vec(),
      mouth: vec(),
      axis: vec(),
      previous: { p: vec() },
    }))
    // Each walker gets two adjacent sets of signed 16-bit offsets and
    // its intermediate position, rotation and grip. Reuse the same
    // frame buffers without allocating an object per moving leg.
    this.walkers = []
    this.footSize = 0
    for (const a of world.animals) {
      const gait = createGait(a)
      if (!gait) continue
      a.gait = gait
      this.objects[a.slot].gait = {
        feet: gait.feet.map(({ rest }) => ({ rest })),
        previous: new Float32Array(gait.current.length),
        current: new Float32Array(gait.current.length),
      }
      this.walkers.push({ a, offset: this.footSize })
      const track = this.tracks[a.slot]
      track.feet = this.footSize
      track.step = this.bodySize
      this.footSize += 2 * gait.current.length
      this.bodySize += 3 + STANCE.length
    }
    this.swimmers = world.animals.filter((a) => !a.anchored && (!a.low || a.profile.locomotion.swimmingFins))
    this.swimmers.forEach((a, i) => {
      a.stroke = newStroke()
      a.strokeGeneration = null
      this.objects[a.slot].stroke = newStroke()
      this.tracks[a.slot].stroke = 4 * i
    })
    this.companions = world.animals.filter((a) => a.strategy === 'ride' || a.strategy === 'escort')
    this.companions.forEach((a, i) => (this.tracks[a.slot].companion = i))
    for (const a of world.animals) {
      const track = this.tracks[a.slot]
      track.midFeet = 6 + track.names.length
      track.midStroke = track.midFeet + (a.gait?.current.length || 0)
      track.midControl = track.midStroke + (a.stroke ? 4 : 0)
      track.midSize = track.midControl + track.controls.length
    }
    this.jellies = world.animals.filter((a) => a.arms)
    for (const a of this.jellies) this.objects[a.slot].arms = ribbons()
    this.threaded = world.animals.filter((a) => a.strands)
    for (const a of this.threaded) this.objects[a.slot].strands = filaments()
    this.preview = {
      field: { food: [] },
      animals: this.objects,
      effects: [],
      habitat: world.habitat,
    }
    this.foodPool = []
    this.write()
  }
  write() {
    const w = this.world
    let arcs = null
    for (const { a } of this.walkers) {
      advanceGait(a, w.habitat, STEP)
      if (a.gait.arcs) (arcs ??= [])[a.slot] = a.gait.arcs
    }
    for (const a of this.swimmers) {
      trackTurn(a, STEP)
      advanceStroke(a, w.time, STEP)
    }
    if (w.ticks % 2 !== 0 && this.last >= 0) {
      const left = this.frames[this.last % CAPACITY]
      left.hasSteps = true
      left.toStep = arcs
      for (const a of w.animals) {
        const { offset, names, companion, midSize, midFeet, midStroke, step, feet, midControl, controls } =
          this.tracks[a.slot]
        const host = companion == null ? 0 : hostSlot(a)
        const changed = companion != null && (host !== left.hosts[companion] || a.dismount)
        if (!changed && left.states[a.slot] === a.behavior.state && !needsMidpoint(w, a, left.body, offset)) {
          if (a.gait) {
            a.p.toArray(left.body, step)
            for (let i = 0; i < STANCE.length; i++) left.body[step + 3 + i] = a[STANCE[i].name]
            saveFeet(a.gait.current, left.feet, feet + a.gait.current.length)
          }
          continue
        }
        // Slots are visited in the same order when recording and seeking.
        // A single sparse row stores the body and any extra joint samples.
        const body = new Float32Array(midSize)
        saveBody(a, names, body, 0)
        if (a.gait) body.set(a.gait.current, midFeet)
        if (a.stroke) saveStroke(a, body, midStroke)
        saveControls(a, controls, body, midControl)
        left.between.push({ slot: a.slot, body, mode: a.mode, state: a.behavior.state, host })
      }
      if (w.effects.at(-1)?.time > left.t) left.earlyEffects = w.effects.slice()
      return
    }
    this.last++
    const i = this.last % CAPACITY
    const f =
      this.frames[i] ??
      (this.frames[i] = {
        arms: this.jellies.map(() => new Float32Array(ribbonSize)),
        threads: this.threaded.map(() => new Float32Array(THREAD_SIZE)),
        feet: new Int16Array(this.footSize),
        controls: new Int16Array(this.controlSize),
        strokes: new Uint8Array(this.swimmers.length * 4),
        body: new Float32Array(this.bodySize),
        between: [],
        modes: [],
        states: [],
        hosts: new Int16Array(this.companions.length),
        food: new Float32Array(0),
        particles: [],
        effects: [],
        wakes: [],
      })
    f.between.length = 0
    f.hasSteps = false
    f.toFrame = arcs
    f.toStep = null
    f.earlyEffects = null
    for (const a of this.swimmers) saveStroke(a, f.strokes, this.tracks[a.slot].stroke)
    for (const { a, offset } of this.walkers) saveFeet(a.gait.current, f.feet, offset)
    // Positive slot numbers mean sheltered. Negative means approaching.
    this.companions.forEach((a, i) => {
      f.hosts[i] = hostSlot(a)
    })
    this.jellies.forEach((a, k) => saveArms(a, f.arms[k]))
    this.threaded.forEach((a, k) => saveThreads(a, f.threads[k]))
    f.t = w.time
    f.tide = w.habitat.tide
    f.tissue = w.carcass?.tissue ?? 0
    f.light = w.habitat.sun
    f.current = w.habitat.current
    for (const a of w.animals) {
      const { offset: n, names, control, controls } = this.tracks[a.slot]
      saveControls(a, controls, f.controls, control)
      saveBody(a, names, f.body, n)
      f.states[a.slot] = a.behavior.state
      f.modes[a.slot] = a.mode
    }
    const food = w.field.food
    if (food.length * FOOD_SIZE > f.food.length) f.food = new Float32Array((food.length + 8) * FOOD_SIZE)
    f.count = 0
    f.releases = null
    for (const item of food) {
      if (item.gone) continue
      // Position and remaining life change. Share one detached description
      // between frames without retaining any live particle or its vectors.
      let tag = this.particles.get(item)
      if (!tag) {
        const { serial, kind, origin, phase, size } = item
        tag = { serial, kind, origin, phase, size }
        this.particles.set(item, tag)
        // Pellets released on an odd tick have already drifted one step by
        // this frame. Keep their original position for that half interval.
        if (item.releasedAt > f.t - PERIOD && item.releasedAt < f.t) {
          const releases = (f.releases ??= [])
          releases.push({ index: f.count, from: item.before.clone() })
        }
      }
      const k = f.count * FOOD_SIZE
      f.particles[f.count++] = tag
      item.p.toArray(f.food, k)
      f.food[k + 3] = item.life
    }
    f.particles.length = f.count
    f.wakes.length = 0
    for (const wake of w.wakes) f.wakes.push(wake)
    f.effects.length = 0
    for (const e of w.effects) f.effects.push(e)
  }
  get earliest() {
    return Math.max(0, this.last - CAPACITY + 1) * PERIOD
  }
  get latest() {
    return this.last * PERIOD
  }
  available(event) {
    return this.latest >= 0.35 && event.time >= this.earliest + 0.23 && event.time <= this.latest + 1e-6
  }
  // Read only this slot and generation. Never connect an arriving animal to
  // the last position of an earlier inhabitant of its slot.
  path(actor, time, points, duration) {
    const start = this.tracks[actor.slot].offset
    const first = Math.max(0, this.last - CAPACITY + 1, Math.ceil((time - duration) / PERIOD))
    const last = Math.min(this.last, Math.floor(time / PERIOD))
    let count = 0
    for (let k = first; k <= last && count < points.length - 1; k++) {
      const frame = this.frames[k % CAPACITY]
      if (frame.body[start + GENERATION] !== actor.generation || frame.body[start + RESPAWN] > 0) continue
      const p = points[count++]
      p.fromArray(frame.body, start)
      p.sampleTime = frame.t
    }
    if (
      actor.respawn <= 0 &&
      actor.mesh.visible &&
      (!count || time - points[count - 1].sampleTime > 0.0001)
    ) {
      const p = points[count++]
      p.copy(actor.mesh.position)
      p.sampleTime = time
    }
    return count
  }
  read(time) {
    // A tick time computed by repeated addition can be one ULP below
    // the boundary. Keep discrete events on the tick which emitted them.
    const tick = time / STEP
    const frame = clamp(
      (Math.abs(tick - Math.round(tick)) < 1e-7 ? Math.round(tick) : tick) / 2,
      Math.max(0, this.last - CAPACITY + 1),
      this.last
    )
    const lower = Math.floor(frame),
      mix = frame - lower
    const left = this.frames[lower % CAPACITY]
    const right = this.frames[Math.min(this.last, lower + 1) % CAPACITY]
    const arcs = mix < 0.5 ? left.toStep : right.toFrame
    let cursor = 0
    for (const a of this.objects) {
      const {
        offset: start,
        names,
        midFeet,
        midStroke,
        companion,
        controls,
        control,
        midControl,
      } = this.tracks[a.slot]
      const middle = left !== right && left.between[cursor]?.slot === a.slot && left.between[cursor++]
      const second = middle && mix >= 0.5
      const l = second ? middle.body : left.body,
        r = middle && !second ? middle.body : right.body
      const n = second ? 0 : start,
        end = middle && !second ? 0 : start
      const changed = l[n + GENERATION] !== r[end + GENERATION]
      const t = changed ? 0 : middle ? 2 * mix - (second ? 1 : 0) : mix
      a.p.fromArray(l, n).lerp(next.fromArray(r, end), t)
      a.vel.fromArray(l, n + 3).lerp(next.fromArray(r, end + 3), t)
      a.behavior.state = second ? middle.state : left.states[a.slot]
      a.mode = second ? middle.mode : left.modes[a.slot]
      if (companion != null) restoreHost(this.objects, a, second ? middle.host : left.hosts[companion])
      for (let i = 0; i < names.length; i++) {
        const name = names[i],
          k = 6 + i
        const discrete =
          name === 'respawn' ||
          name === 'generation' ||
          name === 'claw' ||
          (name === 'flash' && r[end + k] > l[n + k]) ||
          (name === 'flip' && r[end + k] > l[n + k]) ||
          (name === 'swallow' && l[n + RESPAWN] <= 0)
        a[name] = discrete ? l[n + k] : lerp(l[n + k], r[end + k], t)
      }
      for (let i = 0; i < controls.length; i++) {
        const before = second ? middle.body[midControl + i] : left.controls[control + i]
        const after = middle && !second ? middle.body[midControl + i] : right.controls[control + i]
        a[controls[i]] = lerp(before, after, t) / CONTROL_SCALE
      }
      if (a.stroke) {
        const i = this.tracks[a.slot].stroke
        loadStroke(
          a,
          second ? middle.body : left.strokes,
          second ? midStroke : i,
          middle && !second ? middle.body : right.strokes,
          middle && !second ? midStroke : i,
          t
        )
      }
      if (a.gait) {
        a.gait.arcs = arcs?.[a.slot]
        a.gait.arcTime = (mix * 2) % 1
      }
      if (a.gait && left.hasSteps && !middle && t > 0) {
        readStep(a, this.tracks[a.slot], mix < 0.5 ? left : right, left, 2 * Math.min(mix, 1 - mix))
      } else if (a.gait) {
        const feet = this.tracks[a.slot].feet
        const gait = a.gait
        for (let j = 0; j < gait.current.length; j++) {
          const from = second ? middle.body[midFeet + j] : left.feet[feet + j] / FOOT_SCALE
          const to = middle && !second ? middle.body[midFeet + j] : right.feet[feet + j] / FOOT_SCALE
          gait.previous[j] = gait.current[j] = lerp(from, to, t)
        }
      }
      a.previous.p.copy(a.p)
      direction(a)
      Object.assign(a.previous, { phase: a.heartbeat, yaw: a.yaw, pitch: a.pitch, bank: a.bank })
    }
    this.jellies.forEach((a, k) => loadArms(this.objects[a.slot], left.arms[k], right.arms[k]))
    this.threaded.forEach((a, k) => loadThreads(this.objects[a.slot], left.threads[k], right.threads[k], mix))
    const f = left,
      food = this.preview.field.food
    const effects = (mix >= 0.5 && left.earlyEffects) || left.effects
    food.length = 0
    // Removing a consumed particle shifts every subsequent index. FoodField
    // appends in serial order, so a linear merge finds each survivor.
    let j = 0
    for (let i = 0; i < f.count; i++) {
      const v = this.foodPool[i] ?? (this.foodPool[i] = { p: vec() })
      const k = i * FOOD_SIZE
      v.p.fromArray(f.food, k)
      const tag = f.particles[i]
      while (j < right.count && right.particles[j].serial < tag.serial) j++
      if (right.particles[j] === tag) {
        const next = j++ * FOOD_SIZE
        v.p.x = lerp(v.p.x, right.food[next], mix)
        v.p.y = lerp(v.p.y, right.food[next + 1], mix)
        v.p.z = lerp(v.p.z, right.food[next + 2], mix)
      } else {
        const taken = right.effects.find(
          (e) => e.particle === tag.serial && (e.type === 'intake' || e.type === 'jelly')
        )
        if (taken) {
          if (taken.time <= frame * PERIOD + 1e-8) continue
          v.p.lerp(taken.p, (frame * PERIOD - left.t) / (taken.time - left.t))
        }
      }
      v.kind = tag.kind
      v.origin = tag.origin
      v.phase = tag.phase
      v.size = tag.size
      v.life = f.food[k + 3]
      v.serial = tag.serial
      food.push(v)
    }
    if (mix >= 0.5 && right.releases) {
      let i = f.count
      for (const { index, from } of right.releases) {
        const v = this.foodPool[i] ?? (this.foodPool[i] = { p: vec() })
        const k = index * FOOD_SIZE
        Object.assign(v, right.particles[index])
        v.p.fromArray(right.food, k).lerp(from, 2 * (1 - mix))
        v.life = right.food[k + 3] + PERIOD * (1 - mix)
        food.push(v)
        i++
      }
    }
    this.preview.wakes = f.wakes
    this.preview.effects = effects
    this.preview.alpha = mix
    this.preview.light = lerp(left.light, right.light, mix)
    this.preview.tissue = lerp(left.tissue, right.tissue, mix)
    this.preview.tide = lerp(left.tide, right.tide, mix)
    this.preview.current = lerp(left.current, right.current, mix)
    return this.preview
  }
}
