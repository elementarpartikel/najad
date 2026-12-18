// Hold the third install while Chrome activates the waiting second release.
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const old = process.argv.includes('--old')
const rollback = process.argv.includes('--rollback')
const target = rollback ? 1 : 3
let hold = false
const dir = old ? 'checks/version-0115/' : 'dist/'
const worker = readFileSync(dir + 'sw.js', 'utf8')
const names = new Set(JSON.parse(worker.match(/files=(\[.*?\]), integrity=/)[1]))
const pending = Promise.withResolvers()
let version = 1
const server = createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (req.url === '/') return res.end('Monitor')
  if (!req.url.startsWith('/studio/')) return res.writeHead(404).end()
  const key = decodeURIComponent(req.url.slice(8))
  if (key === 'sw.js') {
    res.setHeader('Content-Type', 'application/javascript')
    return res.end(worker.replace('najad-', 'najad-' + version + '-'))
  }
  if (!names.has(key)) return res.writeHead(404).end()
  if (hold && key === 'licenses.txt') return pending.resolve(() => res.end(readFileSync(dir + key)))
  if (key.endsWith('.js')) res.setHeader('Content-Type', 'application/javascript')
  if (key.endsWith('.css')) res.setHeader('Content-Type', 'text/css')
  if (key.endsWith('.svg')) res.setHeader('Content-Type', 'image/svg+xml')
  res.end(readFileSync(dir + key))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext()
  const outside = await ctx.newPage()
  await outside.goto(url)
  await outside.evaluate(async () => {
    window.reg = await navigator.serviceWorker.register('/studio/sw.js')
    window.active = () => window.reg.active?.state === 'activated'
  })
  await outside.waitForFunction(() => window.active())
  const inside = await ctx.newPage()
  await inside.goto(url + '/studio/pilot.html')
  assert(await inside.evaluate(() => !!navigator.serviceWorker.controller))
  version = 2
  await outside.evaluate(async () => {
    await window.reg.update()
  })
  await outside.waitForFunction(() => window.reg.waiting?.state === 'installed')
  hold = true
  version = target
  await outside.evaluate(async () => {
    await window.reg.update()
  })
  const resume = await Promise.race([
    pending.promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(Error('Installationen startade inte')), 12000).unref(),
    ),
  ])
  await inside.close()
  await outside.waitForFunction(() => !window.reg.waiting && window.active() && window.reg.installing)
  const during = await outside.evaluate(() => caches.keys())
  hold = false
  resume()
  await outside.waitForFunction(() => !window.reg.installing && !window.reg.waiting && window.active())
  const counts = await outside.evaluate(async () =>
    Promise.all(
      (await caches.keys()).map(async (key) => [key, (await (await caches.open(key)).keys()).length]),
    ),
  )
  console.log({ during, counts })
  if (old) assert(!counts.some(([, n]) => n === names.size))
  else {
    assert(during.some((k) => k.includes('-' + target + '-')))
    assert.equal(counts.length, 1)
    assert(counts[0][0].includes('-' + target + '-'))
    assert.equal(counts[0][1], names.size)
    await ctx.setOffline(true)
    const page = await ctx.newPage()
    await page.goto(url + '/studio/')
    await page.getByText('Redo offline', { exact: true }).waitFor()
    console.log(
      rollback
        ? 'Återgång under uppdatering och omstart offline OK'
        : 'Tre täta uppdateringar och omstart offline OK',
    )
  }
} finally {
  await browser.close()
  server.close()
}
