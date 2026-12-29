import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { scenes, species, regions } from '../src/data.js'
import sharp from 'sharp'
import { DiveResolution } from '../src/rendering/resolution.js'

// Drive the timing policy deterministically even on a fast GPU.
{
  const budget = new DiveResolution()
  const render = (fps, frames) => {
    for (let i = 0; i < frames; i++) budget.update(1 / fps, true)
  }
  render(8, 1)
  render(60, 60)
  assert.equal(budget.ratio(1), 1, 'One long frame lowered the resolution')
  render(30, 90)
  assert.equal(budget.ratio(1), 0.8)
  assert.equal(budget.ratio(0.75), 0.75)
  render(60, 120)
  assert.equal(budget.ratio(1), 0.8, 'Resolution oscillated immediately after recovery')
  render(60, 600)
  assert.equal(budget.ratio(1), 1)
  render(35, 30)
  assert(budget.update(1 / 60, false))
  assert.equal(budget.ratio(1.6), 1.6, 'Paused view kept reduced resolution')
  budget.enabled = false
  render(20, 40)
  assert.equal(budget.ratio(1), 1)
}

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
const errors = []
const target = process.argv[2] || pathToFileURL('Pelagos.html').href
async function open(width, height, touch) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    offline: target.startsWith('file:'),
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('console', (e) => {
    if (e.type() === 'error') {
      errors.push(e.text().slice(0, 250))
      console.error(errors.at(-1))
    }
  })
  page.on('requestfailed', (request) => errors.push(request.url().slice(0, 120)))
  await page.goto(target)
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 9000 })
  return page
}
try {
  const p = await open(1440, 900, false)
  p.setDefaultTimeout(3500)
  const click = (id) => p.locator('#' + id).click()
  const get = (id) => p.locator('#' + id).textContent()
  const pause = (ms) => p.waitForTimeout(ms)
  const shot = async () =>
    Buffer.from(await p.locator('#world').evaluate((el) => el.toDataURL().split(',')[1]), 'base64')
  await click('play')
  assert.equal(await get('name'), scenes[0].name)
  const paused = await shot()
  const channel = (await sharp(paused).stats()).channels[1]
  assert(channel.stdev > 20, 'Underwater image is empty')
  assert(paused.equals(await shot()), 'Paused simulation kept moving')
  const draws = await p.locator('#world').evaluate(async (canvas) => {
    const gl = canvas.getContext('webgl2')
    const original = gl.drawElements
    let n = 0
    const frame = () => new Promise((done) => requestAnimationFrame(done))
    await frame()
    gl.drawElements = function (...args) {
      n++
      return original.apply(this, args)
    }
    try {
      for (let i = 0; i < 6; i++) await frame()
    } finally {
      delete gl.drawElements
    }
    return n
  })
  assert.equal(draws, 0, 'Stationary view kept drawing the same animals')
  await p.keyboard.press('g')
  await pause(230)
  assert(!paused.equals(await shot()), 'The current overlay did not appear while paused')
  await p.keyboard.press('g')
  await pause(120)
  assert(paused.equals(await shot()), 'Overlay altered or advanced the ocean')
  await p.keyboard.press('v')
  await p.locator('#study').waitFor()
  await p.keyboard.press('Escape')
  assert(paused.equals(await shot()), 'Paused ocean was not restored on leaving the gallery')
  await p.mouse.move(500, 500)
  await p.mouse.down()
  await p.mouse.move(640, 420, { steps: 12 })
  await p.mouse.up()
  await pause(300)
  assert(!(await shot()).equals(paused), 'Camera did not orbit')
  await click('home')
  await pause(400)
  await p.mouse.click(730, 448)
  assert(await p.locator('#pilotStart').isVisible(), '3D picking failed')
  await click('pilotStart')
  await p.keyboard.down('w')
  await pause(600)
  await p.keyboard.up('w')
  assert(parseFloat(await get('pilotDepth')) < 32)
  await click('pilotPause')
  await click('pilotPause')
  await click('leave')
  await p.keyboard.press('p')
  assert(await p.locator('#pilot').isVisible(), 'Keyboard entering pilot failed')
  await p.evaluate(() => {
    for (const options of [
      { code: 'KeyE', altKey: true },
      { code: 'KeyP', isComposing: true },
      { code: 'KeyP', ctrlKey: true },
    ])
      document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...options }))
  })
  assert.equal(await p.locator('#assist').getAttribute('aria-pressed'), 'false')
  assert(await p.locator('#pilot').isVisible(), 'Browser or IME shortcut ended piloting')
  await p.keyboard.press('Escape')
  await click('audio')
  assert.equal(await p.locator('#audio').getAttribute('aria-label'), '소리 끄기')
  await click('audio')
  const download = p.waitForEvent('download')
  await click('photo')
  const photo = await download
  assert(photo.suggestedFilename().endsWith('.png'))
  const { width, height } = await sharp(await photo.path()).metadata()
  assert.deepEqual([width, height], [1440, 900], 'Photograph kept the temporary playback resolution')
  await click('screen')
  await pause(250)
  if (await p.evaluate(() => !!document.fullscreenElement)) await click('screen')
  await click('rotate')
  assert.equal(await p.locator('#rotate').getAttribute('aria-pressed'), 'true')
  await p.mouse.move(500, 480)
  await p.mouse.wheel(0, 75)
  await p.waitForSelector('#rotate[aria-pressed=false]')
  await click('zoomIn')
  await click('zoomOut')
  await click('home')
  await click('speed')
  await click('speed')
  await click('feed')
  await pause(1700)
  await click('play')
  await click('observe')
  assert(+(await get('meals')) > 0, 'No feeding observed')
  await click('close')
  await click('settings')
  for (const key of ['labels', 'dust', 'hunt', 'quality', 'adaptive', 'currents']) {
    const toggle = p.locator('#' + key)
    const initial = await toggle.getAttribute('aria-checked')
    await click(key)
    assert.equal(await toggle.getAttribute('aria-checked'), String(initial !== 'true'))
    await click(key)
    assert.equal(await toggle.getAttribute('aria-checked'), initial)
  }
  for (const name of ['기본 개체 수', '관찰 조명', '해류 세기', '모의 시각', '자연 먹이 발생량']) {
    assert(await p.getByRole('slider', { name, exact: true }).isVisible(), name)
  }
  const residents = p.getByRole('group', { name: '외곽 상주 개체', exact: true })
  for (const name of ['추가 없음', '16마리 추가', '32마리 추가', '48마리 추가']) {
    const button = residents.getByRole('button', { name, exact: true })
    assert(await button.isVisible(), name)
    assert.equal(await button.getAttribute('aria-pressed'), String(name === '추가 없음'))
  }
  await p.locator('#flow').fill('145')
  assert.equal(await p.locator('#flow').getAttribute('aria-valuetext'), '145%')
  await p.locator('#hour').fill('735')
  assert.equal(await p.locator('#hour').getAttribute('aria-valuetext'), '12:15')
  await p.locator('#light').fill('75')
  assert.equal(await p.locator('#play').getAttribute('aria-label'), '재생')
  await pause(110)
  const dark = (await sharp(await shot()).stats()).channels[1].mean
  await p.locator('#light').fill('140')
  await pause(110)
  const lit = (await sharp(await shot()).stats()).channels[1].mean
  assert(lit > dark * 1.08, 'Light controls did not invalidate the paused frame')
  await click('clean')
  assert(!(await p.locator('#dock').isVisible()))
  await click('showUI')
  await click('play')
  await click('settings')
  await click('restart')
  await click('play')
  console.log('Orbit, picking, pause, piloting, sound, screenshot, feeding and environment controls passed')
  for (const zone of scenes) {
    if ((await p.locator('#modern').getAttribute('aria-pressed')) !== String(zone.deep))
      await click(zone.deep ? 'modern' : 'ancient')
    await p.locator('[data-zone="' + zone.slug + '"]').click()
    assert.equal(await get('name'), zone.name)
    await click('book')
    assert.equal(await p.locator('[data-species]').count(), zone.list.length)
    await click('close')
    await pause(90)
  }
  console.log(scenes.length + ' habitats passed')
  await p.goto(target + '#zone=vents&observe=isopod')
  await p.waitForFunction(() => document.getElementById('trackName').textContent === '대왕등각류')
  assert.equal(await get('name'), scenes[5].name)
  await p.keyboard.press('[')
  const previous = regions[1][regions[1].indexOf(scenes[5]) - 1]
  assert.equal(await get('name'), previous.name)
  assert.equal(await p.evaluate(() => location.hash), '#zone=' + previous.slug)
  await p.keyboard.press(']')
  assert.equal(await get('name'), scenes[5].name)
  assert.equal(await p.locator('[data-zone="vents"]').getAttribute('aria-pressed'), 'true')
  assert.equal(await p.locator('#play').getAttribute('aria-label'), '재생')
  await click('book')
  await click('all')
  assert.equal(await p.locator('[data-species]').count(), Object.keys(species).length)
  for (const [id, s] of Object.entries(species)) {
    await p.locator('[data-species="' + id + '"]').click()
    assert.equal(await p.locator('h3').textContent(), s.name)
    assert(
      await p.locator('.portrait img').evaluate(async (img) => {
        await img.decode()
        return img.naturalWidth > 100
      })
    )
    await click('back')
  }
  console.log('All ' + Object.keys(species).length + ' encyclopedia entries passed')
  await p.close()
  const m = await open(390, 844, true)
  const viewports = [
    [390, 844],
    [320, 568],
    [844, 390],
    [568, 320],
    [640, 360],
    [480, 320],
    [711, 860],
    [911, 752],
    [768, 1024],
    [1024, 768],
    [1001, 600],
    [1920, 1080],
  ]
  for (const region of ['ancient', 'modern']) {
    await m.locator('#' + region).tap()
    for (const [width, height] of viewports) {
      await m.setViewportSize({ width, height })
      await m.waitForTimeout(180)
      const issues = await m.evaluate(() => {
        const issues = []
        const controls = []
        for (const el of document.querySelectorAll('button:not(#tag)')) {
          const b = el.getBoundingClientRect()
          if (!b.width || !b.height) continue
          const name = el.id || el.textContent.trim()
          if (b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || b.x < 0 || b.y < 0)
            issues.push(name + ' outside viewport')
          if (!el.closest('header, #camera, #dock')) continue
          if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
            issues.push(name + ' clipped')
          for (const [other, a] of controls) {
            const x = Math.min(a.right, b.right) - Math.max(a.left, b.left)
            const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
            if (x > 1 && y > 1) issues.push(name + ' overlaps ' + other)
          }
          controls.push([name, b])
        }
        return issues
      })
      assert.deepEqual(issues, [], region + ' ' + width + 'x' + height + ' ' + issues.join(', '))
    }
  }
  await m.setViewportSize({ width: 390, height: 844 })
  await m.locator('#book').tap()
  await m.locator('[data-species="angler"]').tap()
  await m.locator('#pilotStart').tap()
  // Lift one finger at a time. A tap alone cannot catch steering
  // accidentally releasing the other finger's boost.
  const session = await m.context().newCDPSession(m)
  const finger = async (selector, id, dx = 0) => {
    const { x, y, width, height } = await m.locator(selector).boundingBox()
    return { id, x: x + width / 2 + dx, y: y + height / 2 }
  }
  const stick = await finger('#stick', 1, 26)
  const boost = await finger('#boost', 2)
  const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const controls = (steering, accelerating) =>
    m.waitForFunction(
      ([steer, faster]) =>
        !!document.querySelector('#stick b').style.transform === steer &&
        document.getElementById('boost').classList.contains('on') === faster,
      [steering, accelerating],
      { timeout: 2500 }
    )
  for (const first of [stick, boost]) {
    await touch('touchStart', stick, boost)
    await controls(true, true)
    await touch('touchEnd', first)
    // The boost light reflects the last simulation tick (30 Hz).
    await m.waitForTimeout(120)
    await controls(first === boost, first === stick)
    await touch('touchEnd')
    await controls(false, false)
  }
  await touch('touchStart', stick, boost)
  await controls(true, true)
  await touch('touchCancel')
  await controls(false, false)
  await session.detach()
  await m.locator('#leave').tap()
  assert.deepEqual(errors, [])
  console.log('Responsive and touch tests passed, zero console or network errors')
} finally {
  await browser.close()
}
