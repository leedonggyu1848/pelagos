import { vec } from '../geometry.js'
import { prey, species } from '../data.js'
import { resources } from './traits.js'
import { obscured } from './ink.js'
import { choosePrey } from './encounters.js'
import { clamp } from './habitat.js'
import { angleDiff } from './steering.js'

const $ = (id) => document.getElementById(id)
const projected = vec()
const aim = vec()
/**
 * Optional assistance aims the animal, without forcing a meal. The pilot and
 * autonomous animals share the same sensory limits, diets and contact rules.
 */
export class Guidance {
  constructor(sim) {
    this.sim = sim
    this.enabled = false
    $('assist').onclick = () => this.toggle()
  }
  reset() {
    this.enabled = false
    this.target = null
    this.check = 0
    this.sim.world.playerHunting = false
    $('assist').setAttribute('aria-pressed', 'false')
    $('pilotTarget').hidden = true
    $('senseStatus').hidden = true
  }
  toggle() {
    const sim = this.sim
    if (!sim.pilot?.active) return
    if (this.enabled) {
      this.reset()
      return
    }
    this.enabled = true
    sim.world.playerHunting = true
    $('assist').setAttribute('aria-pressed', 'true')
  }
  step(a, dt) {
    const w = this.sim.world
    this.check -= dt
    if (!this.enabled || a.feeding > 0) {
      this.target = null
      return null
    }
    const predator = !!prey[a.id]
    const old = this.target
    if (
      old &&
      (old.respawn > 0 || old.gone || a.mouth.distanceTo(old.p) > 6.32 || obscured(w, a.mouth, old.p))
    )
      this.target = null
    if (a.id === 'angler') {
      this.target = a.hunting || a.lureTarget
    } else if (!this.target && this.check <= 0) {
      this.check = 0.19
      this.target = predator ? (w.hunt ? choosePrey(w, a) : null) : w.field.select(a, false)
    }
    const goal = this.target
    if (!goal) return null
    const distance = a.mouth.distanceTo(goal.p)
    aim.copy(goal.p)
    if (goal.vel) aim.addScaledVector(goal.vel, Math.min(0.41, distance / (a.profile.burst + 0.51)))
    aim.y -= a.length * a.profile.offset
    aim.sub(a.p)
    const turnError = angleDiff(Math.atan2(-aim.z, aim.x), a.yaw)
    const lift = Math.atan2(aim.y, Math.hypot(aim.x, aim.z))
    return { turn: -clamp(turnError * 2, -1, 1), lift: clamp(lift / 0.66, -1, 1), distance }
  }
  draw(camera, a) {
    const node = $('pilotTarget'),
      status = $('senseStatus')
    const danger = a.danger && a.danger.respawn <= 0 ? a.danger : null
    const b = danger || this.target
    const visible = !!(b && !(b.gone || b.respawn > 0))
    node.hidden = true
    status.hidden = !(this.enabled || danger)
    if (status.hidden) return
    status.classList.toggle('threat', !!danger)
    if (!visible) {
      status.textContent =
        a.feeding > 0
          ? '먹이를 섭취했습니다'
          : prey[a.id] && !this.sim.autoHunt
            ? '환경 설정에서 포식 행동을 켜세요'
            : a.satiety > 0.93
              ? '포만 상태입니다'
              : a.id === 'angler'
                ? '먹잇감을 기다리는 중'
                : '가까운 먹이 탐색 중'
      return
    }
    const name = b.id ? species[b.id].name : resources[b.kind].name
    projected.copy(b.p).project(camera)
    const x = (projected.x * 0.5 + 0.5) * innerWidth
    const y = (0.5 - projected.y * 0.5) * innerHeight
    const onScreen =
      projected.z < 1 && projected.z >= -1 && x > 45 && x < innerWidth - 45 && y > 88 && y < innerHeight - 50
    let direction = ''
    if (!onScreen) {
      const delta = angleDiff(Math.atan2(a.p.z - b.p.z, b.p.x - a.p.x), a.yaw)
      direction =
        Math.abs(delta) > 2.62
          ? '뒤쪽'
          : Math.abs(delta) < 0.42
            ? b.p.y > a.p.y
              ? '위쪽'
              : '아래쪽'
            : delta > 0
              ? '왼쪽'
              : '오른쪽'
    } else {
      node.hidden = false
      node.textContent = name
      node.classList.toggle('threat', !!danger)
      node.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%)'
    }
    status.textContent = danger
      ? (direction ? direction + '에서 ' : '') + name + ' 접근'
      : direction
        ? direction + ' · ' + name
        : a.lureTarget
          ? '발광으로 유인 중'
          : b.id
            ? '먹잇감 추적 · 가까워지면 가속'
            : '먹이 접근 중'
  }
}
