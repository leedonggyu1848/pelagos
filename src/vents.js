import { layouts } from './fauna/layouts.js'
import { VENTS } from './ecology/habitat.js'
import { chimney } from './seafloor/black-smokers.js'
import * as T from 'three'
import { builder, randomSource, tau, cos, sin } from './geometry.js'
import { livingMaterial } from './shaders.js'

// A puff moves up with the jet and spreads laterally. Its projection is
// circular from any camera angle. Use a fixed set of staggered ages so a
// recording only needs the clock and current, never a cloud of snapshots.
function suspendedMinerals(smoke, ocean) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(smoke, 4))
  g.setAttribute('source', g.attributes.position)
  const plume = new T.ShaderMaterial({
    uniforms: ocean,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 source;
      uniform float time,current,dpr;
      varying vec4 plume;
      void main(){
        float k=source.w;
        float age=fract(time*.157+k);
        vec3 p=source.xyz;
        float rise=age*5.18;
        float curl=1.73*rise-1.27*time+source.x;
        p.y+=rise;
        p.xz+=vec2(cos(k*130.),sin(k*213.))*(age*.49+.053);
        p.xz+=vec2(sin(curl),cos(curl*.92+1.473))*age*.32;
        p.x+=current*rise*(.16+.049*sin(curl*.42));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float spread=471.+age*1720.;
        gl_PointSize=min(327.,dpr*spread/max(.1,-mv.z));
        float density=.84+.113*sin(time*.642+source.x)+.048*sin(time*1.562+source.z);
        float alpha=.593*density*(1.-age)*smoothstep(0.,.051,age)*smoothstep(.41,2.,-mv.z);
        plume=vec4(k,age,alpha,1.-smoothstep(10.,21.,-mv.z));
      }`,
    fragmentShader: `
      uniform float lampMix,time,lightLevel;
      uniform sampler2D noiseTex;
      varying vec4 plume;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float r=dot(q,q);
        if(r>.25)discard;
        float age=plume.y;
        vec2 seed=vec2(plume.x*1.164,plume.x*2.089);
        float a=texture2D(noiseTex,q*.023+seed+time*vec2(.001,-.003)).r;
        float b=texture2D(noiseTex,q*.044+seed+time*vec2(.003,.005)).r;
        float c=texture2D(noiseTex,q*.113+seed-a*.003).r;
        float billow=.527*a+.29*b+.183*c;
        float alpha=(1.-smoothstep(.003,.242,r))*smoothstep(.09,.712,billow);
        vec3 dark=vec3(.013,.017,.024);
        vec3 mineral=vec3(.288,.342,.427);
        vec3 color=mix(dark,mineral,smoothstep(.13,.961,billow*.78+age*.392+.35*q.x));
        color*=mix(.128,1.,lampMix)*lightLevel;
        gl_FragColor=vec4(color,alpha*plume.z*plume.w);
      }`,
  })
  const particles = new T.Points(g, plume)
  particles.frustumCulled = false
  return particles
}

export function vents(ocean) {
  const group = new T.Group(),
    rng = randomSource(763)
  const b = builder()
  const smoke = []
  for (const [x, z, h] of VENTS) {
    chimney(b, rng, x, z, h, 0.537, true)
    for (let i = 0; i < 6; i++) {
      const a = i * 2.39996,
        r = 0.212 + 0.414 * rng()
      const height = h * (0.213 + 0.474 * rng())
      chimney(b, rng, x + r * cos(a), z + r * sin(a), height, 0.177 + 0.102 * rng(), false)
    }
    for (let j = 0; j < 57; j++) smoke.push(x, -3.51 + h, z, (j + 0.36 * rng()) / 57)
  }
  // Mineral ledges beneath the worms. Match each attachment to its nearest
  // chimney, including where two towers share a base.
  for (const { id, x, y, z, length } of layouts.vents) {
    if (id !== 'pompeii') continue
    const d = ([a, b]) => (x - a) ** 2 + (z - b) ** 2
    const [cx, cz] = VENTS.reduce((p, q) => (d(p) < d(q) ? p : q))
    const r = 0.198 * length
    b.tube(
      [
        [cx, y - 0.928, cz],
        [(x + cx) * 0.5, y - 0.472, (z + cz) * 0.5],
        [x, y - 0.116, z],
        [x, y + 0.049, z],
        [x, y + 0.057, z],
      ],
      [0.339, 0.351, r + 0.063, r, 0.001],
      (u, v) => b.tint('#815539', 0.636 + 0.63 * rng()),
      0,
      14
    )
    for (let k = 0; k < 29; k++) {
      const a = tau * rng(),
        size = 0.038 + 0.114 * rng()
      b.oval(
        x + r * cos(a),
        y + 0.026 - rng() * 0.241,
        z + r * sin(a),
        size,
        size * 1.13,
        size,
        b.mix('#3f3027', '#cc9963', rng() * 0.79),
        2,
        7
      )
    }
  }
  const rock = livingMaterial(ocean, 0, 0, 0, true)
  rock.defines.VENT = 1
  group.add(new T.Mesh(b.geometry(), rock), suspendedMinerals(smoke, ocean))
  return group
}
