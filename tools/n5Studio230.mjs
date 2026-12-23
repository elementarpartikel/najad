import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const server = await preview({ preview: { host: '127.0.0.1', port: 4276, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const slow = process.argv.includes('--slow')
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(15000)
  await page.addInitScript(() => {
    const port = Object.assign(new EventTarget(), { id: 'm', name: 'Provklaviatur', state: 'connected' })
    const midi = Object.assign(new EventTarget(), { inputs: new Map([[port.id, port]]) })
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => midi })
    window.send = (...data) =>
      port.dispatchEvent(Object.assign(new Event('midimessage'), { data: Uint8Array.from(data) }))
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (...args) {
      const out = connect.apply(this, args)
      if (this instanceof AudioWorkletNode && this.context instanceof AudioContext) {
        const probe = this.context.createAnalyser()
        probe.fftSize = 4096
        probe.smoothingTimeConstant = 0
        connect.call(this, probe)
        window.energy = () => {
          const bins = new Float32Array(probe.frequencyBinCount)
          probe.getFloatFrequencyData(bins)
          return bins.reduce(
            (s, v, i) => ((i * probe.context.sampleRate) / probe.fftSize > 3000 ? s + 10 ** (v / 10) : s),
            0,
          )
        }
      }
      return out
    }
  })
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const lit = (n) =>
    page.waitForFunction((count) => document.querySelectorAll('.n5Voices .lit').length === count, n)
  async function download(action) {
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), action()])
    return readFile(await file.path())
  }
  async function archive() {
    await saved()
    await click('Exportera')
    const bytes = await download(() => page.getByText('Najad-projekt', { exact: true }).click())
    return JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await click('Spela instrument')
  await click('N-5')
  const cutoff = field('Filterfrekvens')
  await cutoff.press('Home')
  for (const key of 'adg') await page.keyboard.down(key)
  await lit(3)
  await page.waitForTimeout(1400)
  const dark = await page.evaluate(() => energy())
  await cutoff.press('End')
  await page.waitForTimeout(250)
  const bright = await page.evaluate(() => energy())
  assert(bright > dark * 5 && bright > 1e-10, JSON.stringify({ dark, bright }))
  await lit(3)
  for (const key of 'adg') await page.keyboard.up(key)
  await lit(0)
  console.log({ dark, bright })
  await click('Skapa N-5-spår')
  const blank = await archive()
  assert.equal(blank.version, 4)
  assert.equal(blank.tracks[0].clips.length, 0)
  await click('Spela N-5 på N-5')
  await click('Använd klippklanger')
  assert(await button('Spara spårklang').isEnabled())
  await click('N-5')
  await cutoff.press('End')
  await click('N-5')
  await field('Klippets längd').selectOption('16')
  await click('N-5')
  await click('MIDI')
  await field('MIDI-ingång').waitFor()
  for (const label of ['Inräkning', 'Metronom vid inspelning'])
    if ((await button(label).getAttribute('aria-pressed')) === 'true') await click(label)
  await click('Spela in instrument')
  await page.locator('.redTime').filter({ hasText: 'Takt 1' }).waitFor()
  await page.evaluate(() => {
    send(176, 64, 127)
    ;[60, 64, 67].forEach((n, i) => send(144, n, 80 + i))
  })
  await lit(3)
  await page.evaluate(() => [60, 64, 67].forEach((n) => send(128, n, 0)))
  await page.waitForTimeout(400)
  await cutoff.press('ArrowDown')
  await page.evaluate(() => send(176, 64, 0))
  await lit(0)
  await page.locator('.redTime').filter({ hasText: 'Takt 4' }).waitFor()
  await page.evaluate(() => send(144, 72, 99))
  await page.waitForTimeout(200)
  await page.evaluate(() => send(128, 72, 0))
  await click('Lägg till på N-5')
  const song = await archive()
  const t = song.tracks[0],
    sound = t.clips[0].sound
  assert.equal(sound.beats, 16)
  assert.equal(t.instrument.cutoff, blank.tracks[0].instrument.cutoff - 10)
  assert.deepEqual(
    sound.notes.map((n) => n[1]),
    [60, 64, 67, 72],
  )
  assert(sound.notes.slice(0, 3).every(([, , d, v], i) => d >= 2 && Math.abs(v - (80 + i) / 127) < 1e-6))
  console.log('Fyra takter', sound.notes)
  await page.reload()
  await ready()
  await click('Spela')
  await button('Pausa').waitFor()
  await click('Stoppa')
  await click('Spela N-5 på N-5')
  await click('Spela med låten')
  await lit(3)
  await cutoff.focus()
  await page.keyboard.down('f')
  await lit(4)
  const key = page.locator('.keyboard button').filter({ has: page.locator('b', { hasText: /^F$/ }) })
  assert.equal(await key.getAttribute('aria-pressed'), 'true')
  await click('Stoppa låten')
  await lit(0)
  // Session cleanup releases the keyboard in a separate React effect.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  assert.equal(await key.getAttribute('aria-pressed'), 'false')
  const box = await key.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 6)
  await page.mouse.down()
  await lit(1)
  await page.keyboard.up('f')
  await lit(1)
  await page.mouse.up()
  await lit(0)
  await click('Spara spårklang')
  assert.deepEqual((await archive()).tracks, song.tracks)
  await click('Exportera')
  await page.getByText('MIDI-fil', { exact: true }).click()
  const midi = await download(() => click('Hämta MIDI-fil'))
  assert.equal(midi.toString('ascii', 0, 4), 'MThd')
  assert(!midi.includes('najad.n5'))
  await page.reload()
  await ready()
  await click('Spårmeny N-5')
  await click('Duplicera spår')
  await click('Spela N-5 på N-5 · kopia')
  await field('Förinställning N-5').selectOption({ label: 'Bas' })
  await click('Spara spårklang')
  const copy = await archive()
  assert.deepEqual(copy.tracks[0], t)
  assert.equal(copy.tracks[1].instrument.cutoff, 410)
  assert.notEqual(copy.tracks[1].clips[0].id, t.clips[0].id)
  await click('Spela N-5 på N-5 · kopia')
  await click('Använd klippklanger')
  await click('Spara spårklang')
  const restored = await archive()
  assert(!restored.tracks[1].instrument)
  assert.deepEqual(restored.tracks[1].clips[0].sound, sound)
  assert.deepEqual(errors, [])
  console.log(
    'N-5 offline, filter, MIDI, pedal, inspelning, medspel utan ändring, spårkopia och klippklang OK',
    { slow },
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
