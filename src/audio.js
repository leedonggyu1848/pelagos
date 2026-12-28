// Filtered stereo water noise and short bubble transients, generated locally.
export class WaterSound {
  start(ctx = new AudioContext()) {
    this.ctx = ctx
    const master = (this.master = ctx.createGain())
    master.gain.value = 0
    master.connect(ctx.destination)
    const buf = ctx.createBuffer(2, ctx.sampleRate * 9, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const channel = buf.getChannelData(c)
      for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
    }
    this.noiseBuffer = buf
    const noise = ctx.createBufferSource()
    noise.buffer = buf
    noise.loop = true
    const filter = (this.filter = ctx.createBiquadFilter())
    filter.type = 'lowpass'
    filter.frequency.value = 315
    filter.Q.value = 1
    const cutoff = ctx.createBiquadFilter()
    cutoff.type = 'highpass'
    cutoff.frequency.value = 52
    noise.connect(filter).connect(cutoff).connect(master)
    noise.start()
    this.interval = setInterval(() => {
      if (!this.enabled) return
      const t = ctx.currentTime
      const hz = this.deep ? 147 : 332
      filter.frequency.setTargetAtTime(hz * (0.76 + 0.48 * Math.random()), t, 0.67)
      if (Math.random() < 0.31) this.bubbles(1 + Math.random() * 4)
    }, 1250)
  }
  async toggle() {
    if (!this.ctx) this.start()
    const ctx = this.ctx
    await ctx.resume()
    this.enabled = !this.enabled
    this.master.gain.setTargetAtTime(this.enabled ? 0.42 : 0, ctx.currentTime, 0.13)
    if (this.enabled) this.bubbles(4)
    return this.enabled
  }
  // A short filtered pressure transient, positioned in camera space. Distance
  // damps the high frequencies. No repeated calls or animal vocalizations.
  wake(event, camera, ratio = 1) {
    if (!this.enabled || !['strike', 'capture', 'school', 'escape', 'fracture'].includes(event.type)) return
    const local = event.p.clone().applyMatrix4(camera.matrixWorldInverse)
    const range = local.length()
    this.schedule(event.type, event.kind === 'shell', local.x, range, ratio, this.ctx.currentTime)
  }
  // The same transients can be positioned on an offline playback clock.
  schedule(type, shell, x, range, ratio, t) {
    if (range > 15.4) return
    const ctx = this.ctx
    if (type === 'fracture') {
      if (range < 8.2) this.fracture(shell, x, range, ratio, t)
      return
    }
    const thud = type === 'capture'
    if (t - (this.lastWake || -1) < (thud ? 0.075 : 0.22)) return
    this.lastWake = t
    const swish = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter()
    const envelope = ctx.createGain(),
      pan = ctx.createStereoPanner()
    swish.buffer = this.noiseBuffer
    const factor = Math.sqrt(ratio)
    const duration = (thud ? 0.29 : type === 'school' ? 0.49 : 0.38) / factor
    const amplitude = (thud ? 0.53 : type === 'strike' ? 0.29 : 0.18) / (1 + 0.019 * range ** 2)
    const hz =
      ((thud ? 300 : type === 'school' ? 820 : 520) * factor * (this.deep ? 0.78 : 1)) / (1 + 0.045 * range)
    pan.pan.value = x / Math.max(0.1, range)
    filter.type = 'bandpass'
    filter.Q.value = thud ? 1.6 : 0.81
    filter.frequency.setValueAtTime(hz * 0.69, t)
    filter.frequency.exponentialRampToValueAtTime(hz * 1.52, t + duration * 0.27)
    filter.frequency.exponentialRampToValueAtTime(hz * 0.53, t + duration)
    envelope.gain.setValueAtTime(0.0001, t)
    envelope.gain.linearRampToValueAtTime(amplitude, t + duration * (thud ? 0.08 : 0.29))
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    swish.connect(filter).connect(envelope).connect(pan).connect(this.master)
    swish.start(t, Math.random() * 6.1)
    swish.stop(t + duration + 0.02)
  }
  // Synchronized sound design. Each contact produces a brief, non-pitched
  // transient, followed by small, high-frequency cracks for shell material.
  fracture(shell, x, range, ratio, at) {
    const ctx = this.ctx
    const pan = ctx.createStereoPanner()
    pan.pan.value = x / Math.max(0.1, range)
    pan.connect(this.master)
    const rate = Math.sqrt(ratio)
    for (let i = 0; i < (shell ? 6 : 2); i++) {
      const start = at + (i * (0.012 + Math.random() * 0.008)) / rate
      const duration = (i ? 0.045 + Math.random() * 0.036 : 0.158) / rate
      const noise = ctx.createBufferSource()
      noise.buffer = this.noiseBuffer
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      const hz = ((i ? (shell ? 1240 : 730) + 960 * Math.random() : 397) * rate) / (1 + 0.097 * range)
      filter.frequency.setValueAtTime(hz, start)
      filter.frequency.exponentialRampToValueAtTime(0.52 * hz, start + duration)
      filter.Q.value = i ? 1.43 : 0.73
      const gain = ctx.createGain()
      const level = (i ? 0.32 / (1 + 0.34 * i) : 0.62) / (1 + 0.067 * range ** 2)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(level, start + 0.002)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      noise.connect(filter).connect(gain).connect(pan)
      noise.start(start, Math.random() * 8)
      noise.stop(start + duration + 0.012)
    }
  }
  bubbles(count) {
    if (!this.enabled) return
    const ctx = this.ctx
    for (let i = 0; i < count; i++) {
      const b = ctx.createOscillator(),
        g = ctx.createGain(),
        pan = ctx.createStereoPanner()
      const t = ctx.currentTime + i * 0.116 + Math.random() * 0.06
      const f = 235 + Math.random() * 490
      b.frequency.setValueAtTime(f, t)
      b.frequency.exponentialRampToValueAtTime(f * 1.61, t + 0.106)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.035, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.125)
      pan.pan.value = (Math.random() - 0.5) * 1.6
      b.connect(g).connect(pan).connect(this.master)
      b.start(t)
      b.stop(t + 0.14)
    }
  }
}
