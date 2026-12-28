// Use presentation intervals, independent of the simulation speed and its
// fixed time step. A single compilation or a background tab is not a trend.
export class DiveResolution {
  enabled = true
  level = 0
  elapsed = 0
  frames = 0
  late = 0
  stable = 0

  reset() {
    const changed = this.level !== 0
    this.level = this.elapsed = this.frames = this.late = this.stable = 0
    return changed
  }
  ratio(limit) {
    // Preserve the manual low setting and the device's pixel budget.
    return Math.min(limit, Math.max(0.8, limit * (1 - this.level * 0.1)))
  }
  update(dt, playing) {
    if (!playing || !this.enabled) return this.reset()
    if (dt <= 0) return false
    this.frames++
    this.elapsed += Math.min(0.05, dt)
    if (dt > 0.02) this.late++
    if (this.elapsed < 0.5) return false

    const before = this.level
    const mean = this.elapsed / this.frames
    if (this.late >= 3 && mean > 0.018) {
      this.level = Math.min(2, before + (mean > 0.024 ? 2 : 1))
      this.stable = 0
    } else if (before && mean <= 0.0172 && this.late <= 1) {
      // Recover a step only after a sustained run at the target rate.
      this.stable += this.elapsed
      if (this.stable >= 5) {
        this.level--
        this.stable = 0
      }
    } else this.stable = 0
    this.frames = this.elapsed = this.late = 0
    return this.level !== before
  }
}
