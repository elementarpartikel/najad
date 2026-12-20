import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0160'
  : process.argv.includes('--local')
    ? 'checks/offline161/dist'
    : 'dist'
let fail = false
let release = 1
const server = await preview({
  build: { outDir },
  plugins: [
    {
      name: 'broken-update',
      configurePreviewServer({ middlewares }) {
        middlewares.use((req, res, next) => {
          if (req.url === '/sw.js') {
            res.setHeader('content-type', 'application/javascript')
            res.end(readFileSync(outDir + '/sw.js', 'utf8').replace('najad-', 'najad-' + release + '-'))
          } else if (fail && req.url === '/licenses.txt') {
            res.end('incorrect bytes')
          } else next()
        })
      },
    },
  ],
  preview: { host: '127.0.0.1', port: 4463, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  const page = await ctx.newPage()
  const status = (text) => page.locator('.offline').filter({ hasText: text }).waitFor({ timeout: 60000 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const url = server.resolvedUrls.local[0]
  await page.goto(url)
  await status('Redo offline')
  // Keep the installed version intact, break a single file in its successor.
  fail = true
  release++
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update()
  })
  await status('Kontrollera offline')
  await page.evaluate(() => {
    const estimate = Promise.withResolvers()
    navigator.storage.persisted = async () => false
    navigator.storage.estimate = () => estimate.promise
    window.resolveStorage = () => estimate.resolve({ quota: 1024 ** 3, usage: 950 * 1024 ** 2 })
    window.retries = 0
    document.addEventListener(
      'click',
      (e) => {
        if (e.target.closest('button')?.textContent === 'Försök igen') window.retries++
      },
      true,
    )
  })
  await page.locator('.offline').click()
  const retry = page.getByRole('button', { name: 'Försök igen' })
  await retry.waitFor()
  const start = await retry.boundingBox()
  // Start inside the button and hold still while the delayed estimate
  // adds a line of text below it. Moving the dialog can swallow mouseup.
  const x = start.x + start.width / 2
  const y = start.y + start.height - 5
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.evaluate(() => window.resolveStorage())
  await page.getByText(/Lite utrymme kvar/).waitFor()
  const after = await retry.boundingBox()
  fail = false
  await page.mouse.up()
  const clicks = await page.evaluate(() => window.retries)
  console.log(outDir, { start, after, clicks })
  if (old && !clicks) await retry.click()
  assert.equal(clicks, old ? 0 : 1)
  if (!old) assert.equal(start.y, after.y)
  await status('Uppdatering klar')
  assert.equal(await page.evaluate(() => window.retries), 1)
  await page.keyboard.press('Escape')
  const updated = await page.evaluate(async () =>
    (await caches.keys()).find((k) => k.includes('/najad-v2-2-')),
  )
  assert(updated)
  await page.close()
  await server.close()
  await ctx.setOffline(true)
  const reopened = await ctx.newPage()
  reopened.on('pageerror', (e) => errors.push(e.message))
  await reopened.goto(url)
  await reopened.locator('.offline.ok').waitFor({ timeout: 30000 })
  assert.deepEqual(await reopened.evaluate(() => caches.keys()), [updated])
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
