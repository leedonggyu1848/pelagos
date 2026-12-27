import * as T from 'three'
import { vec, cos, sin } from '../geometry.js'
import { cloudAt, concentration } from './ink.js'

const droplets = 31
const origin = vec()

// Volume impostor built from many soft, backlit eddies. The centers live
// in 3D so close inspection and orbiting give different silhouettes.
export class InkMesh {
  constructor(ocean, count) {
    const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2))
    const capacity = droplets * count
    this.centers = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
      T.DynamicDrawUsage
    )
    this.data = new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2).setUsage(T.DynamicDrawUsage)
    g.setAttribute('cloud', this.centers)
    g.setAttribute('detail', this.data)
    g.instanceCount = 0
    const material = new T.ShaderMaterial({
      uniforms: ocean,
      transparent: true,
      depthWrite: false,
      vertexShader: `
       attribute vec4 cloud;
       attribute vec2 detail;
       varying vec2 coord;
       varying vec2 state;
       void main(){
         vec4 center = modelViewMatrix * vec4(cloud.xyz,1.);
         center.xy+=cloud.w*position.xy;
         gl_Position=projectionMatrix*center;
         coord=position.xy;
         state=detail;
       }`,
      fragmentShader: `
       varying vec2 coord,state;
       uniform float lampMix,lightLevel;
       uniform sampler2D noiseTex;
       void main(){
          float d=length(coord);
          vec2 p=coord*.019+state.y*vec2(.113,.147);
          float a=texture2D(noiseTex,p).r;
          float b=texture2D(noiseTex,p*2.913).r;
          float swirl=.78*a+.22*b;
          float contour=d+swirl*.461-.223;
          float density=(1.-smoothstep(.351,.936,contour))*state.x;
          float rim=smoothstep(.44,.844,contour)*(.416+.52*coord.y+.464*swirl);
          vec3 scattering=vec3(.053,.084,.124)*rim*(.3+.7*smoothstep(.2,.76,a));
          vec3 ink=vec3(.0019,.0004,.0024)*(.42+1.322*swirl);
          gl_FragColor=vec4((ink+scattering)*(.09+.91*lampMix)*lightLevel,density);
          #include <colorspace_fragment>
       }`,
    })
    this.mesh = new T.Mesh(g, material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
    this.mesh.visible = false
  }
  update(w, t) {
    let n = 0
    for (const e of w.effects) {
      if (e.type !== 'ink') continue
      const age = t - e.time
      const r = cloudAt(e, t, origin)
      if (!r || n + droplets > this.centers.count) continue
      const opacity = concentration(age)
      for (let i = 0; i < droplets; i++) {
        const angle = i * 2.39996 + age * cos(i * 4.2) * 0.97
        const spread = r * Math.sqrt(i / droplets) * 0.73
        const y = sin(i * 13.736 + age * 0.57)
        const w = spread * Math.sqrt(1 - y * y)
        this.centers.setXYZW(
          n,
          origin.x + w * cos(angle),
          origin.y + spread * y,
          origin.z + w * sin(angle),
          r * (0.563 + 0.201 * cos(0.843 * i))
        )
        this.data.setXY(n, opacity * (0.561 + 0.282 * sin(i * 7.29)), i + age * 0.061)
        n++
      }
    }
    this.mesh.visible = !!n
    this.mesh.geometry.instanceCount = n
    if (n) this.centers.needsUpdate = this.data.needsUpdate = true
  }
}
