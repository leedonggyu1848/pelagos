import * as T from 'three'
import { vec } from '../geometry.js'

const MAX = 64
const point = vec(),
  previous = vec(),
  next = vec()
class Trail {
  constructor(tint) {
    const geometry = (this.geometry = new T.BufferGeometry())
    const xyz = new Float32Array(MAX * 2 * 3)
    const tangent = new Float32Array(MAX * 2 * 3)
    const age = new Float32Array(MAX * 2)
    const flank = new Float32Array(MAX * 2)
    const indices = []
    for (let i = 0; i < MAX; i++) {
      const n = i * 2
      flank[n] = -1
      flank[n + 1] = 1
      if (i) indices.push(n - 2, n - 1, n, n, n - 1, n + 1)
    }
    geometry.setIndex(indices)
    for (const [name, data, size] of [
      ['position', xyz, 3],
      ['tangentPath', tangent, 3],
      ['age', age, 1],
      ['flank', flank, 1],
    ]) {
      const attr = new T.BufferAttribute(data, size)
      if (name !== 'flank') attr.setUsage(T.DynamicDrawUsage)
      geometry.setAttribute(name, attr)
    }
    this.points = Array.from({ length: MAX }, () => vec())
    const material = new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(tint) }, size: { value: new T.Vector2() } },
      vertexShader: `
        uniform vec2 size;
        attribute vec3 tangentPath;
        attribute float age,flank;
        varying float side,elapsed;
        void main(){
          vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
          vec4 q=projectionMatrix*modelViewMatrix*vec4(position+tangentPath,1.);
          vec2 delta=(q.xy/max(.001,q.w)-p.xy/max(.001,p.w))*size;
          vec2 normal=vec2(-delta.y,delta.x)/max(.00001,length(delta));
          p.xy+=normal*flank*vec2(8.5)/size*p.w;
          side=flank;
          elapsed=age;
          gl_Position=p;
        }
      `,
      fragmentShader: `
        uniform vec3 tint;
        varying float side,elapsed;
        void main(){
          float a=abs(side);
          float tick=1.-smoothstep(.025,.088,abs(fract(elapsed*2.+.5)-.5));
          float opa=(1.-smoothstep(1.8,3.58,elapsed))*smoothstep(.04,.31,elapsed);
          float line=1.-smoothstep(.1,.45+.47*tick,a);
          gl_FragColor=vec4(mix(tint*.35,tint,line),opa*(line*.76+.24*pow(1.-a,2.)));
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
    this.mesh = new T.Mesh(geometry, material)
    this.mesh.name = 'Observation trail'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 5
    this.mesh.visible = false
  }
  render(recording, actor, time) {
    const { mesh, points, geometry } = this
    mesh.visible = false
    if (!actor) return
    const n = recording.path(actor, time, points, 3.6)
    if (n < 2) return
    const { position, tangentPath, age } = geometry.attributes
    for (let i = 0; i < n; i++) {
      point.copy(points[i])
      previous.copy(points[Math.max(0, i - 1)])
      next
        .copy(points[Math.min(n - 1, i + 1)])
        .sub(previous)
        .multiplyScalar(0.5)
      for (let k = 2 * i; k < 2 * i + 2; k++) {
        position.setXYZ(k, point.x, point.y, point.z)
        tangentPath.setXYZ(k, next.x, next.y, next.z)
        age.setX(k, time - points[i].sampleTime)
      }
    }
    position.needsUpdate = tangentPath.needsUpdate = age.needsUpdate = true
    mesh.material.uniforms.size.value.set(innerWidth, innerHeight)
    geometry.setDrawRange(0, 6 * (n - 1))
    mesh.visible = true
  }
}
export class Trails {
  constructor(scene) {
    this.actor = new Trail('#83ffe2')
    this.other = new Trail('#ffb06b')
    scene.add(this.actor.mesh, this.other.mesh)
  }
  show(recording, replay) {
    this.actor.render(recording, replay.actor, replay.at)
    this.other.render(recording, replay.other, replay.at)
  }
  hide() {
    this.actor.mesh.visible = this.other.mesh.visible = false
  }
}
