// Test the production build below a project path, as served by GitHub Pages.
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { preview } from 'vite'
import { pathToFileURL } from 'node:url'
import { scenes, species } from '../src/data.js'

const target = process.argv[2]
const suite = process.env.PAGES_SUITE || 'all'
assert(
  ['all', 'guide', 'replay', 'deep', 'retract', 'stimulus', 'offline'].includes(suite),
  'Unknown Pages suite: ' + suite
)
assert(!(target && suite === 'offline'), 'Offline checks require a local build')
const run = (name) => suite === 'all' || suite === name
const base = '/pelagos/'
const server =
  target || suite === 'offline' ? null : await preview({ base, preview: { host: '127.0.0.1', port: 0 } })
const root = target || (server && 'http://127.0.0.1:' + server.httpServer.address().port + base)
const errors = []
const loaded = new Set()
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome',
    // Linux runners use Mesa through Xvfb. Keep SwiftShader for local headless runs.
    args:
      process.env.LIBGL_ALWAYS_SOFTWARE === '1'
        ? ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
        : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  if (suite !== 'offline') {
    // A deployment check may put a version query on the HTML URL.
    // Relative resources resolve against its directory without that query.
    const assets = new URL('.', root).href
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
      if ((!response.ok() && response.status() !== 304) || !url.startsWith(assets))
        errors.push(response.status() + ' ' + url)
      loaded.add(url.slice(assets.length))
    })
    if (run('guide')) {
      await page.goto(root)
      await page.locator('#loading').waitFor({ state: 'detached' })
      assert.equal(await page.locator('#name').textContent(), scenes[0].name)
      assert(
        loaded.has('visibility/anomalocaris.bin') && loaded.has('art/cambrian.webp'),
        'Missing light or scene data'
      )
      assert(
        !loaded.has('art/abyss.webp') && !loaded.has('visibility/dumbo.bin'),
        'Loaded an unrelated habitat'
      )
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
      await page.keyboard.press('j')
      await page.locator('#fieldBook[open]').waitFor()
      assert.equal(await page.locator('.j-card').count(), Object.keys(species).length)
      await page.locator('#j-search').fill(species.angler.latin)
      await page.locator('.j-card[data-id=angler]').click()
      await page.locator('[data-j=focusCamera]').click()
      await page.locator('#shutter:enabled').click()
      await page.locator('#saveShot').click()
      await page.locator('#frameAlbum').click()
      await page
        .locator('.j-photo img')
        .first()
        .evaluate((img) => img.decode())
      assert.match(await page.locator('.j-photo').first().innerText(), new RegExp(species.angler.name))
      await page.locator('[data-j=close]').click()
      await page.locator('#frameExit').click()
    }
    if (run('replay')) {
      await page.goto(root + '#encounter=anomalocaris')
      await page.locator('#huntSequence [data-stage=capture][aria-pressed=true]').waitFor()
      await page.locator('#huntSequence [data-stage=scavenge]').first().click()
      assert.match(await page.locator('#replayReason').textContent(), /초 만에/)
      await page.keyboard.press('Escape')
      // Tiny differences in math across engines can change a late jump.
      // Exercise the real browser recording as well as the Node fixture.
      await page.goto(root + '#zone=edge&encounter=copepod&event=jump')
      await page.locator('#replayBar').waitFor()
      assert.match(await page.locator('#replayName').textContent(), /도약/)
      await page.keyboard.press('Escape')
      await page.setViewportSize({ width: 390, height: 844 })
      // The title appears before the remote model is ready. Closing the
      // document here would abort the skin, light field and guide plate.
      const model = ['visibility/dumbo.bin', 'skin/dumbo.webp']
      await Promise.all([
        ...model.map((path) => page.waitForEvent('requestfinished', (r) => r.url() === assets + path)),
        page.goto(root + '#model=dumbo'),
      ])
      await page.locator('#study').waitFor()
      assert.equal(await page.locator('#studyName').textContent(), species.dumbo.name)
      await page.locator('#guideImage').evaluate((image) => image.decode())
      await page.keyboard.press('Escape')
      await page.locator('#study').waitFor({ state: 'hidden' })
    }
    if (run('deep') || run('retract') || run('stimulus')) {
      await page.setViewportSize({ width: 390, height: 844 })
      loaded.clear()
      // Browsers without native half-precision buffers retain the float32 path.
      await page.addInitScript(() =>
        Object.defineProperty(globalThis, 'Float16Array', { value: undefined, configurable: true })
      )
      await page.goto('about:blank')
      if (run('deep')) {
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
      }
      if (run('retract')) {
        await page.goto(root + '#zone=vents&encounter=riftia&event=retract')
        await page.locator('#replayBar').waitFor()
        assert.equal(await page.locator('#replayType').textContent(), '대표 행동')
        assert.match(await page.locator('#replayName').textContent(), /방어 수축/)
        await page.keyboard.press('Escape')
      }
      if (run('stimulus')) {
        await page.goto(root + '#zone=carboniferous&observe=platycrinites')
        await page.getByRole('button', { name: '자극 주기' }).click()
        assert.equal(await page.locator('#trackName').textContent(), species.platycrinites.name)
        await page.locator('#trackMode').filter({ hasText: '몸 움츠리기' }).waitFor()
        assert.equal(await page.locator('#tagAction').textContent(), '')
      }
    }
    await page.close()
  }
  if (!target && run('offline')) {
    const offline = await browser.newPage({
      viewport: { width: 720, height: 512 },
      offline: true,
    })
    offline.setDefaultTimeout(120_000)
    offline.on('pageerror', (e) => errors.push(e.message))
    offline.on('requestfailed', (req) => errors.push(req.url().slice(0, 120)))
    offline.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 500))
    })
    await offline.goto(pathToFileURL('Pelagos.html').href + '#section=snailfish')
    await offline.locator('#loading').waitFor({ state: 'detached' })
    await offline.locator('#study').waitFor()
    assert.equal(await offline.locator('#studyName').textContent(), species.snailfish.name)
    assert.equal(await offline.locator('#sectionView').getAttribute('aria-pressed'), 'true')
    await offline.locator('#guideImage').evaluate((image) => image.decode())
    assert(
      await offline.evaluate(
        (ids) =>
          ids.every((id) => window.pelagosResources[id]?.startsWith('data:image/webp;')) &&
          window.pelagosVisibility.length > 0,
        Object.keys(species)
      )
    )
    await offline.keyboard.press('Escape')
    await offline.locator('#study').waitFor({ state: 'hidden' })
    assert.equal(await offline.locator('#name').textContent(), scenes.find((s) => s.slug === 'hadal').name)
    await offline.locator('#survey').click()
    await offline.locator('[data-site="0"]').click()
    await offline.locator('#mapOuter').click()
    await offline.locator('#survey').click()
    assert.equal(await offline.locator('#mapPlace').textContent(), '북쪽 외곽')
    await offline.locator('#mapMigrate').click()
    await offline.locator('#untrack').waitFor()
    await offline.locator('#settings').click()
    await offline.locator('[data-residents="32"]').click()
    assert.equal(await offline.locator('#stockTotal').textContent(), '목표 총 88마리')
    await offline.locator('#applyPopulation').click()
    assert.equal(await offline.locator('#stockCounts').textContent(), '현재 88마리')
    await offline.locator('#close').click()
    await offline.locator('#survey').click()
    await offline.locator('[data-station="0"]').click()
    assert.equal(await offline.locator('#mapPlace').textContent(), '북쪽 외곽')
    assert(await offline.locator('#mapFollow').isEnabled())
    console.log('Standalone field guide, embedded plates, cutaway and offshore controls passed offline')
  }
  assert.deepEqual(errors, [])
  console.log('Pages checks passed:', suite)
} finally {
  if (errors.length) console.error(errors)
  await browser?.close()
  await server?.close()
}
