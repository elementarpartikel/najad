import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

// Fixed pulses with an unambiguous alternative to the project's 100 BPM.
function pulses() {
  const rate = 22050
  const frames = 8 * rate
  const wave = Buffer.alloc(44 + 2 * frames)
  wave.write('RIFF')
  wave.writeUInt32LE(wave.length - 8, 4)
  wave.write('WAVEfmt ', 8)
  wave.writeUInt32LE(16, 16)
  wave.writeUInt16LE(1, 20)
  wave.writeUInt16LE(1, 22)
  wave.writeUInt32LE(rate, 24)
  wave.writeUInt32LE(rate * 2, 28)
  wave.writeUInt16LE(2, 32)
  wave.writeUInt16LE(16, 34)
  wave.write('data', 36)
  wave.writeUInt32LE(frames * 2, 40)
  for (let i = 0; i < frames; i++) {
    const t = (i / rate) % 0.5
    wave.writeInt16LE(Math.round(18000 * Math.sin(2 * Math.PI * 85 * t) * Math.exp(-t / 0.025)), 44 + i * 2)
  }
  return wave
}

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0180' : 'dist' },
  preview: { host: '127.0.0.1', port: 4503, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => page.getByLabel(name, { exact: true })
  const focused = (target) => target.evaluate((el) => document.activeElement === el)
  const open = async () => {
    await btn('Ackordverktyg').click()
    await btn('Ackordassistent').click()
    await btn('Analysera klipp').press('Enter')
  }
  const heading = page.locator('.scanResult h3')
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await page.locator('input[accept^="audio/"]').setInputFiles({
    name: 'Pulsprov.wav',
    mimeType: 'audio/wav',
    buffer: pulses(),
  })
  await page.locator('.clipTitle').filter({ hasText: 'Pulsprov.wav' }).first().waitFor()
  await page.evaluate(() => {
    document.documentElement.classList.add('largeRead', 'moreContrast')
    window.Worker = class extends Worker {
      constructor(url, options) {
        super(url, options)
        this.scan = String(url).includes('analysis.worker')
      }
      postMessage(data, transfer) {
        if (this.scan && window.hold) window.release = () => super.postMessage(data, transfer)
        else super.postMessage(data, transfer)
      }
    }
  })
  const bpm = field('Tempo (BPM)')
  const song = btn('Låtens 100 BPM')
  const proposal = btn('Prova 120 BPM')
  for (const [width, height] of [
    [1024, 650],
    [320, 460],
    [512, 300],
  ]) {
    await page.setViewportSize({ width, height })
    await open()
    await heading.waitFor()
    assert(await focused(heading))
    const visible = await heading.evaluate((el) => {
      const title = el.getBoundingClientRect()
      const dialog = el.closest('dialog').getBoundingClientRect()
      return title.top >= dialog.top && title.bottom <= dialog.bottom
    })
    console.log({ width, height, visible })
    assert.equal(visible, !old || width === 1024)
    assert.equal(await bpm.inputValue(), '120')
    await bpm.fill('115')
    assert.equal(await song.isVisible(), !old)
    assert(await proposal.isVisible())
    await proposal.press('Enter')
    assert.equal(await focused(bpm), !old)
    await page.keyboard.press('Enter')
    assert.equal(await bpm.inputValue(), old ? '100' : '120')
    if (!old) {
      await song.press('Enter')
      assert(await focused(bpm))
      assert.equal(await bpm.inputValue(), '100')
    }
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 1024, height: 650 })
  }
  // An intentional move during analysis must take priority over the default focus.
  await page.evaluate(() => (window.hold = true))
  await open()
  await page.waitForFunction(() => !!window.release)
  const clip = field('Klipp för ackordanalys')
  await clip.focus()
  await page.evaluate(() => window.release())
  await heading.waitFor()
  assert.equal(await focused(clip), !old)
  assert.deepEqual(errors, [])
  console.log(
    old
      ? '0.18.0 återskapade fokus- och tempofelen'
      : 'Synlig analys, bevarat fokus och båda tempovalen offline OK',
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
