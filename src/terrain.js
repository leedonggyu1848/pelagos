import { bedGrid } from './seafloor/geology.js'
import { BedSurface } from './seafloor/support.js'
import { outerReefs } from './seafloor/outer.js'
import { shadeGround } from './seafloor/horizon.js'
import { trench } from './seafloor/trench.js'
import { whaleFall, boneSurface } from './seafloor/whale.js'
import { basalt } from './seafloor/black-smokers.js'
import { ramp } from './seafloor/ramp.js'
import { floor } from './seafloor/profiles.js'
import { gorge } from './seafloor/gorge.js'
import { meadow } from './seafloor/meadow.js'
import { lagoon } from './seafloor/lagoon.js'
import * as T from 'three'
import { builder, randomSource, PI, tau, cos, sin } from './geometry.js'
import { livingMaterial } from './shaders.js'

function bedMesh(geometry, material, habitat) {
  habitat.sediment.surface = new BedSurface(geometry, habitat.zone.bed)
  shadeGround(material, habitat)
  return new T.Mesh(geometry, material)
}

export function seabed(ocean, zone, habitat) {
  const rng = randomSource(321 + zone)
  const b = builder()
  const custom = { hadal: trench, lagoon, gorge, meadow, ramp, vents: basalt, plain: whaleFall }[
    habitat.zone.bed
  ]
  if (custom) {
    custom({ b, rng, habitat })
    outerReefs(b, habitat)
    const material = livingMaterial(ocean, 0, 0, true)
    material.defines.SEDIMENT = 1
    if (habitat.zone.bed === 'lagoon') material.defines.LAGOON = 1
    if (habitat.zone.bed === 'meadow') material.defines.MEADOW = 1
    if (habitat.zone.bed === 'plain') material.defines.FALL = 1
    if (custom === trench) material.defines.TRENCH = 1
    if (habitat.zone.bed === 'vents') material.defines.BASALT = 1
    if (habitat.zone.bed === 'ramp') material.defines.RAMP = 1
    const geometry = b.geometry()
    if (custom === whaleFall) {
      habitat.boneSites = new Map()
      for (const site of habitat.zone.layout) {
        if (site.id !== 'osedax') continue
        const y = boneSurface(geometry, site.x, site.z)
        if (!Number.isFinite(y)) throw new Error('Missing bone below Osedax at ' + site.x)
        habitat.boneSites.set(site.x + ',' + site.z, y)
      }
    }
    return bedMesh(geometry, material, habitat)
  }
  const { grid, tube, rig, mix, tint, geometry } = b
  const deep = habitat.zone.deep
  const dark = deep ? '#10233d' : '#102e33',
    stone = deep ? '#435568' : '#536459',
    sand = deep ? '#6c7477' : '#baa371'
  bedGrid(
    { b, habitat, rng },
    94,
    ([x, , z], sample) =>
      mix(stone, sand, 0.47 + 0.28 * cos((2 * (x + 14) + (z + 14) * 24) / 28) + sample() * 0.2),
    true
  )
  function rock(x, y, z, r, h) {
    habitat?.addRock(x, y, z, r, h)
    const phi = rng() * 8
    b.rock(
      10,
      15,
      (u, v) => {
        const a = v * tau,
          b = u * PI
        const w = r * (1 + 0.14 * sin(a * 5 + phi + b) + 0.14 * rng()) * sin(b)
        return [x + w * cos(a), y + h * (cos(b) + 0.12 * rng()), z + w * sin(a)]
      },
      (u) => tint(mix(stone, dark, Math.min(1, u * 1.66)), 0.6 + rng() * 0.54),
      0,
      true
    )
  }
  function sponge(x, y, z, h, r) {
    const c = mix('#963016', '#efa23f', rng() * 0.68)
    const dx = (rng() - 0.5) * h * 0.72
    habitat?.screening.push({ x: x + dx * 0.65, y: y + 0.65 * h, z, radius: r + 0.28 * h })
    const profile = [
      [0, 0.5],
      [0.37, 0.75],
      [0.89, 1],
      [1, 1.1],
      [1.01, 0.91],
      [0.92, 0.83],
      [0.49, 0.56],
      [0.4, 0],
    ]
    grid(
      profile.length - 1,
      18,
      (_, v, i) => {
        const [u, k] = profile[i],
          a = tau * v
        const size = r * k * (1 + 0.049 * cos(a * 7))
        return [
          x + dx * u + size * cos(a),
          y + h * u + r * (0.12 * sin(a * 3) + 0.094 * cos(a * 2)),
          z + size * sin(a),
        ]
      },
      (u, v) => tint(u > 0.6 ? '#401a0c' : u > 0.39 ? '#ffcb7a' : c, 0.84 + rng() * 0.28),
      3,
      true
    )
  }
  function frond(x, y, z, h, paint) {
    const wave = x + z
    const dx = h * (rng() - 0.5) * 0.93
    habitat?.screening.push({ x: x + dx * 0.59, y: y + 0.59 * h, z, radius: 0.39 * h })
    const stem = (t) => [x + dx * t + 0.11 * sin(5 * t), y + t * h, z + 0.13 * t * t]
    rig((a, b) => [0.075 * (b - y), 0, 0.059 * (b - y), wave + 0.39 * b])
    tube(
      Array.from({ length: 14 }, (_, i) => stem(i / 13)),
      (u) => 0.017 * (1.12 - u),
      paint,
      4,
      5
    )
    for (let j = 1; j < 20; j++) {
      const t = j / 20
      const [a, b, c] = stem(t),
        l = h * 0.146 * sin(t * PI) ** 0.71
      for (const s of [-1, 1]) {
        const side = s * l
        tube(
          [
            [a, b, c],
            [a + side * 0.74, b + 0.08 * h, c + 0.05],
            [a + side, b + 0.14 * h, c + 0.1],
          ],
          [0.009, 0.012, 0.001],
          paint,
          4,
          4
        )
      }
    }
    rig(null)
  }
  for (let i = 0; i < 290; i++) {
    const x = 22 * rng() - 11,
      z = 18 * rng() - 9
    const r = (0.045 + 0.67 * rng() ** 3) * (Math.abs(x) < 3 ? 0.38 : 1)
    rock(x, floor(x, z), z, r, r * (0.31 + rng() * 0.42))
  }
  for (let i = 0; i < 38; i++) {
    const a = (tau * i) / 38,
      r = 4 + rng() * 4,
      x = cos(a) * r,
      z = sin(a) * r
    const y = floor(x, z) - 0.12
    const h = (0.42 + rng() * 0.85) * (Math.abs(x) < 3.4 ? 0.27 : 1)
    rock(x, y, z, h * 1.61, h)
    if (Math.abs(x) < 3.4) continue
    if (!deep && i % 2 === 0)
      for (let j = 0; j < 6; j++)
        sponge(x + 0.68 * rng(), y + h * 0.79, z + rng() * 0.38, 0.29 + rng() * 0.74, 0.079 + rng() * 0.12)
    for (let j = 0; j < (deep ? 1 : 3); j++)
      frond(
        x + rng() * 0.45,
        y + h * 0.87,
        z + rng() * 0.5,
        (0.48 + rng() * 0.94) * (deep ? 0.62 : 1),
        deep ? '#b49090' : j === 1 ? '#dfad54' : '#737739'
      )
  }
  const material = livingMaterial(ocean, 0, 0, true)
  outerReefs(b, habitat, (x, y, z) => {
    for (let i = 0; i < 4; i++)
      sponge(x + rng() * 0.48, y, z + rng() * 0.4, 0.35 + 0.58 * rng(), 0.079 + 0.088 * rng())
    frond(x - 0.27, y, z, 0.62 + rng(), rng() > 0.5 ? '#dfad54' : '#737739')
  })
  material.defines.SHELF = 1
  return bedMesh(geometry(), material, habitat)
}
