// Exercise the actual portable application, including IDB Blob lifetimes
// across reloads, independent browser contexts and no network access.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { species } from '../src/data.js'

const base = process.argv[2] || pathToFileURL('Pelagos.html').href
const target = base + '#zone=midnight&observe=angler'
const mesa = process.env.LIBGL_ALWAYS_SOFTWARE === '1'
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  args: mesa ? ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] : [],
})
const errors = []
async function create(width = 1220, height = 770, context) {
  context ??= await browser.newContext({
    offline: base.startsWith('file:'),
    viewport: { width, height },
    hasTouch: width < 700,
  })
  const p = await context.newPage()
  p.setDefaultTimeout(mesa ? 120_000 : 20_000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 210))
  })
  p.on('requestfailed', (r) => errors.push(r.failure().errorText + ' ' + r.url().slice(0, 120)))
  return p
}
async function ready(p) {
  await p.locator('#loading').waitFor({ state: 'detached' })
  await p.locator('#trackName').filter({ hasText: species.angler.name }).waitFor()
}
async function read(p) {
  return p.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('pelagos-journal')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const get = (name) =>
      new Promise((resolve, reject) => {
        const r = db.transaction(name).objectStore(name).getAll()
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => reject(r.error)
      })
    const entries = await get('entries')
    const photos = (await get('photos')).map(({ image, thumb, ...rest }) => ({
      ...rest,
      binary: image instanceof Blob ? 'blob' : 'bytes',
      size: image.size ?? image.bytes.byteLength,
      small: thumb.size ?? thumb.bytes.byteLength,
    }))
    db.close()
    return { entries, photos, angler: entries.find((row) => row.species === 'angler') }
  })
}
const visible = (page, selector) => page.locator(selector).waitFor()
const active = async (page) => {
  await visible(page, '#shutter:enabled')
  assert.equal(await page.locator('#frameName').textContent(), species.angler.name)
}
async function fits(p, selector) {
  assert(
    await p.locator(selector).evaluate((e) => {
      const r = e.getBoundingClientRect()
      return (
        r.top >= 0 && r.bottom <= innerHeight + 1 && r.width > 0 && r.right <= innerWidth + 1 && r.left >= 0
      )
    }),
    selector + ' outside viewport'
  )
}
async function download(p, selector) {
  const saved = p.waitForEvent('download')
  await p.click(selector)
  return saved
}
try {
  const p = await create()
  await p.addInitScript(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'photos' && window.simulateFull) throw new DOMException('Quota', 'QuotaExceededError')
      if (this.name === 'photos' && window.rejectBlobs && args[0].image instanceof Blob)
        throw new DOMException('Cannot store Blob', 'UnknownError')
      return Reflect.apply(put, this, args)
    }
  })
  await p.goto(target)
  await ready(p)
  await p.click('#play')
  await visible(p, '#journal.new')
  await p.keyboard.press('j')
  await visible(p, '#fieldBook[open]')
  const entry = '.j-card[data-id=angler]'
  await visible(p, entry + ':not(.unseen)')
  assert.equal(await p.locator('.j-card').count(), Object.keys(species).length)
  await p.fill('#j-search', species.angler.latin)
  assert.equal(await p.locator('.j-card').count(), 1)
  await p.selectOption('#j-filter', 'blank')
  await p.click(entry)
  assert.match(await p.locator('.j-first').innerText(), /첫 발견/)
  await p.click('[data-j=close]')
  const first = (await read(p)).angler.first
  // A live pulse causes a sustained threat display. Pause during it and
  // capture the same visible individual twice, retaining the first sighting.
  // Software rendering can outlast the toast while we wait for the journal.
  // Record each change in the page so a late read cannot hide an early overwrite.
  const notices = await p.evaluateHandle(() => {
    const toast = document.getElementById('toast')
    const history = []
    const observer = new MutationObserver(() => {
      if (toast.classList.contains('visible'))
        history.push({ text: toast.textContent, at: performance.now() })
    })
    observer.observe(toast, { childList: true })
    return { history, observer }
  })
  await p.keyboard.press('w')
  await p.keyboard.press('w')
  // Pause on the live pose. The journal can finish saving after the display ends.
  const threat = /입과 유인돌기 펼치기|입 벌리고 멈추기/
  await p.locator('#trackMode').filter({ hasText: threat }).waitFor()
  await p.click('#play')
  await p.waitForFunction(() => document.getElementById('journalLive').textContent.includes('위협 반응'))
  await p.waitForFunction(({ history }) => history.length >= 3, notices)
  const [pulse, cooldown, discovery] = await notices.evaluate(({ history, observer }) => {
    observer.disconnect()
    return history
  })
  await notices.dispose()
  assert.match(pulse.text, /물결이 퍼집니다/)
  assert.match(cooldown.text, /먼저 보낸 물결/)
  assert.match(discovery.text, /희귀 행동 기록.*위협 반응/)
  const elapsed = Math.round(discovery.at - cooldown.at)
  assert(elapsed >= 2000, `Discovery replaced the pulse notice after ${elapsed} ms`)
  console.log(`Pulse feedback preceded the threat notice by ${elapsed} ms`)
  await p.click('#toast button')
  const film = '.j-note[data-behavior=display][open] .j-screen'
  await visible(p, film + ' canvas')
  await p.waitForFunction((selector) => document.querySelector(selector).valueAsNumber > 0.1, film + ' input')
  await p.click(film + ' .j-toggle')
  assert.equal(await p.locator(film + ' .j-toggle').getAttribute('aria-label'), '재생')
  const frame = async (at) => {
    await p.fill(film + ' input', String(at))
    return p.locator(film + ' canvas').screenshot()
  }
  const idle = await frame(0.3)
  const display = await frame(2.7)
  assert(!idle.equals(display), 'Threat display should visibly change the rendered pose')
  assert.equal(await p.locator(film + ' input').inputValue(), '2.7')
  await p.click(film + ' .j-restart')
  assert.equal(await p.locator(film + ' .j-toggle').getAttribute('aria-label'), '일시정지')
  await p.click('[data-j=close]')
  assert.equal(await p.locator('#fieldBook canvas').count(), 0)
  await p.keyboard.press('k')
  await active(p)
  assert.match(await p.locator('#frameMode').innerText(), threat)
  assert.equal(await p.evaluate(() => document.activeElement.id), 'shutter')
  assert.equal(await p.locator('#framePause').getAttribute('aria-label'), '재생')
  await p.click('#frameGrid')
  assert(await p.locator('#frameLines').isHidden())
  await p.click('#frameMacro')
  await p.waitForTimeout(390)
  await active(p)
  await p.keyboard.press('Space')
  await visible(p, '#photoProof[open]')
  assert.match(await p.locator('#photoProof .j-facts').innerText(), /°C/)
  assert.match(await p.locator('#photoProof .j-chips').innerText(), /위협 반응/)
  await p.click('#retake')
  assert.equal((await read(p)).photos.length, 0)
  await active(p)
  await p.click('#shutter')
  const jpg = await download(p, '#printShot')
  const image = sharp(await jpg.path())
  const { width, height } = await image.metadata()
  assert.deepEqual([width, height], [1220, 770])
  assert((await image.stats()).channels.some((c) => c.stdev > 10))
  await p.evaluate(() => {
    window.simulateFull = true
  })
  await p.click('#saveShot')
  await visible(p, '#proofMessage.problem')
  assert.match(await p.locator('#proofMessage').innerText(), /저장 공간/)
  assert.equal((await read(p)).photos.length, 0)
  await p.evaluate(() => {
    window.simulateFull = false
  })
  await p.click('#saveShot')
  await p.locator('#photoProof').waitFor({ state: 'hidden' })
  const saved = await read(p)
  assert.equal(saved.photos.length, 1)
  assert.deepEqual(saved.angler.first, first)
  const photo = saved.photos[0]
  assert.equal(photo.binary, 'blob')
  assert(photo.size > photo.small && photo.small > 500)
  assert.equal(photo.shot.zone, 'midnight')
  assert.equal(photo.shot.individual, first.individual)
  assert.equal(photo.shot.behavior, 'display')
  assert(Math.abs(photo.shot.depth - 1200) < 6)
  assert.equal(photo.shot.temperature, 4)
  assert(photo.shot.date >= first.date && photo.moments.includes('display'))
  assert(saved.angler.notes.display)
  assert.equal(saved.angler.cover, photo.id)
  const other = await create(undefined, undefined, p.context())
  await other.goto(target)
  await ready(other)
  await other.click('#play')
  await other.click('#journal')
  await other.click('[data-id=album]')
  assert.equal(await other.locator('.j-photo').count(), 1)
  await other.click('[data-j=close]')
  await p.bringToFront()
  await p.click('#framePause')
  assert.equal(await p.locator('#framePause').getAttribute('aria-label'), '일시정지')
  await p.click('#framePause')
  assert.equal(await p.locator('#framePause').getAttribute('aria-label'), '재생')
  assert.equal(await p.evaluate(() => document.activeElement.id), 'shutter')
  await p.click('#frameFocus')
  await p.waitForTimeout(300)
  await p.click('#shutter')
  await p.locator('#setCover').uncheck()
  // Private WebKit sessions can store typed bytes but reject Blob writes.
  // Keep the first photo in its original format to exercise mixed reloads.
  await p.evaluate(() => {
    window.rejectBlobs = true
  })
  await p.click('#saveShot')
  await p.click('#frameAlbum')
  const second = (await read(p)).photos.find((item) => item.id !== photo.id)
  assert.equal(second.binary, 'bytes')
  assert(second.size > second.small && second.small > 500)
  assert.equal((await read(p)).angler.cover, photo.id)
  assert.equal(await p.locator('.j-photo').count(), 2)
  await p.click('.j-photo[data-id="' + second.id + '"]')
  await p.click('[data-j=cover]')
  await visible(p, '.j-inuse')
  assert.equal((await read(p)).angler.cover, second.id)
  // Reopen the other tab's existing journal without reloading the app.
  await other.bringToFront()
  await other.click('#journal')
  await other.click(entry)
  await other.locator('.j-feature [data-full]').evaluate((el) => el.decode())
  assert.equal(await other.locator('.j-feature [data-full]').getAttribute('data-picture'), second.id)
  assert.equal(await other.locator('.j-photo').count(), 2)
  await other.close()
  await p.bringToFront()
  // The ordinary guide may already be visible when a large local
  // library finishes loading. Hold only its first database response.
  await p.addInitScript(() => {
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (...args) {
      const request = Reflect.apply(open, this, args)
      if (args[0] === 'pelagos-journal') {
        IDBFactory.prototype.open = open
        request.addEventListener('success', (e) => {
          e.stopImmediatePropagation()
          window.resumeJournal = () => request.onsuccess()
        })
      }
      return request
    }
  })
  await p.reload()
  await ready(p)
  await p.click('#play')
  await p.click('#book')
  await visible(p, '[data-species=angler] img:not(.personal)')
  await p.waitForFunction(() => window.resumeJournal !== undefined)
  await p.evaluate(() => window.resumeJournal())
  await p.locator('[data-species=angler] img.personal').evaluate((el) => el.decode())
  await p.click('[data-species=angler]')
  await p.click('#journalLink')
  await p.locator('.j-feature [data-full]').evaluate((el) => el.decode())
  assert.equal(await p.locator('.j-feature [data-full]').getAttribute('data-picture'), second.id)
  await p.click('[data-j=back]')
  await p.click('[data-id=notes]')
  await p.selectOption('#j-filter', 'shot')
  await p.locator('.j-note').filter({ hasText: '위협 반응' }).locator('summary').click()
  await visible(p, '.j-body [data-j=photo]')
  await visible(p, film + ' canvas')
  await p.click('[data-j=manage]')
  const archive = await download(p, '[data-j=backup]')
  const bytes = await readFile(await archive.path())
  assert(bytes.length > photo.size + second.size)
  assert.match(archive.suggestedFilename(), /\.pelagos$/)
  await p.close()
  console.log(
    'Live discovery, threat, retake, quota rollback, photo metadata, cover and browser reload passed'
  )

  const phone = await create(390, 844)
  await phone.goto(base + '#zone=cambrian&observe=pikaia')
  await phone.locator('#loading').waitFor({ state: 'detached' })
  await phone.click('#play')
  await phone.click('#journal')
  await phone.click('[data-j=manage]')
  const load = async (buffer) =>
    phone.setInputFiles('#j-file', { buffer, name: 'dive.pelagos', mimeType: 'application/octet-stream' })
  await load(bytes.subarray(0, bytes.length - 20))
  await visible(phone, '#j-message.problem')
  assert.equal((await read(phone)).photos.length, 0)
  for (let i = 0; i < 2; i++) {
    await load(bytes)
    await phone.locator('#j-message').filter({ hasText: '복원 완료' }).waitFor()
    const restored = (await read(phone)).photos
    assert.equal(restored.length, 2)
    const cover = restored.find((item) => item.id === second.id)
    assert.equal(cover.binary, 'blob')
    assert.equal(cover.size, second.size)
    assert.equal(cover.small, second.small)
  }
  await phone.click('[data-j=back]')
  await phone.emulateMedia({ reducedMotion: 'reduce' })
  await phone.click('[data-id=notes]')
  await phone.click('.j-note[data-behavior=display] summary')
  await visible(phone, film + ' canvas')
  await fits(phone, film + ' canvas')
  await fits(phone, film + ' .j-transport')
  assert.equal(await phone.locator(film + ' input').inputValue(), '0')
  assert.equal(await phone.locator(film + ' .j-toggle').getAttribute('aria-label'), '재생')
  await phone.click(film + ' .j-toggle')
  await phone.waitForFunction(
    (selector) => document.querySelector(selector).valueAsNumber > 0,
    film + ' input'
  )
  await phone.click('[data-id=album]')
  assert.equal(await phone.locator('#fieldBook canvas').count(), 0)
  await phone.click('.j-photo[data-id="' + second.id + '"]')
  await phone.click('[data-j=delete]')
  await phone.click('[data-j=cancelDelete]')
  assert.equal((await read(phone)).photos.length, 2)
  await phone.click('[data-j=delete]')
  await phone.click('[data-j=confirmDelete]')
  await visible(phone, '.j-photo')
  assert.equal((await read(phone)).angler.cover, photo.id)
  assert((await read(phone)).angler.notes.display)
  await phone.click('[data-j=camera]')
  await phone.click('#shutter')
  await fits(phone, '#saveShot')
  await phone.setViewportSize({ width: 320, height: 600 })
  await fits(phone, '#retake')
  await phone.setViewportSize({ width: 844, height: 390 })
  await fits(phone, '#saveShot')
  await phone.click('#saveShot')
  await phone.click('#frameExit')
  await phone.close()
  console.log(
    'Cross-browser backup, invalid files, duplicate restore, deletion and small mobile layouts passed'
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
