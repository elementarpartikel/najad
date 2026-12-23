import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { n5Presets } from '../src/n5.ts'

// Same phrase for both patches of each family. Leave room for the release.
const tracks = [2, 3, 0, 4, 5, 6, 1, 7, 8, 9, 10, 11].map((index, i) => {
  const { patch, name, family } = n5Presets[index]
  const pattern =
    family === 'Bas'
      ? [
          [0, 48, 3],
          [4, 55, 2],
          [7, 60, 2],
          [10, 51, 4],
        ]
      : family === 'Pad'
        ? [
            [0, 48, 11],
            [0, 55, 11],
            [0, 63, 11],
            [0, 70, 11],
          ]
        : family === 'Brass'
          ? [
              [0, 55, 3],
              [0, 63, 3],
              [0, 67, 3],
              [5, 58, 2],
              [5, 65, 2],
              [8, 60, 5],
              [8, 67, 5],
              [8, 75, 5],
            ]
          : family === 'Klaviatur'
            ? [
                [0, 48, 9],
                [1, 55, 9],
                [2, 63, 9],
                [3, 70, 9],
                [6, 74, 6],
              ]
            : [
                [0, 67, 3],
                [3, 70, 1.5],
                [5, 72, 2],
                [8, 79, 3],
                [11, 75, 2],
              ]
  const sound = {
    kind: 2,
    category: 'N-5',
    voice: 'Flygel',
    name,
    notes: pattern.map(([x, n, len]) => [x, n, len, 0.82]),
    beats: 4,
  }
  return {
    id: 't' + i,
    kind: 3,
    name,
    volume: 0.83,
    pan: 0,
    mute: false,
    solo: false,
    instrument: patch,
    clips: [{ id: 'p' + i, sound, offset: 0, len: 4, start: i * 4 }],
  }
})
const song = { version: 4, title: 'N-5 · Tolv klanger', bpm: 108, master: 0.88, tracks }
const header = Buffer.from('NAJ1....')
const payload = Buffer.from(JSON.stringify({ song, index: [] }))
header.writeUInt32LE(payload.length, 4)
const server = await preview({ preview: { host: '127.0.0.1', port: 4302, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Klanger.najad',
    mimeType: 'application/octet-stream',
    buffer: Buffer.concat([header, payload]),
  })
  await page.locator('.clip').nth(11).waitFor()
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  for (const [name, ext] of [
    ['Najad-projekt', 'najad'],
    ['WAV · färdig mix', 'wav'],
  ]) {
    await page.getByRole('button', { name: 'Exportera', exact: true }).click()
    const [file] = await Promise.all([
      page.waitForEvent('download', { timeout: 90000 }),
      page.getByText(name, { exact: true }).click(),
    ])
    const data = await readFile(await file.path())
    const path = 'checks/N5-klanger-0240.' + ext
    if (ext === 'wav') {
      assert(data.length > 22 * 44100 * 4)
      // Approximate perceived differences rather than comparing sample peaks alone.
      // Compare only like phrases. This is not a calibrated loudness meter.
      const level = await page.evaluate(
        async (samples) => {
          const rate = 44100
          const ac = new OfflineAudioContext(1, samples.length, rate)
          const src = ac.createBufferSource()
          src.buffer = ac.createBuffer(1, samples.length, rate)
          src.buffer.copyToChannel(Float32Array.from(samples), 0)
          const high = ac.createBiquadFilter()
          high.type = 'highpass'
          high.frequency.value = 38
          high.Q.value = -6
          const shelf = ac.createBiquadFilter()
          shelf.type = 'highshelf'
          shelf.frequency.value = 1500
          shelf.gain.value = 4
          src.connect(high).connect(shelf).connect(ac.destination)
          src.start()
          const mono = (await ac.startRendering()).getChannelData(0)
          return Array.from({ length: 12 }, (_, i) => {
            const start = Math.round((i * rate * 240) / 108),
              size = Math.round(0.4 * rate)
            let max = 0
            for (let offset = 0; offset + size < 2 * rate; offset += rate / 20) {
              let power = 0
              for (let j = start + offset; j < start + offset + size; j++) power += mono[j] ** 2
              max = Math.max(max, power / size)
            }
            return 10 * Math.log10(max)
          })
        },
        Array.from({ length: (data.length - 44) / 4 }, (_, i) => data.readInt16LE(44 + 4 * i) / 32768),
      )
      for (let i = 0; i < 12; i += 2) {
        console.log(tracks[i].name, level[i].toFixed(1), tracks[i + 1].name, level[i + 1].toFixed(1), 'dB')
        assert(level.slice(i, i + 2).every(Number.isFinite))
      }
    } else
      assert.deepEqual(
        JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4))).song.tracks.map((t) => t.instrument),
        tracks.map((t) => t.instrument),
      )
    try {
      await writeFile(path, data, { flag: 'wx' })
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
      const prior = await readFile(path)
      if (ext === 'wav') assert(data.equals(prior))
      else {
        const payload = (b) => JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)))
        const original = payload(prior)
        assert.equal(original.appVersion, '0.24.0')
        // The build number changes on export. Check the entire song and asset index.
        const current = payload(data)
        assert.deepEqual(current, { ...original, appVersion: current.appVersion })
        assert.equal(data.length, 8 + data.readUInt32LE(4))
      }
    }
    console.log(path, data.length)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
