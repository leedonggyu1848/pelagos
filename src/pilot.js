import { vec, sin, cos } from './geometry.js'
import { MathUtils } from 'three'
import { Guidance } from './ecology/guidance.js'
import { clearView } from './ecology/camera.js'
import { advanceBody, hoverPitch, strokeSpeed } from './ecology/steering.js'
import { species } from './data.js'
const { clamp, lerp } = MathUtils
const $ = (id) => document.getElementById(id)
export class Pilot {
  constructor(ocean, onPause, onExit) {
    this.sim = ocean
    this.guide = new Guidance(ocean)
    this.onPause = onPause
    this.onExit = onExit
    this.keys = new Set()
    this.boostPointers = new Set()
    this.steer = { x: 0, y: 0 }
    this.active = false
    $('leave').onclick = () => this.exit()
    $('pilotPause').onclick = () => {
      onPause()
      this.showState()
    }
    $('boost').onpointerdown = (e) => {
      if (!this.active) return
      e.currentTarget.setPointerCapture(e.pointerId)
      this.boostPointers.add(e.pointerId)
    }
    $('boost').onlostpointercapture = (e) => this.boostPointers.delete(e.pointerId)
    for (const target of [$('stick'), ocean.canvas]) {
      target.addEventListener('pointerdown', (e) => {
        if (!this.active || this.finger !== undefined) return
        target.setPointerCapture(e.pointerId)
        this.finger = e.pointerId
        const r = $('stick').getBoundingClientRect()
        this.x0 = target === ocean.canvas ? e.clientX : r.left + r.width * 0.5
        this.y0 = target === ocean.canvas ? e.clientY : r.top + r.height * 0.5
        this.move(e)
      })
      target.addEventListener('pointermove', (e) => this.move(e))
      target.addEventListener('lostpointercapture', (e) => {
        if (e.pointerId === this.finger) this.releaseSteering()
      })
    }
    addEventListener('blur', () => this.release())
    addEventListener('visibilitychange', () => {
      if (document.hidden) this.release()
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('keydown', (e) => {
      if (!this.active || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space' && e.target.matches('button:focus-visible')) return
      if (e.repeat && ['KeyP', 'KeyE', 'Space'].includes(e.code)) return
      if (e.code === 'KeyE') {
        e.preventDefault()
        this.guide.toggle()
        return
      }
      if (e.key === 'Escape' || e.code === 'KeyP') this.exit()
      else if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        onPause()
        this.showState()
      } else this.keys.add(e.code)
    })
  }
  showState() {
    $('pilotPause').textContent = this.sim.running ? '일시정지' : '계속하기'
  }
  get boost() {
    return this.boostPointers.size > 0
  }
  releaseSteering() {
    this.finger = undefined
    this.steer.x = this.steer.y = 0
    $('stick').firstElementChild.style.transform = ''
  }
  release() {
    this.releaseSteering()
    this.boostPointers.clear()
    $('boost').classList.remove('on')
    this.keys.clear()
  }
  move(e) {
    if (!this.active || this.finger !== e.pointerId) return
    const dx = e.clientX - this.x0,
      dy = this.y0 - e.clientY
    const r = Math.max(36, Math.hypot(dx, dy))
    this.steer = { x: dx / r, y: dy / r }
    $('stick').firstElementChild.style.transform =
      'translate(' + (dx / r) * 32 + 'px,' + (-dy / r) * 32 + 'px)'
  }
  begin() {
    const sim = this.sim,
      a = sim.focus
    if (!sim.running) this.onPause()
    this.active = true
    this.guide.reset()
    this.release()
    this.savedSpeed = sim.speed
    sim.speed = 1
    sim.setMacro(false)
    sim.destination = null
    sim.turn = false
    sim.follow = true
    sim.zoomGoal = null
    sim.controls.enabled = false
    sim.cameraShift = 0
    a.hunting = null
    a.strike = a.strikeDelay = 0
    this.yaw = a.yaw
    this.pitch = a.pitch
    sim.world.player = a
    this.startMeals = a.meals
    a.food = null
    this.cameraHeading = this.yaw + 0.81
    this.shoulder = 0.06
    this.time = 0
    this.showState()
    $('pilotName').textContent = species[a.id].name
    $('pilotHint').textContent = a.low
      ? 'A · D 또는 드래그로 방향 전환　 Shift 가속　 E 먹이 추적'
      : 'W · S 상승과 하강　 A · D 방향 전환　 Shift 가속　 E 먹이 추적'
    if (matchMedia('(pointer:coarse)').matches)
      $('pilotHint').textContent = '조이스틱으로 이동하고 가속 버튼을 누르세요'
    $('pilotCount').textContent = '0'
    document.body.classList.add('piloting')
    $('pilotEnergy').style.width = a.endurance * 100 + '%'
  }
  exit() {
    this.release()
    this.guide.reset()
    this.active = false
    const sim = this.sim
    sim.speed = this.savedSpeed
    sim.controls.enabled = true
    sim.world.player = null
    sim.focus.strike = sim.focus.strikeDelay = 0
    sim.focus.roamTime = 0
    sim.resetView()
    document.body.classList.remove('piloting')
    this.onExit()
  }
  advance(a, dt) {
    this.time += dt
    const key = (...codes) => Number(codes.some((k) => this.keys.has(k)))
    const boosting = (this.boost || key('ShiftLeft', 'ShiftRight')) && a.endurance > 0.115 && a.rest <= 0
    let turn = clamp(this.steer.x + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'), -1, 1)
    let lift = clamp(this.steer.y + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown'), -1, 1)
    if (Math.abs(turn) + Math.abs(lift) > 0.16 && this.guide.enabled) this.guide.reset()
    const guidance = this.guide.step(a, dt)
    if (guidance) {
      turn = guidance.turn
      lift = guidance.lift
    }
    const p = a.p
    const { profile } = a
    const hovering = a.strategy === 'hover' && !guidance && !boosting && Math.abs(lift) < 0.04
    const cruise = hovering
      ? profile.cruise * 0.72
      : a.low || profile.passive
        ? profile.cruise * 1.22
        : profile.cruise * 1.45 + 0.12
    let speed = (boosting ? profile.burst * 1.19 : cruise) * (0.74 + 0.26 * a.endurance)
    if (a.feeding > 0 && !boosting) speed *= 0.35
    if (guidance && !boosting) {
      if (a.lureTarget) speed = 0.04
      else speed *= clamp(1.14 - 0.42 * Math.abs(turn) + Math.min(0.31, guidance.distance * 0.21), 0.5, 1.35)
    }
    // Always start from the last constrained heading. The previous
    // tick may have ended against a cliff, or midway through a turn.
    const rate = Math.min(profile.turn, 3.22)
    let targetRate = -turn * rate
    const dist = Math.hypot(p.x, p.z)
    // Steer back towards the reef at the edge of the habitat.
    const diff = Math.atan2(p.z, -p.x) - a.yaw
    if (dist > 6.1) {
      const away = Math.atan2(sin(diff), cos(diff))
      targetRate += clamp((dist - 6.1) * 1.68, 0, 4.3) * clamp(away, -1, 1)
    }
    a.yawRate = lerp(a.yawRate, clamp(targetRate, -rate, rate), 1 - Math.exp(-dt * 7))
    a.yaw += dt * a.yawRate
    this.yaw = a.yaw
    a.action =
      a.flip > 0 ? 'flee' : a.strike > 0 ? 'strike' : hovering ? 'hover' : boosting ? 'boost' : 'cruise'
    if (a.strategy === 'hover') hoverPitch(a, lift * 0.71, this.sim.world.time, dt, boosting)
    else if (!a.low) a.pitch = lerp(a.pitch, lift * 0.56, 1 - Math.exp(-dt * 4))
    this.pitch = a.pitch
    const bank = a.low ? 0 : clamp(-a.yawRate * 0.126, -0.42, 0.42)
    a.bank = lerp(a.bank, bank, 1 - Math.exp(-dt * 4.1))
    if (a.low) speed *= 1 - 0.38 * Math.min(1, Math.abs(a.yawRate) / rate)
    const pitch = a.low || hovering ? 0 : a.pitch
    const thrust = a.flip > 0 ? -profile.burst : strokeSpeed(a, speed, true)
    a.steer.set(cos(a.yaw) * cos(pitch), sin(pitch), -sin(a.yaw) * cos(pitch)).multiplyScalar(thrust)
    this.sim.habitat.flow(p, a.stream, a).multiplyScalar(a.low ? 0.036 : profile.passive ? 0.95 : 0.38)
    advanceBody(a, a.steer, dt, boosting || a.flip > 0)
    if (!a.low) p.y = clamp(p.y, -3.67, 3.14)
    a.mode =
      a.panic > 0
        ? '도피 중'
        : a.feeding > 0
          ? '섭식 중'
          : a.strike > 0
            ? '먹이 접근'
            : boosting
              ? '가속 중'
              : '직접 조종'
    $('pilotDepth').textContent = (this.sim.zone.depth - p.y).toFixed(1) + ' m'
    $('boost').classList.toggle('on', !!boosting)
    $('pilotEnergy').style.width = a.endurance * 100 + '%'
    $('pilotCount').textContent = String(a.meals - this.startMeals)
    $('pilotState').textContent = a.danger ? '위험 감지' : a.mode
  }
  camera(dt) {
    const { camera, focus: a, controls } = this.sim
    const d = clamp(a.length * 1.46, 2.66, 6.95)
    this.cameraHeading = lerp(this.cameraHeading, this.yaw, 1 - Math.exp(-dt * 5))
    const h = this.cameraHeading
    this.shoulder = lerp(this.shoulder, this.guide.enabled ? 0.43 : 0.15, 1 - Math.exp(-dt * 3.15))
    const side = this.shoulder
    const destination = a.p
      .clone()
      .add(
        vec(
          d * (-cos(h) + side * sin(h)),
          d * (0.216 + side * 0.28 - 0.27 * this.pitch),
          d * (sin(h) + side * cos(h))
        )
      )
    const ahead = clamp(0.27 + a.length * 0.23, 0.42, 1.43)
    const target = a.p.clone().add(vec(ahead * cos(h), 0.16 + 0.33 * this.pitch, -ahead * sin(h)))
    camera.position.lerp(destination, 1 - Math.exp(-dt * 6))
    controls.target.lerp(target, 1 - Math.exp(-dt * 8))
    camera.position.y = Math.max(
      camera.position.y,
      this.sim.habitat.height(camera.position.x, camera.position.z) + 0.34
    )
    clearView(this.sim.habitat, camera.position, controls.target, a.low)
    camera.lookAt(controls.target)
  }
}
