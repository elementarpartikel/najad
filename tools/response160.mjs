import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Compare one fresh profile per run. Times are observations, never a speaker or USB latency claim.
const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0151'
  : process.argv.includes('--160')
    ? 'checks/version-0160'
    : process.env.NAJAD_RESPONSE_BUILD || 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4453, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  await cdp.send('Performance.enable')
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  // Every tested pitch uses the same highest Flygel sample. Decode played pitch independently
  // from playbackRate instead of inferring the order from the events we injected.
  const voices = JSON.parse(readFileSync('src/collection.json', 'utf8')).voices
  const root = Math.max(...voices.find((v) => v.name === 'Flygel').zones.map((z) => z.root))
  await page.evaluate((root) => {
    const input = Object.assign(new EventTarget(), { id: 'midi', name: 'Testkeyboard', state: 'connected' })
    const access = Object.assign(new EventTarget(), { inputs: new Map([[input.id, input]]) })
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => access })
    const original = AudioBufferSourceNode.prototype.start
    const starts = [],
      attempts = []
    const active = new Map()
    let reporting = false
    AudioBufferSourceNode.prototype.start = function (...args) {
      const t = performance.now()
      const result = original.apply(this, args)
      if (reporting && this.buffer && this.context instanceof AudioContext) {
        const n = Math.round(root + 12 * Math.log2(this.playbackRate.value))
        const hit = active.get(n)
        starts.push({
          n,
          ms: hit ? t - hit.time : null,
          base: this.context.baseLatency * 1000,
          output: this.context.outputLatency * 1000,
          running: this.context.state === 'running',
        })
      }
      return result
    }
    const delay = (ms) => new Promise((ok) => setTimeout(ok, ms))
    const emit = (n, v) => {
      const msg = Object.assign(new Event('midimessage'), { data: Uint8Array.of(v ? 144 : 128, n, v) })
      if (v) {
        const hit = { n, time: msg.timeStamp }
        attempts.push(hit)
        active.set(n, hit)
      } else active.delete(n)
      input.dispatchEvent(msg)
    }
    window.measure = async () => {
      reporting = true
      emit(60, 100)
      // Let the first sample decode even on a very slow host before measuring warm notes.
      for (let i = 0; i < 300 && !starts.length; i++) await delay(20)
      emit(60, 0)
      await delay(150)
      const single = [60, 62, 64, 65, 67, 65, 64, 62]
      const chord = [60, 64, 67, 71]
      for (const n of single) {
        emit(n, 96)
        await delay(35)
        emit(n, 0)
        await delay(20)
      }
      for (const n of chord) emit(n, 85)
      await delay(120)
      for (const n of chord) emit(n, 0)
      await delay(150)
      reporting = false
      return { starts, pitches: attempts.map(({ n }) => n), single: single.length }
    }
  }, root)
  await btn('Spela instrument').click()
  await page.getByRole('combobox', { name: 'Instrument', exact: true }).selectOption('Flygel')
  await btn('MIDI').click()
  await page.getByRole('combobox', { name: 'MIDI-ingång', exact: true }).waitFor()
  await page.getByText(/MIDI anslutet/).waitFor()
  const metrics = async () =>
    Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
  const before = await metrics()
  const { starts, pitches, single } = await page.evaluate(() => window.measure())
  const after = await metrics()
  const round = (x) => Math.round(x * 10) / 10
  assert.deepEqual(
    starts.map((s) => s.n),
    pitches,
  )
  assert(starts.every((s) => s.ms !== null && s.ms >= 0 && s.running))
  const warm = starts.slice(1, single + 1).map((s) => s.ms)
  const chord = starts.slice(single + 1)
  console.log(outDir, {
    firstMs: round(starts[0].ms),
    shortMs: warm.map(round),
    chordMs: chord.map((s) => round(s.ms)),
    baseLatencyMs: round(starts[0].base),
    outputLatencyMs: round(starts[0].output),
    layouts: after.LayoutCount - before.LayoutCount,
    styleRecalculations: after.RecalcStyleCount - before.RecalcStyleCount,
  })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
