import { vec, sin } from '../geometry.js'
import { smoothstep } from '../ecology/habitat.js'
const center = vec()

function direct(a, b, oral, rotation, t, gather) {
  b.p.lerpVectors(b.from, a.mouth, smoothstep(t, 0, gather)).lerp(oral, smoothstep(t, gather * 0.56, 0.95))
}
function ventral(a, b, oral, rotation, t, gather) {
  // Keep the catch below the head, between the moving appendages.
  center
    .set(0.082, -0.074 + 0.031 * a.grip, 0)
    .multiplyScalar(a.length)
    .applyEuler(rotation)
    .add(oral)
  b.p.lerpVectors(b.from, center, smoothstep(t, 0, gather)).lerp(oral, smoothstep(t, gather * 0.56, 0.95))
  b.p.add(center.set(0, -a.length * 0.031 * sin(t * Math.PI), 0).applyEuler(rotation))
}
function fold(a, b, oral, rotation, t) {
  b.p.lerpVectors(b.from, a.mouth, smoothstep(t, 0, 0.13))
}
function detach(a, b, oral, rotation, t) {
  // Lift the intact shell off its attachment before taking it in.
  const lift = smoothstep(t, 0.08, 0.35)
  b.p.lerpVectors(b.from, a.mouth, lift).lerp(oral, smoothstep(t, 0.54, 0.92))
  b.p.y += 0.033 * a.length * sin(Math.PI * t)
}

function reel(a, b, oral, rotation, t, gather) {
  // The distal tentacle pair retreats between the shorter arms. Keep the
  // soft catch below the axis until the beak receives it.
  const pull = smoothstep(t, 0.09, 0.62)
  center.lerpVectors(a.mouth, oral, pull)
  b.p.lerpVectors(b.from, center, smoothstep(t, 0, gather))
  b.p.addScaledVector(center.set(0, -1, 0).applyEuler(rotation), a.length * 0.039 * sin(Math.PI * pull))
}

function inhale(a, b, oral, rotation, t, gather) {
  // Peak speed during expansion, followed by a slower pharyngeal stroke.
  const pull = 1 - (1 - smoothstep(t, 0, gather)) ** 2
  b.p.lerpVectors(b.from, a.mouth, pull).lerp(oral, smoothstep(t, gather * 0.88, 0.71))
}

function reservoir(a, b, oral, rotation, t, gather) {
  // Retain suspended prey inside the opening as the pouch inflates.
  const fill = smoothstep(t, 0.06, 0.49)
  center.lerpVectors(a.mouth, oral, fill * 0.74)
  b.p.lerpVectors(b.from, center, smoothstep(t, 0, gather))
  b.p.addScaledVector(
    center.set(0, -1, 0).applyEuler(rotation),
    a.inflation * a.length * 0.058 * sin(Math.PI * fill)
  )
}

// All times are normalized by the processing duration.
export const transfers = {
  direct: { carry: direct, gather: 0.21, swallow: 0.33 },
  lift: { carry: detach, gather: 0.21, swallow: 0.33 },
  reel: { organ: ['tentacles'], carry: reel, gather: 0.29, swallow: 0.57, inward: [0.21, 0.64] },
  inhale: { organ: ['lure', 'suction'], carry: inhale, gather: 0.23, swallow: 0.3, inward: [0.18, 0.74] },
  reservoir: { organ: ['pouch'], carry: reservoir, gather: 0.31, swallow: 0.51, inward: [0.39, 0.91] },
  ventral: {
    organ: ['graspers'],
    carry: ventral,
    gather: 0.36,
    swallow: 0.52,
    downward: 0.56,
    inward: [0.17, 0.52],
    below: true,
  },
  fold: { organ: ['probe'], carry: fold, gather: 0.21, swallow: 0.63, inward: [0.68, 0.93], below: true },
  wrap: { organ: ['web'], carry: direct, gather: 0.61, swallow: 0.57, downward: 0.36, below: true },
}
