import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0118' : process.argv.includes('--local') ? 'checks/record119' : 'dist'
const port = 4282
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', {
    hardwareConcurrency: 2,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const visible = () => page.locator('.noteBlock').count()
  const save = async () => {
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const data = readFileSync(await download.path())
    return JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4))).song.tracks.at(-1).clips[0].sound.notes
  }
  await page.addInitScript(() => {
    const input = new EventTarget()
    Object.assign(input, {
      id: 'midi',
      name: 'Testkeyboard',
      state: 'connected',
    })
    const access = new EventTarget()
    access.inputs = new Map([[input.id, input]])
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      value: async () => access,
    })
    window.input = input
    // The second take uses the first metronome click as a known origin.
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when) {
      if (window.freeze && !window.clock) {
        const ac = this.context
        // Chrome may revise the device latency estimate during the burst.
        // Keep both clocks and their offset fixed for this synthetic case.
        Object.defineProperty(ac, 'outputLatency', { configurable: true, value: ac.outputLatency })
        const origin = when + ac.baseLatency + ac.outputLatency
        window.clock = { step: 2 }
        Object.defineProperty(ac, 'currentTime', {
          configurable: true,
          get: () => origin + window.clock.step * 0.15,
        })
        window.restore = () => {
          delete ac.currentTime
          delete ac.outputLatency
        }
      }
      return start.call(this, when)
    }
  })
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 90000 })
  await page.context().setOffline(true)
  await page.reload()
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await click('Spela instrument')
  await click('Inräkning')
  await click('Spela in instrument')
  await page
    .locator('.redTime')
    .filter({ hasText: /Takt 1 · / })
    .waitFor()
  // Create both events before dispatch so a slow Playwright round trip
  // cannot turn the chord into two deliberately staggered key presses.
  const chord = (type) =>
    page.evaluate((type) => {
      const events = ['a', 'd'].map((key) => new KeyboardEvent(type, { key }))
      for (const event of events) window.dispatchEvent(event)
    }, type)
  await chord('keydown')
  await page.waitForTimeout(330)
  await chord('keyup')
  await page.keyboard.press('s', { delay: 150 })
  await page
    .locator('.redTime')
    .filter({ hasText: /Takt 2 · / })
    .waitFor()
  await click('Avsluta tagning')
  const second = await visible()
  await click('Takt 1')
  const first = await visible()
  await click('Lägg till i låten')
  const live = await save()
  console.log({ second, first, live })
  assert.equal(second, 0)
  assert.equal(first, 3)
  assert.deepEqual(
    live.map((n) => n[1]),
    [48, 52, 50],
  )
  assert(Math.abs(live[0][0] - live[1][0]) < 1)
  assert(live[0][2] > 1 && live[0][2] < 7)

  await click('Spela instrument')
  await click('MIDI')
  await page.getByText(/MIDI anslutet/).waitFor()
  await page.getByLabel('Klippets längd').selectOption('4')
  await click('Inräkning')
  await page.evaluate(() => (window.freeze = true))
  await click('Spela in instrument')
  await page.waitForFunction(() => window.clock)
  // Dispatch a queued burst as a single task. At 100 BPM one step is 150 ms.
  await page.evaluate(() => {
    const now = performance.now()
    performance.now = () => now
    function send(step, type, value) {
      const event =
        type === 'midimessage'
          ? Object.assign(new Event(type), { data: Uint8Array.from(value) })
          : type === 'blur'
            ? new FocusEvent(type)
            : new KeyboardEvent(type, { key: value })
      Object.defineProperty(event, 'timeStamp', {
        value: now - (window.clock.step - step) * 150,
      })
      const target = type === 'midimessage' ? window.input : window
      target.dispatchEvent(event)
    }
    send(-1, 'keydown', 'h')
    send(-0.9, 'keyup', 'h')
    send(-0.25, 'keydown', 'a')
    send(0, 'keydown', 'd')
    send(0, 'midimessage', [144, 55, 90])
    send(0.25, 'midimessage', [176, 64, 127])
    send(0.5, 'midimessage', [128, 55, 0])
    send(1, 'keyup', 'a')
    send(1, 'keyup', 'd')
    send(1, 'midimessage', [176, 64, 0])
    send(1.25, 'midimessage', [144, 55, 80])
    send(1.75, 'midimessage', [144, 55, 0])
    window.clock.step = 4
    send(2.5, 'keydown', 'f')
    send(3.5, 'blur')
    // A final attack arrives before automatic stop runs, with the key held.
    window.clock.step = 16.5
    send(15, 'keydown', 's')
    send(16.25, 'midimessage', [144, 61, 110])
    delete performance.now
  })
  await btn('Spela in instrument').waitFor()
  await page.evaluate(() => window.restore())
  await page.keyboard.up('s')
  await click('Lägg till i låten')
  const notes = await save()
  console.log({ notes })
  assert.deepEqual(errors, [])
  if (old) {
    assert.deepEqual(
      notes.map((n) => n[1]),
      [57, 48, 52, 55, 53],
    )
    assert(notes.every((n) => n[2] === 0.12))
  } else {
    const expected = [
      [0, 48, 1, 127],
      [0, 52, 1, 127],
      [0, 55, 1, 90],
      [1.25, 55, 0.5, 80],
      [2.5, 53, 1, 127],
      [15, 50, 1, 127],
    ]
    assert.deepEqual(
      notes.map(([x, n, len, v]) => [+x.toFixed(5), n, +len.toFixed(5), Math.round(v * 127)]),
      expected,
    )
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    await page.reload()
    await page.locator('.clip').last().waitFor()
    assert.deepEqual(await save(), notes)
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
  await server.close()
}
