// Run against a production folder. No debug hooks or counters in the application.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { resolve } from 'node:path'
import { preview } from 'vite'

const directory = resolve(process.argv[2] || 'dist')
const width = Number(process.env.WIDTH || 1120)
const height = Number(process.env.HEIGHT || 700)
const dpr = Number(process.env.DPR || 1)
const seconds = Number(process.env.SECONDS_PER_ZONE || 4)
const site = await preview({
  configFile: false,
  build: { outDir: directory },
  base: '/pelagos/',
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
})
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url())
})
const measure = () =>
  page.evaluate(async (seconds) => {
    const deltas = []
    let previous
    const tick = (t) => {
      if (previous !== undefined) deltas.push(t - previous)
      previous = t
    }
    await new Promise((done) => {
      const start = performance.now()
      window.draws = window.triangles = 0
      requestAnimationFrame(function frame(t) {
        tick(t)
        if (t - start < seconds * 1000) requestAnimationFrame(frame)
        else done()
      })
    })
    deltas.sort((a, b) => a - b)
    const frames = deltas.length
    const elapsed = deltas.reduce((a, b) => a + b, 0)
    return {
      scene: document.getElementById('name').textContent,
      fps: +((1000 * frames) / elapsed).toFixed(1),
      frameP95: +deltas[Math.floor(frames * 0.95)].toFixed(1),
      draws: +(window.draws / (frames + 1)).toFixed(1),
      triangles: Math.round(window.triangles / (frames + 1)),
      geometryBytes: window.geometryBytes,
      buffer: [document.getElementById('world').width, document.getElementById('world').height],
    }
  }, seconds)
try {
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    // Count live vertex and index buffer allocations. Textures, framebuffers
    // and browser overhead are separate. Keep no strong reference to buffers.
    const sizes = new WeakMap()
    const allocate = gl.bufferData
    const dispose = gl.deleteBuffer
    window.geometryBytes = 0
    gl.bufferData = function (target, source, usage, offset = 0, count = 0) {
      const result = allocate.apply(this, arguments)
      if (target !== this.ARRAY_BUFFER && target !== this.ELEMENT_ARRAY_BUFFER) return result
      const current = this.getParameter(
        target === this.ARRAY_BUFFER ? this.ARRAY_BUFFER_BINDING : this.ELEMENT_ARRAY_BUFFER_BINDING
      )
      if (!current) return result
      const bytes =
        typeof source === 'number'
          ? source
          : count
            ? count * source.BYTES_PER_ELEMENT
            : source.byteLength - offset * (source.BYTES_PER_ELEMENT || 1)
      window.geometryBytes += bytes - (sizes.get(current) || 0)
      sizes.set(current, bytes)
      return result
    }
    gl.deleteBuffer = function (buffer) {
      window.geometryBytes -= sizes.get(buffer) || 0
      sizes.delete(buffer)
      return dispose.apply(this, arguments)
    }
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const call = gl[name]
      gl[name] = function (...args) {
        window.draws++
        if (args[0] === this.TRIANGLES) {
          const n = args[name.includes('Elements') ? 1 : 2]
          window.triangles += (n / 3) * (name.endsWith('Instanced') ? args.at(-1) : 1)
        }
        return call.apply(this, args)
      }
    }
  })
  await page.goto('http://127.0.0.1:' + site.httpServer.address().port + '/pelagos/')
  await page.locator('#loading').waitFor({ state: 'detached' })
  const initial = await page.evaluate(() => {
    const records = [
      ...performance.getEntriesByType('navigation'),
      ...performance.getEntriesByType('resource'),
    ]
    const files = new Map(
      records.filter((r) => r.decodedBodySize > 0).map((r) => [r.name, r.decodedBodySize])
    )
    const bytes = (test) =>
      [...files].filter(([url]) => test.test(url)).reduce((sum, [, size]) => sum + size, 0)
    return {
      startupMs: Math.round(performance.now()),
      requests: files.size,
      totalBytes: bytes(/./),
      artworkBytes: bytes(/\.webp$/),
      occlusionBytes: bytes(/\.bin$/),
      fontBytes: bytes(/\.woff2$/),
    }
  })
  console.log(JSON.stringify(initial))
  const stress = process.env.STRESS === '1'
  const fixed = process.env.FIXED === '1'
  const offshore = process.env.OFFSHORE === '1'
  if (stress || fixed) await page.locator('#settings').click()
  if (fixed) {
    const adaptive = page.locator('#adaptive')
    await adaptive.click()
    assert.equal(await adaptive.getAttribute('aria-checked'), 'false')
  }
  if (stress) {
    const slider = page.locator('#population')
    const population = await slider.getAttribute('max')
    await slider.fill(population)
    await page.locator('#applyPopulation').click()
    assert.equal(await slider.inputValue(), population)
    console.log(JSON.stringify({ population: Number(population), speed: 4 }))
  }
  if (stress || fixed) await page.locator('#close').click()
  if (stress) {
    const speed = page.locator('#speed')
    await speed.click()
    await speed.click()
    assert.equal(await speed.textContent(), '4×')
  }
  for (const group of ['ancient', 'modern']) {
    await page.locator('#' + group).click()
    const count = await page.locator('.place').count()
    for (let i = 0; i < count; i++) {
      await page.locator('.place').nth(i).click()
      if (offshore) {
        await page.locator('#survey').click()
        await page.locator('[data-site="0"]').click()
        await page.locator('#mapOuter').click()
      }
      await page.waitForTimeout(offshore ? 2500 : 1000)
      console.log(JSON.stringify(await measure()))
    }
  }
  await page.locator('#play').click()
  await page.waitForTimeout(1600)
  console.log('Paused', JSON.stringify(await measure()))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await site.close()
}
