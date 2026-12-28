import { grasperPoint, grasperRadius } from '../models/radiodonts.js'
import { vec, sin, cos } from '../geometry.js'
import { smoothstep } from './habitat.js'

// Sample the armoured segments plus the terminal hook. Solve on the
// interpolated model, including its roll, so seeking needs no prior pose.
const samples = Array.from({ length: 10 }, (_, i) => {
  const u = (i + 5) / 14
  return { u, rest: grasperPoint(u, 1), r: 1.17 * grasperRadius(u) + 0.023 }
})
samples.push(
  { u: 1, rest: [1.907, -1.294, 0.252], r: 0.053 },
  { u: 1, rest: [1.83, -1.248, 0.157], r: 0.023 }
)
const point = vec()

function curl(mesh, bed, side, cycle, drive, bite) {
  const scale = mesh.scale.x
  const pull = 0.38 * bite + 0.041 * sin(cycle)
  // A proximal lift and a distal curl preserve the hook, even when
  // the far appendage is still extended over a lower patch of seabed.
  function clearance(angle) {
    let gap = Infinity
    for (const {
      u,
      rest: [x, y, z],
      r,
    } of samples) {
      const wave = u * sin(cycle + 1.31 * u) * (0.88 + 0.34 * drive)
      const grasp = smoothstep(-y, 0.1, 0.96)
      const a = angle * smoothstep(u, 0.28, 0.95)
      const dx = x + 0.061 * wave - pull * grasp - 2.07,
        dy = y + 0.117 * wave + 0.32 * bite * grasp + 0.39
      point
        .set(
          2.07 + cos(a) * dx + sin(a) * dy,
          -0.39 - sin(a) * dx + cos(a) * dy + 0.315 * angle * smoothstep(u, 0.12, 0.57),
          side * (z + 0.051 * wave) * (1 - 0.36 * bite * grasp)
        )
        .multiplyScalar(scale)
        .applyQuaternion(mesh.quaternion)
        .add(mesh.position)
      gap = Math.min(gap, (point.y - bed.height(point.x, point.z)) / scale - r)
    }
    return gap
  }
  let lo = 0,
    hi = 1.42,
    under = clearance(0)
  if (under >= 0) return 0
  let above = clearance(hi)
  if (above <= 0) return hi
  for (let i = 0; i < 6; i++) {
    const mid = (lo + hi) * 0.5,
      gap = clearance(mid)
    if (gap > 0) {
      hi = mid
      above = gap
    } else {
      lo = mid
      under = gap
    }
  }
  return lo - ((hi - lo) * under) / (above - under)
}
export function fitGraspers(mesh, bed, cycle, drive, bite, out) {
  out.set(curl(mesh, bed, -1, cycle, drive, bite), curl(mesh, bed, 1, cycle, drive, bite))
}
