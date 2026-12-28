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

// All times are normalized by the processing duration.
export const transfers = {
  direct: { carry: direct, gather: 0.21, swallow: 0.33 },
  lift: { carry: detach, gather: 0.21, swallow: 0.33 },
  ventral: { carry: ventral, gather: 0.36, swallow: 0.52, downward: 0.56, inward: [0.17, 0.52], below: true },
  fold: { carry: fold, gather: 0.21, swallow: 0.63, inward: [0.68, 0.93], below: true },
  wrap: { carry: direct, gather: 0.61, swallow: 0.57, downward: 0.36, below: true },
}
