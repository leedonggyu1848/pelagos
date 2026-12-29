import { WebGLRenderer } from 'three'
import { art } from '../resources.js'
import { species } from '../data.js'
import { label } from './notes.js'
import { icon } from './pages.js'
import { WitnessScene } from './scene.js'
import { duration } from './actions.js'

// One player per journal, created on first use. Keep its drawing buffer
// separate so a frozen photo composition behind the book stays intact.
export class WitnessPlayer {
  constructor(ocean, paint) {
    this.ocean = ocean
    this.paint = paint
    this.visibility = new IntersectionObserver(([entry]) => {
      if (entry.target !== this.screen) return
      this.visible = entry.isIntersecting
      this.schedule()
    })
  }
  stop() {
    cancelAnimationFrame(this.frame)
    this.visibility.disconnect()
    this.shot?.dispose()
    this.shot = null
    this.screen?.replaceChildren()
    this.screen = null
    this.visible = false
  }
  async show(screen, sample) {
    this.stop()
    this.screen = screen
    if (!this.renderer) {
      this.renderer = new WebGLRenderer({ alpha: true, antialias: true })
      this.renderer.setSize(800, 400, false)
      this.renderer.domElement.addEventListener('webglcontextrestored', () => {
        if (this.screen?.contains(this.renderer.domElement)) this.draw(this.time)
      })
    }
    const shot = (this.shot = new WitnessScene(this.ocean, sample))
    await shot.ready
    if (shot !== this.shot) return
    const name = species[sample.species].name + ' · ' + label(sample.behavior)
    screen.innerHTML = `
        <div class="j-film">
          <span>행동 시뮬레이션</span>
        </div>
        <div class="j-transport">
          <button class="j-toggle">${icon('play')}${icon('pause')}</button>
          <input type="range" min="0" max="${duration}" step="0.01" aria-label="영상 재생 위치">
          <span></span>
          <button class="j-restart" aria-label="처음부터 재생">${icon('rotate-ccw')}</button>
        </div>`
    const film = screen.querySelector('.j-film')
    film.style.backgroundImage = `url("${art(shot.zone.bg)}")`
    const canvas = this.renderer.domElement
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', name + ' 행동 시뮬레이션')
    film.append(canvas)
    this.button = screen.querySelector('.j-toggle')
    this.seek = screen.querySelector('input')
    this.clock = screen.querySelector('.j-transport span')
    this.paint()
    this.button.onclick = () => this.play(!this.playing)
    canvas.onclick = this.button.onclick
    screen.querySelector('.j-restart').onclick = () => {
      this.draw(0)
      this.play(true)
    }
    this.seek.oninput = () => {
      this.play(false)
      this.draw(this.seek.valueAsNumber)
    }
    screen.scrollIntoView({ block: 'nearest' })
    this.draw(0)
    this.visibility.observe(screen)
    this.play(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  }
  play(on) {
    this.playing = on
    this.button.setAttribute('aria-label', on ? '일시정지' : '재생')
    this.button.classList.toggle('playing', on)
    this.schedule()
  }
  schedule() {
    cancelAnimationFrame(this.frame)
    if (this.playing && this.visible) {
      this.last = performance.now()
      this.frame = requestAnimationFrame(this.tick)
    }
  }
  tick = (now) => {
    const elapsed = now - this.last
    if (elapsed >= 1000 / 30 - 1) {
      this.draw((this.time + Math.min(0.15, elapsed / 1000)) % duration)
      this.last = now
    }
    this.frame = requestAnimationFrame(this.tick)
  }
  draw(t) {
    this.shot.draw(this.renderer, t)
    this.time = t
    this.seek.value = t
    const text = t.toFixed(1) + ' / ' + duration + '초'
    if (this.clock.textContent !== text) {
      this.clock.textContent = text
      this.seek.setAttribute('aria-valuetext', text)
    }
  }
}
