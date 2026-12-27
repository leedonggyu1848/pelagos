// Test the production build below a project path, as served by GitHub Pages.
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { preview } from 'vite'
import { scenes, species } from '../src/data.js'

const target = process.argv[2]
const base = '/pelagos/'
const server = target ? null : await preview({ base, preview: { host: '127.0.0.1', port: 0 } })
const root = target || 'http://127.0.0.1:' + server.httpServer.address().port + base
const errors = []
const loaded = new Set()
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 800, height: 540 } })
  page.setDefaultTimeout(120_000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /INVALID_OPERATION|WebGL.*lost/.test(msg.text()))
      errors.push(msg.text().slice(0, 500))
  })
  page.on('requestfailed', (request) => errors.push(request.url().slice(0, 150)))
  page.on('response', (response) => {
    const url = response.url()
    if (!url.startsWith('http')) return
    // Opening a second document revalidates shared assets against the
    // preview server. A 304 uses the earlier successful response.
    if ((!response.ok() && response.status() !== 304) || !url.startsWith(root))
      errors.push(response.status() + ' ' + url)
    loaded.add(url.slice(root.length))
  })
  await page.goto(root)
  await page.locator('#loading').waitFor({ state: 'detached' })
  assert.equal(await page.locator('#name').textContent(), scenes[0].name)
  assert(
    loaded.has('visibility/anomalocaris.bin') && loaded.has('art/cambrian.webp'),
    'Missing light or scene data'
  )
  assert(!loaded.has('art/abyss.webp') && !loaded.has('visibility/dumbo.bin'), 'Loaded an unrelated habitat')
  assert(loaded.has('skin/anomalocaris.webp'), 'Missing WebGL grain texture')
  assert(
    [...loaded].some((path) => /^assets\/three-[^/]+\.js$/.test(path)),
    'Missing engine bundle'
  )
  for (const id of scenes[0].list)
    assert(!loaded.has('art/' + id + '.webp'), 'Downloaded a full guide plate before opening it: ' + id)
  const pixels = await page.locator('#world').evaluate((canvas) => canvas.toDataURL().split(',')[1])
  const { channels } = await sharp(Buffer.from(pixels, 'base64')).stats()
  assert(channels[1].stdev > 15, 'Empty WebGL scene')
  await page.keyboard.press('/')
  await page.locator('#guideSearch').fill('7,000 m')
  assert.equal(
    await page.locator('[data-species]').count(),
    scenes.find((s) => s.slug === 'hadal').list.length
  )
  await page.locator('[data-species=snailfish] img').evaluate((image) => image.decode())
  assert(!loaded.has('art/snailfish.webp') && loaded.has('thumb/snailfish.webp'))
  await page.locator('#close').click()
  await page.locator('#modern').click()
  assert.equal(await page.locator('#name').textContent(), scenes[4].name)
  await page.goto(root + '#encounter=anomalocaris')
  await page.locator('#huntSequence [data-stage=capture][aria-current=step]').waitFor()
  await page.locator('#huntSequence [data-stage=scavenge]').first().click()
  assert.match(await page.locator('#replayReason').textContent(), /초 만에/)
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(root + '#model=dumbo')
  await page.locator('#study').waitFor()
  assert.equal(await page.locator('#studyName').textContent(), species.dumbo.name)
  await page.keyboard.press('Escape')
  await page.locator('#study').waitFor({ state: 'hidden' })
  loaded.clear()
  // Browsers without native half-precision buffers retain the float32 path.
  await page.addInitScript(() =>
    Object.defineProperty(globalThis, 'Float16Array', { value: undefined, configurable: true })
  )
  await page.goto('about:blank')
  await page.goto(root + '#zone=vents&observe=dumbo')
  await page.locator('#loading').waitFor({ state: 'detached' })
  assert.equal(await page.locator('#name').textContent(), scenes[5].name)
  assert.equal(await page.locator('#trackName').textContent(), species.dumbo.name)
  assert(
    loaded.has('visibility/dumbo.bin') &&
      !loaded.has('visibility/anomalocaris.bin') &&
      !loaded.has('art/cambrian.webp'),
    'Direct links loaded the wrong assets'
  )
  await page.goto(root + '#zone=vents&encounter=riftia&event=retract')
  await page.locator('#replayBar').waitFor()
  assert.equal(await page.locator('#replayType').textContent(), '대표 행동')
  assert.match(await page.locator('#replayName').textContent(), /방어 수축/)
  await page.keyboard.press('Escape')
  await page.goto(root + '#zone=carboniferous&observe=platycrinites')
  await page.getByRole('button', { name: '자극 주기' }).click()
  assert.equal(await page.locator('#trackName').textContent(), species.platycrinites.name)
  await page.getByText('몸 움츠리기', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log('WebGL, deep sea, hunting replay and mobile specimen passed at ' + root)
} finally {
  if (errors.length) console.error(errors)
  await browser?.close()
  await server?.close()
}
