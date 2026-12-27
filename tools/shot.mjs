import { chromium } from 'playwright'
const b = await chromium.launch({ channel: 'chrome', args: ['--disable-background-timer-throttling'] })
const page = await b.newPage({
  viewport: { width: +process.argv[2] || 1440, height: +process.argv[3] || 900 },
})
page.on('console', (msg) => {
  if (msg.type() !== 'debug') console.log(msg.text().slice(0, 1600))
})
page.on('pageerror', (err) => console.log(err))
await page.goto('http://127.0.0.1:5173/')
await page.waitForTimeout(2000)
for (const arg of process.argv.slice(4)) {
  if (arg.endsWith('.png')) await page.screenshot({ path: '/tmp/' + arg })
  else if (arg.startsWith('!')) await page.evaluate(arg.slice(1))
  else if (+arg) await page.waitForTimeout(+arg)
  else await page.locator(arg).click({ timeout: 3000 })
}
await b.close()
