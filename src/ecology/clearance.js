// Soft appendages can extend outside the solid body used for collision.
// Sample the animated outline in the interpolated mesh frame. Nothing
// here changes the prey contact or depends on a preceding rendered frame.
import { vec, sin, cos } from '../geometry.js'
import { lerp, smoothstep, clamp } from './habitat.js'
import { pickupBounds } from './propulsion.js'
import { barbel } from '../models/grenadier.js'
const point = vec()
function shortage(mesh, habitat, x, y, z, radius) {
  point.set(x, y, z).multiplyScalar(mesh.scale.x).applyQuaternion(mesh.quaternion).add(mesh.position)
  return radius + (habitat.height(point.x, point.z) - point.y) / mesh.scale.x
}

// The barbel hangs from the moving lower jaw. Fold the distal part
// back at the first touch, retaining the full length of the filament.
function chinSwing(u) {
  const cycle = u.cycle.value,
    bite = u.bite.value
  const jaw = u.jaw.value
  const swing =
    -jaw.z * Math.max(smoothstep(-bite, 0, 0.43), jaw.w * Math.max(0, bite)) -
    (0.017 + 0.013 * sin(cycle * 0.63)) * (1 - smoothstep(bite, 0.05, 0.53))
  return swing
}

// A shared low envelope from the actual mesh, including the joint rig on
// each sample. One cache entry per geometry, reused at any detail level.
const supports = { wing: new WeakMap(), disc: new WeakMap(), chin: new WeakMap() }
function envelope(mesh, part) {
  const cache = supports[part]
  const g = mesh.userData.full
  if (!g?.attributes?.joint) return []
  if (cache.has(g)) return cache.get(g)
  const { position, joint, kind } = g.attributes
  const grid = new Map()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const phase = joint.getW(i)
    const fin = kind.getX(i) === 38 && Math.abs(z) > 0.38 && joint.getY(i) > 0
    if (
      part === 'wing'
        ? !fin
        : part === 'disc'
          ? fin || x < 0.78 || y > 0
          : x < 0.92 || y > -0.21 || (phase === -45 && joint.getZ(i) > 0)
    )
      continue
    const cell = Math.round(x * 9) * 64 + Math.round(z * 9)
    if (grid.has(cell) && grid.get(cell).y <= y) continue
    grid.set(cell, { x, y, z, phase, dx: joint.getX(i), dy: joint.getY(i), dz: joint.getZ(i) })
  }
  const rows = [...grid.values()]
  cache.set(g, rows)
  return rows
}
const discPivot = { x: 1.574, y: -0.136 }
function fitChin(mesh, bed, u, disc = false) {
  const swing = disc
    ? -0.061 +
      0.03 * sin(0.61 * u.cycle.value) +
      0.646 * Math.min(0, u.bite.value) +
      0.094 * Math.max(0, u.bite.value)
    : chinSwing(u)
  const jaw = disc ? discPivot : u.jaw.value
  const rows = envelope(mesh, disc ? 'disc' : 'chin')
  let total = 0
  for (let pass = 0; pass < 3; pass++) {
    let tilt = 0
    for (const { x, y, z, phase } of rows) {
      const angle =
        phase === -24 ? swing : phase === -45 ? swing * smoothstep(x, jaw.x - 0.07, jaw.x + 0.086) : 0
      const nx = jaw.x + (x - jaw.x) * cos(angle) - (y - jaw.y) * sin(angle)
      const ny = jaw.y + (x - jaw.x) * sin(angle) + (y - jaw.y) * cos(angle)
      tilt = Math.max(tilt, shortage(mesh, bed, nx, ny, z, 0.051) / nx)
    }
    if (tilt <= 0.0001) break
    const change = Math.min(0.35 - total, tilt)
    mesh.rotation.z += change
    total += change
  }
}
function barbelAngle(mesh, bed, u) {
  const cycle = u.cycle.value
  const jaw = u.jaw.value
  const swing = chinSwing(u)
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
  const deficit = -gap(hi)
  if (deficit > 0) mesh.rotation.z += Math.min(0.102, deficit * 0.55)
  for (let j = 0; j < 7; j++) {
    const mid = (lo + hi) * 0.5
    if (gap(mid) < 0) lo = mid
    else hi = mid
  }
  return hi
}

// Raise the tail in a smooth arc around the planted head. Sample the
// swept lower edge of the ventral fins too. Never move a contact point
// on the jaw or apply the correction to the food.
function fitKeel(mesh, bed, u, disc) {
  let lift = 0
  for (let i = 0; i <= 27; i++) {
    const x = -2.43 + 0.128 * i
    const width = disc ? 0.13 + 0.39 * smoothstep(x, -1.14, 0.41) : 0.16 + 0.36 * smoothstep(x, -0.87, 0.37)
    const y = disc
      ? -0.24 - 0.06 * smoothstep(-x, 1.49, 2.43)
      : -0.25 - 0.41 * smoothstep(x, -1.22, 0.21) - 0.265 * smoothstep(x, 0.17, 0.38)
    const weight = 1 - smoothstep(x, -0.71, 1.62)
    const rise = disc ? 0 : (1 - smoothstep(x, 0.52, 0.98)) * 0.186 * smoothstep(x, 0.08, 0.35)
    for (let j = -2; j <= 2; j++) {
      const gap = shortage(mesh, bed, x, y + rise, width * j * 0.5, 0.046)
      lift = Math.max(lift, gap / weight)
    }
  }
  u.belly.value = Math.min(0.89, lift * 1.12)
}
function fitDisc(mesh, bed, u) {
  fitChin(mesh, bed, u, true)
  // The pectoral disc extends well beyond the collision hull. Fold only
  // the obstructed wing and resample in its new, shorter horizontal span.
  const rows = envelope(mesh, 'wing')
  const angles = u.webLift.value
  angles[0] = angles[1] = 0
  for (let pass = 0; pass < 3; pass++) {
    let left = 0,
      right = 0
    for (const { x, y, z, dx, dy, dz, phase } of rows) {
      const side = Math.sign(z),
        lane = side < 0 ? 0 : 1
      const outer = clamp(u.curve.value * side, -1, 1)
      const effort = (0.36 + 0.84 * u.stroke.value.x + 0.22 * outer) * (1 - 0.68 * u.brace.value)
      const wave = effort * sin(u.cycle.value + phase + 0.23 * outer)
      const width = Math.abs(z)
      const angle = angles[lane] * smoothstep(width, 0.25, 0.68)
      const arm = width + dz * side * wave - 0.24
      const level = y + dy * wave + 0.061 * u.brace.value * width
      const py = level * cos(angle) + arm * sin(angle)
      const pz = 0.24 + arm * cos(angle) - level * sin(angle)
      const gap = shortage(mesh, bed, x + dx * wave, py, side * pz, 0.047)
      const extra = gap / Math.max(0.33, arm)
      if (side < 0) left = Math.max(left, extra)
      else right = Math.max(right, extra)
    }
    if (Math.max(left, right) < 0.001) break
    angles[0] = Math.min(1.18, angles[0] + left)
    angles[1] = Math.min(1.18, angles[1] + right)
  }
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
  else if (a.id === 'grenadier') {
    fitChin(mesh, habitat, u)
    u.barbel.value = barbelAngle(mesh, habitat, u)
    fitKeel(mesh, habitat, u, false)
  } else if (a.id === 'janassa') {
    fitDisc(mesh, habitat, u)
    fitKeel(mesh, habitat, u, true)
  } else if (a.id === 'hagfish') fitLoop(mesh, habitat, u)
  else if (a.id === 'dumbo') fitWeb(mesh, habitat, u)
}
