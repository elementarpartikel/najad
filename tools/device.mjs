import { openDevice } from './openDevice.mjs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const port = 4186
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
const page = await ctx.newPage()
const cdp = await ctx.newCDPSession(page)
await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
const errors = []
page.on('pageerror', (err) => {
  errors.push(err.message)
  console.error(err.message)
})
const by = (name) => page.getByRole('button', { name, exact: true })
const btn = (name) => by(name).click()
const shot = (name) => page.screenshot({ path: 'checks/' + name + '.png' })
const key = (k) => page.keyboard.press(k)
try {
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await btn('Lägg till Norrsken · Melodi')
  await page.locator('.clip').waitFor()
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()

  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  page.setDefaultTimeout(5800)
  await by('Musikmallar').waitFor()

  const noOverflow = async () =>
    assert(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await key('Tab')
  assert(await by('Hoppa till tidslinjen').evaluate((el) => el === document.activeElement))
  await key('Enter')
  assert(
    await page
      .locator('.clip')
      .first()
      .evaluate((el) => el === document.activeElement),
  )
  await key('Enter')
  await key('F2')
  await page.locator('dialog').waitFor()
  await key('Escape')
  await btn('Arkiv')
  await btn('Tillgänglighet')
  await shot('access10')
  for (const box of await page.locator('dialog input[type=checkbox]').all()) await box.check()
  await noOverflow()
  await page.reload()
  await page.locator('html.still.moreContrast.largeRead').waitFor()
  // Reload starts a new service worker check. The device check requires the
  // current page to be ready, even if the previous page already was.
  await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  await btn('Musikmallar')
  await page.locator('.templates').waitFor()
  await shot('contrast10')
  await noOverflow()
  await btn('Stäng')
  await btn('Arkiv')
  await btn('Tillgänglighet')
  for (const box of (await page.locator('dialog input[type=checkbox]').all()).slice(0, 3)) await box.uncheck()
  await btn('Stäng')
  console.log('Keyboard, access settings, persistence OK')
  await openDevice(page)
  await btn('Kör kontroll med ljud')
  await page.locator('dialog input[type=checkbox]').check({ timeout: 20000 })
  await page.getByText('Grundkontrollen är klar.', { exact: false }).waitFor()
  await shot('pilot10')
  const [guide] = await Promise.all([
    ctx.waitForEvent('page'),
    page.locator('a[href="./pilot.html"]').click(),
  ])
  await guide.locator('article').last().waitFor()
  assert.equal(await guide.locator('article').count(), 1)
  await guide.getByRole('heading', { name: 'Installera och använd Najad offline' }).waitFor()
  await guide.emulateMedia({ media: 'print' })
  await guide.setViewportSize({ width: 680, height: 1009 })
  const heights = await guide.locator('article').evaluateAll((nodes) => nodes.map((el) => el.offsetHeight))
  console.log('A4, höjd per sida med 15 mm marginal', heights)
  assert(heights.every((h) => h < 1009))
  await guide.close()
  await key('Escape')
  await page.locator('dialog').waitFor({ state: 'detached' })
  // Remove just the guide in this temporary browser context to simulate an incomplete install.
  assert(
    await page.evaluate(async () => {
      const [key] = await caches.keys()
      return (await caches.open(key)).delete('./pilot.html')
    }),
  )
  await openDevice(page)
  await btn('Kör kontroll med ljud')
  await page.getByText(/Offlinepaketet kunde inte verifieras/).waitFor({ timeout: 120000 })
  assert.equal(await page.locator('.pilotPanel input[type=checkbox]').count(), 0)
  console.log('Offlineguide, enhetskontroll och varning vid ofullständig cache OK')
  assert.deepEqual(errors, [])
} catch (err) {
  await shot('pilot-error')
  console.log((await page.locator('body').innerText()).slice(-790))
  throw err
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
