import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

// Gate decode, not wall time. A cold note-off must win over the delayed
// buffer. A warm note must reach Web Audio within the input callback.
const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0151' : process.argv.includes('--local') ? 'checks/live160/dist' : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4451, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  const select = page.getByLabel('Instrument', { exact: true })
  await page.evaluate(() => {
    const gate = Promise.withResolvers()
    window.loadNow = gate.resolve
    window.counts = { pending: 0, decoded: 0, peak: 0, samples: 0, waves: 0 }
    const decode = OfflineAudioContext.prototype.decodeAudioData
    OfflineAudioContext.prototype.decodeAudioData = async function (...args) {
      counts.peak = Math.max(counts.peak, ++counts.pending)
      await gate.promise
      try {
        const buf = await decode.apply(this, args)
        counts.decoded++
        return buf
      } finally {
        counts.pending--
      }
    }
    const sample = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) counts.samples++
      return sample.apply(this, args)
    }
    const wave = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) counts.waves++
      return wave.apply(this, args)
    }
    window.tap = (key) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key }))
      window.dispatchEvent(new KeyboardEvent('keyup', { key }))
    }
  })
  await click('Spela instrument')
  await select.waitFor()
  assert.equal(await select.inputValue(), 'Flygel')
  if (!old) await page.waitForFunction(() => counts.pending === 2)
  await page.evaluate(() => tap('g'))
  await page.waitForFunction(() => counts.pending > 0)
  await page.evaluate(() => loadNow())
  await page.waitForFunction((old) => counts.decoded >= (old ? 1 : 5) && counts.pending === 0, old)
  await page.evaluate(() => new Promise(requestAnimationFrame))
  const cold = await page.evaluate(() => ({ ...counts }))
  assert.equal(cold.samples, old ? 1 : 0, 'Anslag efter snabbt släpp')
  if (!old) {
    assert.equal(cold.peak, 2)
    assert.equal(cold.decoded, 5)
  }
  const warm = await page.evaluate(() => {
    for (const key of ['g', 'g', 'g']) tap(key)
    return { ...counts }
  })
  assert.equal(warm.samples - cold.samples, old ? 0 : 3, 'Direktstart under tre omtag')
  await page.waitForFunction((total) => counts.samples === total, cold.samples + 3)
  await select.selectOption('')
  const chord = await page.evaluate(() => {
    const before = { ...counts }
    for (const key of ['a', 'd', 'g']) window.dispatchEvent(new KeyboardEvent('keydown', { key }))
    const waves = counts.waves - before.waves
    for (const key of ['a', 'd', 'g']) window.dispatchEvent(new KeyboardEvent('keyup', { key }))
    return waves
  })
  assert.equal(chord, old ? 0 : 9, 'Tre synttoner med tre oscillatorer per ton')
  await page.keyboard.press('Escape')
  assert.deepEqual(errors, [])
  console.log(outDir, { cold, warmStarts: warm.samples - cold.samples, oscillators: chord })
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
