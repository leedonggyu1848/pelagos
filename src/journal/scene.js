// A small, independent shot. Only cached species geometry, textures and the
// lighting model are shared with the dive. No live actors or clock are moved.
import * as T from 'three'
import { cos, sin, vec } from '../geometry.js'
import { species, scenes } from '../data.js'
import { profiles } from '../ecology/traits.js'
import { MarineLight } from '../ecology/lighting.js'
import { WaterParticles, positionLure } from '../ecology/visuals.js'
import { localMouth } from '../ecology/anatomy.js'
import { specimen, studioWater } from '../models/gallery.js'
import { studioCenter } from '../models/framing.js'
import { locomotion } from '../models/demonstration.js'
import { stageAction } from './actions.js'

class Actor {
  constructor(shot, id, size) {
    const { ocean, water, scene, light } = shot
    const mesh = (this.mesh = specimen(ocean, { ...water, time: { value: 0 } }, id))
    this.id = id
    this.u = mesh.material.uniforms
    this.profile = profiles[id]
    this.anchored = this.profile.anchored
    this.strategy = this.profile.strategy
    this.center = studioCenter(mesh.geometry, id)
    const span = mesh.geometry.boundingBox.getSize(vec())
    this.scale = size / Math.max(span.x, 1.7 * span.y, 0.85 * span.z)
    this.length = this.scale * (this.anchored ? 4 : span.x)
    this.roll = Math.min(1, species[id].view?.[1] ?? 0.12) + mesh.rotation.x
    this.pitch = mesh.rotation.z
    if (id === 'angler') this.lamp = ocean.dive.glowAt(mesh, 2.42, 1, 0, 1.6, 0x5bfbff)
    light.include(mesh)
    scene.add(mesh)
    this.ready = ocean.assets.get(id).ready
  }
  // Frame around the anatomical centre, keeping the actual local origin
  // for mouth contact, the angler's lure and the point of pellet release.
  pose(t, x, y, yaw = -0.16, pitch = 0, bank = 0, z = 0, size = 1) {
    const { mesh, u } = this
    locomotion(this.id, mesh.geometry, u, t)
    mesh.visible = size > 0
    mesh.scale.setScalar(this.scale * size)
    mesh.rotation.set(this.roll + bank, yaw, this.pitch + pitch, 'YXZ')
    mesh.position.copy(this.center).multiplyScalar(-mesh.scale.x).applyQuaternion(mesh.quaternion)
    mesh.position.x += x
    mesh.position.y += y
    mesh.position.z += z
  }
  world(point) {
    return point.multiplyScalar(this.length).applyQuaternion(this.mesh.quaternion).add(this.mesh.position)
  }
  mouth() {
    return this.world(localMouth(this, vec(), this.u))
  }
  illuminate() {
    if (!this.lamp) return
    const u = this.u
    positionLure(this.lamp, u.cycle.value, u.drive.value, u.shine.value, u.extension.value)
    const p = this.lamp.getWorldPosition(vec())
    u.lureLight.value.set(p.x, p.y, p.z, u.shine.value)
  }
}

export class WitnessScene {
  scene = new T.Scene()
  actors = []
  constructor(ocean, sample) {
    this.ocean = ocean
    this.zone = scenes.find((z) => z.slug === sample.zone)
    this.water = studioWater(ocean)
    this.water.deep.value = Number(this.zone.depth >= 200 || !!species[sample.species].luminous)
    this.water.dpr = { value: 1 }
    this.light = new MarineLight(this.water)
    this.camera = new T.PerspectiveCamera((2 * Math.atan(0.2) * 180) / Math.PI, 2, 0.1, 40)
    this.camera.position.z = 10
    this.dots = new WaterParticles(this.water)
    this.scene.add(this.dots.mesh)
    this.action = stageAction(this, sample)
    this.ready = Promise.all(this.actors.map((a) => a.ready))
  }
  actor(id, size) {
    const actor = new Actor(this, id, size)
    this.actors.push(actor)
    return actor
  }
  draw(renderer, t) {
    const dots = this.dots
    dots.index = 0
    this.water.time.value = t
    for (let i = 0; i < 140; i++) {
      const x = ((i * 3.17 + 10 - t * (0.17 + 0.07 * cos(i))) % 10) - 5
      dots.put(x, 2.4 * sin(19.7 * i + 0.034 * t), 2 * cos(5 * i), 0.18, 0.37, 0.41, 0.025 + 0.014 * sin(i))
    }
    this.action(t)
    for (const actor of this.actors) actor.illuminate()
    dots.mesh.geometry.setDrawRange(0, dots.index / dots.data.stride)
    dots.data.needsUpdate = true
    this.light.cast(renderer, this.scene)
    renderer.render(this.scene, this.camera)
  }
  dispose() {
    this.scene.traverse((m) => {
      m.material?.dispose()
      if (m.isInstancedMesh) m.dispose()
      if (m.geometry && !m.isSprite && !m.userData.sharedGeometry && !this.actors.some((a) => a.mesh === m))
        m.geometry.dispose()
    })
    this.light.target.dispose()
    this.scene.clear()
  }
}
