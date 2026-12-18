import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

// Only this temporary profile and a synthetic song are used.
const version = JSON.parse(readFileSync('package.json', 'utf8')).version
const port = 4303
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(10000)
  const by = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => by(name).click()
  // The compact toolbar hides its status button at 768px.
  const ready = () =>
    page.getByText('Redo offline', { exact: true }).waitFor({ state: 'attached', timeout: 90000 })
  const status = (text) => page.locator('.pilotPanel').getByText(text).waitFor()
  const confirm = by('Bekräfta omstart utan wifi')
  const completed = page.getByText('Omstartsprovet är klart')
  const markerKey = 'pilot:restart'
  // Simulate another tab replacing the marker in this disposable profile.
  const replaceMarker = (value) =>
    page.evaluate(
      ({ key, value }) =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open('najad-studio')
          request.onerror = () => reject(request.error)
          request.onsuccess = () => {
            const db = request.result
            const tx = db.transaction('session', 'readwrite')
            db.close()
            tx.oncomplete = () => resolve()
            tx.onabort = () => reject(tx.error)
            tx.objectStore('session').put(value, key)
          }
        }),
      { key: markerKey, value },
    )
  const records = () =>
    page.evaluate(async () => {
      const read = (req) =>
        new Promise((resolve, reject) => {
          req.onsuccess = () => resolve(req.result)
          req.onerror = () => reject(req.error)
        })
      const db = await read(indexedDB.open('najad-studio'))
      const store = db.transaction('session').objectStore('session')
      db.close()
      const [keys, values] = await Promise.all([read(store.getAllKeys()), read(store.getAll())])
      return Object.fromEntries(keys.map((k, i) => [k, values[i]]))
    })
  async function pilot() {
    await ready()
    if (await page.locator('.teacherButton').isVisible()) await click('Lärarverktyg')
    else {
      await click('Arkiv')
      await page.locator('.dropdown').getByText('Lärarverktyg').click()
    }
    await click('Pilot')
  }
  async function check() {
    await click('Kör kontroll med ljud')
    const heard = page.getByLabel('Jag hörde basen i hörlurarna')
    await heard.waitFor({ timeout: 90000 })
    assert.equal(await heard.isChecked(), false)
    assert.equal(await confirm.isVisible(), false)
    await heard.check()
    await status('Grundkontrollen är klar')
  }
  await page.goto('http://127.0.0.1:' + port + '/')
  await ready()
  await click('Lägg till Boom Bap')
  await page.locator('.clip').waitFor()
  const title = 'Syntetisk provlåt 4303'
  await click('Byt projektnamn')
  await page.getByLabel('Värde').fill(title)
  await click('Spara')
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const original = await records()
  assert.equal(original['project:' + original.active].title, title)
  async function report(cache = true) {
    const [file] = await Promise.all([page.waitForEvent('download'), click('Hämta provrapport')])
    const text = readFileSync(await file.path(), 'utf8')
    assert.match(file.suggestedFilename(), /\.txt$/)
    assert(text.includes(version) && text.includes('Offlinepaket – ' + (cache ? 'godkänt' : 'misslyckat')))
    for (const secret of [title, original.active, 'Boom Bap', '127.0.0.1', 'Mozilla/']) {
      assert(!(text + file.suggestedFilename()).includes(secret))
    }
    return text
  }
  await pilot()
  await check()
  assert.match(await report(), /Omstartsprov – ej bekräftat/)
  // The transient round-trip can succeed even when a subsequent write fails.
  await page.evaluate((markerKey) => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key, ...args) {
      if (key === markerKey) {
        IDBObjectStore.prototype.put = put
        throw new DOMException('Prov', 'QuotaExceededError')
      }
      return put.call(this, value, key, ...args)
    }
  }, markerKey)
  await click('Förbered omstartsprov')
  await status('Kunde inte hantera provmarkören')
  assert.deepEqual(await records(), original)
  assert.match(await report(), /Omstartsprov – ej bekräftat/)
  await click('Förbered omstartsprov')
  await status('Provmarkören är sparad')
  const marker = (await records())[markerKey]
  assert.deepEqual(Object.keys(marker).sort(), ['bootId', 'created', 'version'])
  assert.equal(marker.version, version)
  assert(marker.bootId && !(await report()).includes(marker.bootId))

  // Turning off wifi in an existing document is not a new offline launch.
  await ctx.setOffline(true)
  await page.waitForFunction(() => !navigator.onLine)
  assert.equal(await confirm.isVisible(), false)
  await ctx.setOffline(false)
  await page.reload()
  await pilot()
  await status('Provmarkören finns kvar')
  await status('Studion hade nätkontakt')
  await check()
  assert.equal(await confirm.isVisible(), false)
  await ctx.setOffline(true)
  await page.waitForFunction(() => !navigator.onLine)
  assert.equal(await confirm.isVisible(), false)

  await page.reload()
  await pilot()
  await status('Provmarkören finns kvar')
  await check()
  await replaceMarker({ ...marker, bootId: 'annan-flik' })
  await confirm.click()
  await status('Provmarkören saknas eller har ändrats')
  assert.match(await report(), /Omstartsprov – ej bekräftat/)
  await replaceMarker(marker)

  await page.reload()
  await pilot()
  await status('Provmarkören finns kvar')
  await check()
  assert.equal(await completed.isVisible(), false)
  await confirm.click()
  await completed.waitFor()
  await page.setViewportSize({ width: 768, height: 600 })
  assert(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  const passed = await report()
  assert(!passed.includes(marker.bootId))
  assert.match(passed, /Omstartsprov – .*bekräftad av användaren/)
  await click('Lektionsbank')
  assert.equal(await completed.isVisible(), false)
  await click('Pilot')
  assert.equal(await report(), passed)
  await ctx.setOffline(false)
  await page.waitForFunction(() => navigator.onLine)
  assert.equal(await report(), passed)
  await click('Rensa provmarkör')
  await status('Provmarkören är borttagen')
  assert.match(await report(), /Omstartsprov – ej bekräftat/)
  assert.deepEqual(await records(), original)
  await replaceMarker({ ...marker, created: Date.now() + 60 * 60 * 1000 })
  await ctx.setOffline(true)
  await page.reload()
  await pilot()
  await status('Enhetens klocka går efter')
  assert.equal(await confirm.isVisible(), false)
  await replaceMarker({ ...marker, created: Date.now() - 25 * 60 * 60 * 1000 })
  await page.reload()
  await pilot()
  await status('Provmarkören är för gammal')
  assert.equal(await confirm.isVisible(), false)
  await click('Rensa provmarkör')
  await status('Provmarkören är borttagen')
  assert.deepEqual(await records(), original)
  // Lose a cached file *after* a successful control. The old result
  // must be withdrawn, and a fresh negative report must remain available.
  await check()
  await page.evaluate(async () => {
    const store = await caches.open((await caches.keys())[0])
    await store.delete('./pilot.html')
    await fetch('./pilot.html').catch(() => undefined)
  })
  await status('Offlinestatusen ändrades')
  assert(await by('Hämta provrapport').isDisabled())
  await click('Kör kontroll med ljud')
  await status('Offlinepaketet kunde inte verifieras')
  assert.match(await report(false), /Omstartsprov – ej bekräftat/)
  assert(await by('Förbered omstartsprov').isDisabled())
  assert.deepEqual(await records(), original)
  assert.deepEqual(errors, [])
  console.log('Omstartsprov efter omladdning offline, rapport utan låtdata och oförändrat projekt OK')
} finally {
  await browser.close()
  await server.close()
}
