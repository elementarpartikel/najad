import assert from 'node:assert/strict'
import { waitUntil } from './waitUntil.mjs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0117' : 'dist'
const port = 4274
const url = 'http://127.0.0.1:' + port + '/'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext({
  viewport: { width: 1366, height: 768 },
})
const errors = []
ctx.on('page', (page) => page.on('pageerror', (e) => errors.push(e.message)))
await ctx.addInitScript(() => {
  window.showSaveFilePicker = async () =>
    (await navigator.storage.getDirectory()).getFileHandle(window.saveName || 'Kopia.najad', { create: true })
  const read = (req) =>
    new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  window.store = async () => {
    const db = await read(indexedDB.open('najad-studio'))
    const tx = db.transaction('session', 'readwrite')
    db.close()
    return tx.objectStore('session')
  }
  window.data = async (key) => read((await window.store()).get(key))
  const put = IDBObjectStore.prototype.put
  window.writes = 0
  IDBObjectStore.prototype.put = function (value, key) {
    if (String(key).startsWith('project:')) window.writes++
    return put.call(this, value, key)
  }
})
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const saved = (p) => p.getByText('Sparat lokalt', { exact: true }).waitFor()
const title = (p) => p.locator('button.title b').innerText()
async function open(copy = false) {
  const p = await ctx.newPage()
  await p.goto(url)
  if (copy) await p.getByText('Tillfällig flikkopia', { exact: true }).waitFor()
  else await saved(p)
  return p
}

try {
  const a = await open()
  await a.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  await ctx.setOffline(true)
  await click(a, 'Lägg till Boom Bap')
  await a.locator('.clip').waitFor()
  await saved(a)
  const id = await a.evaluate(() => window.data('active'))
  const name = await title(a)
  await a.keyboard.press('Control+Shift+s')
  await a.getByText('Sparat i Kopia.najad', { exact: true }).waitFor()
  const b = await open(true)
  await click(b, 'Mina projekt')
  await click(b, 'Nytt projekt')
  await waitUntil(b, async (id) => (await window.data('active')) !== id, id)
  const second = await b.evaluate(() => window.data('active'))
  await b.close()
  await a.bringToFront()
  await waitUntil(a,
    async (id) => !(await navigator.locks.query()).held.some((l) => l.name === 'najad-project-' + id),
    second,
  )
  await a.reload()
  await saved(a)
  assert.equal(await title(a), name)
  assert.equal(await a.evaluate(() => window.data('active')), second)
  // Hold B's file handle lookup until A is open again.
  await a.evaluate((second) => {
    const get = IDBObjectStore.prototype.get
    IDBObjectStore.prototype.get = function (k) {
      if (k !== 'link:' + second) return get.call(this, k)
      const late = { result: undefined }
      window.resumeLink = () => late.onsuccess()
      return late
    }
  }, second)
  await click(a, 'Arkiv')
  await a.locator('.linkedFile').getByText('Kopia.najad').waitFor()
  await a.keyboard.press('Escape')
  const choose = async (selector) => {
    await click(a, 'Mina projekt')
    await a.locator(selector + ' .projectLink').click()
    await a.locator('dialog').waitFor({ state: 'hidden' })
    await saved(a)
  }
  await choose('article:not(.active)')
  assert.equal(await a.evaluate(() => sessionStorage.getItem('najad-tab-project')), second)
  await a.waitForFunction(() => !!window.resumeLink)
  assert.equal(await a.locator('.clip').count(), 0)
  await choose('article:not(.active)')
  await a.evaluate(() => window.resumeLink())
  await a.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  await click(a, 'Arkiv')
  const result = await a.evaluate(
    async (id) => ({
      active: (await window.data('active')) === id,
      tab: sessionStorage.getItem('najad-tab-project') === id,
      link: !!document.querySelector('.linkedFile'),
      writes: window.writes,
    }),
    id,
  )
  console.log(outDir, result)
  if (old) {
    assert.equal(result.active, false)
    assert.equal(result.link, false)
  } else assert.deepEqual(result, { active: true, tab: true, link: true, writes: 0 })
  await a.keyboard.press('Escape')
  await a.evaluate(async (id) => {
    const store = await window.store()
    store.put(id, 'active')
    await new Promise((resolve, reject) => {
      store.transaction.oncomplete = resolve
      store.transaction.onabort = reject
    })
  }, second)
  await a.reload()
  await saved(a)
  await choose('article.active')
  if (!old) {
    await waitUntil(a, async (id) => (await window.data('active')) === id, id)
    await click(a, 'Lägg till Boom Bap')
    await a.locator('.clip').nth(1).waitFor()
    await saved(a)
    await a.keyboard.press('Control+z')
    await a.locator('.clip').nth(1).waitFor({ state: 'detached' })
    await saved(a)
    assert.equal(
      await a.evaluate(
        async (id) => (await window.data('project:' + id)).tracks.flatMap((t) => t.clips).length,
        id,
      ),
      1,
    )
    // Deny only the start-project update. The chosen tab must still survive reload.
    await a.evaluate(() => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (value, key) {
        if (key === 'active') throw new DOMException('Kvot', 'QuotaExceededError')
        return put.call(this, value, key)
      }
    })
    await choose('article:not(.active)')
    await a.getByText(/kunde inte väljas som startprojekt/).waitFor()
    assert.equal(await a.evaluate(() => sessionStorage.getItem('najad-tab-project')), second)
    await a.reload()
    await saved(a)
    assert.equal(await a.locator('.clip').count(), 0)
    assert.equal(await a.evaluate(() => window.data('active')), id)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
