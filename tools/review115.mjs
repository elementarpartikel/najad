import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0114' : 'dist' },
  preview: { port: 4245, host: '127.0.0.1', strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext()
const p = await ctx.newPage()
const url = 'http://127.0.0.1:4245/'
const btn = (page, name) => page.getByRole('button', { name, exact: true })
const click = (name, page = p) => btn(page, name).click()
const results = {}
try {
  const unrelated = url + 'najad-pilot/najad-1234567890abcd'
  await p.goto(url + 'pilot.html')
  await p.evaluate(async (name) => {
    const cache = await caches.open(name)
    await cache.put('./dummy', new Response('En annan installation'))
  }, unrelated)
  await p.goto(url)
  await p.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  results.otherCache = await p.evaluate((name) => caches.has(name), unrelated)
  await ctx.setOffline(true)
  await p.reload()
  await p.getByText('Sparat lokalt', { exact: true }).waitFor()
  await click('Lägg till Boom Bap')
  const clip = p.locator('.clip').first()
  await clip.waitFor()
  const b = await clip.boundingBox()
  await p.mouse.move(b.x + 24, b.y + 30)
  await p.mouse.down()
  await p.mouse.move(b.x + 86, b.y + 30, { steps: 5 })
  await p.keyboard.press('Control+d')
  await p.locator('.clip').nth(1).waitFor({ timeout: 3000 })
  await p.mouse.up()
  await p.waitForTimeout(300)
  results.afterDrag = await p.locator('.clip').count()
  const q = await ctx.newPage()
  await q.goto(url)
  await click('Favorit Boom Bap', p)
  await click('Favorit Night Drive', q)
  if (!old) {
    await p.locator('[aria-label="Favorit Night Drive"][aria-pressed=true]').waitFor({ timeout: 4000 })
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('hearts')).sort()), [
      'Boom Bap',
      'Night Drive',
    ])
    await p.evaluate(() => {
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'hearts') throw new Error('full')
        set.call(this, key, value)
      }
      window.restore = () => (Storage.prototype.setItem = set)
    })
    await click('Favorit Boom Bap', p)
    await click('Favorit Night Drive', q)
    await p.evaluate(() => window.restore())
    await click('Favorit Boom Bap', p)
    assert.deepEqual(await q.evaluate(() => JSON.parse(localStorage.getItem('hearts'))), ['Boom Bap'])
  }
  console.log(results)
  if (!old) assert.deepEqual(results, { otherCache: true, afterDrag: 2 })
} finally {
  await browser.close()
  await server.close()
}
