import { openDevice } from './openDevice.mjs'
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'

// Fault-inject a real installation at a nested scope. Only serve files listed by the build.
const worker = fs.readFileSync('dist/sw.js', 'utf8')
const files = JSON.parse(worker.match(/files=(\[.*?\]), integrity=/)[1])
let wrong = true,
  release = 1,
  soundRequests = 0,
  attempts = 0
const server = createServer((req, res) => {
  const key = decodeURIComponent(req.url.slice('/najad/'.length)) || 'index.html'
  if (!req.url.startsWith('/najad/') || (!files.includes(key) && key !== 'sw.js')) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Saknas')
    return
  }
  res.setHeader('Cache-Control', 'no-store')
  const type = {
    html: 'text/html',
    js: 'application/javascript',
    css: 'text/css',
    svg: 'image/svg+xml',
    webmanifest: 'application/manifest+json',
  }[key.split('.').pop()]
  if (type) res.setHeader('Content-Type', type)
  if (key === 'sw.js') return res.end(worker.replace('najad-', 'najad-' + release + '-'))
  if (key.endsWith('.html')) return res.end(fs.readFileSync('dist/' + key, 'utf8') + '<!-- toolbar -->')
  if (key === 'licenses.txt' && wrong) {
    attempts++
    return res.end('<html>Login</html>')
  }
  if (/\.(flac|ogg|wav)$/.test(key)) soundRequests++
  res.end(fs.readFileSync('dist/' + key))
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = 'http://127.0.0.1:' + server.address().port + '/najad/'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext()
  let clicked = 0
  await ctx.exposeFunction('onRetryClick', (fixFile) => {
    clicked++
    if (fixFile) wrong = false
  })
  let page = await ctx.newPage()
  const status = async (name) => {
    await page.locator('.offline').filter({ hasText: name }).waitFor({ timeout: 30000 })
    console.log(name)
  }
  const retry = async (fixFile = true) => {
    await page.locator('.offline').click()
    // Serve the broken file right up to the actual click. An automatic update
    // can otherwise change the status between Playwright's trial and real click.
    const button = page.getByRole('button', { name: 'Försök igen' })
    const before = clicked
    await page.evaluate((fix) => {
      window.retrySent = null
      document.addEventListener(
        'click',
        (event) => {
          if (event.target.closest('button')?.textContent === 'Försök igen')
            window.retrySent = window.onRetryClick(fix)
        },
        { capture: true, once: true },
      )
    }, fixFile)
    // Layout can still shift when the asynchronous storage estimate arrives.
    // Enter activates the focused control even if the dialog has moved.
    await button.press('Enter')
    await page.evaluate(() => window.retrySent)
    assert.equal(clicked, before + 1)
    await page.keyboard.press('Escape')
  }
  await page.goto(url)
  await status('Kontrollera offline')
  assert.equal(attempts, 3)
  assert.deepEqual(await page.evaluate(() => caches.keys()), [])
  await retry()
  await status('Redo offline')
  console.log('SRI, tre försök och återhämtning efter trasig första installation OK')
  const cdp = await ctx.newCDPSession(page)
  await Promise.all([page.waitForEvent('load'), cdp.send('Page.reload', { ignoreCache: true })])
  if (await page.evaluate(() => !navigator.serviceWorker.controller)) await status('Ladda om för offline')
  else {
    await page.evaluate(() => Object.defineProperty(navigator.serviceWorker, 'controller', { value: null }))
    await retry()
    await status('Ladda om för offline')
  }
  await page.reload()
  await status('Redo offline')
  const update = () =>
    page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update()
    })
  wrong = true
  release++
  soundRequests = 0
  await update()
  await status('Förbereder offline')
  await status('Kontrollera offline')
  assert.equal((await page.evaluate(() => caches.keys())).length, 1)
  await retry()
  await status('Uppdatering klar')
  assert.equal(soundRequests, 0)
  await page.close()
  await ctx.setOffline(true)
  await new Promise((resolve) => setTimeout(resolve, 900))
  page = await ctx.newPage()
  await page.goto(url)
  await status('Redo offline')
  const keys = await page.evaluate(() => caches.keys())
  assert.equal(keys.length, 1)
  assert(keys[0].includes('/najad/najad-v2-2-'))
  await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0])
    await cache.delete('./pilot.html')
    await cache.delete('./licenses.txt')
  })
  await page.reload()
  await status('Kontrollera offline')
  await ctx.setOffline(false)
  const guide = await ctx.newPage()
  const guideResponse = await guide.goto(url + 'pilot.html')
  assert.equal(guideResponse.status(), 200)
  assert((await guideResponse.text()).includes('Installera och använd Najad offline'))
  assert.equal((await guide.goto(url + 'okand-sida.html')).status(), 404)
  await guide.close()
  console.log('Saknad offlineguide hämtades från rätt adress, okänd sökväg förblev 404')
  await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0])
    await cache.delete('./index.html')
  })
  const response = await page.reload()
  assert.equal(response.status(), 200)
  await status('Kontrollera offline')
  wrong = true
  attempts = 0
  await retry(false)
  await status('Kontrollera offline')
  assert.equal(attempts, 3)
  wrong = false
  await retry()
  await status('Redo offline')
  await ctx.setOffline(true)
  // A damaged response with a valid cache key cannot pass the full check.
  const corrupt = async () =>
    page.evaluate(async () => {
      const store = await caches.open((await caches.keys())[0])
      const req = (await store.keys()).find((k) => /Boom Bap.*flac/.test(decodeURI(k.url)))
      await store.put(req, new Response(new Uint8Array(0), { headers: { 'Content-Type': 'audio/flac' } }))
      return req.url
    })
  const broken = await corrupt()
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const pilot = async () => {
    await openDevice(page)
    await click('Kör kontroll med ljud')
  }
  await pilot()
  await page.getByText(/Offlinepaketet kunde inte verifieras/).waitFor({ timeout: 120000 })
  await click('Stäng')
  await status('Kontrollera offline')
  assert.equal(await page.evaluate(async (url) => !!(await caches.match(url)), broken), false)
  const count = soundRequests
  await ctx.setOffline(false)
  await retry()
  await status('Redo offline')
  assert.equal(soundRequests, count + 1)
  await ctx.setOffline(true)
  await pilot()
  await page.getByText(/Offlinepaket klart · Provlagring klar · Ljud startat/).waitFor({ timeout: 120000 })
  await click('Stäng')
  await corrupt()
  await click('Lägg till Boom Bap')
  await click('Spela')
  await status('Kontrollera offline')
  await ctx.setOffline(false)
  await retry()
  await status('Redo offline')
  await ctx.setOffline(true)
  await click('Spela')
  await page.getByRole('button', { name: 'Pausa', exact: true }).waitFor()
  console.log(
    'Skadat ljud upptäckt av enhetskontrollen och ljudmotorn, riktad reparation och uppspelning offline OK',
  )
  for (const file of ['index.html', 'pilot.html']) {
    const html = await page.evaluate(async (name) => (await fetch(name)).text(), file)
    assert.equal(html, fs.readFileSync('dist/' + file, 'utf8'))
  }
  await click('Stoppa')
  assert.equal(await page.locator('.clip').count(), 1)
  console.log(
    'Uppdatering under /najad/, gammal cache skyddad, återanvändning av ljud och omstart offline OK',
  )
} finally {
  await browser.close()
  server.close()
}
