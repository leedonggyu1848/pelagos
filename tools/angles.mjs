import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
const b = await chromium.launch({ channel: 'chrome' })
const page = await b.newPage({ viewport: { width: 1280, height: 800 } })
await page.goto(pathToFileURL('Pelagos.html').href)
await page.waitForTimeout(1500)
await page.keyboard.press('h')
for (const [x, y, name] of [
  [0, 153, 'above'],
  [0, -228, 'below'],
  [355, 86, 'east'],
  [-283, 35, 'south'],
  [185, 65, 'left'],
]) {
  await page.keyboard.press('r')
  await page.mouse.move(570, 360)
  await page.mouse.down()
  await page.mouse.move(570 + x, 360 + y, { steps: 10 })
  await page.mouse.up()
  await page.waitForTimeout(950)
  await page.screenshot({ path: '/tmp/' + name + '.png' })
}
await b.close()
