import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0181'
  : process.argv.includes('--local')
    ? 'checks/arkiv182/dist'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4512, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const title = (name) => page.locator('.title').getByText(name, { exact: true }).waitFor()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const reload = async () => {
    await page.reload()
    await ready()
  }
  await page.addInitScript(() => {
    const read = (req) =>
      new Promise((ok, fail) => {
        req.onsuccess = () => ok(req.result)
        req.onerror = () => fail(req.error)
      })
    window.getEntry = async (key) => {
      const db = await read(indexedDB.open('najad-studio'))
      const result = await read(db.transaction('session').objectStore('session').get(key))
      db.close()
      return result
    }
    window.seed = async (song, reset) => {
      const db = await read(indexedDB.open('najad-studio'))
      const tx = db.transaction('session', 'readwrite')
      const store = tx.objectStore('session')
      if (reset) {
        store.clear()
        sessionStorage.removeItem('najad-tab-project')
      }
      store.put(song, 'song')
      await new Promise((ok, fail) => {
        tx.oncomplete = ok
        tx.onabort = () => fail(tx.error)
      })
      db.close()
    }
  })
  const entry = (key) => page.evaluate((k) => window.getEntry(k), key)
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await saved()
  await server.close()
  await page.context().setOffline(true)
  const base = { version: 1, title: 'Bygg ett beat', bpm: 96, master: 0.8, tracks: [], assets: {} }
  const song = { ...base, lesson: { id: 'beat', done: [] } }
  // Synthetic incomplete index. The old song record is the only project.
  await page.evaluate((s) => window.seed(s, true), song)
  await reload()
  await title(old ? 'Bygg ett beat (musikkopia)' : 'Musikkopia')
  await click('Mina projekt')
  if (!old) {
    await btn('Öppna Bygg ett beat').waitFor()
    assert(await btn('Radera Bygg ett beat').isDisabled())
  }
  await page.locator('.projectTools .primary').click()
  await title('Namnlöst projekt')
  await saved()
  const active = await entry('active')
  assert(active && active !== 'legacy')
  await reload()
  await title('Namnlöst projekt')
  await click('Mina projekt')
  await btn('Öppna Namnlöst projekt').waitFor()
  assert.equal(await btn('Öppna Bygg ett beat').count(), old ? 0 : 1)
  assert.deepEqual(await entry('song'), song)
  assert.equal(await entry('info:legacy'), undefined)
  if (!old) {
    await click('Öppna Bygg ett beat')
    await title('Musikkopia')
    await saved()
    assert.deepEqual(await entry('song'), song)
    const copy = await entry('project:' + (await entry('active')))
    assert.equal('lesson' in copy, false)
    await click('Mina projekt')
    const remove = btn('Radera Bygg ett beat')
    await remove.click()
    await remove.waitFor({ state: 'detached' })
    await reload()
    await title('Musikkopia')
    await click('Mina projekt')
    await btn('Öppna Musikkopia').waitFor()
    assert.equal(await btn('Öppna Bygg ett beat').count(), 0)
    assert.equal(await entry('song'), undefined)
    // A broken unindexed record cannot block access to the other projects.
    const broken = { ...base, tracks: [null] }
    await page.evaluate((s) => window.seed(s, false), broken)
    await reload()
    await click('Mina projekt')
    await btn('Öppna Musikkopia').waitFor()
    assert.equal(await btn('Öppna Bygg ett beat').count(), 0)
    assert.deepEqual(await entry('song'), broken)
    // A non-lesson song without a summary also remains available.
    await page.evaluate((s) => window.seed(s, false), base)
    await reload()
    await click('Mina projekt')
    await click('Öppna Bygg ett beat')
    await title('Bygg ett beat')
    await click('Mina projekt')
    await btn('Öppna Bygg ett beat').waitFor()
    assert.equal(await btn('Öppna Bygg ett beat').count(), 1)
  }
  assert.deepEqual(errors, [])
  console.log(
    old
      ? '0.18.1 missade äldre mallnamn och dolde originalet vid byte'
      : 'Mallnamn, osparad musikkopia, projektbyte, återöppning och radering offline OK',
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
