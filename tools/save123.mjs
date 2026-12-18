import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const local = process.argv.includes('--local')
const outDir = old ? 'checks/version-0122' : local ? 'checks/save123-dist' : 'dist'
const port = 4311
const url = 'http://127.0.0.1:' + port + '/'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  const errors = []
  ctx.on('page', (p) => p.on('pageerror', (err) => errors.push(err.message)))
  await ctx.addInitScript(() => {
    const handle = async (name) =>
      (await navigator.storage.getDirectory()).getFileHandle(name, { create: true })
    window.showSaveFilePicker = () => handle(window.target ?? 'Copy.najad')
    window.count = async (name) => {
      const buf = await (await (await handle(name)).getFile()).arrayBuffer()
      return JSON.parse(new TextDecoder().decode(buf.slice(8, 8 + new DataView(buf).getUint32(4, true))))
        .song.tracks.length
    }
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key, ...args) {
      if (String(key).startsWith('project:')) {
        if (window.full && value.tracks.length > 1)
          throw new DOMException('Kvot', 'QuotaExceededError')
        // Delay notification only, so the real transaction can commit before
        // a newer edit fails. No other transactions or real files are touched.
        if (window.hold) {
          window.hold = false
          window.heldId = key.slice(8)
          const finished = this.transaction.oncomplete
          this.transaction.oncomplete = () => {
            window.release = () => finished()
          }
        }
      }
      return put.call(this, value, key, ...args)
    }
  })
  const page = await ctx.newPage()
  const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
  const visible = (p, text) => p.getByText(text, { exact: true }).waitFor()
  const ready = (p) => visible(p, 'Sparat lokalt')
  const escape = (p) => p.keyboard.press('Escape')
  const rescue = async (p, name, stale = false) => {
    await p.evaluate((file) => (window.target = file), name)
    await p.keyboard.press('Control+s')
    await p.locator('.toast').filter({ hasText: stale ? 'Sparat i ' + name : 'kopplad bara' }).waitFor()
    assert.equal(await p.evaluate((file) => window.count(file), name), 2)
  }
  async function addTooMuch(p) {
    await p.evaluate(() => (window.full = true))
    if (!(await p.getByRole('button', { name: 'Lägg till Night Drive', exact: true }).isVisible()))
      await click(p, 'Ljudbibliotek')
    await click(p, 'Lägg till Night Drive')
    await visible(p, 'Ej sparat')
  }
  async function finishLate(p, name, manual) {
    await p.waitForFunction(() => !!window.release)
    await escape(p)
    await addTooMuch(p)
    await p.evaluate(() => window.release())
    if (old && manual) await ready(p)
    else await visible(p, 'Ej sparat')
    if (!old)
      assert(await p.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))))
    await rescue(p, name, old)
    // The local song still has only one track. Reload must not offer to
    // overwrite the rescue file using that older song as a trusted baseline.
    await p.evaluate(() => sessionStorage.setItem('najad-tab-project', window.heldId))
    await p.reload()
    await ready(p)
    assert.equal(await p.locator('.clip').count(), 1)
    await p.keyboard.press('Control+s')
    if (old) await click(p, 'Skriv över')
    await visible(p, 'Sparat i ' + (old ? name : 'Copy.najad'))
    assert.equal(await p.evaluate((file) => window.count(file), name), old ? 1 : 2)
  }
  await page.goto(url)
  if (!local) {
    await page.getByText('Redo offline').waitFor({ timeout: 90000 })
    await ctx.setOffline(true)
    await page.reload()
  }
  await ready(page)
  await click(page, 'Lägg till Boom Bap')
  await ready(page)
  await addTooMuch(page)
  await rescue(page, 'Undo.najad')
  await page.keyboard.press('Control+z')
  await ready(page)
  if (!old) {
    await click(page, 'Arkiv')
    assert.equal(await page.locator('.linkedFile').count(), 0)
    await escape(page)
  }
  await page.reload()
  await ready(page)
  await page.keyboard.press('Control+s')
  if (old) await click(page, 'Skriv över')
  await visible(page, 'Sparat i ' + (old ? 'Undo.najad' : 'Copy.najad'))
  assert.equal(await page.evaluate(() => window.count('Undo.najad')), old ? 1 : 2)
  console.log(outDir, 'Räddningsfil efter ångra och omladdning', old ? 1 : 2)

  const copy = await ctx.newPage()
  await copy.goto(url)
  await visible(copy, 'Tillfällig flikkopia')
  await click(copy, 'Arkiv')
  await copy.locator('.dropdown').getByText('Versionshistorik').click()
  await copy.evaluate(() => (window.hold = true))
  await click(copy, 'Spara version')
  await finishLate(copy, 'Revision.najad', true)
  await copy.close()
  console.log(outDir, 'Räddningsfil efter sen manuell version', old ? 1 : 2)

  await click(page, 'Arkiv')
  await click(page, 'Koppla loss fil')
  await click(page, 'Textstudio')
  await page.evaluate(() => {
    const schedule = window.setTimeout
    window.setTimeout = (fn, delay, ...args) =>
      schedule(fn, delay === 200 ? 60000 : delay, ...args)
  })
  await page.getByLabel('Låttext', { exact: true }).fill('Test')
  await visible(page, 'Sparar…')
  await click(page, 'Stäng textstudio')
  await click(page, 'Arkiv')
  await click(page, 'Nytt projekt')
  await page.evaluate(() => (window.hold = true))
  await click(page, 'Skapa nytt')
  await finishLate(page, 'Switch.najad', false)
  console.log(outDir, 'Räddningsfil efter avbrutet projektbyte', old ? 1 : 2)
  if (!old) {
    // A verified rescue permits leaving despite the failed autosave. Without
    // one, declining to discard must leave the entire project intact.
    await click(page, 'Arkiv')
    await click(page, 'Koppla loss fil')
    await addTooMuch(page)
    await click(page, 'Arkiv')
    await click(page, 'Nytt projekt')
    async function declineDiscard() {
      const [question] = await Promise.all([
        page.waitForEvent('dialog', { timeout: 7500 }).then(async (d) => {
          await d.dismiss()
          return d.message()
        }),
        click(page, 'Skapa nytt'),
      ])
      await escape(page)
      assert.match(question, /Kunde inte spara lokalt/)
      assert.equal(await page.locator('.clip').count(), 2)
    }
    await declineDiscard()
    await rescue(page, 'Leave.najad')
    // Same size is insufficient. A second writer may replace the file.
    await page.evaluate(async () => {
      const handle = await (await navigator.storage.getDirectory()).getFileHandle('Leave.najad')
      const bytes = new Uint8Array(await (await handle.getFile()).arrayBuffer())
      window.replace = async () => {
        bytes[0] ^= 1
        const writer = await handle.createWritable()
        await writer.write(bytes)
        await writer.close()
      }
      await window.replace()
    })
    await click(page, 'Arkiv')
    await click(page, 'Nytt projekt')
    await declineDiscard()
    await page.evaluate(() => window.replace())
    await click(page, 'Arkiv')
    await click(page, 'Nytt projekt')
    await click(page, 'Skapa nytt')
    await page.locator('.startSurface').waitFor()
    await ready(page)
    assert.equal(await page.evaluate(() => window.count('Leave.najad')), 2)
    console.log('Nekat byte utan eller med ändrad fil bevarar låten. Verifierad fil tillåter byte trots kvotfel.')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
