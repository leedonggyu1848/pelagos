import { clamp } from '../ecology/habitat.js'

// Contact at the distal organ, in world units. Gates refer to the recorded
// jaw control. A protracting lure opens in the opposite direction to a sac.
const grasp = (a, b) => clamp(0.11 + 0.085 * a.length + 0.57 * b.radius, 0.21, 0.81)
// A broad target can meet either tooth row before its centre arrives.
function aperture(a, b, reach) {
  const gape = clamp(Math.abs(a.grip) * 2.4, 0, 1)
  return clamp(0.62 + 0.25 * gape + (0.24 * b.radius) / reach, 0.64, 1)
}
export const captureOrgans = {
  jaw: { reach: grasp, aperture },
  graspers: { reach: grasp },
  tentacles: { reach: grasp },
  plate: { aperture, reach: (a, b) => 0.045 * a.length + 0.51 * b.radius },
  lure: { aperture, reach: grasp, open: (a) => a.display <= 0 && a.grip <= -0.18 },
  suction: { aperture, reach: (a, b) => 0.062 * a.length + 0.453 * b.radius, open: (a) => a.grip >= 0.423 },
  pouch: {
    aperture,
    reach: (a, b) => a.length * (0.058 + 0.077 * a.grip) + 0.48 * b.radius,
    open: (a) => a.grip >= 0.363,
  },
  web: { reach: (a, b) => 0.258 * a.length + b.radius * 0.59 },
  probe: { reach: (a, b) => 0.218 * a.length + 0.5 * b.radius },
}
