import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Six two-bar arrangements from the bundled note library. All 18 new patches
// must play through the ordinary project importer and survive cache eviction.
async function fixture() {
  const app = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    globalThis.indexedDB = { open: () => ({}) }
    const load = (name) => app.ssrLoadModule('/src/' + name + '.ts')
    const { arrangements } = await load('bank')
    const { track, fresh, clip } = await load('music')
    const { archive } = await load('storage')
    const { synthPresets, synthVoice } = await load('synth')
    const sets = [
      [12, 0, 4],
      [13, 1, 5],
      [2, 6, 8],
      [3, 7, 9],
      [10, 14, 16],
      [11, 15, 17],
    ]
    const song = { ...fresh(), bpm: 120, title: 'Sex arrangemang' }
    const used = new Set()
    song.tracks = [0, 1, 2, 3].map((kind) =>
      track(
        kind,
        sets.map((row, i) => {
          const sound = arrangements[4 * i + kind]
          assert.equal(sound.beats, 8)
          if (!kind) return clip(sound, 8 * i, 120)
          const { name, patch } = synthPresets[row[kind - 1]]
          used.add(name)
          return clip(
            {
              name,
              kind,
              beats: sound.beats,
              notes: sound.notes,
              category: 'Syntstudio',
              voice: synthVoice,
              synth: patch,
            },
            8 * i,
            120,
          )
        }),
      ),
    )
    assert.equal(used.size, synthPresets.length)
    return Buffer.from(await (await archive(song)).arrayBuffer())
  } finally {
    await app.close()
  }
}
const input = await fixture()
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  if (process.argv.includes('--slow')) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({ name: 'Arrangemang.najad', mimeType: 'application/octet-stream', buffer: input })
  await page.locator('.title').getByText('Sex arrangemang', { exact: true }).waitFor()
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  assert.equal(await page.locator('.clip').count(), 24)
  await page.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start
    window.buffers = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.buffer.duration === 4) {
        const samples = this.buffer.getChannelData(0)
        let power = 0
        for (let i = 0; i < samples.length; i += 113) power += samples[i] ** 2
        buffers.push({ bytes: samples.byteLength * this.buffer.numberOfChannels, power })
      }
      return start.apply(this, args)
    }
  })
  const ms = await page.getByRole('button', { name: 'Spela', exact: true }).evaluate((b) => {
    const t = performance.now()
    b.click()
    return t
  })
  await page.waitForFunction(() => buffers.length >= 24)
  const elapsed = (await page.evaluate(() => performance.now())) - ms
  await click('Stoppa')
  const sources = await page.evaluate(() => buffers.splice(0))
  assert.equal(sources.length, 24)
  assert(sources.every((s) => Number.isFinite(s.power) && s.power > 0))
  await click('Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('WAV · färdig mix', { exact: true }).click(),
  ])
  const wav = await readFile(await file.path())
  assert.equal(wav.length, 44 + 24 * 44100 * 4)
  assert.deepEqual(await page.evaluate(() => buffers), sources)
  const bytes = sources.reduce((sum, s) => sum + s.bytes, 0)
  assert(bytes > 12 * 1024 * 1024)
  console.log('18 klanger, sex arrangemang, tidslinje och WAV offline OK', {
    bytes,
    ms: Math.round(elapsed),
    heap: (await cdp.send('Runtime.getHeapUsage')).usedSize,
  })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
