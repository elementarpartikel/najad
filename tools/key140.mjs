import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

// Compare sounding pitches independently of the app's key names and pitch metadata.
// Each frame contains the energy around successive semitones, measured via Goertzel.
function measure() {
  const width = 4096
  const win = Float64Array.from({ length: width }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / width))
  return window.starts.splice(0).map(({ frames, seconds, rate }) => {
    const bins = Array.from(
      { length: 60 },
      (_, i) => 2 * Math.cos((2 * Math.PI * 110 * 2 ** (i / 12)) / rate),
    )
    const spectrum = frames.map((samples) => {
      const data = samples.map((x, i) => x * win[i])
      return bins.map((k) => {
        let a = 0,
          b = 0
        for (let i = 0; i < width; i++) {
          const next = data[i] + k * a - b
          b = a
          a = next
        }
        return Math.sqrt(a * a + b * b - k * a * b)
      })
    })
    return { seconds, spectrum }
  })
}

function shift(from, to) {
  assert(Math.abs(from.seconds - to.seconds) < 0.001, 'Ändrad längd')
  const score = (n) => {
    let dot = 0,
      a = 0,
      b = 0
    for (const [t, frame] of from.spectrum.entries()) {
      for (let i = 12; i < frame.length - 12; i++) {
        const x = frame[i],
          y = to.spectrum[t][i + n]
        dot += x * y
        a += x * x
        b += y * y
      }
    }
    assert(a > 0 && b > 0, 'Tyst källa')
    return dot / Math.sqrt(a * b)
  }
  const scores = Array.from({ length: 25 }, (_, i) => score(i - 12))
  return scores.indexOf(Math.max(...scores)) - 12
}

const slow = process.argv.includes('--slow')
const port = 4194
const server = await preview({
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  })
  const ctx = page.context()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', {
    hardwareConcurrency: 2,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.starts = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const buffer = this.buffer
      if (buffer?.duration > 1) {
        const src = buffer.getChannelData(0)
        const frames = Array.from({ length: 16 }, (_, i) => {
          const at = Math.floor(((i + 0.15) / 16) * src.length)
          return src.slice(at, at + 4096)
        })
        const rate = buffer.sampleRate * this.playbackRate.value
        window.starts.push({ frames, seconds: src.length / rate, rate })
      }
      return start.apply(this, args)
    }
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const search = page.getByLabel('Sök loopar och ljud')
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const download = async (label) => {
    await click('Exportera')
    const [file] = await Promise.all([
      page.waitForEvent('download', { timeout: 60000 }),
      page.getByText(label, { exact: true }).click(),
    ])
    return readFile(await file.path())
  }
  const project = async () => {
    const file = await download('Najad-projekt')
    const data = JSON.parse(file.subarray(8, 8 + file.readUInt32LE(4)))
    assert.deepEqual(data.index, [], 'Inga ljudfiler ska ha skapats')
    return data.song
  }
  const listen = async (name) => {
    await search.fill(name)
    await click('Lyssna på ' + name)
    await page.waitForFunction(() => window.starts.length > 0)
    await click('Stoppa ' + name)
    const results = await page.evaluate(measure)
    assert.equal(results.length, 1)
    return results[0]
  }
  async function play(count) {
    await click('Till början')
    await click('Spela')
    await page.waitForFunction((n) => window.starts.length >= n, count)
    await click('Stoppa')
    return page.evaluate(measure)
  }
  await page.goto('http://127.0.0.1:' + port + '/')
  await ready()
  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  await ready()
  if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const marimba = 'Marimba Groove',
    rain = 'Rain Neon',
    drum = 'Boom Bap'
  const original = await listen(marimba)
  const dm = await listen(rain)
  const beat = await listen(drum)
  // Saving unrelated settings leaves the first tonal loop free to choose the key.
  await page.locator('.keyBtn').click()
  await click('Spara')
  await search.fill(rain)
  await click('Lägg till ' + rain)
  await page.locator('.keyBtn:has-text("D moll")').waitFor()
  await search.fill(marimba)
  const source = button('Lägg till ' + marimba).locator('..')
  await source.dragTo(page.locator('.lane').first(), { targetPosition: { x: 40, y: 35 } })
  await page.locator('.clipKey').nth(1).waitFor()
  assert.deepEqual(await page.locator('.clipKey').allTextContents(), ['Dm', 'F'])
  await click('Ångra (Ctrl+Z)')
  await click('Ångra (Ctrl+Z)')
  assert.equal(await page.locator('.clip').count(), 0)
  await page.locator('.keyBtn').click()
  await page.locator('select[name="key"]').selectOption('D moll')
  await click('Spara')
  const filter = 'Visa bara kompatibla loopar'
  await click(filter)
  await search.fill(rain)
  await button('Lägg till ' + rain).waitFor()
  await search.fill(marimba)
  assert.equal(await button('Lägg till ' + marimba).count(), 0)
  await click(filter)
  const changed = await listen(marimba)
  assert.equal(shift(original, changed), 5, 'C → F för D-moll')
  assert.deepEqual(await listen(drum), beat)
  assert.deepEqual(await listen(rain), dm)

  // Two occurrences of the same file with different pitch must not share a render job.
  for (const name of [marimba, rain, marimba]) {
    await search.fill(name)
    await click('Lägg till ' + name)
  }
  const transpose = () =>
    button('Tonart för ' + marimba)
      .last()
      .click()
  const amount = page.getByLabel('Transponering', { exact: true })
  const manual = async () => {
    await transpose()
    assert.equal(await amount.inputValue(), 'auto')
    await amount.selectOption('0')
    await click('Använd')
  }
  await manual()
  await click('Ångra (Ctrl+Z)')
  await manual()
  await saved()
  assert.deepEqual(await page.locator('.clipKey').allTextContents(), ['F', 'Dm', 'C'])
  if (process.argv.includes('--screens')) await page.screenshot({path:'checks/tonart140.png'})
  const song = await project()
  const clips = song.tracks.flatMap((t) => t.clips)
  assert.deepEqual(
    clips.map((c) => c.sound.loopPitch),
    ['auto', 'auto', 0],
  )
  assert.equal(clips[0].sound.file, clips[2].sound.file)
  assert(Math.abs(changed.seconds - (60 * clips[0].len) / song.bpm) < 0.001)
  await page.reload()
  await ready()
  assert.deepEqual(await project(), song)
  const live = await play(3)
  assert.deepEqual(live, [changed, dm, original])
  const wave = await download('WAV · färdig mix')
  assert(wave.length >= 44 + 176400 * (changed.seconds - 0.001))
  assert.deepEqual(await page.evaluate(measure), live)

  // A 0.13.1 project with a tonality must retain the old, unshifted recording.
  song.tracks = song.tracks.slice(0, 1)
  delete song.tracks[0].clips[0].sound.loopPitch
  delete song.autoLoops
  song.title = 'Äldre marimba'
  const header = Buffer.from(JSON.stringify({ appVersion: '0.13.1', song, index: [] }))
  const prefix = Buffer.from('NAJ1....')
  prefix.writeUInt32LE(header.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Äldre.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([prefix, header]),
  })
  await click('Öppna')
  await page.locator('.title').getByText(song.title, { exact: true }).waitFor()
  assert.deepEqual(await play(1), [original])
  await page.locator('.keyBtn').click()
  await page.locator('input[name="adaptLegacy"]').check()
  await click('Spara')
  assert.deepEqual(await play(1), [changed])
  assert.deepEqual(errors, [])
  console.log('Offline tonartsprov OK', {
    slow,
    semitones: shift(original, live[0]),
    seconds: changed.seconds,
  })
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
