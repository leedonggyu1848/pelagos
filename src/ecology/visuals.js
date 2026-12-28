import { feedingChannels } from '../feeding/load.js'
import { turnChannels } from './attention.js'
import * as T from 'three'
import { drawTips } from './arm-light.js'
import { filamentTension } from './filaments.js'
import { drawPulse } from './pulse.js'
import { poseFeet } from './gait.js'
import { fitGraspers } from './graspers.js'
import { fitBottom } from './clearance.js'
import { probeBed } from './tentacles.js'
import { fitRays } from './stilts.js'
import { species } from '../data.js'
import { orientation, drive, lureTip } from './anatomy.js'
import { cos, sin, vec } from '../geometry.js'
import { ribbonTexture, updateRibbons } from './ribbon-texture.js'
import { drawGlow } from './gossamer.js'
import { drawWakes } from './wakes.js'
import { drawSediment } from './sediment.js'
import { MAX_PARTICLES } from './food.js'
import { freeParticle } from './intake.js'
import { clamp, lerp, smoothstep } from './habitat.js'

const STRIDE = 7
const particle = vec()
const visual = {
  microbes: [0.84, 0.92, 0.67, 0.043],
  plankton: [1, 0.79, 0.5, 0.052],
  phyto: [0.66, 0.95, 0.57, 0.043],
  snow: [0.75, 0.88, 1, 0.056],
  wood: [0.886, 0.511, 0.227, 0.058],
  remains: [1, 0.67, 0.29, 0.082],
}

// A single batched draw for natural plankton, sinking marine snow, food flakes
// and suspended sediment. All positions are in the same space as the animals.
export class WaterParticles {
  constructor(ocean) {
    const geometry = new T.BufferGeometry()
    this.data = new T.InterleavedBuffer(new Float32Array((MAX_PARTICLES * 4 + 2800) * STRIDE), STRIDE)
    this.data.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('position', new T.InterleavedBufferAttribute(this.data, 3, 0))
    geometry.setAttribute('tint', new T.InterleavedBufferAttribute(this.data, 3, 3))
    geometry.setAttribute('diameter', new T.InterleavedBufferAttribute(this.data, 1, 6))
    const material = new T.ShaderMaterial({
      uniforms: ocean,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute vec3 tint;
      attribute float diameter;
      varying vec3 color;
      uniform float dpr, lightLevel,lampMix;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(dpr*abs(diameter)*1400./max(.25,-mv.z),1.2,96.);
        color=(diameter<0.?1.:mix(.22,1.,lampMix))*tint*smoothstep(.15,.75,-mv.z)*(1.-smoothstep(6.,22.,-mv.z))*(.56+.44*lightLevel);
      }`,
      fragmentShader: `
      varying vec3 color;
      void main(){
        vec2 p=(gl_PointCoord-.5)*2.;
        float r=length(p);
        float soft=pow(max(0.,1.-r),2.8);
        float core=1.-smoothstep(.19,.32,length(p*vec2(1.2,.89)));
        gl_FragColor=vec4(color,.66*core+.51*soft);
      }`,
    })
    this.mesh = new T.Points(geometry, material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
  }
  put(x, y, z, r, g, b, d) {
    const a = this.data.array
    let i = this.index
    a[i++] = x
    a[i++] = y
    a[i++] = z
    a[i++] = r
    a[i++] = g
    a[i++] = b
    a[i++] = d
    this.index = i
  }
  update(w, t, visible, closeup = null, alpha = 1) {
    this.index = 0
    for (const f of w.field.food) {
      if (f.kind === 'film' || f.kind === 'jelly' || !freeParticle(f, t, alpha, particle)) continue
      if (closeup && f.p.distanceToSquared(closeup.mesh.position) <= 34) continue
      const v = visual[f.kind],
        gain = (f.origin === 'offer' ? 1.31 : 0.72) * Math.min(1, f.life)
      const p = particle
      this.put(
        p.x,
        p.y,
        p.z,
        v[0] * gain,
        v[1] * gain,
        v[2] * gain,
        v[3] * f.size * (f.origin === 'offer' ? 1.45 : 1)
      )
      if (f.kind === 'snow' || f.kind === 'remains') {
        for (let j = 0; j < 3; j++) {
          const k = j * 2.09 + f.phase + 0.82 * t,
            dist = f.kind === 'remains' ? 0.046 : 0.023
          this.put(
            p.x + cos(k) * dist,
            p.y + sin(k) * dist,
            p.z + sin(k * 0.58) * dist,
            v[0] * gain * 0.66,
            v[1] * gain * 0.62,
            v[2] * gain * 0.51,
            0.029 * f.size
          )
        }
      }
    }
    for (const a of w.animals) {
      if (a.strands && a.respawn <= 0 && a.mesh.visible) drawTips(a, t, this)
    }
    if (visible) drawWakes(w.wakes, t, this)
    for (const e of w.effects) {
      if (e.type === 'pulse') drawPulse(e, t, this)
      if (e.type === 'spray') drawGlow(e, t, this)
      if (e.type !== 'capture' && e.type !== 'strike') continue
      const age = t - e.time
      if (age < 0 || age > 1.39) continue
      for (let j = 0; j < 28; j++) {
        const angle = j * 2.4
        const dist = (0.16 + 0.44 * sin(j * 73) ** 2) * (1 - Math.exp(-age * 3.9))
        const f = 0.49 * (1 - age / 1.39),
          target = e.p
        this.put(
          target.x + dist * cos(angle) + age * 0.06,
          target.y + dist * sin(angle * 3.67) - age * 0.19,
          target.z + dist * sin(angle),
          f * 0.88,
          f * 0.93,
          f,
          0.025 + 0.027 * sin(j) ** 2
        )
      }
    }
    if (visible) for (const a of w.animals) drawSediment(a, w.habitat, t, this)
    this.mesh.geometry.setDrawRange(0, this.index / STRIDE)
    this.data.clearUpdateRanges()
    this.data.addUpdateRange(0, this.index)
    this.data.needsUpdate = true
  }
}

export function attachPose(a) {
  const u = a.mesh.material.uniforms
  if (a.arms) u.ribbons.value = ribbonTexture()
  u.pose.value = species[a.id].pose || 0
  a.scale = a.mesh.scale.x
  a.previous = { p: a.p.clone(), yaw: a.yaw, pitch: a.pitch, bank: 0, phase: a.heartbeat }
  a.beatOffset = a.phase
}
export function remember(a) {
  const b = a.previous
  b.p.copy(a.p)
  b.yaw = a.yaw
  b.pitch = a.pitch
  b.bank = a.bank
  b.phase = a.heartbeat
  b.generation = a.generation
  b.speed = drive(a)
  b.dip = a.dip
  if (a.turnGeneration != null) {
    for (const name of feedingChannels) b[name] = a[name]
    for (const name of turnChannels) b[name] = a[name]
  }
  if (a.stroke) {
    b.stroke ??= new T.Vector4()
    b.stroke.copy(a.stroke)
  }
  b.grip = a.grip
  b.yawRate = a.yawRate
  b.cut = a.cut
  b.portion = a.portion
  b.chew = a.chew
  b.fracture = a.fracture
  b.gaze = a.gaze
  b.inflation = a.inflation
  b.clawFold = a.clawFold
  b.flash = a.flash
  b.lure = a.lure
  b.extension = a.extension
  b.radiance = a.radiance
  b.leanX = a.leanX
  b.leanZ = a.leanZ
  if (a.strategy === 'fan') {
    b.fanX = a.fanX
    b.fanZ = a.fanZ
  }
  b.entering = a.entering
}
// The lure tip uses the same phase and drive as its joint in the vertex shader.
export function positionLure(sprite, cycle, drive, glow, extension = 1) {
  lureTip(sprite.position, cycle, drive, extension)
  sprite.material.opacity = 0.28 + 0.77 * glow
  return sprite.position
}
export function pose(a, alpha, t, habitat) {
  const { mesh, previous: b } = a
  const u = mesh.material.uniforms
  if (a.respawn > 0 && a.swallow <= 0) {
    mesh.visible = false
    return
  }
  mesh.visible = true
  // Replay channels have already been sampled at the playhead. Live
  // channels follow the same interval as the body's transform.
  const live = b.generation != null
  if (live && b.generation !== a.generation) alpha = 1
  const sample = (key) => (live && b[key] != null ? lerp(b[key], a[key], alpha) : a[key])
  mesh.position.lerpVectors(b.p, a.p, alpha)
  const yaw = lerp(b.yaw, a.yaw, alpha)
  const pitch = lerp(b.pitch, a.pitch, alpha)
  const bank = lerp(b.bank, a.bank, alpha)
  const grip = (u.bite.value = sample('grip'))
  orientation(a, t, yaw, pitch, bank, mesh.rotation, grip)
  if (a.gait) u.brace.value = poseFeet(a, alpha, yaw, u.feet.value, u.sole.value, grip)
  if (a.strands) u.brace.value = filamentTension(a, alpha)
  const shrink = a.respawn > 0 ? sample('portion') : 1
  mesh.scale.setScalar(a.scale * Math.max(0.012, shrink))
  if (a.arms) updateRibbons(a, alpha)
  u.fade.value = clamp(1 - sample('entering') / 2.57, 0, 1)
  // Crown thrust is proportional to cos(heartbeat). A falling sine
  // contracts the bell as the water is expelled, peaking before travel.
  const phase = a.profile.senses.alarmRing ? Math.PI : a.beatOffset
  const k = (u.cycle.value = phase + lerp(b.phase, a.heartbeat, alpha))
  u.drive.value = live ? lerp(b.speed, drive(a), alpha) : drive(a)
  if (a.stroke) u.stroke.value.lerpVectors(b.stroke ?? a.stroke, a.stroke, alpha)
  if (a.profile.feeding.rig === 'basket' && habitat)
    fitGraspers(mesh, habitat, k, u.drive.value, u.bite.value, u.curl.value)
  u.curve.value = clamp(sample('yawRate'), -2.4, 2.4)
  if (habitat) fitBottom(a, habitat, u, sample('dip'))
  if (a.strategy === 'deposit') probeBed(mesh.userData.full, u, t, mesh, habitat)
  if (a.pincers) u.claw.value.set(a.claw, sample('clawFold'))
  u.chew.value = sample('chew')
  u.fracture.value = sample('fracture')
  const cut = sample('cut')
  if (cut) {
    const { min, max } = mesh.userData.full.boundingBox
    const edge = cut > 0 ? lerp(min.x, max.x, cut) : lerp(max.x, min.x, -cut)
    u.cutEdge.value.set(edge, Math.sign(cut))
  } else u.cutEdge.value.set(0, 0)
  u.gaze.value = sample('gaze')
  u.inflation.value = sample('inflation')
  if (a.supportBed)
    fitRays(a.supportBed, mesh.position, mesh.rotation, mesh.scale.x, u.footLift.value, u.feet.value)
  if (a.anchored) u.lean.value.set(sample('leanX'), sample('leanZ'))
  if (a.strategy === 'fan') u.fan.value.set(sample('fanX'), sample('fanZ'))
  if (a.foreTurn != null)
    u.turns.value.set(sample('foreTurn'), sample('aftTurn'), sample('lookAcross'), sample('lookUp'))
  if (a.foreTurn != null)
    u.meal.value.set(sample('windup'), sample('recoil'), sample('gullet'), sample('bolus'))
  const flash = live && alpha < 1 && a.flash > b.flash ? b.flash : sample('flash')
  u.alarm.value = Math.min(1, flash)
  u.shine.value = a.profile.countershade
    ? sample('radiance') + (a.profile.senses.evasionFlash ? Math.min(1, flash * 4) : 0)
    : a.bait
      ? sample('lure')
      : a.panic > 0
        ? 0.94
        : 0.59 + 0.13 * sin(k)
  if (a.lamp) {
    u.extension.value = sample('extension')
    positionLure(a.lamp, k, u.drive.value, u.shine.value, u.extension.value)
  }
  if (a.halo)
    a.halo.material.opacity = a.profile.senses.alarmRing
      ? Math.min(0.95, 0.07 * u.lampMix.value + flash * 0.52)
      : 0.56 * u.lampMix.value
}
