import * as T from 'three'
import { shadowDetail } from '../models/distance.js'
import { vec } from '../geometry.js'

const SHADOW_LAYER = 2
const temp = vec()

/**
 * The light camera sees animated animal geometry only. A second view of
 * exactly the same vertex shader keeps fins, feet and tentacles in register
 * with their footprints on uneven ground, including during slow playback.
 */
export class MarineLight {
  constructor(uniforms) {
    this.uniforms = uniforms
    const shadow = new T.WebGLRenderTarget(1024, 1024, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      generateMipmaps: false,
      depthBuffer: true,
      stencilBuffer: false,
    })
    shadow.depthTexture = new T.DepthTexture(1024, 1024, T.UnsignedIntType)
    shadow.depthTexture.minFilter = shadow.depthTexture.magFilter = T.NearestFilter
    this.target = shadow
    const sun = new T.OrthographicCamera(-13, 13, 13, -13, 12, 48)
    sun.layers.set(SHADOW_LAYER)
    const mid = vec(0, -0.9, -1.75)
    sun.position.copy(mid).addScaledVector(vec(0.32, 1, -0.24).normalize(), 30)
    sun.lookAt(mid)
    sun.updateMatrixWorld()
    this.camera = sun
    Object.assign(uniforms, {
      shadowPass: { value: 0 },
      worldToSun: { value: new T.Matrix4().multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse) },
      occluders: { value: shadow.depthTexture },
      lureLight: { value: new T.Vector4(0, 0, 0, 0) },
      pulseA: { value: new T.Vector4(0, 0, 0, 0) },
      pulseB: { value: new T.Vector4(0, 0, 0, 0) },
    })
  }
  include(mesh) {
    mesh.layers.enable(SHADOW_LAYER)
  }
  update(group, time) {
    const { lureLight, pulseA, pulseB } = this.uniforms
    lureLight.value.w = pulseA.value.w = pulseB.value.w = 0
    for (const a of group) {
      if (a.respawn > 0 || !a.mesh.visible) continue
      if (a.lamp) {
        const p = a.lamp.getWorldPosition(temp)
        lureLight.value.set(p.x, p.y, p.z, 0.09 + a.lure * 0.91)
      } else if (a.id === 'crown' && a.flash > 0) {
        const p = a.mesh.position
        const pulse = pulseA.value.w === 0 ? pulseA.value : pulseB.value
        const gain = Math.min(1, a.flash) * (0.64 + 0.29 * Math.sin(time * 8.3))
        pulse.set(p.x, p.y, p.z, gain)
      }
    }
  }
  cast(renderer, scene, actors = []) {
    const pass = this.uniforms.shadowPass
    const restore = renderer.getRenderTarget()
    const density = this.target.width / (this.camera.right - this.camera.left)
    try {
      for (const { mesh } of actors) {
        if (!mesh.visible) continue
        mesh.userData.cameraGeometry = mesh.geometry
        mesh.geometry = shadowDetail(mesh, density)
      }
      pass.value = 1
      this.uniforms.occluders.value = null
      renderer.setRenderTarget(this.target)
      renderer.render(scene, this.camera)
    } finally {
      for (const { mesh } of actors) {
        if (!mesh.userData.cameraGeometry) continue
        mesh.geometry = mesh.userData.cameraGeometry
        mesh.userData.cameraGeometry = null
      }
      pass.value = 0
      this.uniforms.occluders.value = this.target.depthTexture
      renderer.setRenderTarget(restore)
    }
  }
}
