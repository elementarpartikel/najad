import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { n5Presets } from '../src/n5.ts'

// The recipient has never saved a sound. Only project data crosses the boundary.
const server = await preview({ preview: { host: '127.0.0.1', port: 4300, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
async function offline() {
  const page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(15000)
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await page.context().setOffline(true)
  await page.reload()
  await page.locator('.offline.ok').waitFor()
  return page
}
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const saved = (p) => p.getByText('Sparat lokalt', { exact: true }).waitFor()
const decode = (bytes) => JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
async function download(p, name) {
  await click(p, 'Exportera')
  const [file] = await Promise.all([
    p.waitForEvent('download', { timeout: 90000 }),
    p.getByText(name, { exact: true }).click(),
  ])
  return readFile(await file.path())
}
const upload = (p, buffer) =>
  p
    .locator('input[accept=".najad"]')
    .setInputFiles({ name: 'Test.najad', mimeType: 'application/octet-stream', buffer })
try {
  const a = await offline(),
    b = await offline()
  await server.close()
  const tracks = n5Presets.map(({ name, patch }, i) => ({
    id: 'track' + i,
    kind: 3,
    name,
    instrument: patch,
    volume: 0.6,
    mute: false,
    solo: false,
    pan: 0,
    clips: [
      {
        id: 'clip' + i,
        start: i,
        offset: 0,
        len: 1,
        sound: { name, kind: 2, category: 'Piano', voice: 'Flygel', beats: 4, notes: [[0, 60, 4, 0.65]] },
      },
    ],
  }))
  const header = Buffer.from('NAJ1....')
  const payload = Buffer.from(
    JSON.stringify({ song: { version: 4, title: 'Tolv ljud', bpm: 115, master: 0.75, tracks }, index: [] }),
  )
  header.writeUInt32LE(payload.length, 4)
  await upload(a, Buffer.concat([header, payload]))
  await a.locator('[data-clip="clip0"]').press('F2')
  const values = { Filterform: '0.29', Drift: '0.83', Chorus: '0.41', Rum: '0.78' }
  for (const [name, value] of Object.entries(values))
    await a.getByRole('slider', { name, exact: true }).fill(value)
  await click(a, 'Mina N-5-klanger')
  await a.getByLabel('Namn på ny N-5-klang').fill('Min egen')
  await click(a, 'Spara ny klang')
  await a.getByText('Min egen sparades.', { exact: true }).waitFor()
  await click(a, 'Stäng klanglistan')
  await click(a, 'Spara ändringar')
  await saved(a)
  const file = await download(a, 'Najad-projekt')
  const song = decode(file)
  assert.equal(song.version, 4)
  assert.equal(song.tracks[0].instrument.version, 2)
  assert.equal(song.tracks.length, 12)
  for (let i = 1; i < 12; i++) assert.deepEqual(song.tracks[i].instrument, n5Presets[i].patch)
  const wav = await download(a, 'WAV · färdig mix')
  await upload(b, file)
  await b.locator('[data-clip="clip0"]').waitFor()
  await saved(b)
  await b.reload()
  await b.locator('[data-clip="clip0"]').waitFor()
  assert.deepEqual(decode(await download(b, 'Najad-projekt')), song)
  const again = await download(b, 'WAV · färdig mix')
  assert.equal(again.length, wav.length)
  assert(wav.length > 44 && again.equals(wav))
  for (let i = 0; i < 12; i++) {
    const pcm = new Int16Array(wav.buffer, wav.byteOffset + 44)
    const segment = pcm.subarray(
      Math.floor(((i * 60) / 115) * 44100) * 2,
      Math.floor((((i + 1) * 60) / 115) * 44100) * 2,
    )
    assert(segment.some((x) => Math.abs(x) > 100))
  }
  await b.locator('[data-clip="clip0"]').press('F2')
  for (const [name, value] of Object.entries(values))
    assert.equal(await b.getByRole('slider', { name, exact: true }).inputValue(), value)
  await click(b, 'Mina N-5-klanger')
  await b.getByText('Välj klang (0/48)', { exact: true }).waitFor({ state: 'attached' })
  assert.equal(await b.getByLabel('Sparade N-5-klanger').locator('option').count(), 1)
  assert.deepEqual(errors, [])
  console.log(
    'Tolv spår till ny profil offline utan favoriter, egen v2, v1, återöppning och identisk WAV',
    wav.length,
  )
  if (process.argv.includes('--prior')) {
    const prior = await preview({
      build: { outDir: 'checks/version-0232' },
      preview: { host: '127.0.0.1', port: 4301, strictPort: true },
    })
    try {
      const c = await browser.newPage()
      await c.goto(prior.resolvedUrls.local[0])
      await upload(c, file)
      await c
        .getByText(/okänt spårinstrument|uppdatera Najad/i)
        .first()
        .waitFor({ timeout: 10000 })
      assert.equal(await c.locator('.clip').count(), 0)
      console.log('0.23.2 stoppar utökad klang med besked')
    } finally {
      await prior.close()
    }
  }
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
