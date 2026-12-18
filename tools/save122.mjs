import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { waitUntil } from './waitUntil.mjs'

// Real IndexedDB and OPFS in a disposable profile. Simulate only the file picker,
// a failed project write and a drive abort. Never open a user's project.
const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0121' : process.argv.includes('--local') ? 'checks/save122-dist' : 'dist'
const port = 4302
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const handle = async (name) =>
      (await navigator.storage.getDirectory()).getFileHandle(name, { create: true })
    window.showSaveFilePicker = async () => handle(window.target || 'A.najad')
    window.count = async (name) => {
      const file = await (await handle(name)).getFile()
      const buf = await file.arrayBuffer()
      return JSON.parse(new TextDecoder().decode(buf.slice(8, 8 + new DataView(buf).getUint32(4, true))))
        .song.tracks.length
    }
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key, ...args) {
      if (window.full && String(key).startsWith('project:'))
        throw new DOMException('Kvot', 'QuotaExceededError')
      return put.call(this, value, key, ...args)
    }
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const tracks = (name) => page.evaluate((name) => window.count(name), name)
  const save = () => page.keyboard.press('Control+s')
  const ready = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const toast = (text) => page.locator('.toast').filter({ hasText: text }).waitFor()
  await page.goto('http://127.0.0.1:' + port + '/')
  if (!process.argv.includes('--local')) {
    await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
    await page.context().setOffline(true)
    await page.reload()
  }
  page.setDefaultTimeout(7500)
  await ready()
  await click('Lägg till Boom Bap')
  await ready()
  await save()
  await toast('Sparat i A.najad')
  assert.equal(await tracks('A.najad'), 1)
  await page.reload()
  await ready()
  await page.evaluate(() => (window.full = true))
  await click('Lägg till Night Drive')
  await page.getByText('Ej sparat', { exact: true }).waitFor()
  await save()
  await click('Skriv över')
  await toast(old ? 'Sparat i A.najad' : /kopplad bara i det här fönstret/)
  assert.equal(await tracks('A.najad'), 2)
  await page.reload()
  await ready()
  assert.equal(await page.locator('.clip').count(), 1)
  await page.evaluate(() => (window.target = 'B.najad'))
  await save()
  if (old) await click('Skriv över')
  await toast(old ? 'Sparat i A.najad' : 'Sparat i B.najad')
  assert.equal(await tracks('A.najad'), old ? 1 : 2)
  console.log(outDir, 'Antal spår i räddningsfil efter omstart och Ctrl+S', await tracks('A.najad'))
  await page.evaluate(() => {
    const proto = FileSystemWritableFileStream.prototype
    const write = proto.write
    proto.write = async function () {
      proto.write = write
      window.interrupted = true
      throw new DOMException('Skrivning avbruten', 'AbortError')
    }
  })
  await save()
  await page.waitForFunction(() => window.interrupted)
  await page.getByText('Sparar projektfil…', { exact: true }).waitFor({ state: 'detached' })
  if (old) assert(!/Kunde inte skriva/.test((await page.locator('.toast').allTextContents()).join('')))
  else await toast('Kunde inte skriva filen')
  console.log(outDir, 'Efter avbruten skrivning', await page.locator('.toast').allTextContents())
  if (!old) {
    // Keep an actual IndexedDB transaction alive while Ctrl+S writes the file.
    // Once committed successfully, the new link should survive a reload.
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (value, key, ...args) {
        const request = put.call(this, value, key, ...args)
        if (String(key).startsWith('project:')) {
          IDBObjectStore.prototype.put = put
          window.held = true
          const hold = () => {
            if (window.held) this.getKey('active').onsuccess = hold
          }
          hold()
        }
        return request
      }
    })
    await click('Lägg till Night Drive')
    await page.waitForFunction(() => window.held)
    await save()
    await waitUntil(page, async () => (await window.count('B.najad')) === 2, null, { timeout: 7500 })
    await page.evaluate(() => (window.held = false))
    await ready()
    await toast('Sparat i B.najad')
    await page.reload()
    await ready()
    assert.equal(await page.locator('.clip').count(), 2)
    await save()
    await click('Skriv över')
    await toast('Sparat i B.najad')
    assert.equal(await tracks('B.najad'), 2)
    assert.equal(await tracks('A.najad'), 2)
    // Cancelling the picker must still leave the original link untouched.
    await page.evaluate(() => {
      window.showSaveFilePicker = async () => {
        window.cancelled = true
        throw new DOMException('Avbryt', 'AbortError')
      }
    })
    await page.keyboard.press('Control+Shift+s')
    await page.waitForFunction(() => window.cancelled)
    await page.getByText('Sparar projektfil…', { exact: true }).waitFor({ state: 'detached' })
    assert(!/Kunde inte skriva/.test((await page.locator('.toast').allTextContents()).join('')))
    await click('Arkiv')
    await page.locator('.linkedFile').getByText('B.najad').waitFor()
    console.log('Ctrl+S före avslutad autosparning, koppling efter omladdning och avbruten filväljare OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
