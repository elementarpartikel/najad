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
    await cache.put('./dummy', new Response('Skolans andra installation'))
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
  for (const page of [p, q]) await click('Musikskola', page)
  for (const i of [1, 3, 5, 7]) await click('Rytmsteg ' + i)
  await click('Kontrollera svar')
  await p.locator('.correct').waitFor()
  await click('Upp eller ned?', q)
  await click('Uppåt', q)
  await click('Kontrollera svar', q)
  await q.locator('.correct').waitFor()
  results.done = await p.evaluate(() => JSON.parse(localStorage.getItem('najad-school-v1')).sort())
  if (!old) {
    await p.waitForFunction(() => document.querySelector('.syllabus progress')?.value === 2, null, {
      timeout: 4000,
    })
    q.once('dialog', (d) => d.accept())
    await click('Börja om', q)
    await p.waitForFunction(() => document.querySelector('.syllabus progress')?.value === 0, null, {
      timeout: 4000,
    })
  }
  console.log(results)
  if (!old) assert.deepEqual(results, { otherCache: true, afterDrag: 2, done: [0, 1] })
} finally {
  await browser.close()
  await server.close()
}
