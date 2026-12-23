import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const server = await preview({
  build: { outDir: process.argv.includes('--isolated') ? 'checks/access241' : 'dist' },
  preview: { host: '127.0.0.1', port: 4361, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1093, height: 614 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const hz = page.getByRole('slider', { name: 'Filterfrekvens', exact: true })
  const resonance = page.getByRole('slider', { name: 'Resonans', exact: true })
  async function begin() {
    if ((await button('Inräkning').getAttribute('aria-pressed')) === 'true') await click('Inräkning')
    await click('Spela in instrument')
    await page.locator('.redTime').filter({ hasText: 'Takt 1' }).waitFor()
  }
  async function track() {
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const bytes = await readFile(await download.path())
    return JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song.tracks[0]
  }
  await page.goto(server.resolvedUrls.local[0])
  await click('Spela instrument')
  await click('N-5')
  assert.equal(await button('Spela in filter').getAttribute('aria-pressed'), 'false')
  await begin()
  await hz.press('a', { delay: 100 })
  await hz.press('ArrowUp')
  await click('Avsluta tagning')
  await click('Lägg till i låten')
  const first = await track()
  assert.equal(first.instrument.cutoff, 1610)
  assert.equal(first.clips[0].sound.notes.length, 1)
  assert(!first.automation?.Filterfrekvens)
  await page.locator('.showCurves').first().click()
  await page.locator('.automationLane').press('Enter')
  await page.locator('.automationLane button').press('ArrowDown')
  const original = await track()
  assert.equal(original.automation.Volym.points.length, 1)
  await page.locator('.clip').first().press('F2')
  await click('Spela in filter')
  await begin()
  await hz.press('End')
  await hz.press('d', { delay: 100 })
  await click('Avbryt tagning')
  assert.equal(await hz.inputValue(), '1610')
  assert(await button('Spela in instrument').evaluate((e) => e === document.activeElement))
  await button('Redigera noter · 1').waitFor()
  assert.equal(
    await page
      .locator('.n5History')
      .getByText(/Filterkurva/)
      .count(),
    0,
  )
  await begin()
  await hz.press('Home')
  await resonance.press('ArrowUp')
  assert.equal(await hz.inputValue(), '40')
  await hz.press('g', { delay: 100 })
  await click('Avsluta tagning')
  await button('Redigera noter · 2').waitFor()
  assert.equal(await hz.inputValue(), '1610')
  const curve = page.locator('.n5History').getByText(/Filterkurva/)
  await curve.waitFor()
  await click('Ångra N-5')
  await button('Redigera noter · 1').waitFor()
  assert.equal(await curve.count(), 0)
  assert.equal(await resonance.inputValue(), '0.2')
  await click('Gör om N-5')
  await curve.waitFor()
  await click('Spara ändringar')
  const take = await track()
  assert.deepEqual(take.automation.Volym, original.automation.Volym)
  assert(take.automation.Filterfrekvens.points.some(([, v]) => v === 0))
  assert.equal(take.instrument.cutoff, 1610)
  assert.equal(take.instrument.resonance, 0.2)
  assert.equal(take.clips[0].sound.notes.length, 2)
  await page.locator('.autoRow select').selectOption('Filterfrekvens')
  const firstPoint = page.locator('.automationLane button').first()
  await firstPoint.press('ArrowUp')
  await click('Aktivera kurva')
  const edited = await track()
  assert(edited.automation.Filterfrekvens.disabled)
  assert.deepEqual(edited.automation.Volym, original.automation.Volym)
  assert.equal(edited.automation.Filterfrekvens.points[0][0], take.automation.Filterfrekvens.points[0][0])
  assert(edited.automation.Filterfrekvens.points[0][1] > take.automation.Filterfrekvens.points[0][1])
  await page.setViewportSize({ width: 819, height: 480 })
  await page.locator('.clip').first().press('F2')
  await click('Spela in filter')
  await begin()
  await hz.press('End')
  assert(
    await hz.evaluate((el) =>
      [el, document.querySelector('.keyboard button')].every((e) => {
        const b = e.getBoundingClientRect()
        return e.contains(document.elementFromPoint(b.x + b.width / 2, b.bottom - 6))
      }),
    ),
  )
  await click('Avbryt tagning')
  await click('Spara ändringar')
  await page.setViewportSize({ width: 1093, height: 614 })
  assert.deepEqual((await track()).automation, edited.automation)
  await page.locator('.clip').first().press('F2')
  await begin()
  await button('Avsluta tagning').press('Tab')
  assert(await button('Avbryt tagning').evaluate((e) => e === document.activeElement))
  await button('Spela in instrument').waitFor({ timeout: 15000 })
  assert(await button('Spela in instrument').evaluate((e) => e === document.activeElement))
  assert.deepEqual(errors, [])
  console.log('Noter, avbrott, ångra/gör om, separat resonans, sparad grundklang och volymkurva OK')
} finally {
  await browser.close()
  await server.close()
}
