import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// Listen to the production build in an isolated offline browser with a synthetic MIDI input.
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const port = Object.assign(new EventTarget(), { id: 'piano', name: 'Provklaviatur', state: 'connected' })
    const midi = Object.assign(new EventTarget(), { inputs: new Map([[port.id, port]]) })
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => midi })
    window.note = (key, power) =>
      port.dispatchEvent(
        Object.assign(new Event('midimessage'), { data: Uint8Array.of(power ? 144 : 128, key, power) }),
      )
    window.tones = []
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    const held = new Set()
    window.held = held
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.loop && this.context instanceof AudioContext) {
        held.add(this)
        window.tones.push({
          at: performance.now(),
          hz: this.playbackRate.value / this.buffer.duration,
          bytes: this.buffer.length * 4,
        })
      }
      return start.apply(this, args)
    }
    AudioBufferSourceNode.prototype.stop = function (...args) {
      held.delete(this)
      return stop.apply(this, args)
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'a') window.pressed = performance.now()
      },
      true,
    )
  })
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  if (process.argv.includes('--slow')) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await click('Spela instrument')
  await click('Syntstudio')
  await field('Förinställning').selectOption({ label: 'FM-klocka · Droppar' })
  await field('Anslag').focus()
  await page.keyboard.down('a')
  await page.waitForFunction(() => window.tones.length >= 1)
  await page.keyboard.up('a')
  const first = await page.evaluate(() => ({ delay: tones[0].at - pressed, hz: tones[0].hz }))
  await click('MIDI')
  await field('MIDI-ingång').waitFor()
  const measurement = await page.evaluate(() => {
    const before = performance.now()
    note(48, 127)
    note(48, 0)
    const second = tones.at(-1)
    for (let i = 0; i < 16; i++) {
      note(48, 110)
      note(48, 0)
    }
    const start = performance.now()
    for (let n = 48; n < 80; n++) note(n, 80)
    const chordMs = performance.now() - start
    const live = held.size
    for (let n = 48; n < 80; n++) note(n, 0)
    return {
      midiMs: second.at - before,
      hz: second.hz,
      attacks: tones.length,
      live,
      chordMs,
      bytes: tones.slice(-32).reduce((n, t) => n + t.bytes, 0),
      left: held.size,
    }
  })
  console.log({ first, ...measurement, heap: (await cdp.send('Runtime.getHeapUsage')).usedSize })
  assert(Math.abs(first.hz - 130.81) < 0.1)
  assert.equal(first.hz, measurement.hz)
  assert.equal(measurement.attacks, 50)
  assert.equal(measurement.live, 32)
  assert.equal(measurement.left, 0)
  await click('Inräkning')
  await click('Spela in instrument')
  await page.locator('.redTime').filter({ hasText: 'Takt 1' }).waitFor()
  await page.evaluate(() => [60, 64, 67].forEach((n) => note(n, 96)))
  await page.waitForTimeout(240)
  await page.evaluate(() => [60, 64, 67].forEach((n) => note(n, 0)))
  await click('Avsluta tagning')
  await click('Lägg till i låten')
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await click('Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const bytes = await readFile(await file.path())
  const { song } = JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4)))
  const { sound } = song.tracks[0].clips[0]
  assert.deepEqual(
    sound.notes.map((n) => n[1]),
    [60, 64, 67],
  )
  assert(sound.notes.every(([, , d, v]) => d > 0 && Math.abs(v - 96 / 127) < 1e-6))
  assert.equal(sound.synth.ratio, 4)
  assert.equal(sound.synth.fm, 1.25)
  await page.reload()
  await ready()
  await click('Spela')
  await button('Pausa').waitFor()
  await click('Stoppa')
  assert.deepEqual(errors, [])
  console.log('Tangentbord, MIDI, 16 omtag, 32 röster och sparat ackord med FM-klang offline OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
