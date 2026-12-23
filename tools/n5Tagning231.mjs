import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0230' : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4285, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 650 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(10000)
  await page.addInitScript(() => {
    const port = Object.assign(new EventTarget(), {
      id: 'm',
      name: 'Provklaviatur',
      state: 'connected',
    })
    const midi = Object.assign(new EventTarget(), {
      inputs: new Map([[port.id, port]]),
    })
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      value: async () => midi,
    })
    // Keep real worklets. Inspect only the attacks sent for scheduling, not the live notes.
    const post = MessagePort.prototype.postMessage
    window.hits = []
    MessagePort.prototype.postMessage = function (message, ...rest) {
      if (message?.type === 'hits') window.hits.push(...message.hits)
      return post.call(this, message, ...rest)
    }
    // The test project has 100 BPM, 4/4. The first click precedes beat one by 16 steps.
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when) {
      if (window.armed) {
        window.armed = false
        const ac = this.context
        Object.defineProperty(ac, 'outputLatency', {
          configurable: true,
          value: ac.outputLatency,
        })
        window.beatFrames = ac.sampleRate * 0.6
        const origin = when + 16 * 0.15 + ac.baseLatency + ac.outputLatency
        window.step = -16
        Object.defineProperty(ac, 'currentTime', {
          configurable: true,
          get: () => origin + window.step * 0.15,
        })
        window.restore = () => {
          delete ac.currentTime
          delete ac.outputLatency
          delete window.restore
        }
      }
      return start.call(this, when)
    }
    window.perform = (events) => {
      const now = performance.now()
      performance.now = () => now
      try {
        for (const [at, n, v] of events) {
          window.step = at
          if (n === undefined) continue
          const event = Object.assign(new Event('midimessage'), {
            data: Uint8Array.of(144, n, v),
          })
          Object.defineProperty(event, 'timeStamp', { value: now })
          port.dispatchEvent(event)
        }
      } finally {
        delete performance.now
      }
    }
  })
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const cutoff = field('Filterfrekvens')
  const length = field('Klippets längd')
  const mode = field('Inspelningssätt')
  const play = (...events) => page.evaluate((events) => window.perform(events), events)
  const pitches = () => page.evaluate(() => window.hits.map((hit) => hit.pitch))
  const edit = () => page.locator('.clip').press('F2')
  async function connect() {
    await click('MIDI')
    await field('MIDI-ingång').waitFor()
  }
  async function begin() {
    await page.evaluate(() => {
      window.hits = []
      window.armed = true
    })
    await click('Spela in instrument')
    await page.locator('.redTime').filter({ hasText: 'Inräkning' }).waitFor()
    await page.waitForFunction(() => !!window.restore)
  }
  async function finish(automatic = false) {
    if (!automatic) await click('Avsluta tagning')
    await button('Spela in instrument').waitFor()
    await page.evaluate(() => window.restore())
  }
  async function archive() {
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const data = await readFile(await download.path())
    return JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4))).song.tracks[0]
  }
  const notes = (track) =>
    track.clips[0].sound.notes.map(([x, n, d, v]) => [+x.toFixed(3), n, +d.toFixed(3), Math.round(v * 127)])
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await click('Spela instrument')
  await field('Instrument').selectOption('Najad Synth 1')
  await length.selectOption('8')
  await field('Kvantisering').selectOption('2')
  await click('Auto-kvantisera')
  await click('N-5')
  await connect()
  await begin()
  await play([-5, 58, 110], [-4, 58, 0], [-0.3, 60, 90], [0.1, 64, 80], [0.2, 67, 70])
  await cutoff.press('End')
  const high = await cutoff.inputValue()
  await click('N-5')
  assert(await length.isDisabled())
  await play([3.8, 60, 0], [3.9, 64, 0], [4, 67, 0], [5])
  await click('N-5')
  await finish()
  await click('Ångra N-5')
  assert.equal(await cutoff.inputValue(), high)
  await button('Redigera noter · 0').waitFor()
  await click('Gör om N-5')
  await click('Lägg till i låten')
  const first = await archive()
  const triad = [
    [0, 60, 4, 90],
    [0, 64, 4, 80],
    [0, 67, 4, 70],
  ]
  assert.deepEqual(notes(first), triad)
  assert.equal(first.clips[0].sound.voice, 'Najad Synth 1')
  console.log(outDir, 'Inräkning, panelbyte, autokvantisering och manuell avslutning', notes(first))
  await page.reload()
  await ready()
  await edit()
  await connect()
  await click('N-5')
  await mode.selectOption('replace')
  await begin()
  assert.deepEqual(await pitches(), [])
  await play([-0.4, 72, 127], [-0.1, 72, 0])
  await finish()
  await page.getByText(/Inga toner spelades in/).waitFor()
  await mode.selectOption('layer')
  await click('N-5')
  await begin()
  assert.deepEqual(await pitches(), [60, 64, 67])
  await play([5.8, 72, 92], [6.8, 72, 0], [9])
  await cutoff.press('Home')
  const low = await cutoff.inputValue()
  assert.notEqual(low, high)
  await play([32.1])
  await finish(true)
  await button('Redigera noter · 4').waitFor()
  await click('Ångra N-5')
  await button('Redigera noter · 3').waitFor()
  const afterUndo = await cutoff.inputValue()
  console.log('Automatstopp, filter före och efter Ångra', low, afterUndo)
  await click('Gör om N-5')
  assert.equal(await cutoff.inputValue(), low)
  await click('N-5')
  await click('Kvantisera')
  await click('Spara ändringar')
  const layer = await archive()
  assert.deepEqual(notes(layer), [...triad, [6, 72, 1, 92]])
  assert.equal(layer.instrument.cutoff, +low)
  assert.deepEqual(layer.clips[0].sound.synth, first.clips[0].sound.synth)
  console.log('Avbruten ersättning, pålägg och manuell kvantisering', notes(layer))
  await edit()
  await click('N-5')
  async function jam(beats) {
    await length.selectOption(String(beats))
    await page.evaluate(() => {
      window.hits = []
    })
    await click('Spela med låten')
    await page.waitForFunction(() => window.hits.length > 0)
    await page.keyboard.down('f')
    await click('N-5')
    await page.keyboard.up('f')
    await click('Stoppa låten')
    await click('N-5')
    assert.deepEqual(await pitches(), [60, 64, 67, 72])
    return page.evaluate(() => {
      const first = window.hits[0]
      return Math.round((first.limit - first.raw) / window.beatFrames)
    })
  }
  const lengths = [await jam(8), await jam(16), await jam(4)]
  console.log('Medspel, väntat 8, 16, 4 slag', lengths)
  await click('Spara ändringar')
  const saved = await archive()
  assert.equal(saved.clips[0].len, 4)
  assert.deepEqual(saved.clips[0].sound.notes, layer.clips[0].sound.notes)
  await edit()
  await click('Använd klippklanger')
  await click('Lyssna')
  await page
    .locator('.edTransport')
    .getByText(/Takt 1/)
    .waitFor()
  await page.locator('.edTransport').getByText('Stoppa', { exact: true }).click()
  await click('Spara ändringar')
  const original = await archive()
  assert(!original.instrument)
  assert.deepEqual(original.clips[0].sound, saved.clips[0].sound)
  // A cut must keep its own length, even when changing the pattern underneath it.
  await click('Dela klipp (S)')
  await page.locator('.clip').first().click()
  await page.locator('.clip').nth(1).waitFor()
  const split = await archive()
  assert.equal(split.clips[0].len, 2)
  await page.locator('.clip').first().press('F2')
  await click('N-5')
  await click('N-5')
  assert.equal(await jam(8), 2)
  await click('Spara ändringar')
  const trimmed = await archive()
  assert.equal(trimmed.clips[0].len, 2)
  assert.deepEqual(trimmed.clips[1], split.clips[1])
  assert.deepEqual(errors, [])
  assert.equal(afterUndo, old ? high : low)
  assert.deepEqual(lengths, old ? [8, 8, 8] : [8, 16, 4])
  console.log('N-5, medspel, ångra och tidigare Najad Synth 1', old ? '0.23.0 reproducerat' : 'OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
