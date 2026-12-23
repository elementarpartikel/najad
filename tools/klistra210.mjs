import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// An assembled take has a common timeline in seconds, even in the clipboard.
// Check the exported data after the actual keyboard commands in Chrome.
const server = await preview({ preview: { host: '127.0.0.1', port: 4241, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 160000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()

  const sound = {
    kind: 5,
    category: 'Tagning',
    name: 'Tagning 1',
    seconds: 2,
    file: 'user-' + crypto.randomUUID(),
  }
  const visible = { sound, offset: 0, len: 2, comp: 'same' }
  const a = { ...visible, id: 'a', start: 0, mix: { db: 0, fadeIn: 0, fadeOut: 0.1 } }
  const b = { ...visible, id: 'b', start: 1.9, mix: { db: 0, fadeIn: 0.1, fadeOut: 0 } }
  const song = {
    version: 2,
    title: 'Snitt',
    master: 0.8,
    bpm: 60,
    tracks: [
      {
        id: 'one',
        kind: 5,
        name: 'Kombination',
        pan: 0,
        volume: 0.7,
        mute: false,
        solo: false,
        clips: [a, b],
      },
    ],
  }
  const size = 44100 * 4
  const wav = Buffer.alloc(size + 44)
  wav.write('RIFF')
  wav.writeUInt32LE(size + 36, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(44100, 24)
  wav.writeUInt32LE(88200, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(size, 40)
  for (let i = 44; i < wav.length; i += 2) wav.writeInt16LE(2000 * Math.sin(i / 17), i)
  const body = Buffer.from(JSON.stringify({ song, index: [[sound.file, wav.length, 'audio/wav']] }))
  const head = Buffer.from('NAJ1....')
  head.writeUInt32LE(body.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Snitt.najad',
    mimeType: 'application/octet-stream',
    buffer: Buffer.concat([head, body, wav]),
  })
  await page.getByText('Snitt', { exact: true }).first().waitFor()
  await page.locator('[data-clip="a"]').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Control+c')
  await click('Ändra tempo')
  await page.getByLabel('Värde', { exact: true }).fill('120')
  await click('Spara')
  await page.keyboard.press('Control+v')
  await click('Exportera')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const buf = await readFile(await download.path())
  const result = JSON.parse(buf.subarray(8, 8 + buf.readUInt32LE(4))).song
  assert.equal(result.bpm, 120)
  const clips = result.tracks[0].clips
  assert.equal(clips.length, 4)
  assert.equal(clips[0].comp, 'same')
  assert.equal(clips[1].comp, 'same')
  assert(clips[2].comp && clips[2].comp !== 'same')
  assert.equal(clips[2].comp, clips[3].comp)
  for (const [left, right] of [clips, clips.slice(2)]) {
    const seconds = ((left.start + left.len - right.start) * 60) / result.bpm
    assert(Math.abs(seconds - 0.1) < 1e-8, 'Övertoning i sekunder ' + seconds)
    assert.deepEqual(left.mix, a.mix)
    assert.deepEqual(right.mix, b.mix)
  }
  assert.deepEqual(errors, [])
  console.log(
    'Kopiera, 60 → 120 BPM, klistra in och exportera offline. Egen grupp och 100 ms övertoning kvar.',
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
