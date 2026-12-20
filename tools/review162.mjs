import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0161' : 'dist' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const context = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  const url = server.resolvedUrls.local[0]
  const errors = []
  context.on('page', (p) => {
    p.on('dialog', (d) => d.accept())
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(6000)
  })
  const page = await context.newPage()
  const button = (name, p = page) => p.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const rename = async (title) => {
    await click('Byt projektnamn')
    await page.getByLabel('Värde', { exact: true }).fill(title)
    await click('Spara')
  }
  await page.goto(url)
  await ready()
  await server.close()
  await context.setOffline(true)
  await page.reload()
  await ready()
  await saved()
  const other = await context.newPage()
  await other.goto(url)
  await button('Mina projekt', other).waitFor()
  await page.evaluate(async () => {
    const db = await new Promise((ok) => {
      const r = indexedDB.open('najad-studio')
      r.onsuccess = () => ok(r.result)
    })
    const tx = db.transaction('session', 'readwrite')
    const store = tx.objectStore('session')
    store.put(
      {
        version: 1,
        title: 'Vinter',
        bpm: 105,
        master: 0.8,
        tracks: [],
        assets: {},
        notebook: { lyrics: 'Vind', notes: '', chords: '' },
        lesson: { id: 'old', code: 'B150', done: [] },
      },
      'project:old',
    )
    store.put(
      {
        id: 'old',
        title: 'Vinter',
        changed: Date.now(),
        tracks: 0,
        seconds: 0,
        bpm: 105,
        lanes: [],
        layout: [],
      },
      'info:old',
    )
    store.put('old', 'active')
    sessionStorage.setItem('najad-tab-project', 'old')
    await new Promise((ok, fail) => {
      tx.oncomplete = ok
      tx.onabort = fail
    })
    db.close()
  })
  await page.reload()
  await ready()
  await click('Mina projekt')
  const remove = 'Radera Vinter'
  assert.equal(await button(remove).isDisabled(), !old)
  await button('Mina projekt', other).click()
  if (old) {
    await click(remove)
    await button(remove).waitFor({ state: 'detached' })
    await page.reload()
    await ready()
    await page.locator('.title').getByText('Namnlöst projekt').waitFor()
    console.log('0.16.1 tappade originalet efter radering och omladdning')
  } else {
    await button(remove, other).click()
    await other.getByRole('alert').filter({ hasText: 'musikkopia' }).waitFor()
    await page.reload()
    await ready()
    await page.locator('.title').getByText('Vinter (musikkopia)').waitFor()
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (value, key) {
        if (String(key).startsWith('project:')) this.transaction.abort()
        return put.call(this, value, key)
      }
      window.restorePut = () => {
        IDBObjectStore.prototype.put = put
      }
    })
    await rename('Snö')
    await page.getByText('Ej sparat', { exact: true }).waitFor()
    await click('Mina projekt')
    assert(await button(remove).isDisabled())
    await page.keyboard.press('Escape')
    await page.evaluate(() => window.restorePut())
    await rename('Is')
    await saved()
    await button(remove, other).click()
    await button(remove, other).waitFor({ state: 'detached' })
    await page.reload()
    await ready()
    await page.locator('.title').getByText('Is', { exact: true }).waitFor()
    await click('Textstudio')
    assert(
      await page
        .locator('.notebook textarea')
        .evaluateAll((fields) => fields.some((f) => f.value === 'Vind')),
    )
    await click('Stäng textstudio')
  }
  await other.close()
  const grid = () =>
    page
      .locator('.timeline')
      .evaluate((el) => ['--tick', '--grid'].map((k) => parseFloat(el.style.getPropertyValue(k))))
  await click('Fäst mot rutnätet')
  await click('Zooma in')
  const advanced = await grid()
  await click('Enkelt läge')
  const [tick, step] = await grid()
  assert.equal(step / tick, old ? 1 : 0.5)
  await click('Musikmallar')
  await page.locator('.templates button').filter({ hasText: 'Fyra popackord' }).click()
  await page.locator('.clip').first().click()
  const edit = 'Redigera toner'
  assert.equal(await button(edit).isVisible(), !old)
  if (!old) {
    await click(edit)
    await page.locator('dialog[open]').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'detached' })
    await click('Avsluta enkelt läge')
    assert.deepEqual(await grid(), advanced)
    assert.equal(await button('Fäst mot rutnätet').getAttribute('aria-pressed'), 'false')
    const search = page.getByLabel('Sök loopar och ljud')
    if (!(await search.isVisible())) await click('Ljudbibliotek')
    await search.fill('Rain Neon')
    await click('Lägg till Rain Neon')
    await click('Enkelt läge')
    await page.locator('.clip').filter({ hasText: 'Rain Neon' }).last().click()
    await click('Redigera ljudklipp')
    await page.locator('dialog[open]').waitFor()
  }
  assert.deepEqual(errors, [])
  console.log('Provat musikkopia och enkelt läge offline', old ? 'på 0.16.1' : 'på nya bygget')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
