import { vec, sin, cos, PI } from '../geometry.js'
import { drive, orientation } from './anatomy.js'

const stations = 20
export const paddles = Array.from({ length: stations }, (_, i) => {
  const t = i / (stations - 1)
  return { x: -2.086 + t * 3.471, size: 0.182 + 0.858 * sin(PI * t * 0.833) ** 0.717 }
})
export const span = 5.189
// The base of each fork moves with the body, while the outer lobes
// feather on the recovery stroke. The tip also releases luminous fluid.
export function tip(x, size, s) {
  return [x - 0.212 * size, 0.029 * size, s * (0.072 + 0.617 * size)]
}
export function stroke(x, size, s, v) {
  return [0.166 * size * v, 0.09 * s * size * v, 0.061 * s * size * v, 1.988 * x + s * 1.34]
}

function droplet(a, t, station, side) {
  const { x, size } = station
  const rot = orientation(a, t, a.yaw, a.pitch, a.bank)
  const beat = a.heartbeat + a.phase
  const [dx, dy, dz, phase] = stroke(x, size, side, 1)
  const outer = Math.max(-1, Math.min(1, a.yawRate * side))
  const push = sin(beat + phase + 0.18 * outer) * (0.88 + 0.34 * drive(a)) * (1 + 0.23 * outer)
  const p = vec(...tip(x, size, side))
  p.x += dx * push
  p.y += dy * push
  p.z += dz * push
  // Match the pose 29 wave used for the animated paddle tip.
  const wave = beat + 1.988 * p.x
  const amp = 0.112 + 0.207 * Math.max(0, Math.min(1, (1.68 - p.x) / 2.93))
  p.x -= p.z * amp * 1.988 * cos(wave)
  p.z += amp * sin(wave)
  p.multiplyScalar(a.length / span)
    .applyEuler(rot)
    .add(a.p)
  const v = vec(-0.371, 0.19 * sin(phase), side * (0.62 + 0.32 * cos(1.89 * x))).applyEuler(rot)
  return { p, v }
}

// The alarm influences this tick's escape. Sample the luminous glands
// after it, once the stroke and the collision response have settled.
export function prepareGlow(a) {
  if (a.alarm > 0) return
  a.alarm = 7.2
  a.flash = 1.64
  a.emitSpray = releaseGlow
}

function releaseGlow(w, a) {
  const spray = []
  for (let i = 4; i < stations; i += 3) {
    for (const s of [-1, 1]) spray.push(droplet(a, w.time, paddles[i], s))
  }
  // Capture flow and coordinates now. A replay does not sample the
  // live animal's new position or a later state of the current.
  w.emit('spray', a, a.danger, { p: a.p, spray, drift: w.habitat.flow(a.p, vec(), a) })
}

export function drawGlow(e, t, dots) {
  const age = t - e.time
  if (age < 0 || age > 2.18) return
  const drag = 1 - Math.exp(-age * 1.91)
  const light = (1 - age / 2.18) ** 1.285
  const blue = e.origin === 'mucus'
  const drift = e.drift
  for (let i = 0; i < e.spray.length; i++) {
    const { p, v } = e.spray[i]
    for (let j = 0; j < 6; j++) {
      const a = 7.97 * i + 2.408 * j
      const f = drag * (0.211 + 0.064 * j),
        g = light * (0.616 + 0.36 * cos(a))
      // Negative diameter denotes a self-luminous particle.
      dots.put(
        p.x + age * drift.x + v.x * f + 0.036 * age * sin(a),
        p.y + age * drift.y + v.y * f + 0.047 * age * cos(a),
        p.z + age * drift.z + v.z * f + 0.053 * age * cos(a * 1.77),
        (blue ? 0.19 : 1.52) * g,
        (blue ? 1.54 : 1.129) * g,
        (blue ? 2.95 : 0.114) * g,
        -(0.032 + 0.014 * j)
      )
    }
  }
}
