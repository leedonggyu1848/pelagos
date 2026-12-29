// Representative six-second shots, sampled at absolute time so dragging
// the playhead and looping produce the same pose as continuous playback.
import { PI, cos, sin, vec } from '../geometry.js'
import { prey, species } from '../data.js'
import { smoothstep as step } from '../ecology/habitat.js'
import { pincerTip } from '../ecology/anatomy.js'
import { flexion } from '../ecology/propulsion.js'
import { drawPulse } from '../ecology/pulse.js'
import { drawGlow } from '../ecology/gossamer.js'
import { drawTips } from '../ecology/arm-light.js'
import { InkMesh } from '../ecology/ink-mesh.js'
import { Medusae } from '../ecology/medusae.js'
import { Exuviae, shellPose } from '../rendering/exuviae.js'
import { knotProgress } from '../models/knot.js'
import { social } from './notes.js'

export const duration = 6
const pulse = (t, a, b, c, d) => step(t, a, b) * (1 - step(t, c, d))
const partner = (target, fallback) => (Object.hasOwn(species, target) ? target : fallback)
const hunting = ['chase', 'strike', 'capture', 'fracture', 'slip', 'miss', 'lure']
const foraging = [
  'filter',
  'graze',
  'collect',
  'scavenge',
  'wood',
  'scrape',
  'snare',
  'jelly',
  'scent',
  'joinFeed',
  'rediscover',
  'glean',
  'compete',
]

export function stageAction(shot, sample) {
  const { behavior: kind, species: id } = sample
  if (hunting.includes(kind)) return hunt(shot, sample)
  if (foraging.includes(kind)) return forage(shot, sample)
  if (social.has(kind) || kind === 'school' || kind === 'rejoin') return group(shot, sample)
  if (kind === 'ride' || kind === 'shelter') {
    const ride = kind === 'ride'
    const host = shot.actor(ride ? 'seapig' : 'phantom', 4.9)
    const a = shot.actor(id, 1.55)
    return (t) => {
      const join = step(t, 0.3, 3.8)
      const x = 0.35 + 0.12 * t
      host.pose(t, x, 0.22, -0.16, 0, -0.2)
      a.pose(
        t,
        x - (ride ? 0 : 0.56) - 3.15 * (1 - join),
        ride ? -0.78 : 0.76 - 0.54 * join,
        -0.1,
        ride ? 0 : -0.35 * sin(PI * join),
        0,
        ride ? 0.7 - 0.85 * join : 1.42 - 1.11 * step(t, 2.55, 4.4)
      )
      a.u.bite.value = join
    }
  }
  if (['rest', 'sleep', 'wake', 'groom', 'rub', 'egest', 'molt'].includes(kind)) return care(shot, sample)
  return defense(shot, sample)
}

function hunt(shot, { species: id, behavior: kind, target }) {
  const a = shot.actor(id, 4.05)
  const b = shot.actor(partner(target, prey[id]?.[0] ?? 'shrimp'), 1.48)
  const caught = kind === 'capture' || kind === 'fracture'
  const lure = kind === 'lure'
  const chase = kind === 'chase'
  const slip = kind === 'slip'
  const u = a.u
  return (t) => {
    const approach = step(t, 0, 2.7)
    const strike = lure || chase ? 0 : step(t, 2.4, 3.21)
    const miss = kind === 'miss' ? step(t, 2.51, 3.42) : 0
    const close = pulse(t, 3.16, 3.67, 4.45, 5.42)
    const open = pulse(t, 2.25, 2.94, 3.12, 3.54)
    const above = id === 'dumbo'
    a.pose(
      t,
      -1.76 + (lure ? 0.24 : 0.65) * approach + 1.28 * strike,
      above ? 0.71 - 0.48 * strike : 0.09 * sin(t * 2),
      -0.13,
      above ? -0.16 : 0.05 * sin(t)
    )
    u.drive.value = lure ? 0.09 : 0.4 + 0.6 * pulse(t, 2.1, 2.5, 3.24, 4.2)
    if (id === 'angler') u.extension.value = lure ? step(t, 0, 1.52) : 1 - 0.93 * strike
    if (!lure && !chase) {
      u.bite.value = ['gulp', 'suction'].includes(a.strategy) ? open : -0.41 * open + 0.89 * close
      u.chew.value = caught ? close * sin(8 * t) ** 2 : 0
      u.inflation.value = id === 'pelican' ? pulse(t, 2.48, 3.32, 4.05, 5.56) : 0
      u.fracture.value = kind === 'fracture' ? pulse(t, 3.53, 3.7, 3.81, 4.2) : 0
    }
    const p = a.mouth()
    if (lure) {
      b.pose(t, 2.91 - 1.74 * step(t, 0.4, 5.6), 0.52 + 0.16 * sin(2 * t), PI + 0.17)
      return
    }
    const contact = chase ? 0 : step(t, 2.4, 3.24)
    const away = step(t, slip ? 3.46 : 2.74, 4.95)
    const gap = (1 - contact) * (2.23 - 0.97 * approach) + (kind === 'strike' ? 0.52 * contact : 0)
    const escape = caught || chase ? 0 : away
    const size = caught ? 1 - step(t, 3.29, kind === 'fracture' ? 4.4 : 4.05) : 1
    b.pose(
      t * 1.36,
      p.x + gap + 2.9 * escape - 0.51 * miss,
      p.y + (above ? -0.75 : 0.19 * sin(3 * t)) * (1 - contact) + 1.33 * escape + miss * (1 - escape),
      -0.06,
      0.56 * sin(PI * escape),
      0,
      0.18,
      size
    )
    if (kind === 'fracture') {
      const scatter = step(t, 3.65, 5.7)
      for (let i = 0; i < 26 && scatter > 0; i++)
        shot.dots.put(
          p.x + scatter * (0.7 + cos(i)),
          p.y + scatter * (sin(i * 4) - scatter),
          0.46,
          1,
          0.64,
          0.33,
          0.18 * (1 - scatter)
        )
    }
  }
}

function forage(shot, { species: id, behavior: kind, target }) {
  const company = kind === 'compete' || kind === 'joinFeed'
  const a = shot.actor(id, company ? 3.35 : 4.65)
  const b = company && shot.actor(partner(target, id), 2.8)
  const jelly = kind === 'jelly' && new Medusae(shot.water)
  if (jelly) shot.scene.add(jelly.mesh)
  const trace = kind === 'scent' || kind === 'rediscover'
  const bottom = kind === 'scrape' || kind === 'wood'
  const stream = ['filter', 'graze', 'snare', 'glean', 'scrape'].includes(kind)
  const u = a.u
  return (t) => {
    const approach = step(t, 0.31, 3.45)
    const search = trace ? 0.64 * sin(2.54 * t) * (1 - approach) : 0
    const take = pulse(t, 2.87, 3.51, 4.14, 5.18)
    const x = a.anchored ? 0 : (company ? -2.15 : -1.18) + 0.97 * approach
    a.pose(t, x, 0, -0.25 + search, bottom ? -0.1 * take : 0)
    if (b) {
      const retreat = kind === 'compete' ? step(t, 3.2, 4.88) : 0
      b.pose(
        t + 1,
        1.76 - 0.24 * approach + 1.12 * retreat,
        0.33 + retreat * 0.46,
        PI + 0.2 + 2.72 * retreat,
        0,
        0,
        -0.64
      )
    }
    if (id === 'hagfish') u.bite.value = knotProgress(t - 1.88)
    else if (jelly) {
      u.gaze.value = 1.26 * pulse(t, 0.7, 3.22, 3.96, 5.4)
      u.bite.value = -0.37 * pulse(t, 2.64, 3.12, 3.42, 3.78)
    } else if (!a.anchored && kind !== 'filter') {
      u.bite.value = take * (bottom ? 0.6 + 0.38 * sin(11 * t) : 0.77)
      if (a.strategy === 'pincer') u.claw.value.set(1, pulse(t, 3.36, 3.93, 4.19, 5.3))
    }
    const p =
      a.strategy === 'pincer'
        ? a.world(pincerTip(vec(), 1, u.cycle.value, u.bite.value, 1, u.claw.value.y))
        : a.mouth()
    if (jelly) {
      const m = jelly.mesh
      m.count = 0
      m.visible = t < 3.77
      p.x += 0.91 * (1 - approach)
      p.y += 1.35 * (1 - approach)
      jelly.place(p, 0.34 * (1 - step(t, 3.25, 3.77)), t)
      m.instanceMatrix.needsUpdate = true
      return
    }
    for (let i = 0; i < (stream ? 46 : 17); i++) {
      const gap = 1 - step(t, 0.2 + (i % 6) * 0.14, stream ? 1.82 + i * 0.081 : 3.48 + 0.033 * i)
      if (!gap) continue
      const spread = stream ? 0.78 : 0.14
      const drift = gap * (a.anchored ? 1.92 : 1.35)
      // A salp chain filters along its full length. Phantom jellies catch
      // drifting particles on the trailing ribbons behind the bell.
      const across = id === 'salp' ? 1.88 * sin(i) : kind === 'snare' ? -1.91 - 0.99 * sin(i) : 0
      const y = bottom ? -0.14 : (kind === 'glean' ? -1.14 : 0.27) + spread * sin(i * 7.3 + t)
      shot.dots.put(
        p.x + across + drift + gap * spread * cos(i),
        p.y + gap * y + (kind === 'snare' ? gap : 0),
        p.z + 0.16 + gap * (1.12 + 0.26 * sin(i)),
        bottom ? 0.67 : 1,
        kind === 'wood' ? 0.4 : 0.86,
        stream ? 0.56 : 0.31,
        stream ? 0.139 : 0.176
      )
    }
  }
}

function group(shot, { species: id, behavior: kind, target }) {
  const school = kind === 'school' || kind === 'rejoin'
  const a = shot.actor(id, school ? 2.68 : 3.21)
  const b = shot.actor(partner(target, id), school ? 2.33 : 2.92)
  const c = (school || kind === 'interrupt') && shot.actor(id, 2.16)
  return (t) => {
    if (school) {
      for (const [i, fish] of [a, b, c].entries()) {
        const move = step(t, 1.32 + i * 0.41, 2.71 + i * 0.41)
        const scatter = kind === 'school' ? move : 1 - move
        const side = i === 0 ? 0 : i === 1 ? 1 : -1
        fish.pose(
          t + 0.39 * i,
          0.28 * t - 0.39 + (i ? -0.92 : 0.77) - scatter * i * 0.56,
          side * (0.55 + 0.66 * scatter) + 0.08 * sin(2 * t + i),
          -0.13 - scatter * 0.63,
          side * (kind === 'school' ? 0.42 : -0.42) * sin(PI * move),
          0,
          -i * 0.37
        )
      }
      return
    }
    const meet = step(t, 0, 2.41)
    const turn = step(t, 2.47, 4.61)
    const signal = pulse(t, 0.66, 1.75, 3.05, 4.29) * (0.67 + 0.33 * cos(t * 7))
    const part = ['refuse', 'interrupt', 'territory'].includes(kind)
    const court = kind === 'court'
    const orbit = court ? PI * 2 * (t / duration) : 0
    const heading = court ? orbit - PI / 2 : 0
    const radius = court ? 1.68 : 1.97 - 0.45 * meet
    const rise = 0.61 * sin(orbit) + (kind === 'pair' ? 0.62 * turn : 0)
    const retreat = kind === 'interrupt' ? turn : 0
    a.pose(
      t,
      -radius * cos(orbit) + (kind === 'pair' ? 1.57 * turn : court ? 0 : 0.37 * turn) - retreat,
      -rise,
      heading - 0.13 - PI * retreat,
      0,
      0,
      1.42 * sin(orbit)
    )
    b.pose(
      t + 0.42,
      radius * cos(orbit) + (part ? 1.42 : court ? 0 : -0.64) * turn,
      rise + 0.28 + retreat * 0.57,
      PI + heading + 0.13 + (court ? 0 : PI * turn),
      0,
      0,
      -1.42 * sin(orbit) - 0.37
    )
    if (c) c.pose(t, -0.19, 3.14 - 2.36 * turn, -0.67, -0.52, 0, -0.92)
    for (const actor of [a, b]) {
      actor.u.activity.value.w = signal
      if (actor.profile.life.court === 'glow') actor.u.shine.value += 1.19 * signal
    }
  }
}

function care(shot, { species: id, behavior: kind }) {
  const molt = kind === 'molt'
  const a = shot.actor(id, molt ? 3.44 : 5.14)
  const shell = molt && new Exuviae(shot.scene, shot.water).shell(a.mesh.geometry)
  const bed = { height: () => -1.41 }
  const shed = {
    time: 2.46,
    p: vec(),
    jet: vec(1, 0, 0),
    drift: vec(-0.16, 0, 0.08),
    husk: { yaw: -0.13, pitch: 0, bank: a.roll, length: a.length, low: a.profile.low },
  }
  return (t) => {
    const emerge = step(t, 2.46, 4.68)
    const rub = kind === 'rub'
    const clean = rub || kind === 'groom'
    const rest = kind === 'sleep' || kind === 'rest'
    const wake = kind === 'wake'
    const still = rest ? step(t, 0.4, 2.28) : wake ? 1 - step(t, 1.97, 2.95) : 0
    const preen = clean ? sin((PI * t) / duration) * sin(t * (rub ? 2.13 : 4.32)) : 0
    const x = molt
      ? -0.46 + 1.95 * emerge
      : wake
        ? -0.92 + 1.96 * emerge
        : -0.58 + 0.85 * step(t, 0, rest ? 2.26 : 5.88)
    const time = rest ? Math.min(t, 1.6) + 0.12 * t : wake ? 0.12 * t + Math.max(0, t - 2.1) : t
    a.pose(
      time,
      x,
      -0.32 * still - (rub ? 0.52 * sin((PI * t) / duration) : 0),
      -0.13 + 0.35 * preen,
      -0.09 * still,
      preen * (rub ? 0.81 : 0.36)
    )
    const strain = molt || kind === 'egest' ? pulse(t, 0.83, 1.95, 2.52, 3.42) * (0.7 + 0.29 * sin(t * 9)) : 0
    a.u.activity.value.set(strain, still, preen, 0)
    a.u.drive.value *= 1 - still
    if (molt) {
      shed.p.copy(a.mesh.position)
      shed.p.x -= 1.95 * emerge
      shell.material.uniforms.fade.value = shellPose(shed, t, bed, shell)
      shell.visible = shell.material.uniforms.fade.value > 0
    }
    if (kind === 'egest' && t > 2.46) {
      const p = a.world(vec(...(a.profile.life.vent ?? [-0.35, -0.1, 0])))
      const age = t - 2.46
      for (let i = 0; i < 8; i++)
        shot.dots.put(
          p.x - 0.29 * age + 0.04 * sin(i),
          p.y - 0.49 * age + 0.04 * cos(i),
          p.z + 0.26,
          0.67,
          0.39,
          0.15,
          0.12
        )
    }
  }
}

function defense(shot, { species: id, behavior: kind, origin, target }) {
  const fleeing = ['evade', 'escape', 'jump', 'startle', 'ink'].includes(kind)
  const a = shot.actor(id, fleeing ? 3.33 : 4.93)
  const predator =
    ['escape', 'evade', 'ink'].includes(kind) && Object.hasOwn(species, target) && shot.actor(target, 4.12)
  const ink = kind === 'ink' && new InkMesh(shot.water, 1)
  if (ink) shot.scene.add(ink.mesh)
  const wave = { p: vec(fleeing ? -2.9 : 2.72, 0, 0), time: 0.34 }
  // Tilt the horizontal pulse into the side camera's field of view.
  // Shrink fading points before they become opaque specks on clear water.
  const ripple = {
    put(x, y, z, r, g, b, size) {
      if (g > 0.09) shot.dots.put(x, y + 0.58 * z, 0.81 * z, r, g, b, size * Math.sqrt(g * (1 - g)) * 2)
    },
  }
  const cloud = {
    type: 'ink',
    time: 1.62,
    p: vec(-0.56, -0.13, 0.5),
    jet: vec(-1, 0, 0),
    drift: vec(-0.17, 0.04, 0),
  }
  const blue = id === 'vampire'
  const spray = {
    time: 1.62,
    origin: blue ? 'mucus' : origin,
    drift: vec(-0.23, 0.05, 0),
    spray: Array.from({ length: 14 }, (_, i) => ({
      p: vec(blue ? 1.36 : 0.19 * i - 1.66, 0.52 * sin(i * 3.4), 0.2),
      v: vec(blue ? 1.76 : -0.64, 2.21 * sin(i * 3.4), 1.51 * cos(i)),
    })),
  }
  return (t) => {
    const jump = kind === 'jump'
    const burst = step(t, 1.61, jump ? 2.32 : 3.27)
    const flee = fleeing ? burst : 0
    const reaction = pulse(t, 1.46, 2.05, 3.76, 5.21)
    const x = fleeing ? -0.69 + 2.47 * flee : -0.12
    const tilt = fleeing ? 0.38 * sin(PI * burst) : 0
    a.pose(t + 1.4 * flee, x, 0.66 * flee, -0.2 - tilt, tilt)
    if (predator)
      predator.pose(
        t,
        -5.61 + 2.36 * step(t, 0, 1.86) - (kind === 'evade' ? 0 : 1.64 * burst),
        -0.11,
        -0.17,
        0,
        0,
        -1
      )
    const u = a.u
    if (fleeing) {
      u.drive.value = 0.17 + 0.82 * sin(PI * burst)
      u.curve.value = 2.41 * tilt
      if (jump) u.stroke.value.w = t >= 1.61 && t < 2.58 ? flexion((t - 1.61) % 0.481, true) : 0
    }
    if (ink) ink.update({ effects: [cloud] }, 1.62 + (t - 1.62) * 0.66)
    if (['startle', 'jump', 'display', 'retract'].includes(kind)) drawPulse(wave, t * 0.51, ripple)
    if (kind === 'display') {
      u.bite.value = (id === 'angler' ? -0.46 : 1) * reaction
      u.extension.value = origin === 'extend' ? reaction : 0
      u.inflation.value = pulse(t, 1.62, 2.61, 3.91, 5.67)
    }
    if (kind === 'retract') u.bite.value = pulse(t, 1.44, 1.91, 3.48, 5.82)
    if (kind === 'flash' || kind === 'spray') {
      u.alarm.value = pulse(t, 1.39, 1.73, 2.68, 4.23)
      u.shine.value += 1.31 * u.alarm.value
      u.lampMix.value = 0.37
      if (blue) drawTips(a, t, shot.dots)
      if (kind === 'spray') drawGlow(spray, 1.62 + (t - 1.62) * 0.63, shot.dots)
    }
  }
}
