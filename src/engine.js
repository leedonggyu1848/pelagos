import { CameraContact } from './rendering/camera-contact.js'
import { DiveResolution } from './rendering/resolution.js'
import { DiveScene } from './rendering/dive.js'
import { FrameCache } from './frame-cache.js'
import { OceanAssets } from './resources.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { vec, sin, cos, PI } from './geometry.js'
import { noiseMap } from './shaders.js'
import { scenes } from './data.js'
import { Recording } from './ecology/recording.js'
import { ObservationHistory } from './ecology/export.js'
import { MarineLight } from './ecology/lighting.js'
import { makeRoom, framingDistance, closestOrbit } from './ecology/camera.js'
import { frameSubject, updateCamera } from './rendering/view.js'
import { Playback } from './rendering/playback.js'
import { DEFAULT_POPULATION, LIMIT } from './ecology/range.js'
import { Habitat } from './ecology/habitat.js'
import { Ecosystem, STEP } from './ecology/world.js'
import { remember } from './ecology/visuals.js'
import { contactShade } from './ecology/sediment.js'

const clamp = T.MathUtils.clamp
const clickPoint = new T.Vector2()
export class Ocean {
  constructor(canvas, firstZone = 0, createWorld = Ecosystem.live) {
    this.createWorld = createWorld
    this.canvas = canvas
    this.still = new FrameCache()
    canvas.addEventListener('webglcontextrestored', () => this.still.clear())
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(43, 1, 0.035, 100)
    this.camera.position.set(0, 0, 9)
    this.cameraContact = new CameraContact()
    this.controls = new OrbitControls(this.camera, canvas)
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.087,
      enablePan: false,
      minDistance: 1.1,
      maxDistance: 22,
      maxPolarAngle: PI * 0.83,
      minPolarAngle: 0.19,
      zoomSpeed: 0.87,
    })
    this.controls.addEventListener('start', () => {
      this.fitSubject = false
      if (this.director || this.replay || this.macro) {
        this.manual = true
        this.manualUntil = this.time + 5 * this.speed
      }
      this.zoomGoal = null
      this.turn = false
    })
    this.ray = new T.Raycaster()
    this.running = true
    this.speed = 1
    this.time = 0
    this.quality = 1.6
    this.resolution = new DiveResolution()
    this.predation = true
    this.dim = false
    this.showTrails = true
    this.showCurrent = false
    this.dayCycle = true
    this.population = DEFAULT_POPULATION
    this.offshore = 0
    this.productivity = 1
    this.foodType = 'mixed'
    this.hour = 12
    this.accumulator = 0
    this.particles = true
    this.ocean = {
      focusRange: { value: 0 },
      focusBed: { value: -100 },
      footCount: { value: 0 },
      footRadius: { value: 0 },
      contactFeet: { value: new Float32Array(72) },
      explore: { value: 0 },
      vertical: { value: 1.21 },
      time: { value: 0 },
      deep: { value: 0 },
      daylight: { value: 1 },
      lampMix: { value: 1 },
      tide: { value: 0 },
      tissue: { value: 0.811 },
      noiseTex: { value: noiseMap() },
      current: { value: 1 },
      lightLevel: { value: 1 },
      fogTint: { value: new T.Color() },
      dpr: { value: 1 },
    }
    this.marineLight = new MarineLight(this.ocean)
    this.assets = new OceanAssets()
    this.dive = new DiveScene(this)
    this.resize()
    window.addEventListener('resize', () => this.resize())
    this.setZone(firstZone)
    this.last = performance.now()
  }
  // The gallery and photo exports share the dive's drawing buffer.
  // Keep the user's quality setting, but discard any temporary downscaling.
  restoreResolution() {
    if (!this.resolution.reset()) return false
    this.resize()
    return true
  }
  resize() {
    this.still.clear()
    const w = innerWidth,
      h = innerHeight
    const limit = Math.min(devicePixelRatio, this.quality, Math.sqrt(4200000 / (w * h)))
    const ratio = this.resolution.ratio(limit)
    this.renderer.setDrawingBufferSize(w, h, ratio)
    this.ocean.dpr.value = ratio
    this.camera.aspect = w / h
    this.camera.fov = T.MathUtils.radToDeg(2 * Math.atan(0.394 * Math.max(1, 1.1 / (w / h))))
    this.ocean.vertical.value = 0.455 / T.MathUtils.degToRad(this.camera.fov * 0.5)
    this.camera.updateProjectionMatrix()
  }
  exploreAt(x, z) {
    this.setMacro(false)
    this.follow = this.director = this.manual = this.turn = this.fitSubject = false
    this.pair = null
    const y = this.zone.deepFloor
      ? this.habitat.height(x, z) + 1.44
      : Math.max(-0.36, this.habitat.height(x, z) + 1.34)
    this.destination = vec(x, y, z)
    this.zoomGoal = this.zone.deepFloor ? 6.2 : 8.3
    this.still.clear()
  }
  setMacro(enabled) {
    if (enabled) this.turn = false
    if (enabled !== this.macro) this.cameraContact.reset()
    this.macro = enabled
    this.macroFramed = false
    this.manual = false
    this.zoomGoal = null
    this.orbitOverride = null
    this.controls.minDistance = enabled ? 0.28 : 1.1
    this.still.clear()
    if (this.replay) {
      this.replay.fixed = false
      this.replay.reframe = true
    }
  }
  resetView() {
    this.cameraContact.reset()
    this.setMacro(false)
    this.destination = null
    this.turn = false
    this.follow = false
    this.director = false
    this.pair = null
    this.manual = false
    this.focus = this.animals[0]
    this.fitSubject = this.focus.strategy === 'hover'
    this.zoomGoal = null
    this.controls.reset()
    const y = this.zone.overviewY || 0
    this.controls.target.set(0, y, 0)
    const pitch = this.zone.elevation ?? 0
    const distance = this.zone.overviewDistance || 9
    this.camera.position.set(0, y + distance * sin(pitch), distance * cos(pitch))
    this.controls.update()
  }
  get autoHunt() {
    return this.predation
  }
  set autoHunt(active) {
    this.predation = active
    this.world?.setPredation(active)
  }
  get catches() {
    return this.world.catches
  }
  get eaten() {
    return this.world.eaten
  }
  setZone(index) {
    const zone = scenes[index]
    this.zone = zone
    this.still.clear()
    this.time = 0
    this.captured = null
    this.accumulator = 0
    this.pair = null
    this.director = false
    const water = this.ocean
    water.time.value = 0
    water.deep.value = zone.deep ? 1 : 0
    water.lampMix.value = zone.deep && this.dim ? 0 : 1
    water.explore.value = zone.deepFloor ? 1 : 0
    water.fogTint.value.set(zone.fog)
    this.loaded = this.assets.prepare(zone)
    // Restarting a population resets the water, food and animals. The
    // immovable seafloor is shared just as it is for a guide recording.
    const terrain = this.habitat?.zone === zone ? this.habitat : null
    const habitat = (this.habitat = new Habitat(zone, terrain))
    habitat.cycle = this.dayCycle
    habitat.setHour(this.hour)
    this.dive.build(zone, habitat)
    habitat.current = water.current.value
    this.world = this.createWorld(zone, habitat, { population: this.population, offshore: this.offshore })
    this.world.observations = new ObservationHistory()
    this.world.field.productivity = this.productivity
    this.world.hunt = this.predation
    this.world.advancePlayer = (a, dt) => this.pilot.advance(a, dt)
    this.world.onEvent = (event) => {
      if (event.type === 'capture' && event.b === this.focus) this.captured = event
      this.onEvent?.(event)
    }
    this.animals = this.world.animals
    this.dive.populate(this.world)
    this.recording = new Recording(this.world)
    this.replay = null
    this.resetView()
  }
  feed(x = innerWidth * 0.67, y = innerHeight * 0.34, kind = this.foodType) {
    const ray = this.pointerRay(x, y)
    const pos = ray.at(this.camera.position.distanceTo(this.controls.target), vec())
    this.feedAt(pos, kind)
  }
  feedAt(pos, kind = this.foodType) {
    pos.x = clamp(pos.x, -LIMIT, LIMIT)
    pos.z = clamp(pos.z, -LIMIT, LIMIT)
    pos.y = clamp(pos.y, Math.max(-3.33, this.habitat.height(pos.x, pos.z) + 0.14), 2.74)
    this.world.field.patch(pos, kind, kind === 'remains' ? 6 : 18)
    this.still.clear()
  }
  pointerRay(x, y) {
    clickPoint.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2)
    this.ray.setFromCamera(clickPoint, this.camera)
    return this.ray.ray
  }
  pick(x, y) {
    this.pointerRay(x, y)
    const meshes = this.animals.filter((a) => a.mesh.visible && a.respawn <= 0).map((a) => a.mesh)
    const hit = this.ray.intersectObjects(meshes, false)[0]
    if (hit) return hit.object.userData.animal
    let closest = null,
      dist = 26
    for (const a of this.animals) {
      const p = this.project(a)
      const d = Math.hypot(x - p.x, y - p.y)
      if (a.respawn <= 0 && a.mesh.visible && p.z < 1 && d < dist) {
        dist = d
        closest = a
      }
    }
    return closest
  }
  project(a, offset = vec()) {
    const v = offset.applyMatrix4(a.mesh.matrixWorld).project(this.camera)
    return { x: (v.x + 1) * 0.5 * innerWidth, y: (1 - v.y) * 0.5 * innerHeight, z: v.z }
  }
  track(animal, frame = false) {
    this.setMacro(false)
    this.destination = null
    this.director = false
    this.pair = null
    this.manual = false
    this.focus = animal
    this.follow = true
    this.fitSubject = true
    this.turn = false
    if (frame) {
      this.cameraContact.reset()
      frameSubject(this, animal)
    }
    this.zoomGoal = framingDistance(this.camera, animal)
  }
  zoom(factor) {
    this.fitSubject = false
    if (this.director || this.replay || this.pair || this.macro) {
      this.manual = true
      this.manualUntil = this.time + 5 * this.speed
    }
    this.zoomGoal = clamp(
      (this.zoomGoal || this.controls.getDistance()) * factor,
      closestOrbit(this),
      this.controls.maxDistance
    )
  }
  watch(a, b = null, automatic = false) {
    if (!a || a.respawn > 0) return
    this.setMacro(false)
    this.destination = null
    this.focus = a
    this.pair = b && b.respawn <= 0 ? b : null
    this.follow = true
    this.turn = false
    this.manual = false
    this.fitSubject = !b
    this.director = automatic
    this.nextCut = this.time + clamp(7.4 * this.speed, 4.1, 17.2)
    this.zoomGoal = this.pair ? null : framingDistance(this.camera, a)
  }
  beginReplay(event, linked = false, r = this.recording) {
    if (!r.available(event) || !event.a) return false
    if (r !== this.recording) this.dive.bind(r.objects)
    this.replay = new Playback(this, event, linked, r)
    this.turn = false
    this.setMacro(this.replay.closeup)
    this.preview(0)
    return true
  }
  finishReplay() {
    const state = this.replay
    if (!state) return
    if (state.recording !== this.recording) this.dive.hide(state.recording.objects)
    this.replay = null
    this.dive.trails.hide()
    state.restore(this)
    this.step(0)
  }
  preview(dt) {
    const r = this.replay
    const view = r.sample(dt)
    this.ocean.tissue.value = view.tissue
    this.ocean.tide.value = view.tide
    this.ocean.current.value = view.current
    this.ocean.daylight.value = this.zone.depth >= 1000 ? 1 : view.light
    this.dive.sample(view, r.at, view.alpha, r.actor, this.particles, this.macro)
    if (r.reframe) this.cameraContact.reset()
    if (r.reframe && !this.manual) {
      r.fixed = false
      if (!this.macro) frameSubject(this, r.actor, r.other)
    }
    r.reframe = false
    if (this.macro ? r.macroTrails : this.showTrails) this.dive.trails.show(r.recording, r)
    else this.dive.trails.hide()
  }
  advanceTick(keepPose = true) {
    if (keepPose) for (const animal of this.animals) remember(animal)
    this.world.tick()
    this.recording.write()
  }
  step(dt, endTick = Infinity) {
    const world = this.world
    this.habitat.current = this.ocean.current.value
    if (this.running && !this.preparing) {
      // Stop a bounded run exactly on its final tick, even at high playback speed.
      this.accumulator = Math.min(
        this.accumulator + dt * this.speed,
        Math.max(0, endTick - world.ticks) * STEP
      )
      while (this.accumulator + 1e-9 >= STEP) {
        // At 4× several ticks can fall inside one video frame. Record
        // every tick, but only the final pair of poses is interpolated.
        const remaining = this.accumulator - STEP
        this.advanceTick(remaining + 1e-9 < STEP)
        this.accumulator = remaining
        if (this.captured) {
          const event = this.captured
          this.captured = null
          if (this.pilot?.active) this.pilot.exit()
          this.focus = event.a
          if (this.director) this.watch(event.a, null, true)
          else if (this.follow) this.track(event.a)
          this.onCapture?.(event)
        }
      }
    }
    const t = (this.time = world.time)
    const alpha = this.inspectTick ? 1 : clamp(this.accumulator / STEP, 0, 1)
    this.ocean.time.value = Math.max(0, t + (alpha - 1) * STEP)
    this.ocean.tissue.value = world.carcass?.tissue ?? 0
    this.ocean.tide.value = this.habitat.tide
    this.ocean.daylight.value = this.zone.depth >= 1000 ? 1 : this.habitat.sun
    this.dive.sample(world, this.ocean.time.value, alpha, this.focus, this.particles, this.macro)
  }
  frame(now, endTick) {
    const dt = clamp((now - this.last) / 1000, 0, 0.125)
    this.last = now
    const lamp = this.ocean.lampMix
    const lit = this.zone.deep && this.dim ? 0 : 1
    lamp.value =
      Math.abs(lit - lamp.value) < 0.0002 ? lit : T.MathUtils.lerp(lamp.value, lit, 1 - Math.exp(-dt * 5.75))
    if (this.replay) this.preview(dt)
    else this.step(dt, endTick)
    const controls = this.controls,
      cam = this.camera
    const explore = this.zone.deepFloor || this.destination || this.pilot?.active ? 1 : this.follow ? 0.54 : 0
    const water = this.ocean
    water.explore.value =
      Math.abs(water.explore.value - explore) < 0.001
        ? explore
        : T.MathUtils.lerp(water.explore.value, explore, 1 - Math.exp(-dt * 3))
    controls.minDistance = closestOrbit(this)
    if (this.freeOrbit) controls.update()
    else updateCamera(this, dt)
    const actors = this.replay?.recording.objects ?? this.animals
    if (this.cameraContact.resolve(this.habitat, actors, cam.position)) cam.lookAt(controls.target)
    if (this.pilot?.active) {
      cam.updateMatrixWorld()
      this.pilot.guide.draw(cam, this.focus)
    }
    water.focusRange.value = this.macro ? controls.getDistance() : 0
    const primary = this.replay?.actor || this.focus
    water.focusBed.value = primary?.gait
      ? Math.max(controls.target.y, primary.mesh.position.y - 0.053 * primary.length)
      : -100
    const secondary = this.partner
    contactShade(water, this.macro && (primary?.gait ? primary : secondary))
    makeRoom(
      actors,
      cam,
      this.controls.target,
      primary,
      secondary,
      !!(this.replay || this.follow || this.pilot?.active),
      this.macro
    )
    const playing = this.replay ? this.replay.playing : this.running && !this.preparing
    if (this.resolution.update(dt, playing && this.quality > 1)) this.resize()
    if (playing) this.still.clear()
    else if (
      this.still.reusable(
        cam,
        primary,
        secondary,
        this.replay,
        water.time.value,
        water.lightLevel.value,
        water.daylight.value,
        water.current.value,
        water.lampMix.value,
        water.explore.value,
        this.assets.revision,
        this.particles,
        this.showTrails,
        this.showCurrent,
        this.world.field.food.length
      )
    )
      return
    this.draw(primary, secondary)
  }
  get partner() {
    if (this.replay) return this.replay.other
    if (this.pilot?.active) return this.pilot.guide.target
    return this.macro ? this.focus.handling?.prey || this.focus.hunting : this.pair
  }
  draw(primary, secondary) {
    const view = this.replay?.recording.preview
    this.dive.render(
      this,
      view ?? this.world,
      view?.alpha ?? (this.inspectTick ? 1 : this.accumulator / STEP),
      primary,
      secondary
    )
  }
  photoCanvas() {
    // Redraw the exact displayed pose at the user's full resolution.
    // Do not advance the simulation, camera controls or replay playhead.
    if (this.restoreResolution()) this.draw(this.replay?.actor || this.focus, this.partner)
    return this.canvas
  }
  photograph() {
    return this.photoCanvas().toDataURL('image/png')
  }
}
