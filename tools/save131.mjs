import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0130' : 'dist'
const port = 4331
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  const p = await ctx.newPage()
  p.setDefaultTimeout(10000)
  const errors = []
  p.on('pageerror', (err) => errors.push(err.message))
  const questions = []
  p.on('dialog', async (dialog) => {
    questions.push(dialog.message())
    await dialog.accept()
  })
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const visible = (text) => p.getByText(text, { exact: true }).waitFor()
  const saved = () => visible('Sparat lokalt')
  const save = async (target, message) => {
    await p.evaluate((name) => (window.target = name), target)
    await p.keyboard.press('Control+s')
    await p.locator('.toast').filter({ hasText: message }).waitFor()
  }
  const newSong = async () => {
    await click('Mina projekt')
    await click('Nytt projekt')
    await p.locator('.startSurface').waitFor()
    await saved()
  }
  await p.goto('http://127.0.0.1:' + port)
  await p.getByText('Redo offline').waitFor({ timeout: 90000 })
  await ctx.setOffline(true)
  await p.reload()
  await saved()
  await p.evaluate(() => {
    const handle = async (name) =>
      (await navigator.storage.getDirectory()).getFileHandle(name, { create: true })
    window.showSaveFilePicker = () => handle(window.target)
    window.count = async (name) => {
      const file = await (await handle(name)).getFile()
      const buf = await file.arrayBuffer()
      const text = new TextDecoder().decode(buf.slice(8, 8 + new DataView(buf).getUint32(4, true)))
      return JSON.parse(text).song.tracks.length
    }
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key, ...args) {
      if (String(key).startsWith('project:') && value.tracks.length > 1)
        throw new DOMException('Kvot', 'QuotaExceededError')
      return put.call(this, value, key, ...args)
    }
    const get = IDBObjectStore.prototype.get
    IDBObjectStore.prototype.get = function (key) {
      const mode = window.mode
      if (!mode || !String(key).startsWith('link:')) return get.call(this, key)
      window.mode = undefined
      if (mode === 'reject') throw new DOMException('Läsfel', 'NotReadableError')
      const req = get.call(this, key)
      // Delay only the B link notification, without holding the IndexedDB lock.
      req.addEventListener('success', (e) => {
        e.stopImmediatePropagation()
        window.release = () => req.onsuccess()
      })
      return req
    }
  })
  for (const mode of ['reject', 'delay', 'normal']) {
    if (mode !== 'reject') await newSong()
    await click('Byt projektnamn')
    await p.getByLabel('Värde').fill(mode)
    await click('Spara')
    await click('Lägg till Boom Bap')
    await p.locator('.clip').waitFor()
    await saved()
    const rescue = mode + '.najad'
    if (mode === 'normal') {
      await save(rescue, 'Sparat i ' + rescue)
    } else {
      await click('Lägg till Night Drive')
      await visible('Ej sparat')
      const before = questions.length
      await click('Mina projekt')
      await click('Öppna ' + mode)
      await p.locator('dialog').waitFor({ state: 'hidden' })
      assert.equal(questions.length - before, old ? 1 : 0)
      assert.equal(await p.locator('.clip').count(), 2)
      await save(rescue, 'kopplad bara')
      assert.equal(await p.evaluate((name) => window.count(name), rescue), 2)
      await p.evaluate((value) => (window.mode = value), mode)
    }
    const before = questions.length
    await newSong()
    if (mode !== 'normal') await p.waitForFunction(() => !window.mode)
    await click('Mina projekt')
    await click('Öppna ' + mode)
    await p.locator('.clip').waitFor()
    await saved()
    assert.equal(await p.locator('.clip').count(), 1)
    if (mode === 'delay') {
      await p.waitForFunction(() => !!window.release)
      await p.evaluate(() => window.release())
    }
    if (mode === 'normal') {
      await click('Arkiv')
      await p.locator('.linkedFile').waitFor()
      await p.keyboard.press('Escape')
      await p.keyboard.press('Control+s')
      await click('Skriv över')
      await visible('Sparat i ' + rescue)
    } else {
      await save('Copy.najad', 'Sparat i ' + (old ? rescue : 'Copy.najad'))
      assert.equal(await p.evaluate((name) => window.count(name), rescue), old ? 1 : 2)
      if (!old) assert.equal(await p.evaluate(() => window.count('Copy.najad')), 1)
    }
    assert.equal(questions.length, before)
    console.log(
      outDir,
      mode,
      'A → B → A, spår i filen efter Ctrl+S',
      await p.evaluate((name) => window.count(name), rescue),
    )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
