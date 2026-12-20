import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0182' : 'dist' },
  preview: { host: '127.0.0.1', port: 4521, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 }, hasTouch: true })
  const errors = []
  ctx.on('page', (p) => {
    p.on('dialog', (d) => d.accept())
    p.on('pageerror', (err) => errors.push(err.message))
    p.setDefaultTimeout(7500)
  })
  const url = server.resolvedUrls.local[0]
  const page = await ctx.newPage()
  const button = (name, p = page) => p.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  async function focused(selector) {
    // Chrome can defer blurring a disabled button until the next layout.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    return page.evaluate((s) => document.activeElement.matches(s), selector)
  }
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.goto(url)
  await ready()
  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  await ready()
  await saved()
  await page.getByLabel('Sök loopar och ljud').fill('Rain Neon')
  await click('Lägg till Rain Neon')
  const clip = page.locator('.clip').first()
  await clip.waitFor()
  await button('Ångra (Ctrl+Z)').press('Enter')
  await clip.waitFor({ state: 'detached' })
  assert(await focused(old ? 'body' : '.quick button:enabled'))
  await button('Gör om (Ctrl+Y)').press('Enter')
  await clip.waitFor()
  assert(await focused(old ? 'body' : '.quick button:enabled'))
  await clip.press('Enter')
  await clip.press('Delete')
  await clip.waitFor({ state: 'detached' })
  assert(await focused(old ? 'body' : '.addTrack'))
  await click('Ångra (Ctrl+Z)')
  await clip.press('Enter')
  await click('Enkelt läge')
  for (const width of [990, 991, 1024, 1366, 1024]) {
    await page.setViewportSize({ width, height: 650 })
    const trigger = button(width <= 990 ? 'Redigera klipp' : 'Redigera')
    assert.equal(await trigger.isVisible(), !old || width <= 990, 'Redigera ' + width)
    if (!old) await trigger.tap({ trial: true })
  }
  if (!old) {
    await button('Redigera').tap()
    await page.getByRole('button', { name: /^Kopiera / }).tap()
    await button('Redigera').tap()
    await page.getByRole('button', { name: /^Klistra in / }).tap()
    assert.equal(await page.locator('.clip').count(), 2)
    await clip.press('Enter')
    await clip.press('Delete')
    assert.equal(await page.locator('.clip').count(), 1)
    assert(await focused('.clip'))
  }
  await saved()
  console.log('Fokus efter sista ångra/gör om och Delete samt Redigera med pekskärm', old ? '0.18.2 saknar' : 'OK')
  const other = await ctx.newPage()
  await other.goto(url)
  await button('Mina projekt', other).waitFor()
  await page.evaluate(async () => {
    const db = await new Promise((ok) => {
      const r = indexedDB.open('najad-studio')
      r.onsuccess = () => ok(r.result)
    })
    const tx = db.transaction('session', 'readwrite')
    const store = tx.objectStore('session')
    store.put({
      version: 1, title: 'Vinter', bpm: 105, master: 0.8, tracks: [], assets: {},
      notebook: { lyrics: 'Vind', notes: '', chords: '' }, lesson: { id: 'old', done: [] },
    }, 'project:old')
    store.put({
      id: 'old', title: 'Vinter', changed: Date.now(), tracks: 0, seconds: 0,
      bpm: 105, lanes: [], layout: [],
    }, 'info:old')
    await new Promise((ok, fail) => {
      tx.oncomplete = ok
      tx.onabort = fail
    })
    db.close()
    // Simulate failure only in the opening tab and only for the new copy.
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key) {
      if (value?.title === 'Vinter (musikkopia)' && String(key).startsWith('project:'))
        this.transaction.abort()
      return put.call(this, value, key)
    }
  })
  await click('Mina projekt')
  await click('Öppna Vinter')
  await page.getByText('Ej sparat', { exact: true }).waitFor()
  await click('Mina projekt')
  const remove = 'Radera Vinter'
  await button(remove).waitFor()
  assert.equal(await button(remove).isDisabled(), !old)
  await button('Mina projekt', other).click()
  await button(remove, other).click()
  if (!old) {
    await other.getByRole('alert').filter({ hasText: 'musikkopia' }).waitFor()
    await page.keyboard.press('Escape')
    await click('Byt projektnamn')
    await page.getByLabel('Värde', { exact: true }).fill('Snö')
    await click('Spara')
    await saved()
    await button(remove, other).click()
  }
  await button(remove, other).waitFor({ state: 'detached' })
  if (!old) {
    await page.reload()
    await ready()
    await page.locator('.title').getByText('Snö', { exact: true }).waitFor()
  }
  console.log('Original via Mina projekt efter nekad autosparning', old ? 'kunde raderas' : 'skyddat tills sparat')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
