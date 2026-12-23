import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// One test score drives both the actual GUI handlers and the imported project.
// Use a controlled audio clock so key and MIDI events are sample-synchronous.
const notes = [
  [1, 48, 2],
  [4, 48, 2],
  [4, 52, 2],
  [4, 55, 2],
  [8, 48, 1],
  [9, 48, 1],
  [10, 52, 1],
  [11, 55, 1],
]
const rate = 44100
const baseline = process.argv.includes('--old')
const outDir = baseline ? 'checks/version-0200' : 'dist'
const app = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
let bytes
try {
  globalThis.indexedDB = { open: () => ({}) }
  const load = (module) => app.ssrLoadModule('/src/' + module + '.ts')
  const { fresh, track, clip } = await load('music')
  const { synthVoice, synthPresets } = await load('synth')
  const { archive } = await load('storage')
  const synth = synthPresets.find((p) => p.name === 'FM-klocka · Droppar').patch
  const sound = {
    kind: 3,
    name: 'Signaler',
    category: 'Syntstudio',
    voice: synthVoice,
    synth,
    beats: 4,
    notes,
    tone: 0.82,
    level: 0.73,
  }
  const t = track(3, [clip(sound, 0, 100)])
  t.volume = 0.5
  bytes = Buffer.from(await (await archive({ ...fresh(), title: 'Spelprov', tracks: [t] })).arrayBuffer())
} finally {
  await app.close()
}
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const port = Object.assign(new EventTarget(), { id: 'piano', name: 'Provklaviatur', state: 'connected' })
    const midi = Object.assign(new EventTarget(), { inputs: new Map([[port.id, port]]) })
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => midi })
    window.playNote = (n, down) =>
      port.dispatchEvent(
        Object.assign(new Event('midimessage'), { data: Uint8Array.of(down ? 144 : 128, n, down ? 127 : 0) }),
      )
    window.time = 0
    window.starts = []
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(2, 44100 * 3, 44100)
        window.clock = this
      }
      get currentTime() {
        return window.time
      }
      get state() {
        return 'running'
      }
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context === window.clock)
        starts.push([args[0], this.playbackRate.value / this.buffer.duration])
      return start.apply(this, args)
    }
  })
  page.setDefaultTimeout(45000)
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const reload = async () => {
    await page.reload()
    await ready()
    await page.locator('.clip').waitFor()
  }
  const open = () => page.locator('.clip').press('F2')
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({ name: 'Spelprov.najad', mimeType: 'application/octet-stream', buffer: bytes })
  await page.locator('.title').getByText('Spelprov', { exact: true }).waitFor()
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()

  async function capture(origin) {
    const data = await page.evaluate(
      async (offset) => {
        const audio = await Promise.race([
          window.clock.startRendering(),
          new Promise((_, reject) => setTimeout(() => reject(Error('Ljudrenderingen dröjde')), 15000)),
        ])
        const a = audio.getChannelData(0).subarray(offset, offset + 44100 * 2.4)
        let s = ''
        const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength)
        for (let j = 0; j < b.length; j += 8192) s += String.fromCharCode(...b.subarray(j, j + 8192))
        return btoa(s)
      },
      Math.round(origin * rate),
    )
    const b = Buffer.from(data, 'base64')
    return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
  }
  async function live(midi) {
    await reload()
    await open()
    if (midi) {
      await click('MIDI')
      await page.getByLabel('MIDI-ingång', { exact: true }).waitFor()
    }
    await page.locator('.keyboard').waitFor()
    const attacks = await page.evaluate(
      ({ notes, midi }) => {
        const events = notes.flatMap(([step, n, d]) => [
          [step, n, true],
          [step + d, n, false],
        ])
        events.sort((a, b) => a[0] - b[0] || Number(a[2]) - Number(b[2]))
        for (const [step, n, on] of events) {
          time = step * 0.15
          if (midi) playNote(n, on)
          else
            window.dispatchEvent(
              new KeyboardEvent(on ? 'keydown' : 'keyup', {
                key: 'awsedftg'[n - 48],
                bubbles: true,
                cancelable: true,
              }),
            )
        }
        return starts
      },
      { notes, midi },
    )
    assert.equal(attacks.length, notes.length)
    for (const [i, [at, hz]] of attacks.entries()) {
      assert(Math.abs(at - notes[i][0] * 0.15) < 1e-6)
      assert(Math.abs(hz - 440 * 2 ** ((notes[i][1] - 69) / 12)) < 0.01, 'Fel ton ' + hz)
    }
    return capture(0)
  }
  console.log('Sparat, börjar tangentbord')
  const keys = await live(false)
  console.log('Tangentbord klart, börjar MIDI')
  const midi = await live(true)
  const diff = keys.reduce((max, x, i) => Math.max(max, Math.abs(x - midi[i])), 0)
  console.log('Tangentbord mot MIDI', diff, compare(keys, midi, 1, 0, 2.4))
  assert(diff < 1e-6)
  console.log('MIDI klart, börjar förlyssning')
  await reload()
  await open()
  await page.locator('.edTransport').getByRole('button', { name: 'Lyssna', exact: true }).click()
  await page.waitForFunction(() => starts.length === 1)
  const pattern = await capture(0.045)
  console.log('Förlyssning klar')
  await reload()
  await click('Spela')
  await page.waitForFunction(() => starts.length === 1)
  const track = await capture(0.035)
  await click('Stoppa')
  await click('Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('WAV · färdig mix', { exact: true }).click(),
  ])
  const raw = await readFile(await file.path())
  assert.equal(raw.length, 44 + rate * 2.4 * 4)
  const wav = Float32Array.from(track, (_, i) => raw.readInt16LE(44 + 4 * i) / 32768)
  // Only the old editor bypasses the centred 50% fader and uses a separate
  // master gain (0.5 instead of 0.6). From 0.22.0 compare raw signals 1:1.
  // Exclude only the clip edge fades.
  function compare(a, b, gain, first, last) {
    let xx = 0,
      yy = 0,
      xy = 0
    for (let i = Math.round(rate * first); i < Math.round(rate * last); i++) {
      const x = a[i] * gain,
        y = b[i]
      xx += x * x
      yy += y * y
      xy += x * y
    }
    assert(xx > 1e-5 && yy > 1e-5)
    return { db: 10 * Math.log10(xx / yy), correlation: xy / Math.sqrt(xx * yy) }
  }
  for (const [name, start, end] of [
    ['ton', 0.15, 0.45],
    ['ackord', 0.6, 0.9],
    ['omtag', 1.2, 1.8],
    ['utsläpp', 1.8, 2.1],
  ]) {
    const live = compare(keys, pattern, 1, start, end)
    const preview = compare(pattern, wav, baseline ? 0.6 * Math.SQRT1_2 : 1, start, end)
    const timeline = compare(track, wav, 1, start, end)
    console.log(name, { live, preview, timeline })
    for (const result of [live, preview, timeline]) {
      assert(Math.abs(result.db) < 0.05)
      assert(result.correlation > (baseline ? 0.98 : 0.999))
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
