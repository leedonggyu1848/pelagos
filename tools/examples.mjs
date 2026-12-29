// Browser checks for event links, the simulation behind the examples and
// switching between the live observation log and a reference playback.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { regions, species } from '../src/data.js'
import { highlights } from '../src/ecology/highlights.js'

const target = process.env.URL || pathToFileURL('Pelagos.html').href
const output = process.argv[2]
if (output) await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
const errors = []
try {
  const p = await browser.newPage({
    viewport: { width: 1320, height: 820 },
    hasTouch: true,
    offline: target.startsWith('file:'),
  })
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error' || /INVALID_OPERATION|WebGL.*lost/.test(e.text()))
      errors.push(e.text().slice(0, 200))
  })
  p.on('requestfailed', (r) => errors.push(r.url().slice(0, 120)))
  const el = (id) => p.locator('#' + id)
  const text = (id) => el(id).textContent()
  const click = (id) => el(id).click()
  const screenshot = async (key) => {
    if (output) {
      await p.waitForTimeout(300)
      await p.screenshot({ path: output + '/' + key + '.png' })
    }
  }
  const liveStats = () =>
    p.evaluate(() =>
      ['clockFace', 'ecoTime', 'living', 'captures', 'escapes', 'cleanup', 'tissueStock', 'boneStock'].map(
        (id) => document.getElementById(id)?.textContent
      )
    )
  await p.goto(target)
  await el('loading').waitFor({ state: 'detached' })
  await click('play')
  await click('settings')
  await click('hunt')
  await el('hour').fill('1190')
  await el('flow').fill('35')
  await click('close')
  await click('observe')
  await p.locator('#examples summary').click()
  await p.evaluate(() => {
    document.querySelector('[data-example]').click()
    document.getElementById('close').click()
  })
  await p.waitForTimeout(340)
  assert(!(await el('replayBar').isVisible()))
  await click('observe')
  if (!(await el('examples').evaluate((e) => e.open))) await p.locator('#examples summary').click()
  await p.evaluate(() => {
    document.querySelector('[data-example]').click()
    document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, code: 'KeyV' }))
  })
  await el('study').waitFor()
  await p.locator('[data-example][aria-busy]').waitFor({ state: 'detached' })
  await click('studyClose')
  assert(!(await el('replayBar').isVisible()), 'Example started behind the specimen viewer')
  await click('close')
  const zones = regions.flat()
  let count = 0
  for (const zone of zones) {
    await p.goto(target + '#zone=' + zone.slug)
    await p.waitForFunction((name) => document.getElementById('name').textContent === name, zone.name)
    await click('observe')
    await p.locator('#examples summary').click()
    const stats = await liveStats()
    assert.equal(await p.locator('[data-example]').count(), 3)
    assert.equal(await p.locator('#examples .logEntry').count(), 0, 'Featured actions entered the live log')
    for (const item of highlights(zone)) {
      const key = item.id + '-' + item.type
      const link = p.locator('[data-example="' + key + '"]')
      assert.equal(await link.getAttribute('href'), item.hash)
      await link.click()
      await el('replayBar').waitFor()
      assert.equal(await text('replayType'), '대표 행동')
      assert((await text('replayName')).includes(species[item.id].name))
      assert.equal(await p.evaluate(() => location.hash), item.hash)
      assert((await text('replayReason')).length > 10)
      const mark = await el('replayMark').evaluate((el) => parseFloat(el.style.left))
      await el('replaySeek').fill(String(Math.max(0, Math.round(mark * 10) - 5)))
      // The replay pin is updated by the render loop after seeking.
      // A new habitat can take longer than 75 ms to draw its first frame.
      await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
      if (item.id === 'hagfish') {
        assert.match(await text('replayReason'), /매듭/)
        assert(parseFloat(await text('replayTotal')) > 9.9)
        await el('replaySeek').fill('730')
      }
      await screenshot(zone.slug + '-' + key)
      assert(await el('actorPin').isVisible(), key + ' is offscreen')
      if (item.type === 'ride') {
        const crab = await el('actorPin').boundingBox()
        const carrier = await el('otherPin').boundingBox()
        assert(carrier && carrier.y + carrier.height < crab.y, 'Labels cover the underside of the carrier')
      }
      if (item.type === 'ink') {
        await p.locator('#huntSequence [data-stage="escape"]').click()
        assert.match(await text('replayReason'), /먹물/)
      }
      await p.keyboard.press('Escape')
      assert(await link.isVisible())
      assert.equal(await p.evaluate(() => location.hash), '#zone=' + zone.slug)
      assert.deepEqual(await liveStats(), stats, 'Reference playback changed the live world')
      count++
    }
    console.log(zone.slug, 'examples and restore passed')
    await click('close')
  }
  await click('settings')
  assert.equal(await el('flow').inputValue(), '35')
  assert.equal(await el('hour').inputValue(), '1190')
  assert.equal(await el('hunt').getAttribute('aria-checked'), 'false')
  await click('close')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto(target + '#zone=fall&encounter=kingcrab&event=ride')
  await el('replayBar').waitFor()
  assert.match(await text('replayReason'), /관족/)
  await screenshot('ride-mobile')
  // Going directly from one fragment to another must leave the new hash intact.
  const next = '#zone=veil&encounter=phantom&event=snare'
  await p.goto(target + next)
  await p.waitForFunction(() => document.getElementById('replayName').textContent.includes('대왕유령해파리'))
  assert.equal(await p.evaluate(() => location.hash), next)
  await screenshot('phantom-mobile')
  await el('backToLive').tap()
  assert(!(await el('panel').isVisible()))
  await el('observe').tap()
  await p.locator('#examples summary').tap()
  await p.locator('[data-example=brotula-shelter]').tap()
  await el('replayBar').waitFor()
  await screenshot('shelter-mobile')
  await el('backToLive').tap()
  assert(await p.locator('[data-example=brotula-shelter]').isVisible())
  await p.goto(target + '#zone=cambrian&encounter=anomalocaris&event=crush')
  await el('replayBar').waitFor()
  await el('backToLive').focus()
  await p.keyboard.press('Space')
  await el('replayBar').waitFor({ state: 'hidden' })
  await p.goto(target + '#zone=cambrian&encounter=anomalocaris&event=slip')
  await el('replayBar').waitFor()
  await p.goto(target + '#zone=midnight&encounter=angler&event=missing')
  await el('replayBar').waitFor({ state: 'hidden' })
  assert.equal(await text('name'), '점심해층')
  await p.keyboard.press('p')
  await el('pilot').waitFor()
  await p.goto(target + '#model=angler')
  await el('study').waitFor()
  assert(!(await el('pilot').isVisible()), 'A direct model link left piloting active')
  const specimen = '#zone=hadal&compare=snailfish'
  await p.goto(target + specimen)
  await p.locator('#study.split[open]').waitFor()
  assert.equal(await text('studyName'), species.snailfish.name)
  assert.equal(await p.evaluate(() => location.hash), specimen)
  await click('studyClose')
  assert.equal(await p.evaluate(() => location.hash), '#zone=hadal')
  assert.deepEqual(errors, [])
  console.log(count + ' in-browser actions, cancellation, touch, deep links and preserved settings passed')
} finally {
  if (errors.length) console.error(errors.slice(0, 6))
  await browser.close()
}
