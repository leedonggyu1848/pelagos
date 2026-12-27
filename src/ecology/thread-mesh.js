import * as T from 'three'
import { vec, sin, cos, tau } from '../geometry.js'
import { LINKS } from './filaments.js'
import { clamp } from './habitat.js'

const SIDES = 7,
  COUNT = 2 * (LINKS + 1) * SIDES
const vertical = vec(0, 1, 0),
  tangent = vec(),
  side = vec(),
  up = vec()
const centerline = Array.from({ length: LINKS + 1 }, () => vec())

// A tube, not a fixed-width line: a filament narrows in perspective and
// catches light on the side facing the lamp. A small bead marks collected snow.
export class ThreadMesh {
  constructor(water) {
    this.positions = new T.BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(T.DynamicDrawUsage)
    this.pigment = new T.BufferAttribute(new Float32Array(COUNT), 1).setUsage(T.DynamicDrawUsage)
    const g = new T.BufferGeometry()
    g.setAttribute('position', this.positions)
    g.setAttribute('spark', this.pigment)
    const indices = []
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < LINKS; i++)
        for (let j = 0; j < SIDES; j++) {
          const a = (k * (LINKS + 1) + i) * SIDES
          const lo = a + j,
            hi = a + ((j + 1) % SIDES)
          indices.push(lo, lo + SIDES, hi, hi, lo + SIDES, hi + SIDES)
        }
    g.setIndex(indices)
    const m = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: water,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      vertexShader: `
        attribute float spark;
        varying float light;
        varying float opacity;
        uniform float lightLevel, lampMix;
        void main(){
          vec4 mv=modelViewMatrix*vec4(position,1.);
          light=spark*lightLevel*(.018+.982*lampMix);
          opacity=.79*(1.-smoothstep(4.,15.,-mv.z));
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `
        varying float light,opacity;
        void main(){
          vec3 hue=mix(vec3(.66,.31,.25),vec3(.91,.95,1.),smoothstep(.21,1.2,light));
          gl_FragColor=vec4(hue*light,opacity);
          #include <colorspace_fragment>
        }`,
    })
    this.mesh = new T.Mesh(g, m)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
  }
  draw(a, alpha) {
    const f = a.strands
    this.mesh.visible = a.mesh.visible
    if (!this.mesh.visible) return
    let index = 0
    for (let k = 0; k < 2; k++) {
      const part = f.parts[k]
      const grain = f.captured === k ? f.bead * clamp(f.loading / 0.52, 0, 1) : -4
      for (let i = 0; i <= LINKS; i++) centerline[i].lerpVectors(part.previous[i], part.current[i], alpha)
      for (let i = 0; i <= LINKS; i++) {
        const v = centerline[i]
        tangent.subVectors(centerline[Math.min(LINKS, i + 1)], centerline[Math.max(0, i - 1)]).normalize()
        side.crossVectors(tangent, vertical).normalize()
        if (!side.lengthSq()) side.set(0, 0, 1)
        up.crossVectors(tangent, side).normalize()
        const bead = Math.exp(-((i - grain) ** 2) * 2.9)
        const width = a.length * (0.0049 - (0.0027 * i) / LINKS + 0.016 * bead)
        for (let j = 0; j < SIDES; j++) {
          const r = (tau * j) / SIDES
          const x = cos(r) * width,
            y = sin(r) * width
          this.positions.setXYZ(
            index,
            v.x + side.x * x + up.x * y,
            v.y + side.y * x + up.y * y,
            v.z + side.z * x + up.z * y
          )
          this.pigment.setX(index, 0.48 + 0.27 * sin(r) + bead)
          index++
        }
      }
    }
    this.pigment.needsUpdate = this.positions.needsUpdate = true
  }
}
