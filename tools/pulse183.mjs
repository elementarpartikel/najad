import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

// Four 6/8 bars at 120 quarter notes per minute. Accents at 1 and 4.
const rate = 22050
const frames = 6 * rate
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
  const t = i / rate
  const x = t % 0.25
  const accent = Math.floor(t * 4) % 3 ? 0.2 : 1
  let level = 0.6 * accent * Math.sin(2 * Math.PI * 85 * x) * Math.exp(-x / 0.025)
  for (const hz of [261.63, 329.63, 392]) level += 0.09 * Math.sin(2 * Math.PI * hz * t)
  wave.writeInt16LE(Math.round(32767 * level), 44 + i * 2)
}

const old = process.argv.includes('--old')
const local = process.argv.includes('--local')
const server = await preview({
  build: { outDir: old ? 'checks/version-0182' : local ? 'checks/puls183/dist' : 'dist' },
  preview: { host: '127.0.0.1', port: 4518, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await button('Taktart').click()
  await page.locator('select[name=meter]').selectOption('6/8')
  await button('Spara').click()
  await button('Ändra tempo').click()
  await page.getByLabel('Värde').fill('120')
  await button('Spara').click()
  await page.locator('input[accept^="audio/"]').setInputFiles({
    name: 'Sex åttondelar.wav',
    mimeType: 'audio/wav',
    buffer: wave,
  })
  await page.locator('.clipTitle').first().waitFor()
  await button('Ackordverktyg').click()
  await button('Ackordassistent').click()
  await button('Analysera klipp').click()
  await page.locator('.scanSummary').waitFor()
  const bpm = await page.getByLabel('Tempo (BPM)', { exact: true }).inputValue()
  const bars = await page.locator('.barChoice').count()
  const command = await page.locator('dialog .primary').last().innerText()
  console.log({ bpm, bars, command })
  assert.equal(bpm, old ? '80' : '120')
  assert.equal(bars, old ? 3 : 4)
  assert.equal(command, old ? 'Lägg till komp och byt till 80 BPM' : 'Lägg till kompspår')
  if (!old) {
    assert.match(await page.locator('.beatStrip').getAttribute('aria-label'), /^24 åttondelar/)
    await button(command).click()
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    await page.reload()
    await ready()
    assert.equal(await page.locator('.clip').count(), 2)
    assert.equal(await button('Taktart').textContent(), '6/8')
    assert.match(await button('Ändra tempo').textContent(), /120/)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
