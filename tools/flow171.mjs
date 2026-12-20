import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0170' : 'dist' },
  preview: { host: '127.0.0.1', port: 4484, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(7500)
  await page.evaluate(async () => {
    const store = await caches.open((await caches.keys())[0])
    const file = (await store.keys()).find((r) => /HarmonyAssistant-.*\.js$/.test(r.url))
    if (!file || !(await store.delete(file))) throw Error('Saknar testfil')
  })
  await click('Ackordverktyg')
  await click('Lägg till ackord C')
  await click('Ackordassistent')
  await page.locator('dialog').getByRole('alert').waitFor()
  console.log('Saknad modul', await page.locator('dialog').innerText())
  if (old) assert.equal(await btn('Bygg själv').count(), 0)
  else {
    await click('Bygg själv')
    assert.equal(await page.locator('.sequence > div > button').first().innerText(), 'C')
    await click('Lägg till ackordspår')
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  }
  if (old) await page.keyboard.press('Escape')
  await page.locator('.offline').filter({ hasText: 'Kontrollera offline' }).waitFor()
  await page.context().setOffline(false)
  await page.locator('.offline').click()
  await click('Försök igen')
  await page.keyboard.press('Escape')
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await click('Ackordverktyg')
  await click('Ackordassistent')
  await page.locator('dialog [role=alert], .barChoices').first().waitFor()
  console.log('Ackordförslag efter reparation utan omladdning', await page.locator('.barChoice').count())
  if (old) assert.equal(await btn('Bygg själv').count(), 0)
  else assert.equal(await field('Ackord i takt 1').inputValue(), 'C')
  await page.reload()
  await ready()
  const download = async (label) => {
    await click('Exportera')
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText(label, { exact: true }).click(),
    ])
    return readFile(await file.path())
  }
  const project = async () => {
    const bytes = await download('Najad-projekt')
    return JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
  }
  const load = async (song) => {
    const ask = await page.locator('.clip').count()
    const body = Buffer.from(JSON.stringify({ song, index: [] }))
    const header = Buffer.from('NAJ1....')
    header.writeUInt32LE(body.length, 4)
    await page.locator('input[accept=".najad"]').setInputFiles({
      name: 'Prov.najad',
      mimeType: 'application/x-najad',
      buffer: Buffer.concat([header, body]),
    })
    if (ask) await click('Öppna')
    await page.locator('.title').getByText(song.title, { exact: true }).waitFor()
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  }
  for (const tail of [0.50001, 0.5, 0.75, 1]) {
    const len = 4 + tail
    const sound = {
      kind: 2,
      category: 'Test',
      name: 'Test',
      notes: [
        [0, 60, 8],
        [0, 64, 8],
        [0, 67, 8],
      ],
      beats: 4,
    }
    const track = {
      id: 'start',
      name: 'Test',
      volume: 0.76,
      mute: true,
      solo: false,
      pan: 0,
      kind: 2,
      clips: [{ id: 'one', start: 0, offset: 0, len, sound }],
    }
    await load({ title: 'Slutackord ' + tail, bpm: 100, version: 1, master: 0.8, tracks: [track] })
    await click('Ackordverktyg')
    await click('Ackordassistent')
    await field('Ackord i takt 1').selectOption({ value: '' })
    await field('Ackord i takt 2').selectOption('A7')
    await field('Spelsätt').selectOption({ label: 'Motrytm' })
    await click('Lägg till kompspår')
    const result = await project()
    const comp = result.tracks[1].clips[0]
    const wav = await download('WAV · färdig mix')
    let peak = 0
    for (let i = 44; i < wav.length; i += 4) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)))
    console.log({ tail, peak, first: comp.sound.notes[0][0] })
    assert.equal(comp.len, len)
    assert.equal(result.tracks[0].mute, true)
    if (old && tail === 0.50001) assert(peak < 100)
    else assert(peak > 1000)
    assert.equal(comp.sound.notes[0][0], tail >= 0.75 || (old && tail > 0.5) ? 18 : 16)
  }
  if (!old) {
    // Re-open the short clip in the piano roll. Its hidden pattern must not extend the clip.
    const before = (await project()).tracks[1].clips[0]
    await page.locator('.clip').last().press('F2')
    assert.equal(await field('Klippnamn').inputValue(), '– · A7')
    await click('Spara ändringar')
    const after = await project()
    const edited = after.tracks[1].clips[0]
    assert.equal(edited.len, before.len)
    assert.deepEqual(edited.sound.notes, before.sound.notes)
    assert.equal(edited.sound.name, before.sound.name)
    await load({ ...after, title: 'Återimport' })
    assert.deepEqual((await project()).tracks, after.tracks)
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
