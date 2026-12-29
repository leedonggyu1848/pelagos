import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
const errors = []
const browser = await chromium.launch({ channel: 'chrome' })
const link = process.env.URL || pathToFileURL('Pelagos.html').href
try {
  const p = await browser.newPage({
    offline: link.startsWith('file:'),
    viewport: { width: 1380, height: 850 },
    hasTouch: true,
  })
  p.setDefaultTimeout(9500)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  const shot = async (name) => {
    if (process.env.OUT) await p.screenshot({ path: process.env.OUT + '-' + name + '.png' })
  }
  for (const [id, stage] of [
    ['anomalocaris', 'scavenge'],
    ['angler', 'lure'],
    ['dumbo', 'scavenge'],
  ]) {
    await p.goto(link + '#encounter=' + id)
    await p.locator('#loading').waitFor({ state: 'detached' })
    await p.locator('#huntSequence [aria-pressed=true][data-stage=capture]').waitFor()
    if (id === 'anomalocaris') {
      const seek = p.locator('#replaySeek')
      const mark = await p.locator('#replayMark').evaluate((e) => Number.parseFloat(e.style.left) * 10)
      await seek.fill(String(Math.floor(mark) - 120))
      await p.locator('[aria-current=step][data-stage=chase]').waitFor()
      await seek.fill(String(Math.floor(mark) - 2))
      await p.locator('[aria-current=step][data-stage=strike]').waitFor()
      assert.equal(await p.locator('[data-stage=capture]').getAttribute('aria-pressed'), 'true')
      await seek.fill(String(Math.ceil(mark) + 5))
      await p.locator('[aria-current=step][data-stage=capture]').waitFor()
    }
    await p.locator('#replaySeek').fill('625')
    await p.waitForTimeout(1100)
    await shot(id)
    await p.keyboard.press('t')
    await p.locator('#replayRate').click()
    await p.keyboard.press('ArrowLeft')
    assert.equal(await p.locator('#huntSequence [aria-pressed=true]').getAttribute('data-stage'), 'strike')
    assert.equal(await p.locator('#replayRate').textContent(), '1×')
    await p.keyboard.press('ArrowRight')
    assert.equal(await p.locator('#huntSequence [aria-pressed=true]').getAttribute('data-stage'), 'capture')
    await p
      .locator('[data-stage=' + stage + ']')
      .first()
      .click()
    if (stage === 'scavenge') assert((await p.locator('#replayReason').textContent()).includes('초 만에'))
    await p.waitForTimeout(512)
    await shot(id + stage)
    if (id === 'anomalocaris') {
      for (const [width, height] of [
        [320, 568],
        [390, 844],
        [667, 375],
        [844, 390],
      ]) {
        await p.setViewportSize({ width, height })
        await p.locator('[data-stage=capture]').tap()
        await p.waitForTimeout(270)
        const area = await p.locator('#huntSequence').boundingBox()
        const controls = await p.locator('.replayControls').boundingBox()
        assert(area.x >= 0 && area.x + area.width <= width + 1 && area.y + area.height <= controls.y)
        await shot(width)
        await p.locator('[data-stage=scavenge]').last().tap()
      }
      await p.setViewportSize({ width: 1380, height: 850 })
    }
    await p.keyboard.press('Escape')
    assert.match(await p.evaluate(() => location.hash), /^#zone=[a-z]+$/)
    assert(!(await p.locator('#replayBar').isVisible()))
    console.log(id, 'multi-stage replay, navigation and live return passed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
