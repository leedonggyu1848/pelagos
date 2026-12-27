import { layouts } from './fauna/layouts.js'
import { VENTS } from './ecology/habitat.js'
import * as T from 'three'
import { builder, randomSource, tau, cos, sin } from './geometry.js'
import { livingMaterial } from './shaders.js'

// Chimneys and tubeworms share a single indexed mesh. The rising plumes
// use world-space particles, so they remain vertical as the camera turns.
export function vents(ocean) {
  const group = new T.Group(),
    rng = randomSource(763)
  const { grid, rig, tube, tint, mix, geometry } = builder()
  const smoke = []
  for (const [x, z, h] of VENTS) {
    for (let j = 0; j < 7; j++) {
      const dx = j ? x + (rng() - 0.5) * 1.24 : x,
        dz = j ? z + (rng() - 0.5) * 0.79 : z
      const height = j ? h * (0.24 + rng() * 0.55) : h,
        w = j ? 0.34 : 0.56
      const color = mix('#383539', '#614d37', rng())
      grid(
        28,
        24,
        (u, v) => {
          const a = v * tau
          const r = w * (1.05 - 0.68 * u + 0.11 * sin(12 * u + 8 * a) + rng() * 0.16 + 1.32 * (1 - u) ** 5)
          return [dx + r * cos(a) + 0.19 * sin(u * 6), -3.48 + u * height + 0.08 * rng(), dz + r * sin(a)]
        },
        (u, v) => tint(u > 0.947 ? '#c99652' : color, 0.54 + rng() * 0.88),
        0,
        true
      )
      if (!j) for (let k = 0; k < 124; k++) smoke.push(dx - 0.052, -3.43 + height, dz, rng())
    }
    for (let i = 0; i < 44; i++) {
      const a = tau * rng(),
        r = 0.71 + 0.83 * rng()
      const ox = x + cos(a) * r,
        oz = z + sin(a) * r,
        oy = -3.41
      const f = 1.52 - 0.75 * rng(),
        sx = (rng() - 0.5) * 0.56
      rig((x, y, z) => [0.034 * (y - oy), 0, 0.035 * (y - oy), i + y * 1.6])
      tube(
        [
          [ox, oy, oz],
          [ox + sx * 0.43, oy + f * 0.5, oz + 0.05],
          [ox + sx, oy + f, oz],
        ],
        [0.042, 0.035, 0.027],
        '#d1c4b1',
        0,
        6
      )
      tube(
        [
          [ox + sx, oy + f, oz],
          [ox + sx * 1.05, oy + f + 0.091, oz],
          [ox + sx * 1.1, oy + f + 0.179, oz],
        ],
        [0.019, 0.052, 0.002],
        '#f03725',
        1
      )
    }
    rig(null)
  }
  for (const site of layouts.vents.filter((s) => s.id === 'pompeii')) {
    const { x, y, z } = site
    const [cx, cz] = VENTS.find(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 0.78)
    tube(
      [
        [cx, y - 0.546, cz],
        [(x + cx) * 0.5, y - 0.161, (z + cz) * 0.5],
        [x, y - 0.14, z],
        [x, y + 0.023, z],
      ],
      [0.373, 0.286, 0.213, 0.172],
      (u, v) => tint('#7b6144', 0.745 + 0.4 * rng()),
      0,
      11
    )
  }
  group.add(new T.Mesh(geometry(), livingMaterial(ocean, 0, 0, 0, true)))
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(smoke, 4))
  g.setAttribute('source', g.attributes.position)
  const plume = new T.ShaderMaterial({
    uniforms: ocean,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 source;
      uniform float time,current,dpr,lampMix;
      varying float fog;
      void main(){
        float k=source.w;
        float age=fract(time*.157+k);
        vec3 p=source.xyz;
        p.y+=age*5.;
        p.xz+=vec2(cos(k*130.),sin(k*213.))*(age*.53+.08);
        p.x+=current*age*(.93+.31*sin(8.*age+time*.62));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=min(260.,dpr*(380.+age*1510.)/max(.1,-mv.z));
        fog=mix(.08,1.,lampMix)*.275*(1.-age)*smoothstep(0.,.06,age)*smoothstep(.6,3.,-mv.z);
      }`,
    fragmentShader: `varying float fog;void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.13,.186,.257,fog*(1.-smoothstep(.01,.5,r)));
    }`,
  })
  const particles = new T.Points(g, plume)
  particles.frustumCulled = false
  group.add(particles)
  group.children[0].material.defines.VENT = 1
  return group
}
