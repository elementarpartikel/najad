import { openDevice } from './openDevice.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const port = 4322
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const status = (text) => page.getByRole('region', { name: 'Filprov' }).getByText(text).waitFor()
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
      return Object.fromEntries(keys.map((key, i) => [key, values[i]]))
    })
  await page.goto('http://127.0.0.1:' + port)
  await ready()
  await ctx.setOffline(true)
  await page.reload()
  await ready()
  await click('Lägg till Boom Bap')
  await page.locator('.clip').waitFor()
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const original = await records()
  assert.equal(original['project:' + original.active].tracks.length, 1)
  async function check() {
    await openDevice(page)
    await click('Kör kontroll med ljud')
    await page.getByLabel('Jag hörde basen i hörlurarna').waitFor({ timeout: 90000 })
  }
  await check()
  assert(await button('Välj provfil').isDisabled())
  const download = async (label) => {
    const [file] = await Promise.all([page.waitForEvent('download'), button(label).press('Enter')])
    return readFileSync(await file.path())
  }
  const name = 'Syntetisk lokal kopia.najad'
  async function report(outcome) {
    const text = (await download('Hämta provrapport')).toString('utf8')
    assert(text.includes('Provfil – ' + outcome), text)
    for (const secret of [name, original.active, 'Najad-filprov-', 'Boom Bap']) assert(!text.includes(secret))
  }
  const choose = async (buffer) => {
    const [picker] = await Promise.all([
      page.waitForEvent('filechooser'),
      button('Välj provfil').press('Enter'),
    ])
    await picker.setFiles(buffer ? { name, mimeType: 'application/x-najad', buffer } : [])
  }
  const first = await download('Hämta provfil')
  assert(first.length < 4096)
  assert.equal(first.toString('ascii', 0, 4), 'NAJ1')
  const { song, index } = JSON.parse(first.subarray(8, 8 + first.readUInt32LE(4)))
  assert.deepEqual(index, [])
  assert.equal(song.tracks[0].clips[0].sound.notes.length, 3)
  assert(!first.includes(original.active) && !first.includes('Boom Bap'))
  await choose() // Empty picker result must not produce a success or a failure.
  await status('Välj den hämtade filen')
  // Two events before a render must launch only one picker. A cancelled
  // picker frees the lock so the same probe can be selected immediately.
  const launches = await button('Välj provfil').evaluate((button) => {
    const input = document.querySelector('.pilotPanel input[type=file]')
    let calls = 0
    input.showPicker = () => {
      calls++
    }
    button.click()
    button.click()
    input.dispatchEvent(new Event('cancel'))
    delete input.showPicker
    return calls
  })
  assert.equal(launches, 1)
  await report('ej genomfört')
  await choose(first)
  await status('Filprovet är klart')
  await report('samma fil återläst')

  const current = await download('Hämta provfil')
  assert.equal(current.length, first.length)
  assert(!first.equals(current))
  await report('ej genomfört')
  await choose(first)
  await status('Filen stämmer inte')
  await report('misslyckat')
  await choose(current)
  await status('Filprovet är klart')
  const damaged = Buffer.from(current)
  const title = damaged.indexOf('Filprov')
  assert(title > 8)
  damaged[title] = 65
  await choose(damaged)
  await status('Filen stämmer inte')
  await choose(current)
  await status('Filprovet är klart')
  await page.evaluate(() => {
    const read = File.prototype.arrayBuffer
    window.reads = 0
    File.prototype.arrayBuffer = async function () {
      window.reads++
      if (window.hold)
        await new Promise((resolve) => {
          window.release = resolve
        })
      return read.call(this)
    }
  })
  await choose(Buffer.alloc(65536))
  await status('Filen stämmer inte')
  assert.equal(await page.evaluate(() => window.reads), 0)
  await page.evaluate(() => {
    window.hold = true
  })
  await choose(current)
  await status('Läser provfilen')
  assert(await button('Hämta provrapport').isDisabled())
  const select = button('Välj provfil')
  assert(
    await select.evaluate(
      (el) => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle === 'solid',
    ),
  )
  await button('Avbryt filprov').focus()
  await select.hover()
  const style = await select.evaluate((el) => {
    const css = getComputedStyle(el)
    return [css.cursor, css.boxShadow.includes('inset')]
  })
  assert.deepEqual(style, ['default', false])
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({ state: 'detached' })
  await page.evaluate(() => window.release())
  await check()
  assert(await button('Välj provfil').isDisabled())
  await report('ej genomfört')
  const replacement = await download('Hämta provfil')
  await choose(replacement)
  await status('Läser provfilen')
  await click('Avbryt filprov')
  await status('Filprovet avbröts')
  await page.evaluate(() => {
    window.release()
    // Let just the file deadline elapse without a 15-second sleep.
    const timer = window.setTimeout
    window.setTimeout = function (callback, ms, ...args) {
      if (ms === 15000) {
        window.setTimeout = timer
        window.expire = callback
      }
      return timer(callback, ms, ...args)
    }
  })
  await choose(replacement)
  await status('Läser provfilen')
  await page.evaluate(() => window.expire())
  await status('Filprovet tog för lång tid')
  await page.evaluate(() => {
    window.hold = false
    window.release()
  })
  await report('misslyckat')
  await choose(replacement)
  await status('Filprovet är klart')
  await report('samma fil återläst')
  assert.deepEqual(await records(), original)
  assert.deepEqual(errors, [])
  console.log('Offline filprov, fel storlek, ändrat innehåll, tidigare prov, avbrott och oförändrad låt OK')
} finally {
  await browser.close()
  await server.close()
}
