import { direction } from './encounters.js'
import { vec } from '../geometry.js'
import { clamp, lerp } from './habitat.js'
import { ribbonSize, ribbons, saveArms, loadArms } from './ribbons.js'
import { THREAD_SIZE, filaments, saveThreads, loadThreads } from './filaments.js'
import { createGait, advanceGait } from './gait.js'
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
  'swallow',
  'cut',
  'generation',
  'satiety',
  'endurance',
]
const GENERATION = 6 + COMMON.indexOf('generation')
const RESPAWN = 6 + COMMON.indexOf('respawn')
const FOOD_SIZE = 4

// A slot retains its anatomy across generations. Store each special
// movement only for the animals that use it, leaving a common prefix for
// quick access to position and generation when drawing a trail.
function channels(a) {
  const names = [...COMMON]
  if (a.id === 'shark' || a.id === 'stenoconites' || a.id === 'trilobite' || a.id === 'neospirifer')
    names.push('portion')
  if (a.id === 'anomalocaris') names.push('chew')
  if (a.pincers) names.push('claw', 'clawFold')
  if (a.id === 'trilobite' || a.id === 'neospirifer') names.push('fracture')
  if (a.strategy === 'gulp') names.push('inflation')
  if (a.strategy === 'upward') names.push('gaze')
  if (a.profile.countershade) names.push('radiance')
  if (a.bait) names.push('lure', 'extension')
  if (a.anchored) names.push('leanX', 'leanZ')
  if (a.profile.symbiosis) names.push('exchange')
  return names
}

export class Recording {
  constructor(world) {
    this.world = world
    this.frames = new Array(CAPACITY)
    this.particles = new WeakMap()
    this.bodySize = 0
    this.tracks = world.animals.map((a) => {
      const offset = this.bodySize
      const names = channels(a)
      this.bodySize += 6 + names.length
      return { offset, names }
    })
    this.last = -1
    this.objects = world.animals.map((a) => ({
      ...a,
      p: vec(),
      vel: vec(),
      mouth: vec(),
      axis: vec(),
      previous: { p: vec() },
    }))
    // One signed 16-bit value per component, only for legs that touch the bed.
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
      this.footSize += gait.current.length
    }
    this.companions = world.animals.filter((a) => a.strategy === 'ride' || a.strategy === 'escort')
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
    for (const { a } of this.walkers) advanceGait(a, w.habitat, STEP)
    if (w.ticks % 2 !== 0) return
    this.last++
    const i = this.last % CAPACITY
    const f =
      this.frames[i] ??
      (this.frames[i] = {
        arms: this.jellies.map(() => new Float32Array(ribbonSize)),
        threads: this.threaded.map(() => new Float32Array(THREAD_SIZE)),
        feet: new Int16Array(this.footSize),
        body: new Float32Array(this.bodySize),
        modes: [],
        hosts: new Int16Array(this.companions.length),
        food: new Float32Array(0),
        particles: [],
        effects: [],
        wakes: [],
      })
    for (const { a, offset } of this.walkers) {
      const values = a.gait.current
      for (let j = 0; j < values.length; j++) f.feet[offset + j] = Math.round(values[j] * 16384)
    }
    // Positive slot numbers mean sheltered. Negative means approaching.
    this.companions.forEach((a, i) => {
      const host = a.carrier || a.host
      f.hosts[i] = host ? (host.slot + 1) * (a.riding || a.hiddenAmongArms ? 1 : -1) : 0
    })
    this.jellies.forEach((a, k) => saveArms(a, f.arms[k]))
    this.threaded.forEach((a, k) => saveThreads(a, f.threads[k]))
    f.t = w.time
    f.tide = w.habitat.tide
    f.tissue = w.carcass?.tissue ?? 0
    f.light = w.habitat.sun
    f.current = w.habitat.current
    for (const a of w.animals) {
      const { offset: n, names } = this.tracks[a.slot]
      a.p.toArray(f.body, n)
      a.vel.toArray(f.body, n + 3)
      for (let j = 0; j < names.length; j++) f.body[n + j + 6] = a[names[j]]
      f.modes[a.slot] = a.mode
    }
    const food = w.field.food
    if (food.length * FOOD_SIZE > f.food.length) f.food = new Float32Array((food.length + 8) * FOOD_SIZE)
    f.count = 0
    for (const item of food) {
      if (item.gone) continue
      // Position and remaining life change. Share one detached description
      // between frames without retaining any live particle or its vectors.
      let tag = this.particles.get(item)
      if (!tag) {
        const { serial, kind, origin, phase, size } = item
        tag = { serial, kind, origin, phase, size }
        this.particles.set(item, tag)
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
    const frame = clamp(time / PERIOD, Math.max(0, this.last - CAPACITY + 1), this.last)
    const lower = Math.floor(frame),
      mix = frame - lower
    const left = this.frames[lower % CAPACITY]
    const right = this.frames[Math.min(this.last, lower + 1) % CAPACITY]
    for (const a of this.objects) {
      const { offset: start, names } = this.tracks[a.slot]
      const changed = left.body[start + GENERATION] !== right.body[start + GENERATION]
      const l = changed && mix > 0.5 ? right : left,
        r = changed ? l : right
      a.previous.p.fromArray(l.body, start)
      a.p.fromArray(r.body, start)
      a.vel.fromArray(l.body, start + 3)
      a.mode = l.modes[a.slot]
      for (let i = 0; i < names.length; i++) {
        const name = names[i],
          k = start + 6 + i
        const discrete =
          name === 'respawn' ||
          name === 'generation' ||
          name === 'claw' ||
          (name === 'swallow' && l.body[start + RESPAWN] <= 0)
        a[name] = discrete ? l.body[k] : lerp(l.body[k], r.body[k], mix)
      }
      direction(a)
      Object.assign(a.previous, { phase: a.heartbeat, yaw: a.yaw, pitch: a.pitch, bank: a.bank })
    }
    for (const { a, offset } of this.walkers) {
      const gait = this.objects[a.slot].gait
      const n = gait.current.length
      const generation = this.tracks[a.slot].offset + GENERATION
      const changed = left.body[generation] !== right.body[generation]
      for (let j = 0; j < n; j++) {
        gait.previous[j] = (changed && mix > 0.5 ? right : left).feet[offset + j] / 16384
        gait.current[j] = changed ? gait.previous[j] : right.feet[offset + j] / 16384
      }
    }
    this.companions.forEach(({ slot }, i) => {
      const a = this.objects[slot],
        value = left.hosts[i]
      const host = value ? this.objects[Math.abs(value) - 1] : null
      if (a.strategy === 'ride') {
        if (a.carrier?.passenger === a) a.carrier.passenger = null
        a.riding = value > 0
        a.carrier = host
        if (a.riding) host.passenger = a
      } else {
        a.host = host
        a.hiddenAmongArms = value > 0
      }
    })
    this.jellies.forEach((a, k) => loadArms(this.objects[a.slot], left.arms[k], right.arms[k]))
    this.threaded.forEach((a, k) => loadThreads(this.objects[a.slot], left.threads[k], right.threads[k], mix))
    const f = left,
      food = this.preview.field.food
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
      }
      v.kind = tag.kind
      v.origin = tag.origin
      v.phase = tag.phase
      v.size = tag.size
      v.life = f.food[k + 3]
      v.serial = tag.serial
      food.push(v)
    }
    this.preview.wakes = f.wakes
    this.preview.effects = f.effects
    this.preview.alpha = mix
    this.preview.light = lerp(left.light, right.light, mix)
    this.preview.tissue = lerp(left.tissue, right.tissue, mix)
    this.preview.tide = lerp(left.tide, right.tide, mix)
    this.preview.current = lerp(left.current, right.current, mix)
    return this.preview
  }
}
