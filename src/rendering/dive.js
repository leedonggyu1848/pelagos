import { Exuviae } from './exuviae.js'
import { Morsels } from './morsels.js'
import * as T from 'three'
import { randomSource } from '../geometry.js'
import { species } from '../data.js'
import { modelFor, bendFor } from '../models/library.js'
import { selectDetail } from '../models/distance.js'
import { setSurface, shoalSurface } from '../models/material.js'
import { livingMaterial, waterDome, plankton } from '../shaders.js'
import { seabed } from '../terrain.js'
import { vents } from '../vents.js'
import { VisibleBed } from '../seafloor/visibility.js'
import { MatCover } from '../seafloor/mats.js'
import { CurrentLines } from '../ecology/currents.js'
import { Medusae } from '../ecology/medusae.js'
import { Fragments } from '../ecology/chips.js'
import { InkMesh } from '../ecology/ink-mesh.js'
import { ThreadMesh } from '../ecology/thread-mesh.js'
import { Trails } from '../ecology/trails.js'
import { WaterParticles, pose, attachPose } from '../ecology/visuals.js'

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

const modelParts = ['mesh', 'lamp', 'halo', 'threadMesh']

// One scene per dive. Terrain is constructed before spawning any animals
// since it also fills the collision map used by the simulation.
export class DiveScene {
  constructor({ scene, ocean, assets, marineLight }) {
    this.scene = scene
    this.ocean = ocean
    this.assets = assets
    this.marineLight = marineLight
    this.glow = haloMap()
  }
  build(zone, habitat) {
    // Preserve the original index runs too. The mesh's live index buffer
    // only contains the tiles that survived the previous camera's cull.
    const restart = this.habitat?.heightField === habitat.heightField
    if (restart) for (const object of this.terrain) this.scene.remove(object)
    this.dispose()
    this.zone = zone
    this.habitat = habitat
    const water = this.ocean,
      index = zone.index
    this.rng = randomSource(712 + index)
    this.scene.add(waterDome(water, this.assets.get(zone.bg, true).texture, zone.optics))
    if (!restart) {
      this.terrain = []
      this.beds = []
      if (!habitat.pelagic) this.terrain.push(seabed(water, index, habitat))
      if (zone.bed === 'vents') this.terrain.push(vents(water))
      for (const object of this.terrain) {
        object.traverse((m) => {
          if (m.isMesh) this.beds.push(new VisibleBed(m.geometry, m.material.defines))
        })
      }
    }
    for (const object of this.terrain) this.scene.add(object)
    this.dust = plankton(water, this.rng)
    this.scene.add(this.dust)
  }
  populate(world) {
    const { zone, animals } = world
    const water = this.ocean
    this.live = animals
    for (const a of animals) this.createBody(a)
    this.slots = new Map(animals.filter((a) => a.originalSlot != null).map((a) => [a.originalSlot, a]))
    this.trails = new Trails(this.scene)
    this.exuviae = new Exuviae(this.scene, water)
    this.morsels = new Morsels(this.scene, water)
    this.sources = new WaterParticles(water)
    this.scene.add(this.sources.mesh)
    this.medusae = world.field.hasJellies ? new Medusae(water) : null
    if (this.medusae) this.scene.add(this.medusae.mesh)
    this.mats = world.field.mats.length ? new MatCover(water) : null
    if (this.mats) this.scene.add(this.mats.mesh)
    this.fragments = new Fragments(water)
    this.scene.add(this.fragments.mesh)
    const squid = Math.max(
      zone.layout.filter((a) => a.id === 'glass').length,
      animals.filter((a) => a.id === 'glass').length
    )
    this.ink = squid ? new InkMesh(water, squid) : null
    if (this.ink) this.scene.add(this.ink.mesh)
  }
  dispose() {
    this.scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose()
      if (o.geometry && !o.userData.animal && !o.userData.sharedGeometry && !o.isSprite) o.geometry.dispose()
      if (o.userData.animal?.arms) o.material.uniforms.ribbons.value.dispose()
      if (o.userData.surfaces) {
        o.userData.surfaces.full.dispose()
        o.userData.surfaces.small.dispose()
      } else o.material?.dispose()
    })
    this.scene.clear()
    this.lines = null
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
    const mat = livingMaterial(this.ocean, bendFor(id), rng() * 6)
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

  // A reference recording has canonical slots even in a sparse live dive.
  // Share meshes, never copy behaviour or identity between populations.
  bind(actors) {
    this.hide(this.live)
    for (const actor of actors) {
      let model = this.slots.get(actor.slot)
      if (!model) {
        this.createBody(actor)
        this.slots.set(actor.slot, actor)
      } else {
        for (const key of modelParts) actor[key] = model[key]
        actor.scale = (model.scale * actor.length) / model.length
        actor.beatOffset = actor.phase
      }
    }
  }
  hide(actors) {
    for (const a of actors) {
      a.mesh.visible = false
      if (a.threadMesh) a.threadMesh.mesh.visible = false
    }
  }
  // Both playheads sample the same render passes at the same instant.
  sample(view, time, alpha, focus, particles, closeup) {
    this.ocean.time.value = time
    for (const a of view.animals) pose(a, alpha, time, this.habitat)
    this.ink?.update(view, time)
    this.medusae?.update(view, time, closeup ? focus : null, alpha)
    this.mats?.update(view)
    this.fragments.update(view, time)
    this.exuviae.update(view, time)
    this.morsels.update(view, time, alpha, focus, closeup)
    this.sources.update(view, time, particles, closeup ? focus : null, alpha)
    this.marineLight.update(view.animals, time)
    this.dust.visible = particles
  }
  render({ renderer, camera: cam, canvas, showCurrent, controls }, view, alpha, primary, secondary) {
    const actors = view.animals,
      water = this.ocean
    if (showCurrent) {
      if (!this.lines) {
        this.lines = new CurrentLines(this.habitat, water)
        this.scene.add(this.lines.mesh)
      }
      this.lines.mesh.visible = true
      this.lines.update(
        water.time.value,
        water.current.value,
        view.wakes,
        canvas.width,
        canvas.height,
        controls.target
      )
    } else if (this.lines) this.lines.mesh.visible = false
    for (const a of actors) if (a.threadMesh) a.threadMesh.draw(a, alpha)
    selectDetail(actors, cam, primary, secondary, canvas.height)
    cam.updateMatrixWorld()
    for (const bed of this.beds) bed.update(cam)
    this.marineLight.centerOn(controls.target)
    this.marineLight.renderDive(renderer, this.scene, actors, cam)
  }
}
