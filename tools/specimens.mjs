// Compare live, lit meshes with the guide illustrations from a consistent angle.
// Run against npm run dev with "node tools/specimens.mjs /tmp/specimens".
// Set DETAILS=1 to compare full, medium and distant index buffers side by side.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'
import { species } from '../src/data.js'
const details = process.env.DETAILS === '1'
const output = process.argv[2] || '/tmp/specimens'
const ids = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(species)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 1060, height: 608 } })
  p.on('console', (msg) => {
    if (msg.type() === 'error' || msg.text().includes('INVALID_OPERATION'))
      errors.push(msg.text().slice(0, 2200))
  })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/studio.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<canvas id="world"></canvas>' })
  )
  await p.goto('http://127.0.0.1:5173/studio.html')
  await p.evaluate(async () => {
    const { Ocean } = await import('/src/engine.js')
    const T = await import('/node_modules/three/build/three.module.js')
    const { scenes } = await import('/src/data.js')
    const { studioCenter, studioDistance } = await import('/src/models/framing.js')
    const { presets } = await import('/src/models/gallery.js')
    const { pose } = await import('/src/ecology/visuals.js')
    const sim = new Ocean(document.querySelector('canvas'))
    sim.renderer.setSize(1060, 608)
    await sim.loaded
    const cam = sim.camera
    cam.aspect = 1060 / 608
    cam.fov = 18
    cam.updateProjectionMatrix()
    const { reduced } = await import('/src/models/distance.js')
    window.draw = async (id, angle, phase, level = 0) => {
      const index = scenes.findIndex((z) => z.list.includes(id))
      if (sim.zone.index !== index) sim.setZone(index)
      await sim.loaded
      const a = sim.animals.find((a) => a.id === id)
      const model = a.mesh
      const full = model.userData.full
      model.geometry = level ? reduced(full, level === 2) : full
      model.material.uniforms.studio.value = 1
      sim.scene.children.forEach((obj) => (obj.visible = obj === model))
      sim.scene.background = new T.Color(0x0b2431)
      a.p.set(0, 0, 0)
      a.previous.p.copy(a.p)
      a.length = 2.85
      const box = model.geometry.boundingBox
      a.scale = a.length / (a.anchored ? 4 : box.max.x - box.min.x)
      a.yaw = a.previous.yaw = a.pitch = a.previous.pitch = a.bank = a.previous.bank = 0
      a.heartbeat = a.previous.phase = phase - a.beatOffset
      a.lure = 0.73
      a.vel.set(0.27, 0, 0)
      sim.ocean.time.value = 1.5
      pose(a, 1, 1.5)
      const endOn = angle === 'head'
      const top = angle === 'top'
      const bottom = angle === 'belly'
      const side = angle === 'side'
      const reverse = angle === 'rear'
      const [azimuth, elevation] = presets[id] || [0.189, 0.104]
      const pitch = top ? 1.45 : bottom ? -1.15 : side ? 0 : endOn ? 0.04 : elevation
      const yaw = reverse ? 2.55 : side || top || bottom ? 0 : endOn ? 1.42 : azimuth
      const target = studioCenter(full, id).multiplyScalar(a.scale).applyQuaternion(model.quaternion)
      const dir = new T.Vector3(
        Math.cos(pitch) * Math.sin(yaw),
        Math.sin(pitch),
        Math.cos(pitch) * Math.cos(yaw)
      )
      const d = studioDistance(model, dir, cam, id) * a.scale * 1.117 + 0.107
      cam.position.copy(dir).multiplyScalar(d).add(target)
      cam.lookAt(target)
      sim.marineLight.update([a], 1.5)
      sim.marineLight.cast(sim.renderer, sim.scene)
      sim.renderer.render(sim.scene, cam)
      return sim.canvas.toDataURL('image/png').split(',')[1]
    }
  })
  const angle = process.env.ANGLE || 'profile',
    phase = Number(process.env.PHASE || 1.1)
  const layout = []
  for (const [i, id] of ids.entries()) {
    const render = async (level) =>
      Buffer.from(await p.evaluate((args) => window.draw(...args), [id, angle, phase, level]), 'base64')
    const src = await render(0)
    if (details) {
      for (let level = 0; level < 3; level++) {
        const frame = level ? await render(level) : src
        layout.push({
          input: await sharp(frame)
            .resize(340, 196, { fit: 'contain', background: '#0b2431' })
            .png()
            .toBuffer(),
          left: 3 + level * 344,
          top: i * 200 + 2,
        })
      }
      if (errors.length) throw new Error(errors.join('\n'))
      continue
    }
    await sharp(src)
      .png()
      .toFile(output + '/' + id + '.png')
    if (errors.length) throw new Error(errors.join('\n'))
    const dims = { fit: 'contain', background: '#0b2431' }
    layout.push({
      input: await sharp('public/art/' + id + '.webp')
        .resize(500, 230, dims)
        .flatten({ background: '#0b2431' })
        .png()
        .toBuffer(),
      left: 8,
      top: i * 265 + 17,
    })
    layout.push({
      input: await sharp(src).resize(500, 255, { fit: 'cover' }).png().toBuffer(),
      left: 526,
      top: i * 265 + 5,
    })
  }
  await sharp({
    create: { width: 1034, height: (details ? 200 : 265) * ids.length, channels: 3, background: '#0b2431' },
  })
    .composite(layout)
    .png()
    .toFile(output + '/compare.png')
  console.log('Rendered ' + ids.length + ' models in ' + output)
} finally {
  await browser.close()
}
