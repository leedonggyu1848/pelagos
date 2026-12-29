import { firefox, webkit, chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
import sharp from 'sharp'
const choices = { webkit, firefox, chromium }
const requested = process.argv.slice(2)
for (const name of requested.length ? requested : Object.keys(choices)) {
  let browser
  const errors = []
  try {
    browser = await choices[name].launch({
      headless: !process.env.PELAGOS_VISIBLE,
      executablePath: process.env[name.toUpperCase() + '_BINARY'],
    })
    const p = await browser.newPage({ offline: true, viewport: { width: 1090, height: 714 } })
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 270))
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('requestfailed', (req) => errors.push(req.url().slice(0, 70)))
    const supported = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))
    console.log(name, browser.version(), 'WebGL 2 available', supported)
    assert(supported, 'WebGL 2 is unavailable in this browser engine')
    // Software WebGL may take longer to decode the standalone file than
    // subsequent controls need to respond.
    await p.goto(pathToFileURL('Pelagos.html').href, { timeout: 75000 })
    await p.locator('#loading').waitFor({ state: 'detached' })
    p.setDefaultTimeout(12000)
    const click = (id) => p.locator('#' + id).click()
    const pixels = async () => {
      const bytes = await p.locator('#world').evaluate((el) => el.toDataURL().split(',')[1])
      const result = await sharp(Buffer.from(bytes, 'base64')).stats()
      return Math.round(Math.max(...result.channels.slice(0, 3).map((c) => c.stdev)))
    }
    const contrast = []
    contrast.push(await pixels())
    await click('speed')
    await click('speed')
    await click('observe')
    await p.locator('.logEntry').first().click()
    await p.locator('#replaySeek').fill('670')
    await p.waitForTimeout(600)
    contrast.push(await pixels())
    await click('backToLive')
    await click('autoWatch')
    await p.waitForTimeout(500)
    await click('untrack')
    await click('modern')
    await p.waitForTimeout(650)
    contrast.push(await pixels())
    await click('bio')
    await p.waitForTimeout(1150)
    const low = await pixels()
    await click('bio')
    await p.locator('[data-zone=vents]').click()
    await p.waitForTimeout(1150)
    contrast.push(await pixels())
    await click('book')
    await p.locator('[data-species=isopod]').click()
    await click('openStudy')
    await click('compare')
    await click('detailZoom')
    await p.waitForTimeout(850)
    contrast.push(await pixels())
    await click('studyClose')
    await click('pilotStart')
    await click('assist')
    await p.waitForTimeout(500)
    await click('leave')
    console.log(name, 'contrast', contrast, 'dark', low)
    assert(
      contrast.every((v) => v > 10),
      'The canvas was blank'
    )
    assert.deepEqual(errors, [])
    console.log(name, 'offline loading, interaction replay, depths, studio, tracking and piloting passed')
  } catch (e) {
    console.error(name, e.message.slice(0, 600), errors.slice(0, 3))
    process.exitCode = 1
  } finally {
    if (browser) await browser.close()
  }
}
