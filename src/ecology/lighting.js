import * as T from 'three'
import { shadowDetail } from '../models/distance.js'
import { vec } from '../geometry.js'

const SHADOW_LAYER = 2,
  DEPTH_LAYER = 3
const temp = vec()
const view = new T.Frustum()
const clip = new T.Matrix4()
const sunlight = vec(-0.32, -1, 0.24).normalize()

// Clip the whole shadow ray, not just the animal. An off-screen swimmer
// above the camera may still darken visible sand. Allow for moving joints
// and the diagonal depth-filter taps (0.15 world units plus a texel).
function castsIntoView(mesh) {
  const sphere = mesh.geometry.boundingSphere
  const radius = (1.35 * sphere.radius + sphere.center.length()) * mesh.scale.x + 0.2
  let near = 0,
    far = Infinity
  for (const plane of view.planes) {
    const d = plane.distanceToPoint(mesh.position) + radius
    const slope = plane.normal.dot(sunlight)
    if (slope < 0) far = Math.min(far, -d / slope)
    else if (slope > 0) near = Math.max(near, -d / slope)
    else if (d < 0) return false
    if (near > far) return false
  }
  return true
}

// A dive's depth pass never needs pigments, skin samples or scene
// lighting. Match the colour shader's silhouette rules. With the same
// vertex program the GPU can discard unused normal and UV calculations
// while keeping every articulated part exactly in register.
const depthMaterials = new WeakMap()
function depthSurface(surface, shoal) {
  let depth = depthMaterials.get(surface)
  if (depth) return depth
  depth = new T.ShaderMaterial({
    vertexShader: surface.vertexShader,
    uniforms: surface.uniforms,
    side: surface.side,
    vertexColors: surface.vertexColors,
    colorWrite: false,
    defines: shoal ? { SHOAL: 1 } : {},
    fragmentShader: `
      varying float surface;
      varying vec3 local;
      uniform vec2 cutEdge;
      uniform float fade;
      void main(){
        if(cutEdge.y*(local.x-cutEdge.x)<0.) discard;
        if (fade < .32 || (surface == 41. && !gl_FrontFacing)) discard;
        #ifndef SHOAL
          if (surface==43. || ((surface==78. || surface==72. || surface==70.) && !gl_FrontFacing)) discard;
        #endif
        gl_FragColor = vec4(1.);
      }`,
  })
  depthMaterials.set(surface, depth)
  surface.addEventListener('dispose', () => depth.dispose())
  return depth
}

/**
 * The light camera sees animated animal geometry only. A second view of
 * exactly the same vertex shader keeps fins, feet and tentacles in register
 * with their footprints on uneven ground, including during slow playback.
 */
export class MarineLight {
  constructor(uniforms) {
    this.uniforms = uniforms
    const shadow = new T.WebGLRenderTarget(1024, 1024, {
      format: T.RedFormat,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      generateMipmaps: false,
      depthBuffer: true,
      stencilBuffer: false,
    })
    shadow.depthTexture = new T.DepthTexture(1024, 1024, T.UnsignedIntType)
    shadow.depthTexture.minFilter = shadow.depthTexture.magFilter = T.NearestFilter
    this.target = shadow
    const sun = new T.OrthographicCamera(-22, 22, 22, -22, 8, 52)
    sun.layers.set(SHADOW_LAYER)
    const mid = vec(0, -0.9, 0)
    sun.position.copy(mid).addScaledVector(sunlight, -30)
    sun.lookAt(mid)
    sun.updateMatrixWorld()
    this.camera = sun
    this.origin = sun.position.clone()
    this.toSun = sun.quaternion.clone().invert()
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
  // Keep the same texel density at distant feeding grounds. Move the
  // existing shadow map in whole texels so orbiting or following a school
  // doesn't make a stationary footprint crawl across the bottom.
  centerOn(point) {
    const sun = this.camera
    const texel = (sun.right - sun.left) / this.target.width
    temp.set(point.x, 0, point.z).applyQuaternion(this.toSun)
    temp.x = Math.round(temp.x / texel) * texel
    temp.y = Math.round(temp.y / texel) * texel
    temp.applyQuaternion(sun.quaternion).add(this.origin)
    if (sun.position.equals(temp)) return
    sun.position.copy(temp)
    sun.updateMatrixWorld()
    this.uniforms.worldToSun.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse)
  }
  update(group, time) {
    const { lureLight, pulseA, pulseB } = this.uniforms
    lureLight.value.w = pulseA.value.w = pulseB.value.w = 0
    for (const a of group) {
      if (a.respawn > 0 || !a.mesh.visible) continue
      if (a.lamp) {
        const p = a.lamp.getWorldPosition(temp)
        lureLight.value.set(p.x, p.y, p.z, 0.09 + a.mesh.material.uniforms.shine.value * 0.91)
      } else if (a.id === 'crown' && a.flash > 0) {
        const p = a.mesh.position
        const pulse = pulseA.value.w === 0 ? pulseA.value : pulseB.value
        const gain = Math.min(1, a.flash) * (0.64 + 0.29 * Math.sin(time * 8.3))
        pulse.set(p.x, p.y, p.z, gain)
      }
    }
  }
  // Write the nearest opaque surfaces first with the cheap depth shader.
  // The colour pass can then skip the skin and lighting of hidden layers.
  // Keep the camera geometry, and leave fading and translucent animals to
  // the normal draw so their uncovered pixels still see the background.
  renderDive(renderer, scene, actors, camera) {
    this.cast(renderer, scene, actors, camera)
    const mask = camera.layers.mask
    const autoClear = renderer.autoClear
    let primed = false
    try {
      for (const { mesh } of actors) {
        const m = mesh.material
        if (
          !mesh.visible ||
          m.transparent ||
          m.uniforms.fade.value < 0.999 ||
          m === mesh.userData.surfaces?.small
        )
          continue
        mesh.userData.cameraMaterial = m
        mesh.material = depthSurface(m, false)
        mesh.layers.enable(DEPTH_LAYER)
        primed = true
      }
      if (primed) {
        camera.layers.set(DEPTH_LAYER)
        renderer.render(scene, camera)
      }
    } finally {
      camera.layers.mask = mask
      for (const { mesh } of actors) {
        if (!mesh.userData.cameraMaterial) continue
        mesh.material = mesh.userData.cameraMaterial
        mesh.userData.cameraMaterial = null
        mesh.layers.disable(DEPTH_LAYER)
      }
    }
    try {
      if (primed) renderer.autoClear = false
      renderer.render(scene, camera)
    } finally {
      renderer.autoClear = autoClear
    }
  }
  cast(renderer, scene, actors = [], camera = null) {
    if (camera)
      view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const pass = this.uniforms.shadowPass
    const restore = renderer.getRenderTarget()
    const density = this.target.width / (this.camera.right - this.camera.left)
    try {
      for (const { mesh } of actors) {
        if (!mesh.visible) continue
        if (camera && !castsIntoView(mesh)) {
          mesh.userData.skipShadow = true
          mesh.visible = false
          continue
        }
        mesh.userData.cameraGeometry = mesh.geometry
        mesh.geometry = shadowDetail(mesh, density)
        mesh.userData.cameraMaterial = mesh.material
        mesh.material = depthSurface(mesh.material, mesh.material === mesh.userData.surfaces?.small)
      }
      pass.value = 1
      this.uniforms.occluders.value = null
      renderer.setRenderTarget(this.target)
      renderer.render(scene, this.camera)
    } finally {
      for (const { mesh } of actors) {
        if (mesh.userData.skipShadow) {
          mesh.visible = true
          mesh.userData.skipShadow = false
          continue
        }
        if (!mesh.userData.cameraGeometry) continue
        mesh.geometry = mesh.userData.cameraGeometry
        mesh.userData.cameraGeometry = null
        mesh.material = mesh.userData.cameraMaterial
        mesh.userData.cameraMaterial = null
      }
      pass.value = 0
      this.uniforms.occluders.value = this.target.depthTexture
      renderer.setRenderTarget(restore)
    }
  }
}
