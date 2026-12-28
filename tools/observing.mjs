// Use the same packaged, network-disconnected file a visitor opens.
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { evidence } from '../src/fauna/evidence.js'
const target = process.env.URL || pathToFileURL('Pelagos.html').href
const dest = process.argv[2]
if (dest) await mkdir(dest, { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
const errors = []
const page = await browser.newPage({
  viewport: { width: 1280, height: 800 },
  hasTouch: true,
  offline: target.startsWith('file:'),
})
page.setDefaultTimeout(11000)
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error' || /WebGL.*(INVALID|lost|feedback)/i.test(m.text()))
    errors.push(m.text().slice(0, 170))
})
page.on('requestfailed', (r) => errors.push(r.url().slice(0, 90)))
const el = (id) => page.locator('#' + id)
const click = (id) => el(id).click()
const read = (id) => el(id).textContent()
const key = (k) => page.keyboard.press(k)
const pressed = async (id) => (await el(id).getAttribute('aria-pressed')) === 'true'
const turn = () =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  )
const picture = async (name) => {
  if (dest) {
    await page.waitForTimeout(350)
    await page.screenshot({ path: dest + '/' + name + '.jpg', quality: 90 })
  }
}
async function onScreen(id, w, h) {
  const box = await el(id).boundingBox()
  assert(
    box && box.x >= -0.5 && box.y >= -0.5 && box.x + box.width <= w + 0.5 && box.y + box.height <= h + 0.5,
    id + ' ' + w + 'x' + h + ' ' + JSON.stringify(box)
  )
}
async function research(id) {
  const detail = page.locator('.research')
  await detail.locator('summary').click()
  assert((await detail.innerText()).includes(evidence[id].scope))
  const links = await detail
    .locator('a')
    .evaluateAll((nodes) => nodes.map((a) => [a.getAttribute('href'), a.rel, a.target]))
  assert.deepEqual(
    links,
    evidence[id].sources.map((s) => [s.url, 'noopener noreferrer', '_blank'])
  )
}
async function count(n) {
  await page.locator('[data-count="' + n + '"]').click()
  assert.equal(await el('population').inputValue(), String(n))
  await click('applyPopulation')
  await page.waitForFunction((n) => document.getElementById('stockCounts')?.textContent === n + ' / ' + n, n)
  await page.locator('#census summary').click()
  await page.waitForFunction(() => document.querySelector('#speciesCounts b')?.textContent)
  const sizes = await page.locator('#speciesCounts b').allTextContents()
  assert.equal(
    sizes.reduce((sum, x) => sum + Number(x.split('/')[1]), 0),
    n
  )
}
try {
  await page.goto(target)
  await el('loading').waitFor({ state: 'detached' })
  await click('play')
  await key('m')
  await click('mapSettings')
  await count(12)
  await count(96)
  await el('productivity').fill('0')
  assert.equal(await read('productivityVal'), '0%')
  await picture('population')
  await click('close')
  await key('m')
  assert.equal(await read('mapCount'), '96마리')
  await page.locator('[data-site="2"]').click()
  assert.equal(await read('mapPlace'), '북동쪽 먹이터')
  assert(await el('mapFollow').isEnabled())
  await picture('survey')
  await click('mapFollow')
  await key('m')
  await el('chart').focus()
  await key('ArrowDown')
  assert.equal(await read('mapPlace'), '선택 지점')
  await click('mapWeb')
  await el('webSpecies').selectOption('anomalocaris')
  await key('g')
  await el('webSpecies').selectOption('anomalocaris')
  await research('anomalocaris')
  assert(await page.locator('[data-node="marrella"]').count())
  assert.equal(await page.locator('[data-node="trilobite"]').count(), 0)
  await picture('web')
  await page.locator('[data-node=marrella]').click()
  assert.equal(await el('webSpecies').inputValue(), 'marrella')
  await click('webSubject')
  await research('marrella')
  await click('close')
  await key('m')
  await page.locator('[data-site="1"]').click()
  await click('mapPulse')
  await click('play')
  await key('m')
  await click('mapFeed')
  await click('play')
  await key('r')
  await key('z')
  await click('crushLab')
  await el('replayBar').waitFor()
  assert(await pressed('macro'))
  assert.equal(await read('replayType'), '가상 실험')
  assert.equal(await page.locator('#biteMarks i').count(), 3)
  await el('replaySeek').fill('618')
  await turn()
  const at = await el('replaySeek').inputValue()
  await key('.')
  await turn()
  assert(Number(await el('replaySeek').inputValue()) > Number(at))
  await key(',')
  await turn()
  assert.equal(await el('replaySeek').inputValue(), at)
  await click('loopMeal')
  assert(await pressed('loopMeal'))
  await el('replaySeek').fill('999')
  await click('replayPlay')
  await page.waitForFunction(() => +document.getElementById('replaySeek').value < 500)
  await click('loopMeal')
  assert(!(await pressed('loopMeal')))
  await key('d')
  await el('replaySeek').fill('596')
  await turn()
  const frame = async () => el('world').evaluate((c) => c.toDataURL('image/jpeg', 0.48))
  const first = await frame()
  await key('a')
  await turn()
  assert((await read('mealAngle')).includes('옆면'))
  assert.notEqual(await frame(), first)
  await key('h')
  assert(!(await el('replayBar').isVisible()))
  await key('Escape')
  assert(await el('replayBar').isVisible())
  await key('z')
  assert(!(await pressed('macro')) && !(await el('mealAngle').isVisible()))
  await key('z')
  await key('Escape')
  await click('slipLab')
  assert.match(await read('replayName'), /놓치기/)
  assert.equal(await page.locator('#biteMarks i').count(), 0)
  await key('Escape')
  await click('close')
  await page.goto(target + '#zone=hadal')
  await page.waitForFunction(() => document.getElementById('name').textContent === '초심해 해구')
  await key('m')
  assert(await el('mapOdor').isChecked())
  await el('mapOdor').uncheck()
  await click('mapSettings')
  assert.equal(await el('population').inputValue(), '96')
  assert.equal(await el('productivity').inputValue(), '0')
  await click('close')
  console.log('Population, map, sources, food web, recent controls, paired trials and loop passed')
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [844, 390],
    [768, 1024],
    [1360, 825],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto(target + '#zone=cambrian&encounter=anomalocaris&event=crush')
    await el('replayBar').waitFor()
    await el('replaySeek').fill('549')
    await turn()
    for (const id of [
      'mealAngle',
      'replaySeek',
      'repeatMeal',
      'loopMeal',
      'backToLive',
      'replayRate',
      'macro',
      'paths',
      'replayPlay',
      'replayAudio',
    ])
      await onScreen(id, width, height)
    await picture('bite' + width)
    await el('mealAngle').tap()
    assert.match(await read('mealAngle'), /옆면/)
    await el('backToLive').tap()
    await el('survey').tap()
    await el('chart').tap()
    await el('mapSettings').tap()
    if (width === 320) {
      await count(12)
      await picture('mobile-settings')
    }
    await click('close')
    await el('mealWatch').tap()
    await picture('meals' + width)
    await el('liveMouth').tap()
    await key('Escape')
    assert.equal(await el('world').evaluate((c) => c.getContext('webgl2').getError()), 0)
  }
  console.log('Touch controls, keyboard and close-up framing controls fit five screen sizes')
  // Give the arrival and emission time to enter the recording before
  // seeking across the pulse. This also exercises the rendered arm tips.
  await page.goto('about:blank')
  await page.goto(target + '#zone=midnight&observe=vampire')
  await el('loading').waitFor({ state: 'detached' })
  await page.waitForFunction(() => document.getElementById('trackName').textContent === '흡혈오징어')
  if ((await el('play').getAttribute('aria-label')) === '재생') await key('Space')
  await page.waitForTimeout(1200)
  await key('w')
  await key('o')
  const mucus = page.getByRole('button', { name: /푸른 발광 점액 분비/ }).first()
  await mucus.waitFor()
  await page.waitForTimeout(850)
  await mucus.click()
  await el('replayBar').waitFor()
  assert.match(await read('replayName'), /흡혈오징어.*푸른 발광 점액/)
  await el('replaySeek').fill('825')
  await turn()
  await picture('mucus')
  await key('Escape')
  await key('Escape')
  await page.goto(target + '#zone=fall&observe=osedax')
  await page.waitForFunction(() => document.getElementById('name').textContent === '고래의 무덤')
  await key('o')
  await page.waitForFunction(() => document.getElementById('boneUse')?.textContent.includes('미생물 분해'))
  assert.match(await read('boneUse'), /뼈먹이벌레 흡수/)
  assert.equal(await el('world').evaluate((c) => c.getContext('webgl2').getError()), 0)
  assert.deepEqual(errors, [])
  console.log('Vampire squid mucus replay and whale-fall nutrient display passed offline')
} finally {
  if (errors.length) console.error(errors)
  await picture('last')
  await browser.close()
}
