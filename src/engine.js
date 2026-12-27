import { modelFor, bendFor } from './models/library.js'
import { FrameCache } from './frame-cache.js'
import { selectDetail } from './models/distance.js'
import { setSurface, shoalSurface } from './models/material.js'
import { OceanAssets } from './resources.js'
import { vents } from './vents.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { vec, randomSource, sin, cos, PI } from './geometry.js'
import { livingMaterial, noiseMap, waterDome, plankton } from './shaders.js'
import { VisibleBed } from './seafloor/visibility.js'
import { seabed } from './terrain.js'
import { scenes, species } from './data.js'
import { Recording } from './ecology/recording.js'
import { CurrentLines } from './ecology/currents.js'
import { InkMesh } from './ecology/ink-mesh.js'
import { ThreadMesh } from './ecology/thread-mesh.js'
import { Trails } from './ecology/trails.js'
import { MarineLight } from './ecology/lighting.js'
import {
  clearView,
  settlePitch,
  makeRoom,
  framingDistance,
  framingPoint,
  framingLength,
  encounterView,
} from './ecology/camera.js'
import { Habitat } from './ecology/habitat.js'
import { Ecosystem, STEP } from './ecology/world.js'
import { WaterParticles, pose, remember, attachPose } from './ecology/visuals.js'

const clamp = T.MathUtils.clamp
function haloMap() {
  const el = document.createElement('canvas')
  el.width = el.height = 128
  const ctx = el.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [k, c] of [
    [0, 1],
    [0.16, 0.52],
    [0.41, 0.13],
    [1, 0],
  ])
    grad.addColorStop(k, 'rgba(255,255,255,' + c + ')')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(el)
}

const clickPoint = new T.Vector2()
export class Ocean {
  constructor(canvas, firstZone = 0) {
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
    this.controls = new OrbitControls(this.camera, canvas)
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.087,
      enablePan: false,
      minDistance: 1.1,
      maxDistance: 16,
      maxPolarAngle: PI * 0.83,
      minPolarAngle: 0.19,
      zoomSpeed: 0.87,
    })
    this.controls.addEventListener('start', () => {
      this.fitSubject = false
      if (this.director || this.replay) {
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
    this.predation = true
    this.dim = false
    this.showTrails = true
    this.showCurrent = false
    this.dayCycle = true
    this.foodType = 'mixed'
    this.hour = 12
    this.accumulator = 0
    this.particles = true
    this.ocean = {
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
    this.glow = haloMap()
    this.resize()
    window.addEventListener('resize', () => this.resize())
    this.setZone(firstZone)
    this.last = performance.now()
  }
  resize() {
    this.still.clear()
    const w = innerWidth,
      h = innerHeight
    const ratio = Math.min(devicePixelRatio, this.quality, Math.sqrt(4200000 / (w * h)))
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.ocean.dpr.value = ratio
    this.camera.aspect = w / h
    this.camera.fov = T.MathUtils.radToDeg(2 * Math.atan(0.394 * Math.max(1, 1.1 / (w / h))))
    this.ocean.vertical.value = 0.455 / T.MathUtils.degToRad(this.camera.fov * 0.5)
    this.camera.updateProjectionMatrix()
  }
  resetView() {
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
    this.scene.traverse((o) => {
      if (o.geometry && !o.userData.animal && !o.isSprite) o.geometry.dispose()
      if (o.userData.animal?.arms) o.material.uniforms.ribbons.value.dispose()
      if (o.userData.surfaces) {
        o.userData.surfaces.full.dispose()
        o.userData.surfaces.small.dispose()
      } else o.material?.dispose()
    })
    this.scene.clear()
    this.lines = null
    this.time = 0
    this.captured = null
    this.accumulator = 0
    this.pair = null
    this.director = false
    this.rng = randomSource(712 + index)
    const water = this.ocean
    water.time.value = 0
    water.deep.value = zone.deep ? 1 : 0
    water.lampMix.value = zone.deep && this.dim ? 0 : 1
    water.explore.value = zone.deepFloor ? 1 : 0
    water.fogTint.value.set(zone.fog)
    this.loaded = this.assets.prepare(zone)
    this.scene.add(waterDome(water, this.assets.get(zone.bg, true).texture, zone.optics))
    const habitat = (this.habitat = new Habitat(zone))
    habitat.cycle = this.dayCycle
    habitat.setHour(this.hour)
    this.beds = []
    if (!habitat.pelagic) {
      const floor = seabed(water, index, habitat)
      this.beds.push(new VisibleBed(floor.geometry))
      this.scene.add(floor)
    }
    if (zone.bed === 'vents') {
      const towers = vents(water)
      towers.traverse((m) => {
        if (m.isMesh) this.beds.push(new VisibleBed(m.geometry))
      })
      this.scene.add(towers)
    }
    this.dust = plankton(water, this.rng)
    this.scene.add(this.dust)
    this.world = new Ecosystem(zone, habitat)
    this.world.hunt = this.predation
    this.world.advancePlayer = (a, dt) => this.pilot.advance(a, dt)
    this.world.onEvent = (event) => {
      if (event.type === 'capture' && event.b === this.focus) this.captured = event
      this.onEvent?.(event)
    }
    this.animals = this.world.animals
    for (const a of this.animals) this.createBody(a)
    this.recording = new Recording(this.world)
    this.replay = null
    this.trails = new Trails(this.scene)
    this.sources = new WaterParticles(water)
    this.scene.add(this.sources.mesh)
    const squid = this.animals.filter((a) => a.id === 'glass').length
    this.ink = squid ? new InkMesh(water, squid) : null
    if (this.ink) this.scene.add(this.ink.mesh)
    this.resetView()
  }
  glowAt(parent, x, y, z, size, color) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: this.glow,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        color,
      })
    )
    sprite.position.set(x, y, z)
    sprite.scale.setScalar(size)
    parent.add(sprite)
    return sprite
  }
  createBody(a) {
    const { id, length, yaw } = a
    const rng = this.rng
    const g = modelFor(id, this.zone.list)
    const mat = livingMaterial(this.ocean, 1, bendFor(id), rng() * 6)
    setSurface(mat, id, this.assets.get(id).texture)
    mat.uniforms.variation.value = a.hero ? 0 : a.variation - 1
    if (species[id].translucent) {
      mat.transparent = true
      mat.forceSinglePass = true
    }
    const mesh = new T.Mesh(g, mat)
    // Attached specimens use four vertical model units from holdfast to
    // crown. Swimmers are scaled to their longitudinal anatomical span.
    mesh.scale.setScalar(length / (a.anchored ? 4 : g.boundingBox.max.x - g.boundingBox.min.x))
    mesh.position.copy(a.p)
    mesh.rotation.order = 'YXZ'
    mesh.rotation.y = yaw
    a.mesh = mesh
    if (id === 'crown' || id === 'comb')
      a.halo = this.glowAt(mesh, 0, 0.1, 0.02, 3.84, id === 'crown' ? 0x0878ff : 0x600627)
    if (id === 'angler') a.lamp = this.glowAt(mesh, 2.42, 1, 0.02, 1.64, 0x5bfbff)
    this.marineLight.include(mesh)
    mesh.userData.animal = a
    mesh.userData.full = g
    if (this.zone.layout.some((group) => group.id === id && group.count))
      mesh.userData.surfaces = { full: mat, small: shoalSurface(mat) }
    attachPose(a)
    if (a.strands) {
      a.threadMesh = new ThreadMesh(this.ocean)
      this.scene.add(a.threadMesh.mesh)
    }
    this.scene.add(mesh)
  }
  feed(x = innerWidth * 0.67, y = innerHeight * 0.34, kind = this.foodType) {
    const ray = this.pointerRay(x, y)
    const pos = ray.at(this.camera.position.distanceTo(this.controls.target), vec())
    pos.x = clamp(pos.x, -6, 6)
    pos.y = clamp(pos.y, -1.85, 2)
    pos.z = clamp(pos.z, -6, 2)
    this.world.field.patch(pos, kind, kind === 'remains' ? 6 : 18)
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
    this.director = false
    this.pair = null
    this.manual = false
    this.focus = animal
    this.follow = true
    this.fitSubject = true
    if (frame) this.frameSubject(animal)
    this.zoomGoal = framingDistance(this.camera, animal)
  }
  zoom(factor) {
    this.fitSubject = false
    if (this.director || this.replay || this.pair) {
      this.manual = true
      this.manualUntil = this.time + 5 * this.speed
    }
    this.zoomGoal = clamp((this.zoomGoal || this.controls.getDistance()) * factor, 1.1, 16)
  }
  watch(a, b = null, automatic = false) {
    if (!a || a.respawn > 0) return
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
    const start = Math.max(r.earliest, event.time - (event.type === 'arrive' ? 0.27 : linked ? 1.44 : 4.8))
    const knot = event.a.strategy === 'knot' && event.type === 'scavenge'
    const end = Math.min(r.latest, event.time + (knot ? 5.24 : 2.45))
    this.replay = {
      recording: r,
      event,
      start,
      end,
      at: start,
      playing: true,
      rate: 0.5,
      actor: r.objects[event.a.slot],
      other: event.b ? r.objects[event.b.slot] : null,
      position: this.camera.position.clone(),
      target: this.controls.target.clone(),
      turn: this.turn,
      current: this.ocean.current.value,
      manual: this.manual,
      zoomGoal: this.zoomGoal,
      fitSubject: this.fitSubject,
    }
    this.manual = false
    this.turn = false
    this.zoomGoal = null
    this.replay.reframe = true
    this.preview(0)
    return true
  }
  // Look across the action when seeking, even after a tight turn. Preserve
  // a manually chosen orbit. Prefer the side with less reef in the way.
  frameEncounter() {
    this.frameSubject(this.replay.actor, this.replay.other)
  }
  frameSubject(a, pair = null) {
    const target = framingPoint(a)
    if (pair && pair.respawn <= 0) target.lerp(framingPoint(pair), 0.5)
    const d = this.pairDistance(a, pair)
    const angle = a.yaw + 0.24
    const pitch = species[a.id].watchPitch ?? (a.low ? 0.56 : a.id === 'dumbo' ? 0.063 : 0.159)
    if (this.replay) {
      const r = this.replay
      const prior = r.framed ? this.camera.position : null
      const eye = encounterView(this.habitat, r.recording.objects, a, pair, target, d, pitch, prior)
      this.controls.target.copy(target)
      this.camera.position.copy(eye)
      this.controls.update()
      r.framed = true
      return
    }
    const from = (side) => {
      const eye = vec(side * sin(angle) * cos(pitch), sin(pitch), side * cos(angle) * cos(pitch))
        .multiplyScalar(d)
        .add(target)
      clearView(this.habitat, eye, target, a.low)
      return eye
    }
    const eye = from(1),
      alt = from(-1)
    this.controls.target.copy(target)
    this.camera.position.copy(alt.y + 0.17 * d < eye.y ? alt : eye)
    this.controls.update()
  }
  pairDistance(a, b) {
    let span = framingLength(a) * 1.12
    if (b && b.respawn <= 0)
      span = Math.max(span, a.mesh.position.distanceTo(b.mesh.position) + 0.6 * (a.length + b.length))
    const fov = Math.tan((this.camera.fov * Math.PI) / 360)
    const required = Math.max(
      framingDistance(this.camera, a),
      b && b.respawn <= 0 ? framingDistance(this.camera, b) : 0
    )
    return clamp(
      Math.max(required, span / (fov * Math.min(1.48, this.camera.aspect) * 1.43) + 0.57),
      2.43,
      14.1
    )
  }
  finishReplay() {
    const state = this.replay
    if (!state) return
    this.replay = null
    this.trails.hide()
    this.turn = state.turn
    this.manual = state.manual
    this.zoomGoal = state.zoomGoal
    this.fitSubject = state.fitSubject
    this.controls.target.copy(state.target)
    this.camera.position.copy(state.position)
    this.ocean.current.value = state.current
    this.controls.update()
    this.step(0)
  }
  preview(dt) {
    const r = this.replay
    if (r.playing) r.at = Math.min(r.end, r.at + dt * r.rate)
    if (r.at >= r.end) r.playing = false
    const view = r.recording.read(r.at)
    this.ocean.time.value = r.at
    this.ocean.tissue.value = view.tissue
    this.ocean.tide.value = view.tide
    this.ocean.current.value = view.current
    this.ocean.daylight.value = this.zone.depth >= 1000 ? 1 : view.light
    for (const a of view.animals) pose(a, view.alpha, r.at, this.camera, r.actor)
    if (r.reframe && !this.manual) this.frameEncounter()
    r.reframe = false
    this.ink?.update(view, r.at)
    this.sources.update(view, r.at, this.particles)
    this.marineLight.update(view.animals, r.at)
    if (this.showTrails) this.trails.show(r.recording, r)
    else this.trails.hide()
  }
  step(dt) {
    const world = this.world
    this.habitat.current = this.ocean.current.value
    if (this.running && !this.preparing) {
      this.accumulator += dt * this.speed
      while (this.accumulator + 1e-9 >= STEP) {
        for (const animal of this.animals) remember(animal)
        world.tick()
        this.recording.write()
        this.accumulator -= STEP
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
    const alpha = clamp(this.accumulator / STEP, 0, 1)
    this.ocean.time.value = Math.max(0, t + (alpha - 1) * STEP)
    this.ocean.tissue.value = world.carcass?.tissue ?? 0
    this.ocean.tide.value = this.habitat.tide
    this.ocean.daylight.value = this.zone.depth >= 1000 ? 1 : this.habitat.sun
    for (const a of this.animals) pose(a, alpha, this.ocean.time.value, this.camera, this.focus)
    this.ink?.update(world, this.ocean.time.value)
    this.sources.update(world, this.ocean.time.value, this.particles)
    this.marineLight.update(this.animals, this.ocean.time.value)
    this.dust.visible = this.particles
  }
  frame(now) {
    const dt = clamp((now - this.last) / 1000, 0, 0.125)
    this.last = now
    const lamp = this.ocean.lampMix
    const lit = this.zone.deep && this.dim ? 0 : 1
    lamp.value =
      Math.abs(lit - lamp.value) < 0.0002 ? lit : T.MathUtils.lerp(lamp.value, lit, 1 - Math.exp(-dt * 5.75))
    if (this.replay) this.preview(dt)
    else this.step(dt)
    const controls = this.controls,
      cam = this.camera
    const explore = this.zone.deepFloor || this.pilot?.active ? 1 : this.follow ? 0.54 : 0
    const water = this.ocean
    water.explore.value =
      Math.abs(water.explore.value - explore) < 0.001
        ? explore
        : T.MathUtils.lerp(water.explore.value, explore, 1 - Math.exp(-dt * 3))
    const panel = document.body.classList.contains('with-panel') && innerWidth > 710
    const shift = panel ? Math.min(innerWidth * 0.18, 192) : 0
    this.cameraShift = T.MathUtils.lerp(this.cameraShift || 0, shift, 1 - Math.exp(-dt * 7))
    if (Math.abs(this.cameraShift - shift) < 0.01) this.cameraShift = shift
    if (Math.abs(this.cameraShift) > 0.1)
      cam.setViewOffset(innerWidth, innerHeight, this.cameraShift, 0, innerWidth, innerHeight)
    else if (cam.view?.enabled) cam.clearViewOffset()
    if (this.pilot?.active) this.pilot.camera(dt)
    else {
      const a = this.replay?.actor || this.focus
      const b = this.replay ? this.replay.other : this.pair
      const dest =
        this.follow || this.replay
          ? framingPoint(a)
          : this.animals[0].mesh.position.clone().multiplyScalar(0.57)
      if (b && b.respawn <= 0 && b.mesh.position.distanceTo(a.mesh.position) < 7.5)
        dest.lerp(framingPoint(b), 0.46)
      if (!this.follow && !this.replay) {
        const subject = this.animals[0]
        if (this.fitSubject && subject.strategy === 'hover' && this.running) {
          // The head-up posture can fill the vertical field in a wide
          // viewport. Frame that pose before the tail reaches the dock.
          const upright = Math.abs(sin(subject.pitch))
          dest.lerp(subject.mesh.position, upright * 0.982)
          dest.y -= 0.397 * upright
          this.zoomGoal = Math.max(9, framingDistance(cam, subject))
        } else if (this.running) {
          dest.z *= 0.65
          if (this.zone.overviewY) dest.y = this.zone.overviewY + 0.291 * dest.y
        } else dest.copy(controls.target)
      }
      if ((this.director || this.replay || this.pair) && !this.manual) {
        this.zoomGoal = this.pairDistance(a, b)
      } else if (this.follow && !this.replay && !this.manual && this.fitSubject) {
        this.zoomGoal = framingDistance(cam, a)
      }
      const delta = dest
        .clone()
        .sub(controls.target)
        .multiplyScalar(
          1 - Math.exp(-dt * (this.follow && !this.replay ? 6.2 * Math.sqrt(Math.max(1, this.speed)) : 5.4))
        )
      controls.target.add(delta)
      cam.position.add(delta)
      const offset = cam.position.clone().sub(controls.target)
      if (this.turn) offset.applyAxisAngle(vec(0, 1, 0), dt * 0.22)
      if (
        (this.director || this.replay) &&
        !this.manual &&
        !this.turn &&
        (!this.replay || this.replay.playing)
      ) {
        settlePitch(offset, species[a.id].watchPitch ?? (a.low ? 0.51 : 0.145), dt)
        // Ease to the closest broadside view instead of crossing through the subject.
        const theta = Math.atan2(offset.x, offset.z)
        const angle = a.mesh.rotation.y + 0.18 - theta
        const diff = 0.5 * Math.atan2(Math.sin(2 * angle), Math.cos(2 * angle))
        offset.applyAxisAngle(vec(0, 1, 0), clamp(diff * 0.86, -0.43, 0.43) * dt)
      }
      if (this.zoomGoal) {
        const distance = T.MathUtils.lerp(offset.length(), this.zoomGoal, 1 - Math.exp(-dt * 6))
        offset.setLength(distance)
        if (Math.abs(distance - this.zoomGoal) < 0.003) this.zoomGoal = null
      }
      cam.position.copy(controls.target).add(offset)
      const floorClearance = controls.target.y + 2.74
      controls.maxPolarAngle = this.zone.pelagic
        ? PI * 0.89
        : Math.acos(-clamp(floorClearance / Math.max(0.01, offset.length()), 0, 0.92))
      controls.update()
      clearView(this.habitat, cam.position, controls.target, !!(this.follow || this.replay) && a.low)
      cam.lookAt(controls.target)
    }
    const actors = this.replay?.recording.objects ?? this.animals
    const primary = this.replay?.actor || this.focus
    const secondary = this.replay
      ? this.replay.other
      : this.pilot?.active
        ? this.pilot.guide.target
        : this.pair
    makeRoom(
      actors,
      cam,
      this.controls.target,
      primary,
      secondary,
      !!(this.replay || this.follow || this.pilot?.active)
    )
    if (this.replay ? this.replay.playing : this.running && !this.preparing) this.still.clear()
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
    if (this.showCurrent) {
      if (!this.lines) {
        this.lines = new CurrentLines(this.habitat, water)
        this.scene.add(this.lines.mesh)
      }
      this.lines.mesh.visible = true
      const view = this.replay?.recording.preview ?? this.world
      this.lines.update(
        water.time.value,
        water.current.value,
        view.wakes,
        this.canvas.width,
        this.canvas.height
      )
    } else if (this.lines) this.lines.mesh.visible = false
    for (const a of actors)
      if (a.threadMesh) a.threadMesh.draw(a, this.replay?.recording.preview.alpha ?? this.accumulator / STEP)
    selectDetail(actors, cam, primary, secondary, this.canvas.height)
    if (this.beds.length) {
      cam.updateMatrixWorld()
      for (const bed of this.beds) bed.update(cam)
    }
    this.marineLight.cast(this.renderer, this.scene, actors)
    this.renderer.render(this.scene, cam)
  }
}
