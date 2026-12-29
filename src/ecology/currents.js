import * as T from 'three'
import { randomSource, tau, vec } from '../geometry.js'
import { MAX_WAKES, LIFETIME } from './wakes.js'

const SEEDS = 830
const STEPS = 10
const STRIDE = 10
const span = 34
const wrap = (p, center) => p + span * Math.round((center - p) / span)
const point = vec()
const velocity = vec()

// Trace instantaneous streamlines from fixed probes, plus extra probes in
// the narrow jets and moving eddies that a uniform sample could miss.
// A bright pulse indicates direction. Its travel time is exaggerated.
// Seeds belong to the display, completely separate from the ecosystem RNG.
export class CurrentLines {
  constructor(habitat, water) {
    this.habitat = habitat
    const rng = randomSource(499211)
    this.seeds = Array.from({ length: SEEDS }, () => [
      (rng() - 0.5) * span,
      (rng() - 0.5) * 7.1,
      (rng() - 0.5) * span,
      rng(),
    ])
    const count = SEEDS + 8 * habitat.vents.length + MAX_WAKES * 3
    const g = new T.BufferGeometry()
    this.data = new T.InterleavedBuffer(new Float32Array(count * (STEPS + 1) * 2 * STRIDE), STRIDE)
    this.data.setUsage(T.DynamicDrawUsage)
    g.setAttribute('position', new T.InterleavedBufferAttribute(this.data, 3, 0))
    g.setAttribute('flow', new T.InterleavedBufferAttribute(this.data, 3, 3))
    g.setAttribute('trace', new T.InterleavedBufferAttribute(this.data, 4, 6))
    const indices = []
    for (let i = 0; i < count; i++)
      for (let j = 0; j < STEPS; j++) {
        const a = 2 * (i * (STEPS + 1) + j)
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    g.setIndex(indices)
    g.setDrawRange(0, 0)
    this.size = new T.Vector2()
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      transparent: true,
      uniforms: { time: water.time, dpr: water.dpr, viewport: { value: this.size } },
      vertexShader: `
        attribute vec3 flow;
        attribute vec4 trace;
        uniform vec2 viewport;
        uniform float dpr;
        varying vec4 ribbon;
        varying float fade;
        void main(){
          vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
          vec4 v=projectionMatrix*modelViewMatrix*vec4(flow,0.);
          vec2 t=(v.xy*p.w-p.xy*v.w)*viewport;
          vec2 side=vec2(-t.y,t.x)/max(.0001,length(t));
          p.xy+=side*trace.x*dpr*2.8*p.w/viewport;
          ribbon=trace;
          fade=smoothstep(.44,2.25,p.w)*(1.-smoothstep(9.,18.,p.w));
          gl_Position=p;
        }`,
      fragmentShader: `
        varying vec4 ribbon;
        varying float fade;
        uniform float time;
        void main(){
          float t=ribbon.y;
          float speed=ribbon.w;
          float warm=smoothstep(.11,.51,speed);
          vec3 tint=mix(vec3(.071,.924,.918),vec3(1.,.707,.219),warm);
          float head=fract(ribbon.z+time*(.29+.51*min(speed,.82)))*1.44-.08;
          float pulse=smoothstep(-.41,0.,t-head)*(1.-smoothstep(0.,.042,t-head));
          float edge=1.-smoothstep(.23,1.,abs(ribbon.x));
          float mask=smoothstep(0.,.088,t)*(1.-smoothstep(.893,1.,t));
          float a=(.102+.772*pulse)*edge*fade*mask*smoothstep(.005,.058,speed);
          gl_FragColor=vec4(mix(tint,vec3(1.),pulse*pulse*.58),a);
        }`,
    })
    this.mesh = new T.Mesh(g, material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 5
    this.last = -1
  }

  trace(x, y, z, phase) {
    const { habitat, time, current, wakes } = this
    const data = this.data.array
    point.set(x, y, z)
    let index = this.lines * (STEPS + 1) * 2 * STRIDE
    let dt, speed
    for (let i = 0; i <= STEPS; i++) {
      if (point.y < habitat.height(point.x, point.z) + 0.047) return
      habitat.flowAt(point, velocity, time, current, wakes)
      if (!i) {
        speed = velocity.length()
        if (speed < 0.006) return
        dt = 6.21 / ((1 + speed * 3.4) * STEPS)
      }
      for (let s = -1; s <= 1; s += 2) {
        point.toArray(data, index)
        velocity.toArray(data, index + 3)
        data[index + 6] = s
        data[index + 7] = i / STEPS
        data[index + 8] = phase
        data[index + 9] = speed
        index += STRIDE
      }
      point.addScaledVector(velocity, dt)
    }
    this.lines++
  }

  update(time, current, wakes, width, height, target) {
    this.size.set(width, height)
    const frame = Math.floor(time * 20)
    // Reuse the same probes around the observation point. Their positions
    // stay fixed in the water until they leave the sampled square. Moving
    // the camera while paused must still refresh newly visible currents.
    const x = Math.round(target?.x ?? 0)
    const z = Math.round(target?.z ?? 0)
    if (
      frame === this.last &&
      current === this.current &&
      wakes === this.wakes &&
      x === this.x &&
      z === this.z
    )
      return
    this.x = x
    this.z = z
    this.last = frame
    this.time = time
    this.current = current
    this.wakes = wakes
    this.lines = 0
    for (const [sx, y, sz, phase] of this.seeds) this.trace(wrap(sx, x), y, wrap(sz, z), phase)
    for (const [x, z, h] of this.habitat.vents) {
      for (let i = 0; i < 8; i++) {
        const a = 2.4 * i
        const up = 0.19 + 0.29 * i
        this.trace(
          x + 0.16 * up * current + 0.34 * Math.cos(a),
          h - 3.42 + up,
          z + 0.35 * Math.sin(a),
          i * 0.382
        )
      }
    }
    for (const w of wakes) {
      const age = time - w.time
      if (age < 0 || age > (w.span ?? LIFETIME)) continue
      for (let j = 0; j < 3; j++) {
        const a = (tau * j) / 3
        const r = w.radius * 0.62
        this.trace(
          w.p.x + age * w.v.x + r * Math.cos(a),
          w.p.y + age * w.v.y,
          w.p.z + age * w.v.z + r * Math.sin(a),
          j / 3
        )
      }
    }
    this.mesh.geometry.setDrawRange(0, this.lines * STEPS * 6)
    this.data.clearUpdateRanges()
    this.data.addUpdateRange(0, this.lines * (STEPS + 1) * 2 * STRIDE)
    this.data.needsUpdate = true
  }
}
