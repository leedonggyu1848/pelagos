// Soft appendages can extend outside the solid body used for collision.
// Sample the animated outline in the interpolated mesh frame. Nothing
// here changes the prey contact or depends on a preceding rendered frame.
import { vec, sin, cos } from '../geometry.js'
import { lerp, smoothstep } from './habitat.js'
import { pickupBounds } from './propulsion.js'
import { barbel } from '../models/grenadier.js'
const point = vec()
function shortage(mesh, habitat, x, y, z, radius) {
  point.set(x, y, z).multiplyScalar(mesh.scale.x).applyQuaternion(mesh.quaternion).add(mesh.position)
  return radius + (habitat.height(point.x, point.z) - point.y) / mesh.scale.x
}

// The barbel hangs from the moving lower jaw. Fold the distal part
// back at the first touch, retaining the full length of the filament.
function barbelAngle(mesh, bed, u) {
  const cycle = u.cycle.value,
    bite = u.bite.value
  const jaw = u.jaw.value
  const swing =
    -jaw.z * Math.max(smoothstep(-bite, 0, 0.43), jaw.w * Math.max(0, bite)) -
    (0.017 + 0.013 * sin(cycle * 0.63)) * (1 - smoothstep(bite, 0.05, 0.53))
  const c = cos(swing),
    s = sin(swing)
  function gap(angle) {
    let min = Infinity
    for (let i = 6; i < barbel.length; i++) {
      const f = i / (barbel.length - 1),
        z = 0.112 * f,
        motion = sin(cycle + 17.32 * z)
      const x = barbel[i].x - barbel[0].x + 0.126 * f * f * motion,
        y = barbel[i].y - barbel[0].y
      const a = angle * smoothstep(z, 0, 0.105)
      const dx = 2.068 + x * cos(a) + y * sin(a) - jaw.x
      const dy = -0.469 + y * cos(a) - x * sin(a) - jaw.y
      min = Math.min(
        min,
        -shortage(mesh, bed, jaw.x + dx * c - dy * s, jaw.y + dy * c + dx * s, z * motion, 0.061)
      )
    }
    return min
  }
  if (gap(0) >= 0) return 0
  let lo = 0,
    hi = 1.52
  for (let j = 0; j < 7; j++) {
    const mid = (lo + hi) * 0.5
    if (gap(mid) < 0) lo = mid
    else hi = mid
  }
  return hi
}

function fitDisc(mesh, bed, u) {
  const angle =
    -0.061 +
    0.03 * sin(0.61 * u.cycle.value) +
    0.646 * Math.min(0, u.bite.value) +
    0.094 * Math.max(0, u.bite.value)
  let lift = 0
  for (let j = 0; j < 3; j++) {
    const x = 0.263 + 0.124 * j,
      y = j === 2 ? -0.023 : -0.071
    for (let i = -1; i <= 1; i++) {
      lift = Math.max(
        lift,
        shortage(
          mesh,
          bed,
          1.574 + x * cos(angle) - y * sin(angle),
          -0.136 + x * sin(angle) + y * cos(angle),
          i * (0.17 - 0.032 * j),
          0.019
        )
      )
    }
  }
  // Pitch the anterior margin up around the resting disc.
  mesh.rotation.z += Math.min(0.094, lift / 1.68)
}

function fitLoop(mesh, bed, u) {
  const bite = u.bite.value
  const sway = (1 - smoothstep(bite, 0, 0.552)) * (0.33 + 0.96 * u.stroke.value.y)
  const anchor = -4.49 + 7.49 * bite
  const map = u.ribbons.value?.image
  let lift = 0
  for (let j = 0; j < 87; j++) {
    const x = -4.27 + 0.09 * j
    const reach = 1 - smoothstep(x, -4, 3.836),
      wave = u.cycle.value + 1.136 * x
    let px = x,
      py = 0.116 * sway * reach * sin(wave - 0.71),
      pz = sway * (0.36 + 0.85 * reach) * sin(wave) * reach
    if (x < anchor && map) {
      const u = Math.min(1, (anchor - x) / map.data[3]) * (map.width - 1)
      const i = Math.min(Math.floor(u), map.width - 2)
      const k = i * 4
      px = anchor + lerp(map.data[k], map.data[k + 4], u - i)
      py += lerp(map.data[k + 1], map.data[k + 5], u - i)
      pz += lerp(map.data[k + 2], map.data[k + 6], u - i)
    }
    // A pitched fish shifts sideways as the belly lifts. Check the
    // displaced section too, particularly where a steep rib rises.
    const weight = 1 - smoothstep(x, 2.7, 4.1)
    let section = 0
    for (let pass = 0; pass < 3; pass++) {
      let gap = 0
      for (let i = -2; i <= 2; i++)
        gap = Math.max(gap, shortage(mesh, bed, px, py - 0.171 + section * weight, pz + i * 0.09, 0.145))
      if (gap <= 0) break
      section += gap / weight
    }
    lift = Math.max(lift, section)
  }
  u.belly.value = Math.min(0.73, 1.1 * lift)
}

function fitWeb(mesh, bed, u) {
  const web = mesh.userData.full?.userData.web
  const lift = u.webLift.value
  lift.fill(0)
  if (!web) return
  for (let i = 0; i < web.length; i++) {
    for (const {
      point: [x, y, z],
      joint: [dx, dy, dz, phase],
    } of web[i]) {
      const stroke = (0.58 + 0.38 * u.stroke.value.y) * sin(u.cycle.value + phase)
      const py = y + dy * stroke
      const skirt = 1 - smoothstep(y, 0.05, 0.32)
      const rim = smoothstep(Math.hypot(x, z), 0.65, 1.32) * skirt
      const reach =
        smoothstep(x, 0.61, 1.03) *
        (1 - smoothstep(x, 1.12, 1.78)) *
        (1 - smoothstep(Math.abs(z), 0.06, 0.55)) *
        skirt
      const width = 1 - (0.24 * rim + 0.15 * smoothstep(-py, 0, 0.54)) * u.bite.value
      const drop =
        (0.62 * rim + 0.43 * reach) * u.stroke.value.w +
        (0.44 * rim + 0.19 * reach) * Math.max(0, u.bite.value)
      const need = shortage(mesh, bed, (x + dx * stroke) * width, py - drop, (z + dz * stroke) * width, 0.08)
      lift[i] = Math.min(0.82, Math.max(lift[i], 1.14 * need))
    }
  }
}

function fitPickup(a, habitat, dip) {
  const { mesh, length } = a
  const pitch = mesh.rotation.z
  mesh.rotation.z -= dip
  let lift = 0
  for (const [x, y, half] of pickupBounds[a.id]) {
    for (let i = -1; i <= 1; i++) {
      point
        .set(x, y, i * half)
        .multiplyScalar(length)
        .applyQuaternion(mesh.quaternion)
        .add(mesh.position)
      const gap = (habitat.height(point.x, point.z) - point.y) / length
      lift = Math.max(lift, (gap + 0.008) / x)
    }
  }
  mesh.rotation.z = pitch - Math.max(0, dip - 1.13 * lift)
}

export function fitBottom(a, habitat, u, dip = 0) {
  const mesh = a.mesh
  if (a.respawn > 0) {
    u.barbel.value = u.belly.value = 0
    u.webLift.value.fill(0)
    return
  }
  if (dip > 0.0001) fitPickup(a, habitat, dip)
  else if (a.id === 'grenadier') u.barbel.value = barbelAngle(mesh, habitat, u)
  else if (a.id === 'janassa') fitDisc(mesh, habitat, u)
  else if (a.id === 'hagfish') fitLoop(mesh, habitat, u)
  else if (a.id === 'dumbo') fitWeb(mesh, habitat, u)
}
