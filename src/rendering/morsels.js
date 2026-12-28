import * as T from 'three'
import { builder, vec, cos, sin, tau } from '../geometry.js'
import { intakePose, freeParticle } from '../ecology/intake.js'
import { MAX_PARTICLES } from '../ecology/food.js'

// Magnified particles are representative food types. The far-field
// floating specks use the same serial numbers, positions and sizes.
function cell() {
  const { tube, oval, geometry } = builder()
  oval(0, 0, 0, 0.73, 0.69, 0.73, '#94cc55', 0, 12)
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.39996,
      y = (i - 7.5) / 8,
      h = Math.sqrt(1 - y * y)
    const dir = [h * cos(angle), y, h * sin(angle)]
    const at = (r) => dir.map((c) => c * r)
    tube([at(0.58), at(0.74), at(1.12)], [0.11, 0.062, 0.012], '#d3f486', 0, 5)
  }
  return geometry()
}

// A generic planktonic crustacean. Long paired sensory appendages and
// a segmented abdomen keep the silhouette distinct from a drifting cell.
function swimmer() {
  const { tube, oval, geometry } = builder()
  oval(0.25, 0, 0, 0.64, 0.34, 0.32, '#f2bc78', 0, 13)
  oval(0.71, 0.18, 0, 0.104, 0.12, 0.125, '#4b3327', 0, 8)
  for (let i = 0; i < 4; i++) {
    const r = 0.28 - 0.047 * i
    oval(-0.23 - 0.18 * i, -0.035 * i, 0, 0.25 - i * 0.023, r, r, '#ffda9e', 0, 9)
  }
  for (const side of [-1, 1]) {
    tube(
      [
        [0.6, 0.18, 0.14 * side],
        [0.81, 0.26, 0.67 * side],
        [0.37, 0.47, 1.3 * side],
      ],
      [0.057, 0.031, 0.008],
      '#ffcd85',
      0,
      5
    )
    tube(
      [
        [-0.8, -0.1, 0],
        [-0.98, -0.17, 0.099 * side],
        [-1.24, -0.28, 0.16 * side],
      ],
      [0.07, 0.065, 0.01],
      '#f0ae6d',
      0,
      5
    )
    for (let i = 0; i < 4; i++) {
      const x = 0.23 - 0.18 * i
      tube(
        [
          [x, -0.16, 0.08 * side],
          [x - 0.16, -0.33, 0.31 * side],
          [x - 0.36, -0.42, 0.43 * side],
        ],
        [0.062, 0.037, 0.01],
        '#fff1be',
        0,
        4
      )
    }
  }
  return geometry()
}

// Ragged strips of muscle with a darker outer face and light fibres.
function scraps() {
  const { grid, mix, tint, geometry } = builder()
  for (let l = 0; l < 3; l++) {
    grid(
      16,
      11,
      (u, v) => {
        const x = 2 * u - 1,
          a = tau * v,
          edge = Math.pow(1 - x * x, 0.54)
        const width = edge * (0.42 + 0.08 * cos(7 * a + u * 9) + 0.083 * sin(10 * u + l))
        return [
          x * (1 - 0.16 * l) + 0.11 * l,
          0.18 * cos(4 * u + l) + 0.26 * width * cos(a) + (l - 1) * 0.156,
          width * sin(a) + 0.15 * sin(u * 6 + l * 1.89),
        ]
      },
      (u, v) =>
        tint(
          mix('#8e4439', '#f9bd8c', 0.54 + 0.37 * sin(31 * v + 3 * l)),
          0.7 + 0.29 * sin(41 * v + 4 * u + l) ** 2
        ),
      0,
      true
    )
  }
  return geometry()
}
function snow() {
  const { oval, tube, geometry } = builder()
  const colors = ['#e0f0dc', '#dce5ff', '#abcdcf', '#ffefc8']
  for (let i = 0; i < 14; i++) {
    const x = 0.76 * sin(i * 3.79),
      y = 0.63 * cos(i * 6.88),
      z = 0.82 * sin(i * 9.58)
    const scale = 0.46 - 0.021 * i
    oval(x, y, z, scale, scale * 0.58, scale * 0.81, colors[i % 4], 0, 7, 0.43 * x)
    tube(
      [
        [0, 0, 0],
        [x * 0.56, y * 0.41, z * 0.45],
        [x, y, z],
      ],
      [0.092, 0.065, 0.028],
      colors[(i + 2) % 4],
      0,
      4
    )
  }
  return geometry()
}
function timber() {
  const { tube, geometry } = builder()
  for (let i = 0; i < 7; i++) {
    const y = 0.13 * cos(2.4 * i),
      z = 0.19 * sin(2.4 * i)
    tube(
      [
        [-0.8 - 0.4 * y, y * 2, z],
        [-0.41, y, z],
        [0.56, y + 0.06, z],
        [1.06 - z, y + 0.13, z * 1.32],
      ],
      [0.04, 0.147, 0.129, 0.021],
      ['#c59060', '#ffe0a8', '#975e44'][i % 3],
      0,
      5
    )
  }
  return geometry()
}
function filaments() {
  const { tube, geometry } = builder()
  for (let i = 0; i < 15; i++) {
    const x = sin(i * 3.57),
      z = cos(i * 3.57)
    tube(
      [
        [x * 0.28, -0.43, z * 0.35],
        [x * 0.61, 0.17, z * 0.64],
        [x * 0.81, 0.67 + 0.26 * sin(i), z * 0.7],
      ],
      [0.105, 0.066, 0.024],
      i % 2 ? '#ffeabb' : '#d0e4cf',
      0,
      5
    )
  }
  return geometry()
}
function pellet() {
  const { oval, geometry } = builder()
  for (let i = 0; i < 5; i++)
    oval(0.44 * i - 0.88, 0.126 * cos(i * 0.9), 0, 0.41, 0.29, 0.31, i % 2 ? '#ad875a' : '#88694f', 0, 8)
  return geometry()
}
const particleTypes = {
  pellet: [pellet, 0.047],
  microbes: [filaments, 0.04],
  snow: [snow, 0.033],
  remains: [scraps, 0.068],
  plankton: [swimmer, 0.028],
  phyto: [cell, 0.022],
  wood: [timber, 0.07],
}
const transform = new T.Object3D(),
  tip = vec()
export class Morsels {
  constructor(scene, water) {
    this.scene = scene
    this.water = water
    this.meshes = new Map()
  }
  batch(kind) {
    if (this.meshes.has(kind)) return this.meshes.get(kind)
    const mat = new T.ShaderMaterial({
      uniforms: this.water,
      vertexColors: true,
      side: T.DoubleSide,
      vertexShader: `
        varying vec3 pigment,coord;
        uniform float lightLevel,lampMix;
        void main(){
          coord=position;
          vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
          vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
          float rim=pow(1.-min(1.,abs(dot(n,normalize(-eye.xyz)))),2.);
          float key=clamp(.6+.46*dot(n,vec3(.37,.71,.54)),.24,1.15);
          pigment=lightLevel*(.013+.987*lampMix)*(color*key+rim*.23);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader: `
        varying vec3 pigment,coord;
        uniform sampler2D noiseTex;
        void main(){
          vec3 fleck=texture2D(noiseTex,coord.xy*.086+coord.z*.133).rgb;
          float grain=0.79+.34*fleck.r+.12*sin(coord.x*12.+coord.y*61.+coord.z*9.+fleck.g*2.);
          gl_FragColor=vec4(pigment*grain,1.);
          #include <colorspace_fragment>
        }`,
    })
    const mesh = new T.InstancedMesh(particleTypes[kind][0](), mat, MAX_PARTICLES + 30)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.meshes.set(kind, mesh)
    this.scene.add(mesh)
    return mesh
  }
  add(kind, p, size, angle) {
    const mesh = this.batch(kind)
    transform.position.copy(p)
    transform.scale.setScalar(size * particleTypes[kind][1])
    transform.rotation.set(0.46 * sin(angle * 0.69), angle, cos(angle * 0.37))
    transform.updateMatrix()
    mesh.setMatrixAt(mesh.count++, transform.matrix)
  }
  update(view, t, alpha, focus, closeup) {
    for (const mesh of this.meshes.values()) mesh.count = 0
    // Use the subject rather than yesterday's camera position. A seek
    // from the overview to a paused close-up needs to resolve in one frame.
    if (closeup) {
      for (const f of view.field.food) {
        if (
          !particleTypes[f.kind] ||
          f.p.distanceToSquared(focus.mesh.position) > 34 ||
          !freeParticle(f, t, alpha, tip)
        )
          continue
        this.add(f.origin === 'pellet' ? 'pellet' : f.kind, tip, f.size, f.phase + t * 0.46)
      }
    }
    for (const e of view.effects) {
      if (e.type !== 'intake') continue
      const size = intakePose(view, e, t, alpha, tip)
      if (size > 0.01)
        this.add(
          e.origin === 'pellet' ? 'pellet' : e.kind,
          tip,
          size,
          e.phase + t * 0.46 + (t - e.time) * 1.7
        )
    }
    for (const mesh of this.meshes.values()) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
    }
  }
}
