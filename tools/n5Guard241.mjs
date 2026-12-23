import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Both versions receive the same synthetic v4 instrument and the same missing module.
const input = await readFile('checks/N5-klanger-0240.najad')
const sweep = await readFile('checks/N5-svep-0241.najad')
const browser = await chromium.launch({ channel: 'chrome' })
async function check(old) {
  const server = await preview({
    build: { outDir: old ? 'checks/version-0240' : 'dist' },
    preview: { host: '127.0.0.1', port: 4363, strictPort: true },
  })
  const p = await browser.newPage()
  const alerts = [],
    errors = []
  p.on('dialog', async (d) => {
    alerts.push(d.message())
    await d.accept()
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(10000)
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const upload = (buffer) =>
    p
      .locator('input[accept=".najad"]')
      .setInputFiles({ name: 'Kontroll.najad', mimeType: 'application/octet-stream', buffer })
  const saved = () => p.getByText('Sparat lokalt', { exact: true }).waitFor()
  const local = (write = false) =>
    p.evaluate(async (write) => {
      const db = await new Promise((ok) => {
        const r = indexedDB.open('najad-studio', 1)
        r.onsuccess = () => ok(r.result)
      })
      try {
        const tx = db.transaction('session', write ? 'readwrite' : 'readonly')
        const s = tx.objectStore('session')
        const get = (key) =>
          new Promise((ok) => {
            const r = s.get(key)
            r.onsuccess = () => ok(r.result)
          })
        const id = await get('active')
        const song = await get('project:' + id)
        if (write) {
          song.tracks[0].instrument.version = 99
          s.put(song, 'project:' + id)
          await new Promise((ok, fail) => {
            tx.oncomplete = ok
            tx.onabort = fail
          })
        }
        return { id, song }
      } finally {
        db.close()
      }
    }, write)
  try {
    await p.addInitScript(() => {
      const add = Worklet.prototype.addModule
      Worklet.prototype.addModule = function (url, ...args) {
        return String(url).includes('n5Worklet')
          ? Promise.reject(Error('saknas'))
          : add.call(this, url, ...args)
      }
    })
    await p.goto(server.resolvedUrls.local[0])
    await p.locator('.offline.ok').waitFor({ timeout: 90000 })
    if (!old) {
      const current = await browser.newPage({ viewport: { width: 1366, height: 768 } })
      await current.goto(server.resolvedUrls.local[0])
      await current.locator('.offline.ok').waitFor({ timeout: 90000 })
      await current.context().setOffline(true)
      await current.locator('input[accept=".najad"]').setInputFiles({
        name: 'Svep.najad',
        mimeType: 'application/octet-stream',
        buffer: sweep,
      })
      const button = (name) => current.getByRole('button', { name, exact: true })
      await button('Automatisering Svep').click()
      await current.getByLabel('Automatisera Svep').selectOption('Filterfrekvens')
      await current.getByText('Sparat lokalt', { exact: true }).waitFor()
      assert((await current.locator('.automationLane button').count()) > 60)
      await current.screenshot({ path: 'checks/v242-svep.png', animations: 'disabled' })
      await button('Exportera').click()
      const [file] = await Promise.all([
        current.waitForEvent('download'),
        current.getByText('WAV · färdig mix', { exact: true }).click(),
      ])
      assert((await readFile(await file.path())).equals(await readFile('checks/N5-svep-0241.wav')))
      await current.close()
    }
    await server.close()
    await p.context().setOffline(true)
    if (old) {
      await upload(sweep)
      await p
        .getByText(/uppdatera Najad|nyare version/i)
        .first()
        .waitFor()
      assert.equal(await p.locator('.clip').count(), 0)
    }
    await upload(input)
    await p.locator('.clip').nth(11).waitFor()
    await saved()
    const original = await local()
    await click('Spela')
    await p
      .getByText(old ? /Ljudet kunde inte läsas/ : /ladda ljudmodulen för N-5/)
      .first()
      .waitFor()
    assert.deepEqual(await local(), original)
    const next = await local(true)
    await p.reload()
    await p.getByText('Kunde inte läsa', { exact: true }).waitFor()
    assert.deepEqual(await local(), next)
    assert.equal(await p.locator('.clip').count(), 0)
    assert.equal(
      alerts.some((x) => x.includes('okänt spårinstrument') && x.includes('Originalet ligger kvar')),
      !old,
    )
    assert.deepEqual(errors, [])
    console.log(old ? '0.24.0' : 'dist', 'Okänd lokal klang och modulfel med skyddat original', alerts)
  } finally {
    await p.close()
    if (server.httpServer.listening) await server.close()
  }
}
try {
  await check(true)
  await check(false)
} finally {
  await browser.close()
}
