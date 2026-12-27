import { chromium } from 'playwright'
const b = await chromium.launch({ channel: 'chrome' })
const page = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
await page.goto('http://127.0.0.1:5173')
await page.waitForTimeout(1000)
console.log(
  await page.evaluate(async () => {
    let times = [],
      t0 = performance.now()
    for (let i = 0; i < 140; i++) {
      const t = await new Promise(requestAnimationFrame)
      times.push(t - t0)
      t0 = t
    }
    const e = document.querySelector('canvas')
    times.sort((a, b) => a - b)
    return [
      e.width,
      e.height,
      Math.round((1000 * times.length) / times.reduce((x, y) => x + y)),
      times[70],
      times[130],
    ]
  })
)
await b.close()
