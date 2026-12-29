import assert from 'node:assert/strict'
import { OFFSHORE_COUNTS } from '../src/ecology/range.js'

// Apply both settings together, exactly as in a player's live dive.
export async function stockDive(page, fixed = false) {
  const stress = process.env.STRESS === '1'
  const residents = Number(process.env.RESIDENTS ?? 0)
  assert(OFFSHORE_COUNTS.includes(residents), 'Invalid RESIDENTS count')
  if (!stress && !residents && !fixed) return
  await page.locator('#settings').click()
  if (fixed) {
    const adaptive = page.locator('#adaptive')
    await adaptive.click()
    assert.equal(await adaptive.getAttribute('aria-checked'), 'false')
  }
  if (stress || residents) {
    const slider = page.locator('#population')
    const base = stress ? await slider.getAttribute('max') : await slider.inputValue()
    if (stress) await slider.fill(base)
    if (residents) await page.locator(`[data-residents="${residents}"]`).click()
    await page.locator('#applyPopulation').click()
    assert.equal(await slider.inputValue(), base)
    const population = Number(base) + residents
    assert.equal(await page.locator('#stockCounts').textContent(), '현재 ' + population + '마리')
    console.log(JSON.stringify({ population, residents }))
  }
  await page.locator('#close').click()
}
