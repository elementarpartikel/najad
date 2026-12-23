import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const isolated = process.argv.includes('--isolated')
const server = await preview({
  build: { outDir: isolated ? 'checks/fav240/dist' : 'dist' },
  preview: { host: '127.0.0.1', port: 4298, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const context = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  context.setDefaultTimeout(7500)
  const errors = []
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
  const url = server.resolvedUrls.local[0]
  const page = await context.newPage()
  await page.goto(url)
  const ready = (p) => p.locator('.offline.ok').waitFor({ timeout: 90000 })
  if (!isolated) {
    await ready(page)
    await server.close()
    await context.setOffline(true)
    await page.reload()
    await ready(page)
  }
  const ui = (p) => {
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    const input = p.getByLabel('Namn på ny N-5-klang')
    const list = p.getByLabel('Sparade N-5-klanger')
    const status = (text) => p.locator('.n5Favorites [role=status]').filter({ hasText: text }).waitFor()
    const size = (n) =>
      p.waitForFunction(
        (count) => document.querySelector('.n5Favorites select')?.options.length === count + 1,
        n,
      )
    return {
      click,
      input,
      list,
      status,
      size,
      open: async () => {
        await click('Mina N-5-klanger')
        await input.waitFor()
      },
      save: async (name) => {
        await input.fill(name)
        await input.press('Enter')
      },
      start: async () => {
        await click('Spela N-5 på N-5')
        await click('Mina N-5-klanger')
      },
    }
  }
  const a = ui(page)
  await a.click('Spela instrument')
  await a.click('N-5')
  await a.click('Skapa N-5-spår')
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const storage = (operation, value) =>
    page.evaluate(
      async ({ operation, value }) => {
        const db = await new Promise((resolve) => {
          const req = indexedDB.open('najad-studio')
          req.onsuccess = () => resolve(req.result)
        })
        const key = 'profile:n5:1'
        const tx = db.transaction('session', operation === 'put' ? 'readwrite' : 'readonly')
        const store = tx.objectStore('session')
        const req =
          operation === 'put'
            ? store.put(value, key)
            : operation === 'song'
              ? store.getAll(IDBKeyRange.bound('project:', 'project:\uffff'))
              : store.get(key)
        await new Promise((resolve, reject) => {
          tx.oncomplete = resolve
          tx.onabort = reject
        })
        db.close()
        return req.result
      },
      { operation, value },
    )
  const before = await storage('song')
  assert(JSON.stringify(before).includes('najad.n5'))
  await a.start()
  assert(await a.input.evaluate((el) => document.activeElement === el))
  await page.keyboard.down('a')
  assert.equal(await page.locator('.keyboard [aria-pressed=true]').count(), 0)
  await page.keyboard.up('a')
  await a.input.press('Escape')
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Mina N-5-klanger')
  await a.open()
  await a.save('  Min   bas ')
  await a.status('Min bas sparades')
  await a.size(1)
  const initial = await storage('get')
  assert.equal(initial[0].patch.version, 1)
  await a.save('min\u200b BAS')
  await a.status('används redan')
  assert.deepEqual(await storage('get'), initial)
  const second = await context.newPage()
  await second.goto(url)
  const b = ui(second)
  await b.start()
  await b.size(1)
  if (isolated) await context.setOffline(true)
  const preset = second.getByLabel('Förinställning N-5')
  await preset.selectOption('4')
  await b.save('Modern')
  await b.status('Modern sparades')
  await a.size(2)
  const modern = (await storage('get'))[1]
  assert.equal(modern.patch.version, 2)
  await a.list.selectOption(modern.id)
  await a.click('Hämta klang')
  assert.equal(await page.getByLabel('Förinställning N-5').inputValue(), '4')
  await a.open()
  await a.size(2)
  await a.list.selectOption(modern.id)
  await a.click('Ta bort klang')
  await b.list.selectOption(modern.id)
  await b.click('Ta bort klang')
  await b.click('Bekräfta borttagning')
  await b.status('togs bort')
  await b.save('Modern')
  await b.status('Modern sparades')
  await a.click('Bekräfta borttagning')
  await a.status('annan flik')
  const saved = await storage('get')
  assert.equal(saved.length, 2)
  assert.notEqual(saved[1].id, modern.id)
  await Promise.all([a.save('Flikar'), b.save('FLIKAR')])
  await Promise.all([a.size(3), b.size(3)])
  assert.equal((await storage('get')).length, 3)
  const reload = async () => {
    await a.click('Stäng klanglistan')
    await a.open()
  }
  const { room, ...incomplete } = modern.patch
  for (const patch of [
    incomplete,
    { ...initial[0].patch, room },
    { ...modern.patch, drift: 1.01 },
    { ...modern.patch, bandpass: 1 },
    { ...modern.patch, version: 3 },
    { ...modern.patch, amp: { ...modern.patch.amp, unknown: 1 } },
  ]) {
    const bad = [initial[0], { ...modern, patch }]
    await storage('put', bad)
    await reload()
    await a.status('Kunde inte läsa')
    assert(await page.getByRole('button', { name: 'Spara ny klang' }).isDisabled())
    assert.deepEqual(await storage('get'), bad)
  }
  const full = Array.from({ length: 48 }, (_, i) => ({
    ...modern,
    id: crypto.randomUUID(),
    name: 'Klang ' + i,
  }))
  await storage('put', full)
  await reload()
  await a.size(48)
  await a.save('Fullt')
  await a.status('högst 48')
  assert.deepEqual(await storage('get'), full)
  await storage('put', saved)
  await reload()
  await a.size(2)
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === 'profile:n5:1') {
        IDBObjectStore.prototype.put = put
        throw new DOMException('Prov', 'QuotaExceededError')
      }
      return put.call(this, value, key)
    }
  })
  await a.save('Ledigt')
  await a.status('ledigt utrymme')
  assert.deepEqual(await storage('get'), saved)
  await a.input.press('Enter')
  await a.status('Ledigt sparades')
  await b.size(3)
  assert.deepEqual(await storage('song'), before)
  assert.deepEqual(errors, [])
  console.log(
    'N-5 egna klanger, v1/v2, två flikar, namn, fokus, kapacitet, skada, kvotfel och återhämtning OK',
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
