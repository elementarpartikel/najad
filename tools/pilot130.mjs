import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const port = 4323
const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0123' : 'dist' },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  const errors = []
  const open = async () => {
    const page = await ctx.newPage()
    page.on('pageerror', (err) => errors.push(err.message))
    const button = (name) => page.getByRole('button', { name, exact: true })
    const click = (name) => button(name).click()
    const status = (text) => page.locator('.pilotPanel').getByText(text).waitFor({ timeout: 15000 })
    await page.goto('http://127.0.0.1:' + port)
    await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
    await ctx.setOffline(true)
    await click('Arkiv')
    await page.locator('.dropdown').getByText('Lärarverktyg').click()
    await click('Pilot')
    return { page, click, button, status }
  }
  const first = await open()
  const read = () =>
    first.page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open('najad-studio')
          request.onerror = () => reject(request.error)
          request.onsuccess = () => {
            const db = request.result
            const get = db.transaction('session').objectStore('session').get('pilot:restart')
            get.onsuccess = () => resolve(get.result)
            get.onerror = () => reject(get.error)
            db.close()
          }
        }),
    )
  await first.click('Kör kontroll med ljud')
  await first.page.getByLabel('Jag hörde basen i hörlurarna').check({ timeout: 90000 })
  const prepare = async () => {
    await first.click('Förbered omstartsprov')
    await first.status('Provmarkören är sparad')
    return read()
  }
  const original = await prepare()
  const second = await open()
  await second.status('Provmarkören finns kvar')
  await first.page.bringToFront()
  await first.click('Rensa provmarkör')
  await first.status('Provmarkören är borttagen')
  const newer = await prepare()
  assert.notDeepEqual(original, newer)
  await second.page.bringToFront()
  await second.click('Rensa provmarkör')
  await second.status(old ? 'Provmarkören är borttagen' : 'En annan flik har ändrat provmarkören')
  assert.deepEqual(await read(), old ? undefined : newer)
  console.log('Nyare markör bevarad efter rensning från gammal flik', !old)
  if (!old) {
    await second.click('Rensa provmarkör')
    await second.status('Provmarkören är borttagen')
    assert.equal(await read(), undefined)
    // Both dialogs have now seen an empty slot. Only the first may prepare it.
    await second.click('Kör kontroll med ljud')
    await second.page.getByLabel('Jag hörde basen i hörlurarna').check({ timeout: 90000 })
    await first.page.bringToFront()
    await first.click('Rensa provmarkör')
    await first.status('En annan flik har ändrat provmarkören')
    const prepared = await prepare()
    await second.page.bringToFront()
    await second.click('Förbered omstartsprov')
    await second.status('En annan flik har ändrat provmarkören')
    assert.deepEqual(await read(), prepared)
    assert.equal(
      await second.button('Förbered omstartsprov').count(),
      0,
      'Visa befintlig markör efter kollision',
    )
    assert.equal(await second.button('Bekräfta omstart utan wifi').count(), 0)
    await second.page.close()
    const { page, click } = first
    await page.bringToFront()
    const [download] = await Promise.all([page.waitForEvent('download'), click('Hämta provrapport')])
    const text = readFileSync(await download.path(), 'utf8')
    assert.match(text, /Provfil – ej genomfört/)
    assert.match(text, /Mikrofon – ej genomfört/)
    assert(!text.includes(newer.bootId))
    for (const width of [1024, 768, 480]) {
      await page.setViewportSize({ width, height: 650 })
      if (width < 1024)
        await page.evaluate(() => document.documentElement.classList.add('moreContrast', 'largeRead'))
      await page.locator('dialog').evaluate((el) => (el.scrollTop = 0))
      const overflow = await page
        .locator('dialog, .pilotGrid, .pilotGrid section')
        .evaluateAll((nodes) =>
          nodes
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.className || el.getAttribute('aria-label')),
        )
      assert.deepEqual(overflow, [], String(width) + ': ' + overflow.join(','))
      await page.screenshot({ path: 'checks/pilot130-' + width + '.png', animations: 'disabled' })
      if (width === 1024) {
        await page.locator('.pilotReport').scrollIntoViewIfNeeded()
        await page.mouse.move(0, 0)
        await page.screenshot({ path: 'checks/pilot130-report.png', animations: 'disabled' })
      }
    }
    await page.getByRole('button', { name: 'Hämta provfil' }).focus()
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Testa mikrofon')
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'hidden' })
    console.log('Rapport utan frivilliga prov, små skärmar, fokus och Escape OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
