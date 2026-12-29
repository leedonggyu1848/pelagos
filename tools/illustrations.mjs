// Capture the README from the same offline build and scene links readers use.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { regions, species } from '../src/data.js'
import { highlights } from '../src/ecology/highlights.js'

const destination = process.argv[2] || 'docs'
await mkdir(destination, { recursive: true })
const target = pathToFileURL('Pelagos.html').href
const actions = regions.flat().flatMap(highlights)
const moments = [
  ['aegirocassis', 'filter', -5],
  ['dunkleo', 'capture', 16],
  ['platycrinites', 'retract', -5, 1030],
  ['brotula', 'shelter', 20, 530],
  ['kingcrab', 'ride', 0, 1030],
  ['snailfish', 'capture', 0],
]
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1480, height: 925 }, offline: true })
  const el = (id) => page.locator('#' + id)
  page.setDefaultTimeout(30000)
  await page.goto(target)
  await el('loading').waitFor({ state: 'detached' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1100)
  await page.screenshot({ path: destination + '/cambrian.jpg', quality: 91 })
  for (const [id, type, offset, zoom] of moments) {
    const { hash } = actions.find((item) => item.id === id && item.type === type)
    await page.goto(target + hash)
    await el('replayBar').waitFor()
    assert((await el('replayName').textContent()).includes(species[id].name))
    if ((await el('paths').getAttribute('aria-pressed')) === 'true') await el('paths').click()
    const mark = await el('replayMark').evaluate((el) => Math.round(parseFloat(el.style.left) * 10))
    await el('replaySeek').fill(String(mark + offset))
    // Let the automatic view settle before zooming in on smaller subjects.
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    )
    if (zoom) {
      await page.mouse.move(740, 460)
      await page.mouse.wheel(0, -zoom)
    }
    await page.waitForTimeout(460)
    const data = await el('world').evaluate((c) => c.toDataURL().split(',')[1])
    await sharp(Buffer.from(data, 'base64'))
      .resize(880)
      .webp({ quality: 90 })
      .toFile(destination + '/' + id + '.webp')
    console.log(species[id].name, hash)
    await page.keyboard.press('Escape')
    await el('replayBar').waitFor({ state: 'hidden' })
  }
} finally {
  await browser.close()
}
