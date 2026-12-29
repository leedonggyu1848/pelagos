// Run the packaged offline build in real Chrome. One page stays open across
// every zone, replays and camera changes, so leaks and WebGL errors surface.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { scenes } from '../src/data.js'
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const seconds = Math.max(10, Number(process.argv[2] || 60))
const offshore = process.env.OFFSHORE === '1'
const dir = process.argv[3]
if (dir) await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--enable-precise-memory-info',
  ],
})
const p = await browser.newPage({ viewport: { width: 1120, height: 700 }, offline: true })
p.setDefaultTimeout(8500)
const errors = []
const warn = (v) => {
  errors.push(v)
  console.error(v.slice(0, 250))
}
p.on('console', (msg) => {
  if (msg.type() === 'error' || /WebGL.*(INVALID|lost|feedback)/i.test(msg.text())) warn(msg.text())
})
p.on('pageerror', (e) => warn(e.message))
p.on('requestfailed', (f) => warn(f.url().slice(0, 100)))
p.on('crash', () => warn('renderer crashed'))
const click = (id) => p.locator('#' + id).click()
const read = (id) => p.locator('#' + id).textContent()
const start = Date.now()
const metrics = await p.context().newCDPSession(p)
const round = (n) => Number(n.toFixed(2))
await metrics.send('Performance.enable')
async function frame(name) {
  const raw = await p.locator('#world').evaluate((el) => el.toDataURL('image/png').split(',')[1])
  const buf = Buffer.from(raw, 'base64')
  const raster = sharp(buf)
  const s = await raster.stats()
  const detail = Math.max(...s.channels.slice(0, 3).map((c) => c.stdev))
  if (detail < 3) warn('No color variance in ' + name + ', deviation ' + detail)
  if (dir)
    await raster
      .resize(840)
      .webp()
      .toFile(dir + '/' + name + '.webp')
  return round(detail)
}
const ctxState = () =>
  p.evaluate(() => {
    const gl = document.querySelector('#world').getContext('webgl2')
    const state = {
      frames: window.frameCount,
      intervals: window.intervals,
      clock: document.querySelector('#clockFace').textContent,
      lost: gl.isContextLost(),
      error: gl.getError(),
      active: document.getElementById('trackName').textContent,
    }
    window.frameCount = 0
    window.intervals = []
    return state
  })
try {
  await p.goto(pathToFileURL('Pelagos.html').href)
  await p.locator('#loading').waitFor({ state: 'detached' })
  await p.evaluate(() => {
    window.frameCount = 0
    window.intervals = []
    let last
    requestAnimationFrame(function next(t) {
      if (last !== undefined) window.intervals.push(t - last)
      last = t
      window.frameCount++
      requestAnimationFrame(next)
    })
  })
  if (process.env.STRESS === '1') {
    await click('settings')
    const slider = p.locator('#population')
    const maximum = await slider.getAttribute('max')
    await slider.fill(maximum)
    await click('applyPopulation')
    assert.equal(await slider.inputValue(), maximum)
    await click('close')
  }
  await click('speed')
  await click('speed')
  assert.equal(await read('speed'), '4×')
  let total = 0
  const report = []
  for (const zone of scenes) {
    const id = zone.index
    if ((await p.locator('#modern').getAttribute('aria-pressed')) !== String(zone.deep))
      await click(zone.deep ? 'modern' : 'ancient')
    await p.locator('[data-zone="' + zone.slug + '"]').click()
    assert.equal(await read('name'), zone.name)
    await click('observe')
    await click('autoWatch')
    const begin = Date.now()
    const names = new Set()
    let fps = 0
    let outside
    const following = []
    const frames = [],
      intervals = []
    const waitTo = async (fraction) =>
      p.waitForTimeout(Math.max(0, begin + seconds * 1000 * fraction - Date.now()))
    await ctxState()
    for (let i = 1; i <= 8; i++) {
      await waitTo(i / 8)
      const state = await ctxState()
      if (state.lost || state.error) warn('WebGL ' + state.error + ' in ' + id)
      names.add(state.active)
      intervals.push(...state.intervals)
      if (offshore && (i === 3 || i === 4)) following.push(...state.intervals)
      fps += state.frames
      frames.push(await frame('zone-' + id + '-' + i))
      if (offshore && i === 2) {
        // At 4× a one-minute run follows the outbound group from the
        // 60th to the 120th simulated second, including its offshore stop.
        await click('survey')
        outside = parseInt(await read('mapOutside'), 10)
        assert(Number.isFinite(outside))
        await click('mapMigrate')
      } else if (i === 4) {
        await click('untrack')
        await click('feed')
      } else if (i === 6) {
        await click('observe')
        await p.locator('[data-filter="hunter"]').click()
        const list = p.locator('.logEntry')
        if (await list.count()) {
          await list.first().click()
          await p.locator('#replaySeek').fill('610')
          await p.waitForTimeout(330)
          await frame('zone-' + id + '-replay')
          await click('paths')
          await click('paths')
          await click('backToLive')
        }
        await click('autoWatch')
      }
    }
    const elapsed = (Date.now() - begin) / 1000
    await click('observe')
    await p.waitForTimeout(220)
    const [m, s] = (await read('ecoTime')).split(':').map(Number)
    const sim = m * 60 + s
    total += sim
    const living = +(await read('living'))
    const captures = +(await read('captures')),
      escapes = +(await read('escapes'))
    if (living < 10 || sim < seconds * 2.5) warn('Low progress at ' + zone.name)
    if (seconds >= 90 && captures + escapes <= 0) warn('No hunt outcomes at ' + zone.name)
    await click('close')
    await click('home')
    await metrics.send('HeapProfiler.collectGarbage')
    const memory = (await metrics.send('Performance.getMetrics')).metrics
    const mb = round(memory.find((v) => v.name === 'JSHeapUsedSize').value / 1048576)
    intervals.sort((a, b) => a - b)
    const item = {
      scene: zone.name,
      seconds: round(elapsed),
      simulationSeconds: sim,
      captures,
      escapes,
      living,
      fps: round(fps / elapsed),
      frameP95: round(intervals[Math.floor(intervals.length * 0.95)]),
      outside,
      followingFps: offshore
        ? round((1000 * following.length) / following.reduce((a, b) => a + b, 0))
        : undefined,
      tracked: names.size,
      minimumContrast: Math.min(...frames),
      heapMiB: mb,
    }
    report.push(item)
    console.log(new Date().toISOString(), JSON.stringify(item))
  }
  console.log(
    'Endurance',
    JSON.stringify({
      seconds: round((Date.now() - start) / 1000),
      simulationSeconds: total,
      errors: errors.length,
      zones: report.length,
    })
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
