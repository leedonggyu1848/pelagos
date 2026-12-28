import { vec, cos, sin } from '../geometry.js'
import { clamp } from './habitat.js'

export const rayTips = [
  [-3.412, -3.612, 0],
  [1.118, -3.612, -2.234],
  [1.118, -3.612, 2.234],
]
const sample = vec(),
  up = vec()

// At rest, solve each point of support against the actual bed. This is
// evaluated from the interpolated mesh transform, including during replay.
export function fitRays(habitat, position, rotation, scale, out, steps) {
  const vertical = up.set(0, 1, 0).applyEuler(rotation).y * scale
  for (let i = 0; i < 3; i++) {
    sample.fromArray(rayTips[i])
    if (steps) {
      sample.x += steps[i * 3]
      sample.z += steps[i * 3 + 2]
    }
    sample.multiplyScalar(scale).applyEuler(rotation).add(position)
    let displacement = 0
    // Correct the horizontal movement of a tilted, extending ray too.
    for (let pass = 0; pass < 3; pass++) {
      const floor =
        habitat.height(sample.x + up.x * displacement * scale, sample.z + up.z * displacement * scale) - 0.026
      displacement = clamp((floor - sample.y) / Math.max(0.013, vertical), -1.192, 2.79)
    }
    out.setComponent(i, displacement)
  }
  return out
}

export function perch(w, a, dt) {
  const p = a.p
  const flow = w.habitat.flow(p, a.stream, a)
  // Face into the near-bottom flow. Keep the previous heading in slack water.
  const target = flow.x * flow.x + flow.z * flow.z < 0.00018 ? a.yaw : Math.atan2(flow.z, -flow.x)
  const d = target - a.yaw
  const error = Math.atan2(sin(d), cos(d))
  const rate = clamp(error * 1.37, -0.637, 0.637)
  const bed = w.habitat.height(p.x, p.z)
  const y = bed + a.length * 0.634
  a.yawRate += (rate - a.yawRate) * (1 - Math.exp(-dt * 5.9))
  a.yaw += a.yawRate * dt
  a.pitch *= Math.exp(-4.46 * dt)
  a.bank *= Math.exp(-4.46 * dt)
  a.vel.multiplyScalar(Math.exp(-dt * 4.84))
  a.vel.y = clamp(1.4 * (y - p.y), -0.417, 0.491)
  p.addScaledVector(a.vel, dt)
  a.action = 'perch'
  a.mode =
    a.feeding > 0
      ? '먹이 삼키기'
      : Math.abs(p.y - y) > 0.146
        ? '지느러미로 착지'
        : Math.abs(error) > 0.361
          ? '물살에 몸 맞추기'
          : '지느러미로 먹이 감지'
  a.heartbeat += 1.64 * dt
}
