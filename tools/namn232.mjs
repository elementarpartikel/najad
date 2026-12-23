import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0231' : 'dist' },
  preview: { host: '127.0.0.1', port: 4297, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const title = 'C · G · Am · F'
const shifted = 'D · A · Bm · G'
const identity = 'Najad Synth 1'
const chord = (id, name, start, blocks) => ({
  id,
  start,
  offset: 0,
  len: 4 * blocks.length,
  sound: {
    kind: 2,
    category: 'Ackord',
    name,
    beats: 4 * blocks.length,
    level: 0.67,
    tone: 0.54,
    notes: blocks.flatMap((pitches, i) => pitches.map((n) => [16 * i, n, 16])),
  },
})
const clips = [
  chord('first', title, 0, [
    [60, 64, 67],
    [55, 59, 62],
    [57, 60, 64],
    [53, 57, 60],
  ]),
  chord('high', 'C', 0, [[120, 124, 127]]),
  chord('custom', 'Min rubrik', 0, [[60, 64, 67]]),
]
const song = {
  version: 1,
  title: 'Rubriker',
  bpm: 120,
  master: 0.8,
  tonality: 'C dur',
  tracks: [{ id: 'piano', kind: 2, name: 'Piano', mute: false, volume: 0.7, solo: false, pan: 0, clips }],
  sections: [{ id: 'Vers', name: 'Vers', bars: 4, color: 1, lyrics: '', chords: '' }],
}
const payload = Buffer.from(JSON.stringify({ song, index: [] }))
const h = Buffer.from('NAJ1....')
h.writeUInt32LE(payload.length, 4)
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 } })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const combobox = (name) => page.getByRole('combobox', { name, exact: true })
  async function labels(name) {
    const options = await combobox(name).locator('option').allTextContents()
    const labels = options.filter((s) => s.includes(' · Klipp '))
    console.log(name, labels)
    assert.deepEqual(
      labels,
      [old ? title : shifted, old ? 'C' : 'Ackord utanför MIDI-området', 'Min rubrik'].map(
        (s, i) => '1. Piano · Klipp ' + (i + 1) + ' · ' + s,
      ),
    )
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({
      name: 'Prov.najad',
      mimeType: 'application/octet-stream',
      buffer: Buffer.concat([h, payload]),
    })
  const first = page.locator('[data-clip="first"]')
  await first.press('F2')
  await field('Instrument').selectOption(identity)
  await click('Spara ändringar')
  await page.locator('.keyBtn').click()
  await page.locator('select[name=key]').selectOption('D dur')
  await click('Spara')
  assert.equal(await first.locator('.clipTitle span').innerText(), shifted)
  await click('Ackordverktyg')
  await click('Variationer')
  await labels('Ackordkälla')
  await page.keyboard.press('Escape')
  await click('Textstudio')
  await field('Text för låtdel').selectOption({ index: 1 })
  await click('Hämta ackord')
  await labels('Hämta ackord från')
  await click('Stäng textstudio')
  await first.press('F2')
  assert.equal(await field('Klippnamn').inputValue(), shifted)
  await click('Tonstöd')
  await labels('Ackord från spår')
  await page.keyboard.press('Escape')
  await click('Nytt notklipp på Piano')
  const input = field('Klippnamn')
  console.log('Nytt klipp', await input.inputValue())
  assert.equal(await input.inputValue(), old ? title : identity)
  await field('Instrument').selectOption('Flygel')
  assert.equal(await input.inputValue(), old ? title : 'Flygel')
  await input.fill('Mitt solo')
  await field('Instrument').selectOption(identity)
  assert.equal(await input.inputValue(), 'Mitt solo')
  page.once('dialog', (d) => d.accept())
  await page.keyboard.press('Escape')
  await click('Nytt notklipp på Piano')
  await click('Steginmatning')
  await page.keyboard.press('a')
  await click('Lägg till på Piano')
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await click('Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const bytes = await readFile(await file.path())
  const saved = JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song.tracks[0].clips
  const original = saved[0].sound
  const next = saved.at(-1).sound
  assert.equal(next.name, old ? title : identity)
  assert.equal(next.notes.length, 1)
  assert.equal(next.category, 'Syntstudio')
  for (const k of ['synth', 'voice', 'tone', 'level']) assert.deepEqual(next[k], original[k])
  assert.equal(original.name, title)
  assert.deepEqual(errors, [])
  console.log('Klang, nivå, tonkontroll, ny not och egen rubrik OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
