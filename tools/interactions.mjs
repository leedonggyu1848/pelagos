import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'

const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const open = async (w, h, touch = false) => {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: touch, offline: true })
  page.setDefaultTimeout(7000)
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /WebGL.*INVALID/.test(msg.text())) errors.push(msg.text().slice(0, 220))
  })
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('requestfailed', (request) => errors.push(request.url().slice(0, 100)))
  await page.goto(pathToFileURL('Pelagos.html').href)
  await page.locator('#loading').waitFor({ state: 'detached' })
  return page
}
const image = async (p) =>
  Buffer.from(await p.locator('#world').evaluate((el) => el.toDataURL().split(',')[1]), 'base64')
const contrast = async (p) => (await sharp(await image(p)).stats()).channels[1].mean
const counts = async (p) =>
  p.evaluate(() =>
    ['ecoTime', 'living', 'captures', 'escapes'].map((id) => document.getElementById(id).textContent)
  )

async function checkTracking(page) {
  const [short, long] = await page.evaluate(() => {
    const name = document.getElementById('trackName')
    const action = document.getElementById('trackMode')
    const original = [name.textContent, action.textContent]
    function positions(subject, behavior) {
      name.textContent = subject
      action.textContent = behavior
      const bar = document.getElementById('tracking').getBoundingClientRect()
      const mode = action.getBoundingClientRect()
      if (mode.top < bar.top || mode.bottom > bar.bottom) throw Error('Tracking label outside its bar')
      return ['drive', 'untrack'].map((id) => {
        const button = document.getElementById(id)
        const { x, y, width, height } = button.getBoundingClientRect()
        const hit = document.elementFromPoint(x + width / 2, y + height / 2)
        if (!button.contains(hit) || width < 30 || mode.right > x) throw Error(id + ' obscured')
        return { x, y, width, height }
      })
    }
    try {
      return [
        positions('마렐라', '유영 중'),
        positions('둔클레오스테우스', '자동 관찰 · 아노말로카리스에게서 도피 중'),
      ]
    } finally {
      ;[name.textContent, action.textContent] = original
    }
  })
  assert.deepEqual(short, long, 'Tracking buttons moved as the subject changed')
}

try {
  const p = await open(1366, 820)
  const click = (id) => p.locator('#' + id).click()
  const read = (id) => p.locator('#' + id).textContent()
  const wait = (ms) => p.waitForTimeout(ms)
  await click('play')
  await click('settings')
  await wait(880)
  const day = await contrast(p)
  await p.locator('#hour').fill('0')
  await wait(290)
  assert.equal(await read('localHour'), '00:00')
  assert.equal(await read('clockFace'), '00:00')
  assert.equal(await p.locator('#cycle').getAttribute('aria-checked'), 'false')
  const night = await contrast(p)
  assert(night < day * 0.77, 'Changing the hour did not darken the shallow water')
  await p.locator('#hour').fill('720')
  await click('cycle')
  await click('hunt')
  await click('signals')
  await p.locator('[data-food=plankton]').click()
  assert((await read('foodTip')).includes('피카이아'))
  await click('restart')
  await click('speed')
  await click('speed')
  await click('feed')
  await wait(4200)
  await click('observe')
  assert.equal(await read('captures'), '0')
  await click('close')
  await click('settings')
  assert.equal(await p.locator('[data-food=plankton]').getAttribute('aria-pressed'), 'true')
  await p.waitForFunction(() => document.getElementById('ateList').textContent.length > 0)
  assert((await read('ateList')).includes('피카이아'))
  assert.equal(await p.locator('#happening').isVisible(), false)
  await click('signals')
  await click('hunt')
  await click('restart')
  await click('audio')
  console.log('Day/night optics, predation controls and species-specific feeding passed')
  await p.keyboard.press('o')
  await p.waitForFunction(
    () => {
      const n = (id) => Number(document.getElementById(id).textContent)
      return n('captures') > 0 && n('escapes') > 0
    },
    null,
    { timeout: 14500 }
  )
  await click('close')
  await click('play')
  await click('observe')
  await wait(300)
  const before = await counts(p)
  assert(await p.locator('#activeAction').isVisible())
  assert.equal(await p.locator('[data-filter=all]').innerText(), '주요 사건')
  assert.match(await p.locator('#logList time').first().innerText(), /방금|초 전/)
  assert(!(await p.locator('.chart').isVisible()))
  await p.locator('#statistics summary').click()
  assert(await p.locator('.chart').isVisible())
  assert.match(await read('graphScale'), /마리/)
  assert((await p.locator('#ecoGraph path').count()) > 1)
  await p.locator('#statistics summary').click()
  await click('close')
  await click('mealWatch')
  const latest = await p.locator('[data-meal]').first().boundingBox()
  const examples = await p.locator('#examples').boundingBox()
  assert(latest && latest.y < examples.y)
  await click('close')
  await click('observe')
  for (const filter of ['forage', 'safe', 'hunter']) {
    await p.locator('[data-filter=' + filter + ']').click()
    assert(await p.locator('.logEntry .' + filter).count())
  }
  const saved = p.waitForEvent('download')
  await click('csv')
  const csv = await saved
  assert(csv.suggestedFilename().endsWith('.csv'))
  const data = await readFile(await csv.path(), 'utf8')
  assert(data.includes('개체 번호') && data.includes('캄브리아기') && data.includes('포획'))
  assert(!data.includes('경계 발광') && !data.includes('먹이 경쟁') && !data.includes('플랑크톤 섭취'))
  const rows = data.trim().split(/\r?\n/).slice(1)
  assert(rows.length > 0 && rows.every((r) => r.split(',').length === 17))
  while (await p.locator('#earlier').isVisible()) await click('earlier')
  const hunterLog = await read('logList')
  assert.match(hunterLog, /돌진/)
  if (rows.some((row) => row.includes('"빗나감"'))) assert.match(hunterLog, /빗나감/)
  await p.locator('.logEntry[aria-label*="포획"]').first().click()
  assert(await p.locator('#replayBar').isVisible())
  assert((await read('replayName')).includes('포획'))
  assert((await read('replayReason')).length > 10)
  await p.locator('#replaySeek').fill('680')
  await p.locator('#replaySeek').focus()
  await p.keyboard.press('g')
  assert.match(await read('toast'), /물살 표시 ·/)
  await p.keyboard.press('g')
  assert.match(await read('toast'), /물살 표시 끔/)
  await p.keyboard.down('t')
  await p.keyboard.down('t')
  await p.keyboard.up('t')
  assert.equal(await p.locator('#paths').getAttribute('aria-pressed'), 'true')
  await p.keyboard.press('t')
  await wait(900)
  const stamp = await read('replayNow')
  assert.notEqual(stamp, '0.0s')
  const original = await image(p)
  await wait(200)
  assert.equal(await read('replayNow'), stamp)
  assert.equal(await p.locator('#replayPlay').getAttribute('aria-label'), '재생')
  assert.equal(await p.locator('#macro').getAttribute('aria-pressed'), 'true')
  assert.equal(await p.locator('#paths').getAttribute('aria-pressed'), 'false')
  await click('paths')
  assert.equal(await p.locator('#paths').getAttribute('aria-pressed'), 'true')
  await wait(80)
  assert(!original.equals(await image(p)))
  await p.keyboard.press('t')
  await click('replayRate')
  assert.equal(await read('replayRate'), '1×')
  await p.mouse.move(660, 460)
  await p.mouse.down()
  await p.mouse.move(560, 390, { steps: 9 })
  await p.mouse.up()
  await wait(330)
  assert(!original.equals(await image(p)))
  await p.keyboard.press('Space')
  await wait(250)
  assert.notEqual(await read('replayNow'), stamp)
  await p.keyboard.press('Escape')
  await wait(240)
  assert.deepEqual(await counts(p), before, 'Replay advanced the live ecosystem')
  await click('autoWatch')
  await p.locator('#tracking').waitFor({ state: 'visible' })
  await click('play')
  await wait(850)
  assert((await read('trackMode')).includes('자동 관찰'))
  await checkTracking(p)
  await click('untrack')
  await click('audio')
  console.log('Live chart, event filtering, 3D rewind, scrubbing, trajectories and observer isolation passed')
  await click('settings')
  await click('restart')
  await p.keyboard.press('p')
  await p.keyboard.press('e')
  assert.equal(await p.locator('#assist').getAttribute('aria-pressed'), 'true')
  await wait(460)
  assert(await p.locator('#senseStatus').isVisible())
  await p.keyboard.down('a')
  await wait(150)
  await p.keyboard.up('a')
  assert.equal(await p.locator('#assist').getAttribute('aria-pressed'), 'false')
  await p.keyboard.down('Shift')
  await wait(900)
  await p.keyboard.up('Shift')
  assert(await p.locator('#pilotEnergy').evaluate((el) => parseFloat(el.style.width) < 89))
  await click('leave')
  await click('modern')
  await click('play')
  await click('settings')
  await wait(1100)
  const noon = await contrast(p)
  await p.locator('#hour').fill('0')
  await wait(510)
  assert(Math.abs((await contrast(p)) - noon) < 1.3, 'Sunlight leaked into the midnight zone')
  await click('close')
  await wait(1000)
  const lit = await contrast(p)
  await p.keyboard.press('l')
  await wait(1150)
  assert((await contrast(p)) < lit * 0.57)
  assert.equal(await p.locator('#bio').getAttribute('aria-pressed'), 'true')
  await click('bio')
  await wait(950)
  assert((await contrast(p)) > lit * 0.94)
  console.log('CSV export, manual override, fatigue and aphotic lighting passed')
  await p.close()
  const m = await open(390, 844, true)
  await m.locator('#observe').tap()
  await m.locator('.logEntry').first().tap()
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await m.setViewportSize({ width, height })
    await m.waitForTimeout(240)
    for (const id of ['replaySeek', 'backToLive', 'paths', 'replayRate', 'replayPlay']) {
      const b = await m.locator('#' + id).boundingBox()
      assert(
        b && b.x >= 0 && b.y >= 0 && b.x + b.width <= width + 1 && b.y + b.height <= height + 1,
        id + ' outside replay screen'
      )
    }
  }
  await m.locator('#backToLive').tap()
  await m.locator('#autoWatch').tap()
  await m.locator('#tracking').waitFor({ state: 'visible' })
  for (const [width, height] of [
    [844, 390],
    [320, 568],
    [390, 844],
  ]) {
    await m.setViewportSize({ width, height })
    await checkTracking(m)
  }
  await m.locator('#drive').tap()
  await m.locator('#assist').tap()
  assert.equal(await m.locator('#assist').getAttribute('aria-pressed'), 'true')
  await m.locator('#leave').tap()
  console.log('Touch replay, paired tracking and assisted piloting passed')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
