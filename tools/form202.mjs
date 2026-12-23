import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0201' : 'dist' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({ channel: 'chrome' })
const source = {
  kind: 2,
  category: 'Ackord',
  name: 'C · G · Am · F',
  beats: 16,
  notes: [
    [60, 64, 67],
    [55, 59, 62],
    [57, 60, 64],
    [53, 57, 60],
  ].flatMap((a, i) => a.map((n) => [16 * i, n, 16])),
}
const part = (id, bars) => ({ id, bars, color: 1, name: id, lyrics: '', chords: '' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  let previous = false
  async function load(title, clips, sections) {
    const tracks = [
      { id: 'piano', kind: 2, name: 'Piano', mute: false, volume: 0.7, solo: false, pan: 0, clips },
    ]
    const song = { version: 1, title, bpm: 120, master: 0.8, tracks, sections }
    const payload = Buffer.from(JSON.stringify({ song, index: [] }))
    const h = Buffer.from('NAJ1....')
    h.writeUInt32LE(payload.length, 4)
    await page
      .locator('input[accept=".najad"]')
      .setInputFiles({
        name: 'Prov.najad',
        mimeType: 'application/octet-stream',
        buffer: Buffer.concat([h, payload]),
      })
    if (previous) await click('Öppna')
    await page.locator('.title').getByText(title, { exact: true }).waitFor()
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    previous = true
    return song
  }
  async function project() {
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const bytes = await readFile(await download.path())
    return JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
  }
  const clips = [0, 8].map((start) => ({ id: 'c' + start, sound: source, start, len: 8, offset: start }))
  await load('Intervall', clips, [part('A', 2), part('B', 2)])
  await page.locator('[data-clip="c8"]').click()
  await click('Form – Låtstruktur')
  await page.getByText('Skapa låtdel från intervall').press('Enter')
  const selection = btn('Markerade klipp')
  assert.equal(await selection.count(), 1)
  await field('Namn på del 1').fill('Inledning')
  await click('Byt färg på del 1')
  assert.equal(await selection.count(), old ? 0 : 1)
  if (!old) {
    const range = async (first, last) => {
      await selection.click()
      assert.equal(await field('Från takt').inputValue(), String(first))
      assert.equal(await field('Till och med takt').inputValue(), String(last))
    }
    await field('Från takt').fill('1')
    await range(3, 4)
    await click('Flytta upp del 2')
    await range(1, 2)
    await click('Duplicera del 1')
    await range(1, 2)
    await click('Skapa låtdel')
    await page.getByText('Skapa låtdel från intervall').press('Enter')
    await range(1, 2)
  }
  await click('Klar')
  console.log(
    'Markerade klipp efter namn och färg',
    old ? 'saknades' : 'kvar även efter flytt, kopia och ny del',
  )

  for (const start of [0, 0.001, 0.002, 0.05]) {
    const song = await load(
      'Start ' + start,
      [{ id: 'test', sound: source, start, len: 16, offset: 0 }],
      [part('Vers', 4)],
    )
    await click('Textstudio')
    await field('Text för låtdel').selectOption({ index: 1 })
    await click('Hämta ackord')
    const text = await page.locator('.fetchChords [role=status] p').innerText()
    assert.equal(text, old && start ? '– C | C G | G Am | Am F' : 'C | G | Am | F')
    await click('Stäng textstudio')
    await click('Ackordverktyg')
    await click('Variationer')
    const blocked = old && start > 0 && start < 0.0025
    for (const name of ['Komp', 'Melodi', 'Bas']) {
      await page.getByRole('combobox', { name: 'Stämma', exact: true }).selectOption({ label: name })
      assert.equal(await btn('Med förslag').count(), blocked ? 0 : 1)
    }
    await page.getByRole('combobox', { name: 'Avsnitt', exact: true }).selectOption({ label: 'Hela låten' })
    if (blocked) {
      await page.getByText(/okänt eller för kort ackord/).waitFor()
      await page.keyboard.press('Escape')
      console.log(start, text, 'spärrad')
    } else {
      await click('Lägg till basspår')
      const result = await project()
      assert.deepEqual(result.tracks[0], song.tracks[0])
      const bass = result.tracks[1].clips.flatMap((c) => c.sound.notes)
      console.log(start, text, bass.length, 'anslag')
      assert.equal(bass.length, old && start ? 12 : 8)
      assert(Math.abs(bass[0][0] / 4 - start) < 1e-8)
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
