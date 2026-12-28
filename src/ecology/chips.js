import * as T from 'three'
import { chipPose } from './handling.js'
import { cos, sin } from '../geometry.js'

const body = new T.Object3D()
const tint = new T.Color()
// Separate outer shell, pale fracture surfaces, and a darker inner layer.
// Each cross-section narrows at one end of the broken segment.
function fragmentGeometry() {
  const xyz = [],
    faces = [],
    tone = []
  for (let i = 0; i < 7; i++) {
    const u = i / 6
    const x = 2 * u - 1
    const y = 0.39 * (1 - x * x) + 0.073 * sin(9 * u)
    const w = 0.27 + 0.34 * sin(Math.PI * u) + 0.094 * sin(17 * u)
    const z = 0.18 * sin(5 * u)
    xyz.push(
      x,
      y - 0.14,
      z - w,
      x - 0.019,
      y + 0.07,
      z,
      x,
      y - 0.1,
      z + w,
      x + 0.057,
      y - 0.32,
      z + w - 0.06,
      x,
      y - 0.076,
      z,
      x + 0.057,
      y - 0.35,
      z - w + 0.072
    )
    tone.push(0.64, 1, 0.58, 1.82, 0.38, 1.34)
    if (i)
      for (let j = 0; j < 6; j++) {
        const v = 6 * i + j,
          next = 6 * i + ((j + 1) % 6)
        faces.push(v - 6, next - 6, v, next - 6, next, v)
      }
  }
  for (const i of [0, 36])
    faces.push(i, i + 1, i + 5, i + 1, i + 4, i + 5, i + 1, i + 2, i + 4, i + 2, i + 3, i + 4)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('tone', new T.Float32BufferAttribute(tone, 1))
  g.setIndex(faces)
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  g.dispose()
  return flat
}
export class Fragments {
  constructor(water) {
    const g = fragmentGeometry()
    const m = new T.ShaderMaterial({
      uniforms: water,
      side: T.DoubleSide,
      vertexShader: `
        attribute float tone;
        varying vec3 pigment;
        uniform float lightLevel,daylight,lampMix;
        void main(){
          vec3 n=normalize(mat3(instanceMatrix)*normal);
          vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
          float diffuse=.37+.47*abs(dot(n,normalize(vec3(.21,1.,-.37))));
          float glint=pow(abs(dot(normalize(normalMatrix*n),normalize(-eye.xyz))),8.);
          pigment=(diffuse*instanceColor*tone+vec3(.18,.123,.069)*glint)*lightLevel*(.57+.43*daylight)*(.042+.958*lampMix);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader: `
        varying vec3 pigment;
        void main(){
          gl_FragColor=vec4(pigment,1.);
          #include <colorspace_fragment>
        }`,
    })
    const mesh = (this.mesh = new T.InstancedMesh(g, m, 30 * 13))
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  update(view, t) {
    const m = this.mesh
    m.count = 0
    for (const e of view.effects) {
      if (e.type !== 'fracture') continue
      const shell = e.kind === 'shell'
      for (let i = 0; i < (shell ? 13 : 6); i++) {
        const scale = chipPose(e, i, t, view.habitat, body)
        if (!scale) break
        body.scale.set(scale * (1.37 + 0.58 * sin(i * 4)), scale, scale * (0.9 + 0.29 * cos(i * 13)))
        body.updateMatrix()
        m.setMatrixAt(m.count, body.matrix)
        const fossil = e.b.id === 'trilobite'
        tint.set(
          shell
            ? fossil
              ? i % 4
                ? '#75402b'
                : '#ebbe88'
              : i % 3
                ? '#bf7b55'
                : '#ffdfae'
            : i % 3
              ? '#905844'
              : '#ceaea1'
        )
        m.setColorAt(m.count++, tint)
      }
    }
    m.visible = m.count > 0
    if (m.visible) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true
  }
}
