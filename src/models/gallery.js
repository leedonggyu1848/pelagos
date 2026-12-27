// An individual on a neutral field, with a camera independent of the ocean.
// The same animated mesh, shader, three-dimensional shadow pass and baked
// occlusion are used here, in live observation and in the replay.
import * as T from 'three'
import { FrameCache } from '../frame-cache.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { modelFor, bendFor } from './library.js'
import { MarineLight } from '../ecology/lighting.js'
import { poseTypes, positionLure } from '../ecology/visuals.js'
import { livingMaterial } from '../shaders.js'
import { setSurface } from './material.js'
import { PI, cos, sin, vec } from '../geometry.js'

export const presets = {
  anomalocaris: [0.796, 0.146],
  opabinia: [0.23, 0.116],
  trilobite: [0.086, 1.22],
  marrella: [0.278, 0.207],
  shrimp: [0.15, 0.026],
  dumbo: [1.023, 0.13],
  vampire: [2.349, -0.321],
  crown: [0.154, 0.242],
  ammonite: [0.085, 0.067],
  ortho: [0.227, 0.098],
  isopod: [0.168, 0.123],
}
// Local focus points are in anatomical coordinates, independent of how
// large the individual happened to be in the current habitat.
export const closeups = {
  anomalocaris: ['앞부속지', 1.631, -0.423, 0.193, 2.47],
  trilobite: ['겹눈과 머리', 1.161, 0.251, 0.213, 2.53],
  opabinia: ['다섯 눈', 1.193, 0.307, 0.021, 1.326],
  pikaia: ['근육 마디', -0.034, 0.041, 0.081, 1.136],
  marrella: ['머리 가시', -0.19, 0.201, 0.348, 2.54],
  ortho: ['껍데기 입구', 0.837, 0.06, 0.28, 1.924],
  saca: ['머리 방패', 1.414, 0.054, 0.223, 2.201],
  conodont: ['섭식 기관', 2.012, 0.048, 0.015, 0.601],
  dunkleo: ['턱판', 1.536, -0.124, 0.286, 2.375],
  shark: ['아가미 틈', 1.274, -0.014, 0.242, 1.023],
  bothrio: ['가슴지느러미', 0.246, -0.251, 0.84, 2.379],
  ammonite: ['나선 껍데기', -0.94, 0.016, 0.217, 2.605],
  comb: ['빗살판', 0.01, 0.241, 0.673, 1.491],
  crown: ['갓 가장자리', 0.012, 0.334, 0.627, 1.694],
  vampire: ['팔 사이의 막', 0.681, -0.437, -0.451, 2.073],
  angler: ['입과 이빨', 1.438, -0.063, 0.393, 2.153],
  viper: ['송곳니', 1.897, -0.078, 0.121, 1.209],
  lantern: ['발광기', 0.339, -0.061, 0.224, 1.576],
  shrimp: ['눈과 더듬이', 1.555, 0.209, 0.161, 1.574],
  dumbo: ['빨판', 1.021, -0.393, 0.363, 1.863],
  isopod: ['등판과 다리', 0.391, -0.071, 0.446, 2.25],
}

function backdrop() {
  const material = new T.ShaderMaterial({
    uniforms: { dim: { value: 0 } },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 p;
       void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 p;
    uniform float dim;
    void main(){
      float spot=1.-smoothstep(.01,.77,length((p-vec2(.539,.57))*vec2(1.04,.97)));
      float surface=1.-smoothstep(.06,1.3,distance(p,vec2(.37,1.37)));
      vec3 col=mix(vec3(.0015,.0052,.0105),vec3(.007,.036,.053),spot);
      col+=vec3(.003,.028,.033)*surface*surface;
      gl_FragColor=vec4(col*mix(1.,.106,dim),1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))-.5)*.0075;
    }`,
  })
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  plane.frustumCulled = false
  return plane
}
const yAxis = vec(0, 1, 0)
export class Gallery {
  constructor(ocean, stage) {
    this.ocean = ocean
    this.renderer = ocean.renderer
    this.stage = stage
    this.still = new FrameCache()
    ocean.canvas.addEventListener('webglcontextrestored', () => this.still.clear())
    this.camera = new T.PerspectiveCamera(22, 1, 0.026, 180)
    this.controls = new OrbitControls(this.camera, stage)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.13
    this.controls.zoomSpeed = 0.889
    this.controls.minPolarAngle = 0.021
    this.controls.maxPolarAngle = PI - 0.021
    this.controls.maxDistance = 70
    this.controls.addEventListener('start', () => {
      this.travel = null
      this.angle = 'custom'
      this.controls.autoRotate = false
      this.onChange?.()
    })
    this.controls.autoRotateSpeed = 1.65
    this.bg = backdrop()
    this.dim = false
    this.scene = new T.Scene()
    this.uniforms = {
      deep: { value: 0 },
      lightLevel: { value: 1 },
      time: { value: 0 },
      current: { value: 1 },
      daylight: { value: 1 },
      lampMix: { value: 1 },
      noiseTex: ocean.ocean.noiseTex,
      fogTint: { value: new T.Color('#0c3341') },
    }
    this.light = new MarineLight(this.uniforms)
    this.moving = !matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  display(id) {
    if (this.model) {
      this.scene.remove(this.model)
      this.lamp?.material.dispose()
      this.model.material.dispose()
    }
    this.id = id
    this.phase = 1.136
    this.duration = 0
    const g = modelFor(id, this.ocean.zone.list)
    const mat = livingMaterial(this.uniforms, 1, bendFor(id) * 0.743, 1.1)
    setSurface(mat, id, this.ocean.assets.get(id).texture)
    mat.uniforms.studio.value = 1
    mat.uniforms.pose.value = poseTypes[id] || 0
    if (id === 'comb' || id === 'crown') mat.transparent = true
    const mesh = (this.model = new T.Mesh(g, mat))
    mesh.rotation.x = id === 'anomalocaris' ? 0.226 : id === 'opabinia' ? 0.162 : 0
    if (id === 'vampire') mesh.rotation.z = -0.398
    this.lamp = id === 'angler' ? this.ocean.glowAt(mesh, 2.42, 1, 0, 1.619, 0x5bfbff) : null
    this.scene.add(mesh)
    this.light.include(mesh)
    this.rest = g.boundingBox.getCenter(vec()).applyQuaternion(mesh.quaternion)
    this.resize()
  }
  resize() {
    this.still.clear()
    this.rect = this.stage.getBoundingClientRect()
    const { width, height } = this.rect
    if (width < 1 || height < 1) return
    this.camera.aspect = width / height
    this.camera.setViewOffset(width, height, -this.rect.left, -this.rect.top, innerWidth, innerHeight)
    this.view('guide', false)
  }
  // Project every vertex on the camera axes to frame even a tilted long
  // appendage. A single bounding sphere leaves large margins on long fish.
  fit(dir) {
    const geometry = this.model.geometry,
      p = vec()
    const up = vec().crossVectors(yAxis, dir).normalize()
    const h = vec().crossVectors(dir, up).normalize()
    const vertical = Math.tan((this.camera.fov * PI) / 360)
    const horizontal = vertical * this.camera.aspect
    let required = 0
    const vertices = geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i).applyQuaternion(this.model.quaternion).sub(this.rest)
      const limit = Math.max(Math.abs(p.dot(h)) / vertical, Math.abs(p.dot(up)) / horizontal)
      required = Math.max(required, limit + p.dot(dir) * 0.94)
    }
    return required * 1.157 + 0.23
  }
  view(angle, animate = true) {
    const isPart = angle === 'detail'
    let [yaw, pitch] = { side: [0, 0], head: [PI / 2, 0.006], above: [0, 1.543], under: [0, -1.543] }[
      angle
    ] ||
      presets[this.id] || [0.189, 0.104]
    const at = this.rest.clone()
    if (isPart) {
      const [, x, y, z] = closeups[this.id]
      at.set(x, y, z).applyQuaternion(this.model.quaternion)
      if (this.id === 'dumbo') {
        yaw = 1.228
        pitch = -0.962
      }
      if (this.id === 'conodont') {
        yaw = 0.861
        pitch = 0.066
      }
      if (this.id === 'opabinia') {
        yaw = 1.051
        pitch = 0.354
      }
      if (this.id === 'vampire') {
        yaw = 2.23
        pitch = -0.22
      }
    }
    const dir = vec(cos(pitch) * sin(yaw), sin(pitch), cos(pitch) * cos(yaw))
    const scale = closeups[this.id][4]
    const d = isPart
      ? scale / (2 * Math.tan((this.camera.fov * PI) / 360) * Math.min(1.341, this.camera.aspect)) + 0.38
      : this.fit(dir)
    this.angle = angle
    this.controls.autoRotate = false
    this.controls.minDistance = isPart
      ? 0.35
      : Math.min(1.35, this.model.geometry.boundingSphere.radius * 0.63)
    this.travel = { at, d, dir }
    if (!animate) {
      this.snap()
    }
    this.onChange?.()
  }
  snap() {
    const { at, d, dir } = this.travel
    const ctl = this.controls
    ctl.target.copy(at)
    this.camera.position.copy(dir).multiplyScalar(d).add(at)
    this.travel = null
    ctl.update()
  }
  zoom(factor) {
    const center = this.controls.target
    this.travel = null
    this.camera.position.sub(center).multiplyScalar(factor).add(center)
    this.controls.update()
  }
  orbit() {
    const ctl = this.controls
    ctl.autoRotate = !ctl.autoRotate
    this.travel = null
    if (ctl.autoRotate) {
      this.angle = 'custom'
      const center = ctl.target
      const main = this.camera.position.clone().sub(center)
      const half = (this.camera.fov * PI) / 360
      const d = this.model.geometry.boundingSphere.radius / (Math.sin(half) * Math.min(1, this.camera.aspect))
      if (main.length() < d * 0.91) {
        main.setLength(d * 0.95)
        center.copy(this.rest)
        this.camera.position.copy(main).add(center)
      }
    }
    this.onChange?.()
  }
  step(dt) {
    const ctl = this.controls
    if (this.travel) {
      const { at, d, dir } = this.travel
      const rel = this.camera.position.clone().sub(ctl.target)
      const distance = rel.length()
      rel.normalize()
      const turn = new T.Quaternion().setFromUnitVectors(rel, dir)
      const factor = 1 - Math.exp(-dt * 8.8)
      rel.applyQuaternion(new T.Quaternion().slerp(turn, factor))
      ctl.target.lerp(at, factor)
      this.camera.position
        .copy(rel)
        .multiplyScalar(distance + (d - distance) * factor)
        .add(ctl.target)
      if (Math.abs(distance - d) < 0.002 && rel.dot(dir) > 0.999999 && at.distanceTo(ctl.target) < 0.001)
        this.snap()
    }
    ctl.update(dt)
    if (this.moving) {
      this.phase += dt * 1.773
      this.duration += dt
    }
    const m = this.model.material.uniforms
    m.cycle.value = this.phase
    m.time.value = this.duration
    m.drive.value = 0.17
    m.shine.value = 0.77 + 0.214 * sin(this.phase)
    m.bite.value = this.duration < 4 ? 0 : Math.max(0, sin((this.duration - 4) * 1.217)) ** 25 * 0.797
    const shade = this.bg.material.uniforms.dim
    const target = Number(this.dim)
    if (Math.abs(shade.value - target) < 0.002) shade.value = target
    else shade.value += (target - shade.value) * (1 - Math.exp(-dt * 10))
    const luminous = ['angler', 'viper', 'lantern', 'crown'].includes(this.id)
    m.deep.value = luminous ? 1 : 0
    m.lightLevel.value = luminous ? 1 / 0.87 : 1
    m.lampMix.value = 1 - shade.value * (luminous ? 0.981 : 0.817)
    m.alarm.value =
      this.id === 'crown' ? Math.max(shade.value, Math.max(0, sin(this.duration * 1.376)) ** 4) : 0
    m.pulseA.value.set(0, 0.211, 0, m.alarm.value * 0.288)
    m.lureLight.value.w = 0
    if (this.lamp) {
      const tip = positionLure(this.lamp, this.phase, m.drive.value, m.shine.value)
      m.lureLight.value.set(tip.x, tip.y, tip.z, 0.486 + 0.568 * shade.value)
    }
    if (this.moving || this.travel || ctl.autoRotate) this.still.clear()
    else if (this.still.reusable(this.camera, this.id, shade.value, this.ocean.assets.revision)) return
    const { left, width, height, bottom } = this.rect
    const renderer = this.renderer
    this.light.cast(renderer, this.scene)
    renderer.autoClear = false
    try {
      renderer.clear()
      renderer.render(this.bg, this.camera)
      if (this.stage.closest('.split')) {
        renderer.setScissor(left, innerHeight - bottom, width, height)
        renderer.setScissorTest(true)
      }
      renderer.render(this.scene, this.camera)
    } finally {
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, innerWidth, innerHeight)
      renderer.autoClear = true
    }
  }
}
