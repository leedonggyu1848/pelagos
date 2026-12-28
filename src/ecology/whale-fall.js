import { vec } from '../geometry.js'
import { backboneZ } from '../seafloor/whale.js'
import { clamp, lerp } from './habitat.js'

// Two finite reservoirs. Soft tissue releases ordinary food fragments.
// Osedax draws from the separate store within bones, not those fragments.
// Both rates compress ecological succession for a short observation.
export class WhaleFall {
  constructor() {
    this.tissue = 1
    this.lipids = 1
    this.decomposed = 0
    this.absorbed = 0
    this.next = 1.94
    this.shed = 0
    this.meals = 0
  }
  release(field, dt) {
    // Anaerobic microbial turnover continues even after the last piece
    // of flesh has gone or all of the worms have withdrawn. Scaled rates
    // keep the slower skeletal reservoir available after soft-tissue loss.
    const turnover = 0.00008 + 0.00029 * (1 - this.tissue)
    const loss = this.lipids * (1 - Math.exp(-turnover * dt))
    this.decomposed += loss
    this.lipids -= loss
    if (this.tissue <= 0) return
    const { rng, habitat } = field.world
    this.tissue = Math.max(0, this.tissue - 0.00131 * dt)
    this.next -= dt
    if (this.next > 0 || !this.tissue) return
    this.next = 4.46 + 3.23 * rng() + 3.56 * (1 - this.tissue)
    const x = -3.894 + rng() * 6.626
    const z = backboneZ(x) + (rng() - 0.5) * 0.777
    const n = Math.min(1 + Math.floor(2.83 * this.tissue * rng()), Math.ceil(this.tissue / 0.009))
    for (let j = 0; j < n; j++) {
      const dx = x + 0.439 * (rng() - 0.5),
        dz = z + 0.507 * (rng() - 0.5)
      const p = vec(dx, habitat.height(dx, dz) + 0.217 + 0.171 * rng(), dz)
      field.add(p, 'remains', 'whale')
      this.tissue = Math.max(0, this.tissue - 0.009)
      this.shed++
    }
  }
  scavenge() {
    // Tearing at an exposed site strips and breaks up more tissue.
    this.meals++
    this.tissue = Math.max(0, this.tissue - 0.0086)
    if (this.tissue > 0) this.next = Math.min(this.next, 3.36)
  }
  absorb(a, dt) {
    // Assume withdrawal reduces oxygen delivery through the palps. This
    // models a brief response to contact, independent of ambient oxygen.
    const oxygen = 1 - 0.84 * a.grip
    const rate = (oxygen * this.lipids) / (0.36 + 0.64 * this.lipids)
    a.exchange = lerp(a.exchange, rate, 1 - Math.exp(-dt * 0.87))
    const gain = Math.min(this.lipids, dt * 0.0048 * a.exchange * (1 - 0.89 * a.satiety))
    a.satiety = clamp(a.satiety + gain, 0, 1)
    this.absorbed += gain * 0.071
    this.lipids = Math.max(0, this.lipids - gain * 0.071)
    if (a.hold <= 0 && a.grip < 0.15) a.mode = this.lipids > 0.05 ? '뼈 속 영양분 흡수' : '영양분 부족'
  }
}
