import * as T from 'three'
import { sin, cos, tau } from '../geometry.js'
import { MAX_MATS } from '../ecology/biofilm.js'

// A low, scalloped cushion following the actual relief. Populate vertices
// when coverage changes, keeping animation in the shared water clock.
const around = 24,
  rows = 6
const stride = 1 + around * rows
export class MatCover {
  constructor(water) {
    const g = new T.BufferGeometry()
    const xyz = (this.xyz = new T.BufferAttribute(new Float32Array(MAX_MATS * stride * 3), 3))
    const uv = new T.BufferAttribute(new Float32Array(MAX_MATS * stride * 2), 2)
    g.setAttribute('position', xyz)
    g.setAttribute('uv', uv)
    const indices = []
    for (let i = 0; i < MAX_MATS; i++) {
      const base = i * stride
      uv.setXY(base, 0, 0)
      for (let j = 0; j < rows; j++)
        for (let k = 0; k < around; k++) {
          const a = base + 1 + j * around + k
          const b = base + 1 + j * around + ((k + 1) % around)
          uv.setXY(a, (j + 1) / rows, k / around)
          if (j === 0) indices.push(base, b, a)
          else indices.push(a - around, b - around, b, b, a, a - around)
        }
    }
    g.setIndex(indices)
    this.positions = []
    const material = new T.ShaderMaterial({
      uniforms: water,
      side: T.DoubleSide,
      vertexShader: `
        varying float radial;
        varying vec3 p;
        void main(){
          p=position;
          radial=uv.x;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform sampler2D noiseTex;
        uniform float daylight,lightLevel;
        varying float radial;
        varying vec3 p;
        void main(){
          float mottling=texture2D(noiseTex,p.xz*.137).r;
          float grain=texture2D(noiseTex,p.xz*.52).r;
          float ridges=.5+.5*sin(65.*radial+4.*mottling+1.61*grain);
          if(radial>.86+.21*mottling)discard;
          float gap=distance(p,cameraPosition);
          if(gap>12.+2.*mottling)discard;
          vec3 col=mix(vec3(.027,.065,.024),vec3(.24,.28,.048),.42*grain+.4*mottling+.18*ridges);
          col*=vec3(.52,.78,.82)*(.65+.6*mottling)*(.65+.63*grain)*(1.-.63*radial*radial);
          col=mix(col,vec3(.012,.078,.082),smoothstep(5.,14.,gap));
          gl_FragColor=vec4(col*lightLevel*mix(vec3(.15,.31,.51),vec3(1.),daylight),1.);
          #include <colorspace_fragment>
        }`,
    })
    this.mesh = new T.Mesh(g, material)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }
  update(view) {
    let n = 0,
      changed = false
    for (const f of view.field.food) {
      if (f.gone || f.kind !== 'film' || n >= MAX_MATS) continue
      const slot = n++
      const { x, z } = f.p
      const prev = this.positions[slot]
      if (prev && prev.x === x && prev.z === z && prev.phase === f.phase) continue
      this.positions[slot] = { x, z, phase: f.phase }
      changed = true
      let cursor = slot * stride
      this.xyz.setXYZ(cursor++, x, f.p.y, z)
      for (let j = 0; j < rows; j++)
        for (let k = 0; k < around; k++) {
          const a = (tau * k) / around
          const d = (j + 1) / rows
          const r =
            d * (0.226 + 0.032 * cos(6 * a + f.phase) + 0.028 * sin(3 * a) + 0.016 * sin(11 * a)) * f.size
          const u = x + r * cos(a),
            v = z + r * sin(a)
          const y = view.habitat.height(u, v) + 0.007 + 0.031 * (1 - d * d) + 0.004 * sin(4 * a + 3 * j)
          this.xyz.setXYZ(cursor++, u, y, v)
        }
    }
    if (changed) this.xyz.needsUpdate = true
    this.mesh.visible = !!n
    this.mesh.geometry.setDrawRange(0, n * around * (1 + 2 * (rows - 1)) * 3)
  }
}
