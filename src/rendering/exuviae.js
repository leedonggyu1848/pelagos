import { Mesh, ShaderMaterial } from 'three'
import { smoothstep } from '../ecology/habitat.js'

const lifetime = 2.24

// A hollow, split cuticle drifts away from the recorded pose. Use the
// species geometry without its eyes, internal markings or swimming rig.
export function shellPose(e, t, bed, mesh) {
  const age = t - e.time
  if (age < 0 || age >= lifetime) return 0
  const { yaw, pitch, bank, length, low } = e.husk
  const open = smoothstep(age, 0, 0.64)
  // A crawler sheds a sleeve backwards. Friction arrests it on the
  // bottom, while a swimmer's discarded cuticle keeps sinking and rolling.
  const slip = low ? smoothstep(age, 0, 1.38) : 0
  const recoil = low ? 0.1 * open + 0.43 * slip : 0.09 * open + 0.07 * age
  const p = mesh.position
    .copy(e.p)
    .addScaledVector(e.jet, -length * recoil)
    .addScaledVector(e.drift, low ? 0.12 * slip : age * 0.74)
  const floor = bed.height(p.x, p.z)
  if (low) {
    const angle = yaw + 0.18 * slip
    const span = 0.36 * length
    const dx = span * Math.cos(angle)
    const dz = -span * Math.sin(angle)
    const front = bed.height(p.x + dx, p.z + dz)
    const rear = bed.height(p.x - dx, p.z - dz)
    const slope = Math.atan2(front - rear, 2 * span)
    const support = Math.max(floor, (front + rear) * 0.5) + length * 0.073
    p.y = Math.max(support, p.y + (support - p.y) * slip)
    mesh.rotation.set(bank * (1 - slip) + open * 0.08, angle, pitch + (slope - pitch) * slip, 'YXZ')
  } else {
    p.y = Math.max(floor + length * 0.082, p.y - Math.min(0.68, 0.11 * age + 0.14 * age * age))
    mesh.rotation.set(bank + open * 0.48, yaw + 0.14 * age, pitch - 0.27 * open, 'YXZ')
  }
  const { min, max } = mesh.geometry.boundingBox
  const scale = length / (max.x - min.x)
  mesh.scale.set(scale, scale * (1 - 0.29 * open), scale * (1 + 0.063 * open))
  return smoothstep(age, 0, 0.31) * (1 - smoothstep(age, 1.52, lifetime))
}
export class Exuviae {
  constructor(scene, water) {
    this.scene = scene
    this.water = water
    this.pool = []
  }
  shell(geometry) {
    const material = new ShaderMaterial({
      uniforms: { lightLevel: this.water.lightLevel, lampMix: this.water.lampMix, fade: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute float kind;
        varying vec3 coord;
        varying float rim, surface;
        void main() {
          coord=position;
          surface=kind;
          vec3 p=position;
          float part=smoothstep(-.1,.6,p.y)*(1.-smoothstep(.6,1.4,abs(p.x)));
          p.z*=1.+.38*part;
          p.y+=.11*part;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          rim=pow(1.-min(1.,abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)))),1.47);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `
        uniform float lightLevel,lampMix,fade;
        varying vec3 coord;
        varying float rim,surface;
        void main(){
          if(surface==2.||surface==13.||(abs(coord.z)<.038 && coord.y>.076 && abs(coord.x)<.81))discard;
          float band=pow(.5+.5*cos(coord.x*23.+coord.z*1.52),4.);
          vec3 tint=mix(vec3(.46,.33,.18),vec3(.84,.78,.52),rim);
          gl_FragColor=vec4(tint*lightLevel*(.18+.82*lampMix),fade*(.16+.45*rim+.09*band));
          #include <colorspace_fragment>
        }`,
    })
    const m = new Mesh(geometry, material)
    m.userData.sharedGeometry = true
    this.scene.add(m)
    this.pool.push(m)
    return m
  }
  update(view, t) {
    let n = 0
    for (const e of view.effects) {
      if (e.type !== 'molt' || t < e.time || t - e.time >= lifetime) continue
      const g = view.animals[e.a.slot]?.mesh?.userData.full
      if (!g) continue
      const shell = this.pool[n++] ?? this.shell(g)
      shell.geometry = g
      shell.material.uniforms.fade.value = shellPose(e, t, view.habitat, shell)
      shell.visible = true
    }
    for (; n < this.pool.length; n++) this.pool[n].visible = false
  }
}
