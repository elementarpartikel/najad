import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Use actual installed readers and their own autosave, without altering the
// IndexedDB content or importing the project through an older file reader.
const old = process.argv.includes('--old')
const initial = 'checks/version-0201'
const current = old ? initial : process.argv.includes('--isolated') ? 'checks/retur202/dist' : 'dist'
const url = 'http://127.0.0.1:4221/'
const browser = await chromium.launch({ channel: 'chrome' })

async function exercise(reader) {
  const ctx = await browser.newContext()
  let server, page
  const errors = []
  const alerts = []
  const declined = []
  const sax = reader === '0183'
  ctx.on('weberror', (err) => errors.push(err.error().message))
  ctx.on('dialog', async (d) => {
    if (d.type() === 'confirm') {
      declined.push(d.message())
      await d.dismiss()
    } else {
      alerts.push(d.message())
      await d.accept()
    }
  })
  async function version(dir) {
    await ctx.setOffline(false)
    server = await preview({
      build: { outDir: dir },
      preview: { host: '127.0.0.1', port: 4221, strictPort: true },
    })
    if (page) {
      await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready
        await reg.update()
        const next = reg.installing ?? reg.waiting
        if (!next) throw Error('Ny service worker saknas')
        if (next.state === 'installing')
          await new Promise((r) => next.addEventListener('statechange', r, { once: true }))
        if (next.state !== 'installed') throw Error(next.state)
      })
      await page.close()
      await ctx.setOffline(true)
    }
    page = await ctx.newPage()
    await page.goto(url)
    await page.locator('.offline.ok').waitFor({ timeout: 90000 })
    const script = await page.locator('script[type="module"]').first().getAttribute('src')
    assert(
      (await readFile(dir + '/index.html', 'utf8')).includes('"' + script + '"'),
      dir + ' startade med fel modul ' + script,
    )
    await server.close()
    server = undefined
    await ctx.setOffline(true)
    console.log('Offline', dir, script)
  }
  async function active() {
    return page.evaluate(async () => {
      const db = await new Promise((ok, no) => {
        const req = indexedDB.open('najad-studio')
        req.onerror = () => no(req.error)
        req.onsuccess = () => ok(req.result)
      })
      const read = (key) =>
        new Promise((ok, no) => {
          const req = db.transaction('session').objectStore('session').get(key)
          req.onsuccess = () => ok(req.result)
          req.onerror = () => no(req.error)
        })
      try {
        const id = await read('active')
        const song = await read('project:' + id)
        return { id, song }
      } finally {
        db.close()
      }
    })
  }
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const classic = async () => {
    assert.equal(await field('Instrument').inputValue(), '')
    assert.equal(
      await field('Instrument').locator('option:checked').innerText(),
      (sax ? 'Synth' : 'Bas') + ' · Klassisk',
    )
  }
  const clip = (i) => page.locator('.clip').nth(i)
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const source = (row, i) => row.song.tracks[i].clips[0].sound
  async function file(action) {
    const [download] = await Promise.all([page.waitForEvent('download'), action()])
    const data = await readFile(await download.path())
    return JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4))).song
  }
  async function archive() {
    await click('Exportera')
    return file(() => page.getByText('Najad-projekt', { exact: true }).click())
  }
  async function play() {
    await page.evaluate(() => {
      const previous = AudioBufferSourceNode.prototype.start
      window.power = []
      AudioBufferSourceNode.prototype.start = function (...args) {
        const data = this.buffer.getChannelData(0)
        let power = 0
        for (let i = 0; i < data.length; i += 127) power += data[i] ** 2
        window.power.push(power)
        return previous.apply(this, args)
      }
      window.restoreStart = () => {
        AudioBufferSourceNode.prototype.start = previous
      }
    })
    await click('Spela')
    await button('Pausa').waitFor()
    await click('Stoppa')
    const result = await page.evaluate(() => {
      window.restoreStart()
      return window.power
    })
    assert.equal(result.length, 3)
    assert(result.every((power) => Number.isFinite(power) && power > 0))
    return result
  }
  async function snapshot(label) {
    await click('Visa versionshistorik')
    await field('Versionsnamn').fill(label)
    await click('Spara version')
    await button('Hämta version ' + label).waitFor()
    await click('Stäng')
  }
  try {
    await version(initial)
    await click('Musikmallar')
    await page.locator('.templates button').filter({ hasText: 'Fyra popackord' }).click()
    await saved()
    await clip(1).click()
    await click('Ackordverktyg')
    await click('Variationer')
    await click('Lägg till basspår')
    await saved()
    for (const [i, name] of [
      [1, 'Elpiano · Kväll'],
      [2, 'Bas · Syra'],
    ]) {
      await clip(i).press('F2')
      if (sax && i === 2) await field('Instrument').selectOption({ label: 'Tenorsax' })
      await click('Syntstudio')
      await field('Förinställning').selectOption({ label: name })
      await click('Spara ändringar')
      await saved()
    }
    const original = await active()
    assert.equal(source(original, 1).synth.cutoff, 3400)
    assert.equal(source(original, 2).synth.cutoff, 730)
    const originalFile = await archive()
    const first = await play()
    await snapshot('Före ändring')
    await version('checks/version-' + reader)
    await clip(2).waitFor()
    await saved()
    assert.deepEqual(await active(), original)
    const fallback = await play()
    assert.equal(first[0], fallback[0])
    assert.notEqual(first[1], fallback[1])
    assert.notEqual(first[2], fallback[2])
    assert.deepEqual(alerts, [])
    await clip(2).press('F2')
    await field('Klippnamn').fill('Ändrad bas')
    await click('Spara ändringar')
    await saved()
    const edited = await active()
    assert.equal(original.id, edited.id)
    assert.deepEqual(original.song.tracks.slice(0, 2), edited.song.tracks.slice(0, 2))
    const bass = source(edited, 2)
    console.log('Efter ändring', reader, bass.name, bass.voice, bass.synth)
    assert.equal(bass.name, 'Ändrad bas')
    assert.equal(bass.voice, 'Najad Synth 1')
    assert.equal(bass.synth, undefined)
    assert.deepEqual(bass.notes, source(original, 2).notes)
    await snapshot('Äldre ändring')
    await version(current)
    if (old) {
      await page.getByText('Kunde inte läsa', { exact: true }).waitFor()
      assert.equal(await page.locator('.clip').count(), 0)
      assert.deepEqual(await active(), edited)
      console.log('0.20.1 kunde inte öppna låten men IndexedDB innehåller fortfarande alla klipp')
    } else {
      await clip(2).waitFor()
      const warning = () =>
        alerts.filter((text) => text.startsWith('Klangdata saknas i ett eller flera syntklipp.')).length
      assert.equal(warning(), 1)
      assert.deepEqual(await active(), edited)
      const repaired = await archive()
      const heard = await play()
      assert.deepEqual(heard, [first[0], first[1], fallback[2]])
      assert.deepEqual(
        repaired.tracks.slice(0, 2),
        JSON.parse(JSON.stringify(original.song.tracks.slice(0, 2))),
      )
      const fixed = source({ song: repaired }, 2)
      assert.equal(fixed.name, bass.name)
      assert.equal(fixed.kind, sax ? 9 : 1)
      assert.equal(fixed.kind, bass.kind)
      assert.equal(fixed.voice, undefined)
      assert.equal(fixed.synth, undefined)
      assert.deepEqual(fixed.notes, bass.notes)
      await click('Visa versionshistorik')
      const previous = await file(() => click('Hämta version Före ändring'))
      assert.deepEqual(previous, originalFile)
      const older = await file(() => click('Hämta version Äldre ändring'))
      assert.deepEqual(older, repaired)
      assert.equal(warning(), 2)
      await click('Stäng')
      assert.deepEqual(await active(), edited)
      const count = warning()
      await click('Mina projekt')
      await page.locator('.projectTools .primary').click()
      await page.locator('.title').getByText('Namnlöst projekt', { exact: true }).waitFor()
      await saved()
      // The exact same malformed marker in a project file must not be repaired.
      const empty = await active()
      const song = { ...edited.song }
      assert.deepEqual(Object.keys(song.assets), [])
      delete song.assets
      const header = Buffer.from(JSON.stringify({ appVersion: '0.20.1', song, index: [] }))
      const prefix = Buffer.alloc(8)
      prefix.write('NAJ1')
      prefix.writeUInt32LE(header.length, 4)
      await page.locator('input[accept=".najad"]').setInputFiles({
        name: 'Saknad.najad',
        mimeType: 'application/octet-stream',
        buffer: Buffer.concat([prefix, header]),
      })
      await page.getByText(/ogiltig eller okänd syntklang/).waitFor()
      assert.deepEqual(await active(), empty)
      await click('Mina projekt')
      await click('Byt namn på ' + edited.song.title)
      await field('Nytt projektnamn').fill('Ångrat byte')
      await click('Spara')
      await button('Byt namn på ' + edited.song.title).waitFor()
      assert.equal(declined.length, 1)
      assert.match(declined[0], /Klangdata saknas/)
      const downloaded = await file(() => click('Hämta ' + edited.song.title))
      assert.deepEqual(downloaded, repaired)
      assert.equal(warning(), count + 1)
      await click('Kopiera ' + edited.song.title)
      await button('Öppna ' + edited.song.title + ' (kopia)').waitFor()
      assert.equal(warning(), count + 2)
      await click('Öppna ' + edited.song.title)
      await clip(2).waitFor()
      await saved()
      assert.equal(warning(), count + 3)
      assert.deepEqual(await active(), edited)
      assert.deepEqual(await archive(), repaired)
      await clip(2).press('F2')
      await classic()
      await field('Klippnamn').fill('Återöppnad bas')
      await click('Spara ändringar')
      await saved()
      const updated = await active()
      assert.equal(source(updated, 2).name, 'Återöppnad bas')
      const before = warning()
      await page.reload()
      await clip(2).waitFor()
      assert.equal(warning(), before)
      await saved()
      assert.deepEqual(await active(), updated)
      assert.deepEqual(await play(), heard)
      await click('Nytt notklipp på ' + updated.song.tracks[2].name)
      await classic()
      await page.keyboard.press('Escape')
      console.log('Besked, spelning, sparade versioner, projektbyte och omstart offline OK')
    }
    assert.deepEqual(errors, [])
  } finally {
    await ctx.close()
    if (server) await server.close()
  }
}
try {
  for (const reader of ['0191', '0183']) await exercise(reader)
} finally {
  await browser.close()
}
