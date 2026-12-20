import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { openDevice } from './openDevice.mjs'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0150' : process.argv.includes('--local') ? 'checks/off151' : 'dist'
let update = false
const server = await preview({
  build: { outDir },
  plugins: [
    {
      name: 'simulate-update',
      configurePreviewServer({ middlewares }) {
        middlewares.use((request, response, next) => {
          if (!update || request.url !== '/sw.js') return next()
          const worker = readFileSync(outDir + '/sw.js', 'utf8')
          response.setHeader('Content-Type', 'application/javascript')
          response.end(worker.replace(/najad-(?:\d+-)?/, 'najad-3-'))
        })
      },
    },
  ],
  preview: { host: '127.0.0.1', port: 4443, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const status = (text) => page.locator('.offline').filter({ hasText: text }).waitFor({ timeout: 90000 })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const ready = () => status('Redo offline')
  const verify = async () => {
    await openDevice(page)
    await button('Kör kontroll med ljud').click()
    await page.getByText(/Offlinepaket klart|Offlinepaketet kunde inte/).waitFor({ timeout: 120000 })
  }
  const repair = async () => {
    await status('Kontrollera offline')
    await ctx.setOffline(false)
    await page.locator('.offline').click()
    await button('Försök igen').click()
    await page.keyboard.press('Escape')
    await ready()
    await ctx.setOffline(true)
  }
  const worker = ctx.waitForEvent('serviceworker')
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await ctx.setOffline(true)
  const sw = await worker
  await page.evaluate(async () => {
    const store = await caches.open((await caches.keys())[0])
    await store.put('./unrelated', new Response('Extra'))
  })
  // An extra key keeps the count equal to the expected count even after the loss.
  await sw.evaluate(() => {
    const original = Cache.prototype.match
    Cache.prototype.match = async function (request, options) {
      const response = await original.call(this, request, options)
      if (request instanceof URL && request.pathname.endsWith('/timbres/6-72.wav')) {
        Cache.prototype.match = original
        if (!(await this.delete(request))) throw Error('Kunde inte ta bort testfilen')
      }
      return response
    }
  })
  await verify()
  const outcome = await page.locator('.pilotGrid section').first().innerText()
  assert.match(outcome, old ? /Offlinepaket klart/ : /Offlinepaketet kunde inte/)
  await status(old ? 'Redo offline' : 'Kontrollera offline')
  const read = () =>
    page.evaluate(() =>
      fetch('./timbres/6-72.wav').then(
        (r) => r.ok,
        () => false,
      ),
    )
  assert.equal(await read(), false)
  await page.keyboard.press('Escape')
  await repair()
  assert.equal(await read(), true)
  await verify()
  await page.getByLabel('Jag hörde basen i hörlurarna').check()
  await page.getByText('Grundkontrollen är klar.').waitFor()
  await ready()
  console.log(
    outDir,
    'Fil försvann under kontroll. Godkänd trots lucka:',
    old,
    'Reparation och extra nyckel OK',
  )
  // The byte content is still intact, but Chrome cannot execute a module served as HTML.
  const refused = await page.evaluate(async () => {
    const store = await caches.open((await caches.keys())[0])
    const url = document.querySelector('script[type=module]').src
    const original = await store.match(url)
    await store.put(url, new Response(original.body, { headers: { 'Content-Type': 'text/html' } }))
    return import(url + '?broken').then(
      () => false,
      () => true,
    )
  })
  assert.equal(refused, true)
  if (old) {
    await page.waitForTimeout(600)
    await ready()
    assert(await page.getByText('Grundkontrollen är klar.').isVisible())
  } else {
    await status('Kontrollera offline')
    await page.getByText('Grundkontrollen är klar.').waitFor({ state: 'detached' })
    await page.keyboard.press('Escape')
    await repair()
    await page.reload()
    await ready()
  }
  console.log(outDir, 'Felaktig modul avvisad av Chrome. Kvarstående grönt besked:', old)
  if (!old) {
    // The undamaged older active cache cannot vouch for a waiting release.
    update = true
    await ctx.setOffline(false)
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update()
    })
    await status('Uppdatering klar')
    await page.reload()
    await status('Uppdatering klar')
    await verify()
    assert.match(await page.locator('.pilotGrid section').first().innerText(), /Offlinepaketet kunde inte/)
    assert.equal(await page.getByLabel('Jag hörde basen i hörlurarna').count(), 0)
    console.log('Väntande uppdatering spärrar klartecken från föregående version även efter omladdning')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
