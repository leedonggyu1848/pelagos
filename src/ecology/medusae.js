import * as T from 'three'
import { builder, cos, sin, tau } from '../geometry.js'
import { MAX_PARTICLES } from './food.js'
import { localMouth } from './anatomy.js'
import { freeParticle } from './intake.js'
import { smoothstep } from './habitat.js'

// Generic, small gelatinous prey. Their identity was not resolved in the
// diet survey. One batch shares a bell, translucent canals and fine fringe.
function medusa() {
  const { grid, tube, geometry } = builder()
  const shell = (u, v) => {
    const a = v * tau
    const r = sin(1.86 * u) * (0.94 + 0.028 * cos(12 * a) * u)
    return [r * cos(a), 0.77 * cos(1.86 * u) + 0.036 * sin(12 * a) * u, r * sin(a)]
  }
  grid(10, 32, shell, '#67aaa9', 0, true)
  for (let i = 0; i < 4; i++) {
    tube(
      Array.from({ length: 10 }, (_, j) => shell(j / 9, i / 4)),
      0.027,
      '#a3e8da',
      1,
      4
    )
  }
  tube(
    Array.from({ length: 41 }, (_, j) => shell(1, j / 40)),
    0.03,
    '#bdf1df',
    1,
    5
  )
  for (let i = 0; i < 12; i++) {
    const [x, y, z] = shell(1, i / 12)
    tube(
      [
        [x, y, z],
        [0.92 * x, -0.61, 0.92 * z],
        [1.01 * x, -0.86 - 0.26 * sin(i * 4), 1.01 * z],
      ],
      (u) => 0.022 - 0.016 * u,
      '#78c0cf',
      1,
      3
    )
  }
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4
    tube(
      Array.from({ length: 10 }, (_, j) => {
        const d = 0.18 * cos((tau * j) / 9) + 0.285
        const z = 0.138 * sin((tau * j) / 9)
        return [cos(a) * d - sin(a) * z, 0.49, sin(a) * d + cos(a) * z]
      }),
      0.046,
      '#daa6bd',
      1,
      4
    )
  }
  return geometry()
}

const body = new T.Object3D()
const tip = new T.Vector3()
export class Medusae {
  constructor(water) {
    const material = new T.ShaderMaterial({
      uniforms: water,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
        attribute vec3 color;
        attribute float kind;
        uniform float time,lampMix,lightLevel;
        varying vec4 col;
        void main(){
          vec3 p=position;
          float phase=time*3.2+instanceMatrix[3].x;
          p.xz*=1.-.153*cos(phase)*smoothstep(.2,.9,.96-p.y);
          p.y+=.091*sin(phase);
          p.x+=.24*sin(phase+p.y)*smoothstep(.3,1.,-p.y);
          vec4 eye=modelViewMatrix*instanceMatrix*vec4(p,1.);
          float edge=1.-abs(dot(normalize(normalMatrix*mat3(instanceMatrix)*normal),normalize(-eye.xyz)));
          float alpha=mix(.18+.52*edge*edge,.77,kind);
          col=vec4(color*lightLevel*(.012+.98*lampMix)*(.72+.92*edge),alpha*(1.-smoothstep(5.,12.,-eye.z)));
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader: `
        varying vec4 col;
        void main(){
          gl_FragColor=col;
          #include <colorspace_fragment>
        }`,
    })
    const mesh = (this.mesh = new T.InstancedMesh(medusa(), material, MAX_PARTICLES + 30))
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.visible = false
  }
  place(p, r, phase) {
    const mesh = this.mesh
    body.position.copy(p)
    body.scale.setScalar(r)
    body.rotation.set(0.17 * sin(phase), phase * 0.11, 0.32 * cos(phase))
    body.updateMatrix()
    mesh.setMatrixAt(mesh.count++, body.matrix)
  }
  update(view, t, focus, alpha = 1) {
    const mesh = this.mesh
    mesh.count = 0
    for (const f of view.field.food)
      if (
        f.kind === 'jelly' &&
        freeParticle(f, t, alpha, tip) &&
        (!focus || focus.id === 'barreleye' || f.p.distanceToSquared(focus.p) > 1.2)
      )
        this.place(tip, 0.098 * f.size, t + f.phase)
    for (const e of view.effects) {
      const age = t - e.time
      if (e.type !== 'jelly' || age < 0 || age >= 0.43) continue
      const a = view.animals[e.a.slot]
      if (a.respawn > 0 || !a.mesh.visible || e.first !== a.slot + ':' + a.generation) continue
      localMouth(a, tip, a.mesh.material?.uniforms)
        .multiplyScalar(a.length)
        .applyQuaternion(a.mesh.quaternion)
        .add(a.mesh.position)
      tip.lerp(e.p, 1 - smoothstep(age, 0, 0.24))
      this.place(tip, 0.098 * e.medusa.size * (1 - smoothstep(age, 0.235, 0.43)), t + e.medusa.phase)
    }
    mesh.visible = mesh.count > 0
    if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
  }
}
