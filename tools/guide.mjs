import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { scenes, species } from '../src/data.js'

const target = process.env.URL || pathToFileURL('Pelagos.html').href
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
const errors = []
try {
  const page = await browser.newPage({
    viewport: { width: 1210, height: 770 },
    hasTouch: true,
    offline: target.startsWith('file:'),
  })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('requestfailed', (r) => errors.push(r.url().slice(0, 120) + ' ' + r.failure()?.errorText))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 150))
  })
  const el = (id) => page.locator('#' + id)
  const press = (key) => page.keyboard.press(key)
  const search = el('guideSearch')
  const rows = page.locator('[data-species]')
  const text = (id) => el(id).textContent()
  const scroll = () => el('panel').evaluate((el) => el.scrollTop)
  await page.goto(target)
  await el('loading').waitFor({ state: 'detached' })
  await el('play').click()
  await press('/')
  assert(await search.evaluate((el) => el === document.activeElement))
  assert.equal(await page.locator('#panel a[href^="http"]').count(), 0)
  assert(!(await el('travelNotice').isVisible()))
  assert(!(await rows.first().locator('small').isVisible()))
  assert.deepEqual(await rows.evaluateAll((rows) => rows.map((r) => r.dataset.species)), scenes[0].list)
  await search.fill('ㅁㄹㄹ')
  await search.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })
  assert(await search.isVisible(), 'Committing Hangul opened an entry')
  assert.equal(await rows.first().getAttribute('data-species'), 'marrella')
  await press('Escape')
  assert.equal(await search.inputValue(), '')
  await page.keyboard.type('glass')
  assert.equal(await rows.first().getAttribute('data-species'), 'glass')
  assert.equal(await el('play').getAttribute('aria-label'), '재생')
  await el('habitat').click()
  assert.equal(await rows.count(), 0)
  await el('expandSearch').click()
  await page.locator('[data-study-id=glass]').click()
  assert.equal(await text('studyName'), species.glass.name)
  await press('Escape')
  assert.equal(await text('name'), scenes[0].name)
  assert.equal(await search.inputValue(), 'glass')
  await search.fill('900 m 오징어')
  assert(await el('travelNotice').isVisible())
  assert.match(await rows.first().innerText(), /중층 하부 · 900 m 이동/)
  await press('Enter')
  assert.equal(await page.evaluate(() => location.hash), '#zone=veil')
  assert.equal(await page.locator('h3').textContent(), species.glass.name)
  const partner = (id) => page.locator('[data-related="' + id + '"]')
  assert((await partner('shrimp').isVisible()) && (await partner('pelican').isVisible()))
  await partner('pelican').click()
  assert.equal(await text('trackName'), species.pelican.name)
  assert.equal(await el('back').getAttribute('aria-label'), species.glass.name + ' 정보로 돌아가기')
  await el('back').click()
  assert.equal(await text('trackName'), species.glass.name)
  assert(await partner('pelican').evaluate((el) => el === document.activeElement))
  await page.locator('[data-location="midnight"]').click()
  assert.equal(await page.evaluate(() => location.hash), '#zone=midnight')
  assert.equal(await page.locator('h3').textContent(), species.glass.name)
  await el('back').click()
  assert.equal(await search.inputValue(), '900 m 오징어')
  assert.equal(await el('habitat').textContent(), scenes[4].name + ' · 0종')
  await search.fill('"><unknown>ㅈㅈㅈ')
  assert.equal(await rows.count(), 0)
  await el('expandSearch').click()
  assert.equal(await rows.count(), scenes[4].list.length)
  await el('all').click()
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    assert(
      await el('panel').evaluate((el) => el.scrollWidth === el.clientWidth),
      'Panel overflow at ' + width
    )
    const button = page.locator('[data-species="elpidia"]')
    await button.scrollIntoViewIfNeeded()
    const previous = await scroll()
    assert(previous > 0)
    await button.tap()
    assert.equal(await page.locator('h3').textContent(), species.elpidia.name)
    await el('back').tap()
    assert(Math.abs((await scroll()) - previous) < 3, 'Scroll position lost')
    assert(await button.evaluate((el) => el === document.activeElement))
    await el('panel').evaluate((el) => (el.scrollTop = 0))
    await search.fill('어린 왕게')
    await rows.first().tap()
    await partner('seapig').tap()
    assert.equal(await text('trackName'), species.seapig.name)
    assert(await partner('kingcrab').isVisible())
    assert(await el('panel').evaluate((el) => el.scrollWidth === el.clientWidth))
    await el('back').tap()
    assert.equal(await text('trackName'), species.kingcrab.name)
    await el('back').tap()
    assert.equal(await search.inputValue(), '어린 왕게')
    await search.fill('엘피디아해삼')
    await rows.first().tap()
    await el('back').tap()
    await search.fill('아노말로카리스')
    await page.locator('[data-study-id=anomalocaris]').tap()
    assert.equal(await text('studyName'), species.anomalocaris.name)
    await el('studyClose').tap()
    assert.equal(await text('name'), scenes.find((z) => z.slug === 'hadal').name)
    await el('clearSearch').tap()
  }
  assert.deepEqual(errors, [])
  console.log('Korean search, IME, scope, habitat switching, 3D previews, focus and touch navigation passed')
} finally {
  await browser.close()
}
