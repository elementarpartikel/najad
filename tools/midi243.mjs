import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const slow = process.argv.includes('--slow')
const cores = process.argv.includes('--lean') ? 2 : 8
const outDir = old ? 'checks/version-0242' : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4384, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: 'no-preference',
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: cores })
  await page.addInitScript(() => {
    const port = Object.assign(new EventTarget(), { id: 'm', name: 'Prov', state: 'connected' })
    const access = Object.assign(new EventTarget(), { inputs: new Map([[port.id, port]]) })
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => access })
    window.send = (note, velocity) => {
      port.dispatchEvent(Object.assign(new Event('midimessage'), { data: [144, note, velocity] }))
    }
    window.hits = []
    window.AudioWorkletNode = class extends AudioWorkletNode {
      constructor(ac, name, opts) {
        super(ac, name, opts)
        if (name !== 'najad-n5') return
        const post = this.port.postMessage.bind(this.port)
        this.port.postMessage = (data, ...args) => {
          if (data.type === 'on' || data.type === 'off') {
            hits.push({ type: data.type, pitch: data.pitch, id: data.id, time: performance.now() })
          }
          return post(data, ...args)
        }
      }
    }
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await click('Spela instrument')
  await click('N-5')
  await page.getByLabel('Förinställning N-5').selectOption({ label: 'Bas' })
  await click('MIDI')
  await page.getByLabel('MIDI-ingång').waitFor()
  if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  for (const view of ['Noter', 'Panel']) {
    await click('N-5')
    assert.equal(await page.locator('.noteViewport').count(), Number(view === 'Noter'))
    const transition = await page
      .locator('.keyboard button')
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration)
    if (!old) assert.equal(transition, '0s')
    await page.evaluate(() => send(60, 110))
    await page.waitForFunction(
      () => hits.at(-1)?.type === 'on' && document.querySelector('.keyboard [aria-pressed=true]'),
    )
    await page.evaluate(() => send(60, 0))
    await page.waitForFunction(
      () => hits.at(-1)?.type === 'off' && !document.querySelector('.keyboard [aria-pressed=true]'),
    )
    const count = slow ? 48 : 16
    // Independent event source: a blocked main thread cannot postpone our clock.
    const { times, events } = await page.evaluate(async (n) => {
      const code = `
        let i=0
        onmessage = ({ data: count }) => {
          const send = () => {
            postMessage(performance.timeOrigin + performance.now())
            if (++i < count * 2) setTimeout(send, i % 2 ? 35 : 25)
          }
          send()
        }`
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
      const worker = new Worker(url)
      const times = []
      hits.length = 0
      try {
        await new Promise((resolve, reject) => {
          worker.onerror = reject
          worker.onmessage = ({ data }) => {
            const i = times.length
            times.push(data - performance.timeOrigin)
            send(60 + (Math.floor(i / 2) % 8), i % 2 ? 0 : 90)
            if (times.length === n * 2) resolve()
          }
          worker.postMessage(n)
        })
        return { times, events: hits }
      } finally {
        worker.terminate()
        URL.revokeObjectURL(url)
      }
    }, count)
    assert.equal(events.length, count * 2)
    const delays = []
    for (let i = 0; i < count; i++) {
      const a = events[2 * i],
        b = events[2 * i + 1]
      assert.deepEqual([a.type, a.pitch, b.type, b.id], ['on', 60 + (i % 8), 'off', a.id])
      delays.push(a.time - times[2 * i])
    }
    assert.equal(new Set(events.map((e) => e.id)).size, count)
    await page.waitForFunction(() => !document.querySelector('.keyboard [aria-pressed=true], .n5Voices .lit'))
    delays.sort((a, b) => a - b)
    const pct = (q) => +delays[Math.ceil(delays.length * q) - 1].toFixed(1)
    console.log({
      outDir,
      view,
      cores,
      slow,
      count,
      transition,
      median: pct(0.5),
      p95: pct(0.95),
      max: pct(1),
    })
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
