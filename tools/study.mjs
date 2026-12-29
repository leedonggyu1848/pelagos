// Offline inspection of the same WebGL meshes the interactive guide uses.
// Optionally save the rendered views for visual comparison and regression work.
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { species } from '../src/data.js'
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const output = process.argv[2] || process.env.STUDY_DIR
if (output) await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const local = process.env.URL || pathToFileURL('Pelagos.html').href
const open = async (width, height, touch = false) => {
  const p = await browser.newPage({
    viewport: { width, height },
    offline: local.startsWith('file:'),
    hasTouch: touch,
  })
  p.on('console', (msg) => {
    if (msg.type() === 'error' || /INVALID_OPERATION|WebGL.*lost/.test(msg.text()))
      errors.push(msg.text().slice(0, 1600))
  })
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('requestfailed', (r) => errors.push(r.url().slice(0, 150) + ' ' + r.failure()?.errorText))
  await p.goto(local)
  await p.locator('#loading').waitFor({ state: 'detached' })
  p.setDefaultTimeout(5500)
  return p
}
function clip(p) {
  return p
    .locator('#stage')
    .evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      const src = document.getElementById('world'),
        ctx = document.createElement('canvas').getContext('2d')
      const f = src.width / innerWidth
      ctx.canvas.width = Math.round(f * width)
      ctx.canvas.height = Math.round(f * height)
      ctx.drawImage(src, x * f, y * f, width * f, height * f, 0, 0, ctx.canvas.width, ctx.canvas.height)
      return ctx.canvas.toDataURL().split(',')[1]
    })
    .then((s) => Buffer.from(s, 'base64'))
}
async function inspect(p, key) {
  const buf = await clip(p)
  const { channels } = await sharp(buf).stats()
  assert(Math.max(...channels.map((c) => c.stdev)) > 6, 'empty model ' + key)
  if (output)
    await sharp(buf)
      .resize(1060, 608, { fit: 'contain', background: '#041925' })
      .png()
      .toFile(output + '/' + key + '.png')
  return buf
}
try {
  const p = await open(1280, 800)
  const click = (k) => p.locator('#' + k).click()
  const press = (k) => p.keyboard.press(k)
  const closeSharedStudy = async () => {
    await press('Escape')
    // Playwright's cached page URL can lag a synchronous replaceState.
    // Check the dialog and the fragment in the same browser task.
    const state = await p.evaluate(() => [document.getElementById('study').open, location.hash])
    assert.deepEqual(state, [false, '#zone=cambrian'])
  }
  const wait = (ms) => p.waitForTimeout(ms)
  const text = (k) => p.locator('#' + k).textContent()
  // Enter the gallery while a slow dive is using a smaller drawing buffer.
  const reduced = await p.locator('#world').evaluate(async (canvas) => {
    const frame = window.requestAnimationFrame
    window.requestAnimationFrame = (next) => setTimeout(() => frame(next), 45)
    try {
      for (let i = 0; i < 30 && canvas.width === innerWidth; i++) await new Promise(requestAnimationFrame)
      return canvas.width < innerWidth
    } finally {
      window.requestAnimationFrame = frame
    }
  })
  assert(reduced, 'Slow playback did not lower the drawing resolution')
  await press('v')
  assert(await p.locator('#study').isVisible())
  const size = await p.locator('#world').evaluate((canvas) => [canvas.width, canvas.height])
  assert.deepEqual(size, [1280, 800], 'Specimen inherited the temporary dive resolution')
  await p.evaluate(() => document.fonts.ready.then(() => true))
  const saving = p.waitForEvent('download')
  await click('studySave')
  const dl = await saving
  assert(dl.suggestedFilename().includes(species.anomalocaris.name))
  const { width, height } = await sharp(await dl.path()).metadata()
  const stage = await p.locator('#stage').boundingBox()
  assert.deepEqual([width, height], [Math.round(stage.width), Math.round(stage.height)])
  await press('Escape')
  await click('play')
  const before = await text('clockFace')
  await press('v')
  assert(await p.locator('#study').isVisible())
  await click('studyMotion')
  await click('compare')
  assert.equal(await p.locator('#compare').getAttribute('aria-pressed'), 'true')
  await click('compare')
  await p.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
  )
  const initial = await inspect(p, 'guide')
  await wait(90)
  assert(initial.equals(await clip(p)), 'Paused specimen moved')
  await press('l')
  await wait(810)
  const dimmed = await clip(p)
  assert(
    (await sharp(dimmed).stats()).channels[1].mean < (await sharp(initial).stats()).channels[1].mean * 0.82
  )
  await click('studyLight')
  await wait(810)
  assert(initial.equals(await clip(p)), 'The neutral lighting did not return')
  await p.mouse.move(440, 400)
  await p.mouse.down()
  await p.mouse.move(643, 335, { steps: 6 })
  await p.mouse.up()
  await wait(340)
  assert(!initial.equals(await clip(p)), 'The specimen did not rotate')
  await click('studyFit')
  await wait(950)
  const ids = Object.keys(species)
  for (const id of ids) {
    assert.equal(await text('studyName'), species[id].name)
    await wait(65)
    await inspect(p, id)
    if (output && process.env.CLOSE) {
      await click('detailZoom')
      await wait(876)
      await inspect(p, id + '-close')
    }
    await press('ArrowRight')
  }
  assert.equal(await text('studyName'), species.anomalocaris.name)
  for (const angle of ['side', 'head', 'above', 'under', 'detail']) {
    await p.locator('[data-angle=' + angle + ']').click()
    await wait(800)
    await inspect(p, 'view-' + angle)
  }
  await press('Escape')
  assert(!(await p.locator('#study').isVisible()))
  assert.equal(before, await text('clockFace'))
  assert.equal(await p.locator('#play').getAttribute('aria-label'), '재생')
  await click('book')
  await p.locator('[data-species=trilobite]').click()
  await click('openStudy')
  await click('studyOrbit')
  const turned = await clip(p)
  await wait(240)
  assert(!turned.equals(await clip(p)))
  await click('studyClose')
  assert(await p.locator('#follow').isVisible())
  await click('follow')
  console.log(
    'Orbit, all angles and ' +
      ids.length +
      ' model frames, comparison, closeup, download and preserved paused state passed'
  )
  await p.evaluate(() => {
    location.hash = 'compare=angler'
  })
  await p.locator('#study.split[open]').waitFor()
  assert.equal(await text('studyName'), species.angler.name)
  await click('studyLight')
  await wait(840)
  const night = await inspect(p, 'angler-dim')
  assert((await sharp(night).stats()).channels[2].max > 239, 'Lost the angler lure')
  await closeSharedStudy()
  for (const s of Object.values(species).filter((s) => s.section)) {
    await p.evaluate((id) => {
      location.hash = 'section=' + id
    }, s.id)
    const cut = p.locator('#sectionView')
    await cut.waitFor()
    assert.equal(await cut.getAttribute('aria-pressed'), 'true')
    if (await p.locator('#study.split').count()) await click('compare')
    await wait(1270)
    const exposed = await inspect(p, s.id + '-section')
    await press('x')
    await wait(165)
    assert.equal(await cut.getAttribute('aria-pressed'), 'false')
    const skin = await clip(p)
    const read = (buf) => sharp(buf).removeAlpha().raw().toBuffer()
    const [a, b] = await Promise.all([read(exposed), read(skin)])
    let changed = 0
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 24) changed++
    assert(changed > a.length * 0.008, s.id + ' cutaway did not change the paused canvas')
    await click('sectionView')
    await press('ArrowRight')
    assert.equal(await cut.getAttribute('aria-pressed'), 'false')
    await closeSharedStudy()
  }
  await p.close()
  const mobile = await open(390, 844, true)
  await mobile.locator('#book').tap()
  await mobile.locator('#all').tap()
  await mobile.locator('[data-species=dumbo]').tap()
  await mobile.locator('#openStudy').tap()
  await mobile.locator('#compare').tap()
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [640, 360],
    [768, 1024],
  ]) {
    await mobile.setViewportSize({ width, height })
    await mobile.waitForTimeout(200)
    const layout = await mobile.evaluate(() => {
      const r = (el) => el.getBoundingClientRect()
      const a = r(document.querySelector('.reference')),
        b = r(document.getElementById('stage'))
      const offscreen = [...document.querySelectorAll('#study button')].filter((x) => {
        const box = r(x)
        return (
          box.left < -0.5 || box.right > innerWidth + 0.5 || box.top < -0.5 || box.bottom > innerHeight + 0.5
        )
      })
      return {
        clear: a.bottom <= b.top + 1 || a.right <= b.left + 1,
        offscreen: offscreen.map((x) => x.id || x.dataset.angle),
      }
    })
    assert.deepEqual(layout, { clear: true, offscreen: [] }, width + 'px')
    await inspect(mobile, 'dumbo-' + width)
  }
  await mobile.locator('#studyClose').tap()
  assert.deepEqual(errors, [])
  console.log('Mobile comparison passed across 5 viewports with no network or browser errors')
} finally {
  await browser.close()
}
