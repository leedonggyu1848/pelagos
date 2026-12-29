import { createRoutes, moveGrounds } from './migration.js'
import { newLife } from '../behavior/repertoire.js'
import { socialState } from '../behavior/social.js'
import { stepRoutines } from '../behavior/routines.js'
import { mouthWater } from '../feeding/water.js'
import { mealForces } from '../feeding/load.js'
import { prepareLunge, afterMiss } from '../feeding/pursuit.js'
import { emitEvent, keyOf } from '../behavior/events.js'
import { controller, settleBehavior } from '../behavior/controller.js'
import { OdorField } from './odor.js'
import { propagate } from './pulse.js'
import { watchForagers } from './foraging.js'
import { DEFAULT_POPULATION, INNER_LIMIT, OFFSHORE_COUNTS, feedingGrounds } from './range.js'
import { drawIn } from './suction.js'
import { WhaleFall } from './whale-fall.js'
import { exchange } from './symbiosis.js'
import { adaptLight, downwelling } from './counterlight.js'
import { attend, seekRide, carry } from './companions.js'
import { ribbons, advanceArms } from './ribbons.js'
import { senseDisturbance, sway } from './sessile.js'
import { rejoin } from './reunion.js'
import { moveJoints, ingest } from './anatomy.js'
import { randomSource } from '../geometry.js'
import { Habitat, clamp } from './habitat.js'
import { shedWakes } from './wakes.js'
import { population } from './population.js'
import { resolveMeals } from './contacts.js'
import { filaments, advanceThreads } from './filaments.js'
import { FoodField } from './food.js'
import {
  senseHunting,
  senseRisk,
  resolveHunts,
  updateMouth,
  stopChase,
  preparePilotStrike,
} from './encounters.js'
import { DiveContacts } from './collision.js'
import {
  nearPairs,
  prepareMotion,
  integrate,
  constrain,
  contactPass,
  advanceBeat,
  trackDeflection,
} from './steering.js'

export const STEP = 1 / 30
export class Ecosystem {
  // Live dives use adjustable populations and the full map. The constructor
  // without a target keeps the central reference layout for guide links.
  static live(zone, habitat, { population = DEFAULT_POPULATION, offshore = 0, seed } = {}) {
    return new Ecosystem(zone, habitat, seed, population, { offshore })
  }
  constructor(
    zone,
    habitat = new Habitat(zone),
    seed = 77813 + zone.index,
    target,
    { lab = false, offshore = 0 } = {}
  ) {
    if (!OFFSHORE_COUNTS.includes(offshore) || (offshore && (target == null || lab)))
      throw new RangeError('Invalid offshore population')
    this.zone = zone
    this.seed = seed
    this.habitat = habitat
    this.rng = randomSource(seed)
    this.isLive = target != null
    this.offshore = offshore
    this.lab = lab
    this.social = socialState()
    this.sites = this.isLive ? feedingGrounds(zone) : []
    this.animals = population(zone, habitat, seed + 311, target, this.sites, offshore)
    this.routes = this.isLive ? createRoutes(this) : []
    for (const a of this.animals) a.life = newLife(a, seed)
    this.suctionFeeders = this.animals.filter((a) => a.strategy === 'suction' || a.strategy === 'lure')
    this.player = null
    this.hunt = true
    this.time = 0
    this.ticks = 0
    this.catches = 0
    this.eaten = 0
    this.events = []
    this.mealClaims = []
    this.nearby = []
    this.neighborCells = []
    this.predators = []
    this.huntClaims = []
    this.serial = 0
    this.nextPursuit = 0
    this.lastEvent = {}
    this.history = []
    this.effects = []
    this.pendingWater = []
    this.wakes = habitat.wakes = []
    this.stats = {
      egestions: 0,
      reunions: 0,
      attempts: 0,
      escapes: 0,
      alerts: 0,
      arrivals: 0,
      scavenged: 0,
      offered: 0,
    }
    this.carcass = zone.bed === 'plain' ? new WhaleFall() : null
    this.field = new FoodField(this)
    this.odor = this.isLive && this.zone.deepFloor ? new OdorField() : null
    // Settle the starting layout before the first frame is recorded.
    for (const a of this.animals) constrain(this, a, 0)
    contactPass(this)
    for (const a of this.animals) {
      a.lastPosition.copy(a.p)
      updateMouth(a)
      a.lastAxis.copy(a.axis)
      a.lastMouth.copy(a.mouth)
      if (a.pincers) for (const p of a.pincers) p.previous.copy(p.tip)
      if (a.sieve) a.sieve.previous.copy(a.sieve.frame)
      if (a.strategy === 'veil') {
        a.arms = ribbons()
        advanceArms(this, a, STEP)
      }
      if (a.strategy === 'collector') {
        a.strands = filaments()
        advanceThreads(this, a, STEP)
      }
    }
    this.record()
  }
  get contacts() {
    // Slots belong to one population. Isolated trials can replace the list.
    if (this.colliders?.animals !== this.animals) this.colliders = new DiveContacts(this.animals)
    return this.colliders
  }
  get count() {
    return this.animals.reduce((n, a) => n + (a.respawn <= 0), 0)
  }
  record() {
    const active = this.animals.filter((a) => a.respawn <= 0)
    this.history.push({
      time: this.time,
      alive: active.length,
      hunting: active.filter((a) => a.hunting).length,
      panic: active.filter((a) => a.panic > 0 || a.warning > 0).length,
      captures: this.catches,
      meals: this.eaten,
      food: this.field.food.length,
      satiety: active.reduce((s, a) => s + a.satiety, 0) / Math.max(1, active.length),
    })
    if (this.history.length > 121) this.history.shift()
  }
  emit(type, a, b, extra = {}) {
    return emitEvent(this, type, a, b, extra)
  }
  effect(event) {
    if (event.type === 'strike' || event.type === 'capture' || (event.type === 'intake' && event.drift)) {
      event.water = mouthWater(this, event)
      if (this.isLive || this.lab) this.pendingWater.push(event.water)
    }
    this.effects.push(event)
    if (this.effects.length > 30) this.effects.shift()
  }
  resolve(event) {
    if (!event) return null
    for (const [a, key] of [
      [event.a, event.first],
      [event.b, event.second],
    ]) {
      if (a && a.respawn <= 0 && keyOf(a) === key) return a
    }
    return null
  }
  arrive(a) {
    const r = this.rng
    a.generation++
    a.life = newLife(a, this.seed, this.time)
    a.routine = null
    a.strain = a.still = a.preen = a.flourish = 0
    a.behavior = controller()
    a.lastSuction = -Infinity
    a.suctions = 0
    a.pursuitId = a.cautiousUntil = 0
    a.returning = a.lureTarget = null
    a.odor = a.cue = a.patch = a.handling = a.skipped = null
    a.display = a.pulseMemory = a.relays = 0
    a.flareLure = false
    a.pulseGain = 1
    a.scraping = false
    a.cut = a.chew = a.fracture = a.claw = a.clawFold = 0
    a.portion = 1
    a.nextCue = 0
    a.respawn = 0
    a.entering = 2.57
    const patch = a.station ?? (a.route?.active ? a.route : null)
    // Compressed recolonization restores the original benthic site.
    // A fixed suspension feeder cannot swim in from the edge of the dive.
    if (a.anchored) {
      a.p.copy(a.home)
      a.hold = a.leanX = a.leanZ = 0
      a.yaw = a.spawnYaw
    } else if (patch) {
      // Replacements arrive from the edge of their own feeding patch,
      // including while the school is away from its usual reef.
      const { x, z } = patch
      const side = r() < 0.5 ? -1 : 1
      const flank = (this.habitat.trench ? 1.7 : 3.1) * side
      a.p.set(x + flank, a.profile.layer + r() - 0.5, z + (r() - 0.5) * 4)
    } else if (this.isLive) {
      const site = a.site
      const x = site ? site.x : (r() - 0.5) * (this.habitat.trench ? 6 : 16)
      // Recolonize from the reef margin, even on a much larger dive.
      const z = site?.z > 0 ? INNER_LIMIT - 0.5 : 0.5 - INNER_LIMIT
      a.p.set(x + r() - 0.5, a.profile.layer + r() - 0.5, z)
    } else
      a.p.set(r() > 0.5 ? 1.5 + r() * 4.9 : -1.5 - r() * 4.9, a.profile.layer + r() - 0.5, -8.4 - r() * 1.5)
    if (a.low) a.p.y = this.habitat.height(a.p.x, a.p.z) + a.length * a.profile.clearance + 0.025
    a.vel.setScalar(0)
    if (!a.anchored) {
      const home = patch ?? a.home
      a.yaw = Math.atan2(a.p.z - home.z, home.x - a.p.x)
      a.pitch = a.bank = a.yawRate = 0
    }
    a.satiety = 0.32 + r() * 0.44
    a.endurance = 0.91
    a.variation = 0.89 + r() * 0.22
    a.roamTime = a.rest = a.panic = a.warning = a.alarm = a.feeding = a.swallow = a.attackTime = 0
    a.meals = a.captures = a.misses = a.escapes = 0
    a.hiddenAmongArms = false
    a.knotAnchor = null
    if (a.strategy === 'ride') a.forageUntil = a.retryRide = 0
    a.exchange = a.inkReady = a.inflation = a.gaze = 0
    if (a.profile.countershade) a.radiance = downwelling(this.habitat, a.p)
    a.cooldown = 6.4
    a.captor = a.food = a.danger = a.hunting = a.enticed = a.rival = a.cover = null
    a.flashedPursuit = 0
    a.unseen = a.yieldTime = a.distraction = a.strike = a.strikeDelay = a.bite = a.grip = a.flip = a.flash = 0
    a.release = a.releaseGrip = a.windup = a.recoil = a.gullet = a.bolus = 0
    a.attempt = 0
    a.retry = null
    a.biteSpan = 0.56
    a.pickupHeight = null
    a.edge = null
    this.stats.arrivals++
    if (a.anchored) updateMouth(a, this.time)
    else {
      this.contacts.begin(a)
      constrain(this, a, 0)
    }
    a.lastPosition.copy(a.p)
    a.lastAxis.copy(a.axis)
    a.lastMouth.copy(a.mouth)
    a.previous?.p.copy(a.p)
    this.emit('arrive', a, null)
  }
  tickVitals(a, dt) {
    if (a.respawn > 0) {
      a.respawn -= dt
      if (a.swallow > 0) {
        a.swallow = Math.max(0, a.swallow - dt)
        if (!a.swallow && a.captor?.handling?.prey === a) {
          a.captor.handling = null
          a.captor.chew = 0
        }
      }
      if (a.respawn <= 0) this.arrive(a)
      return
    }
    if (!a.feeding) a.scraping = false
    if (a.profile.countershade) adaptLight(this.habitat, a, dt)
    const effort = a.anchored ? 0 : a.vel.length() / a.profile.burst
    const work = effort * effort
    const rest = a.feeding > 0 || a.rest > 0 || a.still > 0.2
    // Satiety is gut fullness. At low fullness, less food is digested per tick.
    const basal =
      a.profile.passive || a.anchored
        ? 0.0015
        : a.shoal
          ? 0.0031
          : a.low
            ? 0.0037
            : a.strategy === 'probe'
              ? 0.003
              : a.strategy === 'jet'
                ? 0.0038
                : a.strategy === 'lure'
                  ? 0.005
                  : 0.0071
    const metabolism = basal + work * (a.shoal || a.low ? 0.007 : 0.015)
    a.satiety = clamp(a.satiety - dt * metabolism * Math.min(1, a.satiety * 3.4), 0, 1)
    const recovery = rest ? 0.167 : 0.071
    a.endurance = clamp(a.endurance + dt * (recovery - 0.355 * work - 0.013 * Math.abs(a.yawRate)), 0.026, 1)
    if (a.endurance < 0.16 && a.rest <= 0) a.rest = 2.48
    a.cooldown = Math.max(0, a.cooldown - dt)
    a.roamTime -= dt
    if (a.hunting) {
      a.attackTime += dt
      if (a.strike > 0 && a.strike <= dt) afterMiss(this, a)
    }
    for (const name of [
      'bite',
      'display',
      'release',
      'flash',
      'alarm',
      'panic',
      'flip',
      'warning',
      'feeding',
      'strike',
      'strikeDelay',
      'rest',
      'entering',
      'distraction',
      'yieldTime',
    ]) {
      if (a[name] > 0) a[name] = Math.max(0, a[name] - dt)
    }
  }
  sense(dt) {
    this.field.food.forEach((f) => (f.pursuers = 0))
    for (const a of this.animals) if (a.strategy === 'escort' && a.respawn <= 0) attend(this, a)
    for (const a of this.animals) if (a.strategy === 'ride' && !a.routine) seekRide(this, a)
    senseHunting(this, dt, this.nearby)
    senseRisk(this, this.nearby)
    for (const a of this.animals) {
      if (a.respawn > 0) continue
      if (a.anchored) {
        senseDisturbance(this, a, this.nearby[a.slot])
        continue
      }
      if (!a.routine) rejoin(this, a)
      if (
        a.routine ||
        a.carrier ||
        a.panic > 0 ||
        a.warning > 0 ||
        a.hunting ||
        a.enticed ||
        a.returning ||
        a.yieldTime > 0 ||
        this.player === a
      )
        a.odor = a.food = a.cue = null
      else {
        a.food = this.field.select(a)
        this.odor?.detect(this, a)
        if (a.food) a.cue = null
        else if (this.isLive) watchForagers(this, a, this.nearby[a.slot])
      }
    }
  }
  pulse(point) {
    if (this.time < (this.nextPulse || 0)) return false
    this.emit('pulse', null, null, { p: point })
    this.nextPulse = this.time + 1.26
    return true
  }
  setPredation(enabled) {
    this.hunt = enabled
    if (!enabled)
      for (const a of this.animals) {
        stopChase(this, a, 'cancel')
        a.pursuitId = 0
        a.lureTarget = a.enticed = null
        a.cooldown = Math.max(a.cooldown, 1.31)
      }
  }
  tick() {
    const dt = STEP
    this.time = ++this.ticks * dt
    this.habitat.step(dt)
    if (this.isLive) moveGrounds(this)
    shedWakes(this)
    this.field.step(dt)
    if (this.odor && this.ticks % 3 === 1) this.odor.drift(this, dt * 3)
    while (this.events.length && this.time - this.events.at(-1).time > 91) this.events.pop()
    while (this.effects.length && this.time - this.effects[0].time > 2.3) this.effects.shift()
    for (const a of this.animals) {
      this.tickVitals(a, dt)
      a.lastAxis.copy(a.axis)
      a.lastMouth.copy(a.mouth)
      if (a.pincers) for (const p of a.pincers) p.previous.copy(p.tip)
      if (a.sieve) a.sieve.previous.copy(a.sieve.frame)
      a.lastPosition.copy(a.p)
      this.contacts.begin(a)
    }
    propagate(this)
    nearPairs(this.animals, this.nearby, this.neighborCells)
    if (this.ticks % 3 === 1) this.sense(dt * 3)
    stepRoutines(this, dt)
    for (const a of this.animals) {
      if (a.respawn > 0 || a.anchored || a.riding || a === this.player) continue
      if (a.hunting || a.windup || a.retry) prepareLunge(this, a, dt)
      prepareMotion(this, a, this.nearby[a.slot])
    }
    for (const a of this.animals) {
      if (a.respawn > 0) continue
      if (a.anchored) {
        sway(this, a, dt)
        continue
      }
      if (a.handling || a.recoil || a.gullet || a.bolus) mealForces(this, a, dt)
      moveJoints(a, dt, a === this.player, a === this.player ? preparePilotStrike(this, a) : null)
      if (a.riding) continue
      if (a === this.player) {
        this.advancePlayer?.(a, dt)
        advanceBeat(a, dt, a.steer.length())
        constrain(this, a, dt)
      } else integrate(this, a, dt)
    }
    for (const a of this.suctionFeeders) drawIn(this, a, dt)
    resolveHunts(this)
    contactPass(this)
    let dismounted = false
    for (const a of this.animals) {
      if (a.riding) {
        carry(this, a, dt)
        if (a.riding) updateMouth(a, this.time)
        else if (a.respawn <= 0) {
          constrain(this, a, dt)
          dismounted = true
        }
      }
    }
    if (dismounted) contactPass(this)
    for (const a of this.animals) {
      if (a.low && a.respawn <= 0) trackDeflection(this, a, dt)
      if (a.profile.symbiosis && a.respawn <= 0) {
        if (a.strategy === 'root') this.carcass.absorb(a, dt)
        else exchange(this, a, dt)
      }
      if (a.swallow > 0) ingest(a, this)
      // The alarm starts during sensing. Emit from the new pose so the
      // first droplets stay on the same arm tips in live view and replay.
      if (a.emitSpray) {
        a.emitSpray(this, a)
        a.emitSpray = null
      }
      if (a.arms) advanceArms(this, a, dt)
      if (a.strands) advanceThreads(this, a, dt)
    }
    resolveMeals(this)
    for (const a of this.animals) settleBehavior(this, a)
    if (this.ticks % 30 === 0) this.record()
  }
}
