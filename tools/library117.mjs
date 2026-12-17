import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const measure = process.argv.includes('--measure')
const server = await preview({
  build: { outDir: old ? 'checks/version-0116' : 'dist' },
  preview: { port: 4262, strictPort: true, host: '127.0.0.1' },
})
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, permissions: ['microphone'] })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const rows = page.locator('.sounds .sound')
  const clips = page.locator('.clip')
  const search = page.getByLabel('Sök loopar och ljud')
  const cdp = await page.context().newCDPSession(page)
  if (measure) await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  await page.goto('http://127.0.0.1:4262/')
  await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  await page.context().setOffline(true)
  await page.reload()
  await btn('Alla').click()
  const favorite = btn('Favorit Boom Bap')
  const add = btn('Lägg till Boom Bap')
  if (measure) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    // Measure the DOM update within Chrome, excluding driver polling. No timing threshold.
    for (const count of [40, 240]) {
      while ((await rows.count()) < count) await btn('Visa fler').evaluate((el) => el.click())
      assert.equal(await rows.count(), count)
      for (const label of ['Metronom', 'Favorit Boom Bap']) {
        const times = await btn(label).evaluate(async (el) => {
          const samples = []
          for (let i = 0; i < 10; i++) {
            await new Promise(requestAnimationFrame)
            const start = performance.now()
            const previous = el.getAttribute('aria-pressed')
            el.click()
            await Promise.resolve()
            if (el.getAttribute('aria-pressed') === previous) throw Error('Knappen bytte inte läge')
            if (i >= 2) samples.push(Math.round((performance.now() - start) * 10) / 10)
          }
          return samples
        })
        const sorted = times.slice().sort((a, b) => a - b)
        console.log({ old, count, label, times, medianMs: (sorted[3] + sorted[4]) / 2 })
      }
    }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  }
  await favorite.press('Space')
  assert.equal(await favorite.getAttribute('aria-pressed'), 'true')
  assert(await favorite.evaluate((el) => document.activeElement === el))
  await btn('Visa bara favoriter').click()
  assert.equal(await rows.count(), 1)
  await btn('Lyssna på Boom Bap').press('Enter')
  await btn('Stoppa Boom Bap').press('Enter')
  await btn('Lyssna på Boom Bap').waitFor()
  // The same mounted row must see each commit, including the new recording state.
  await add.press('Enter')
  await add.press('Enter')
  assert.equal(await clips.count(), 2)
  await btn('Ändra tempo').click()
  await page.getByLabel('Värde').fill('124')
  await btn('Spara').click()
  assert.match(await add.innerText(), /90 BPM/)
  await btn('Visa bara favoriter').click()
  assert.match(await btn('Lägg till Velvet Bass').innerText(), /124 BPM/)
  await btn('Spela in').click()
  await btn('Avsluta inspelning').waitFor()
  await add.press('Enter')
  assert.equal(await clips.count(), 2)
  await page.waitForFunction(() => document.querySelector('.timer').textContent >= '00:01:00')
  await btn('Avsluta inspelning').click()
  await clips.nth(2).waitFor()
  await add.press('Enter')
  assert.equal(await clips.count(), 4)
  await btn('Ljudpaket').click()
  await search.fill('norrsken')
  await page.locator('.packName').click()
  assert.equal(await rows.count(), 4)
  await btn('Lägg till Norrsken · Melodi').click()
  await btn('Instrument').click()
  await search.fill('violin')
  await btn('Spela med Fiol').press('Enter')
  await btn('A4, steg 1').click()
  await btn('Lägg till i låten').click()
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.reload()
  await clips.nth(5).waitFor()
  assert.equal(await clips.count(), 6)
  assert.equal(await favorite.getAttribute('aria-pressed'), 'true')
  assert.deepEqual(errors, [])
  console.log('Ljudbibliotek offline, tangentbord, favoriter, inspelning och återöppning OK')
} finally {
  await browser.close()
  await server.close()
}
