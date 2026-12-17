import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'

// Use actual file handles in Chrome's isolated storage. Emulate only the OS
// picker and launch event. No file on the user's computer is selected.
const server = await preview({ preview: { host: '127.0.0.1', port: 4218, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const url = 'http://127.0.0.1:4218/'
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  await ctx.addInitScript(() => {
    const handle = async (name) =>
      (await navigator.storage.getDirectory()).getFileHandle(name, { create: true })
    window.showSaveFilePicker = async () => handle(window.saveName || 'test.najad')
    window.showOpenFilePicker = async () => [await handle('test.najad')]
    Object.defineProperty(window, 'launchQueue', {
      value: {
        setConsumer(callback) {
          window.launch = async () => callback({ files: [await handle('test.najad')] })
        },
      },
    })
    window.disk = async (name = 'test.najad') => {
      const file = await (await handle(name)).getFile()
      const buf = await file.arrayBuffer()
      const size = new DataView(buf).getUint32(4, true)
      return JSON.parse(new TextDecoder().decode(buf.slice(8, 8 + size))).song
    }
  })
  const errors = []
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  const by = (name, p = page) => p.getByRole('button', { name, exact: true })
  const btn = (name) => by(name).click()
  const ready = (p) => p.getByText('Sparat lokalt', { exact: true }).waitFor()
  const clips = page.locator('.clip')
  const download = async (label) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText(label, { exact: true }).click(),
    ])
    return fs.readFileSync(await download.path())
  }
  await page.goto(url)
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  const manifest = await page.evaluate(async () => (await fetch('./manifest.webmanifest')).json())
  assert.deepEqual(manifest.file_handlers[0].accept['application/x-najad'], ['.najad'])
  await ctx.setOffline(true)
  await page.reload()
  page.setDefaultTimeout(10000)
  await ready(page)
  await btn('Taktart')
  await page.getByLabel(/Extra inspelningskompensation/).fill('25')
  await btn('Spara')
  await page.reload()
  await btn('Taktart')
  assert.equal(await page.getByLabel(/Extra inspelningskompensation/).inputValue(), '25')
  await page.keyboard.press('Escape')
  const thread = page.waitForEvent('worker', { predicate: (w) => w.url().includes('pattern.worker') })
  await btn('Lägg till Norrsken · Melodi')
  await btn('Spela')
  await thread
  await by('Pausa').waitFor()
  await btn('Stoppa')
  await page.keyboard.press('Control+s')
  await page.getByText('Sparat i test.najad', { exact: true }).waitFor()
  assert.equal((await page.evaluate(() => window.disk())).tracks.length, 1)
  await btn('Lägg till Boom Bap')
  await page.keyboard.press('Control+s')
  await page.getByText('Sparar projektfil…', { exact: true }).waitFor({ state: 'hidden' })
  await page.waitForFunction(async () => (await window.disk()).tracks.length === 2)
  await page.evaluate(async () => {
    const file = await (await navigator.storage.getDirectory()).getFileHandle('test.najad')
    const stream = await file.createWritable()
    await stream.write('Ändring utanför studion')
    await stream.close()
  })
  await page.keyboard.press('Control+s')
  await page.getByText(/Filen har ändrats på disk/).waitFor()
  assert.equal(
    await page.evaluate(async () =>
      (await (await (await navigator.storage.getDirectory()).getFileHandle('test.najad')).getFile()).text(),
    ),
    'Ändring utanför studion',
  )
  await page.keyboard.press('Control+Shift+s')
  await page.getByText('Sparat i test.najad', { exact: true }).waitFor()
  await ready(page)
  const other = await ctx.newPage()
  await other.goto(url)
  await other
    .getByText(/\(flikkopia\)/)
    .first()
    .waitFor({ timeout: 7000 })
  await ready(other)
  await by('Lägg till Night Drive', other).click()
  await ready(other)
  assert.equal(await other.locator('.clip').count(), 3)
  assert.equal(await clips.count(), 2)
  await other.close()
  await page.evaluate(() => window.launch())
  await btn('Öppna')
  await page.getByText('Öppnar…', { exact: true }).waitFor({ state: 'hidden' })
  await ready(page)
  await page.locator('dialog').waitFor({ state: 'detached' })
  await page.keyboard.press('Control+o')
  await btn('Öppna')
  await page.getByText('Öppnar…', { exact: true }).waitFor({ state: 'hidden' })
  await ready(page)
  await page.locator('dialog').waitFor({ state: 'detached' })
  await btn('Arkiv')
  await page.locator('.linkedFile').waitFor()
  await page.keyboard.press('Escape')
  console.log(
    'Offline file handles, external conflict, launch, tab isolation, latency and synthesis worker OK',
  )
  // Finish with a steady tone to ensure the end of the last clip excites the delay.
  const wave = Buffer.alloc(44 + 44100 * 2)
  wave.write('RIFF')
  wave.writeUInt32LE(wave.length - 8, 4)
  wave.write('WAVEfmt ', 8)
  wave.writeUInt32LE(16, 16)
  wave.writeUInt16LE(1, 20)
  wave.writeUInt16LE(1, 22)
  wave.writeUInt32LE(44100, 24)
  wave.writeUInt32LE(88200, 28)
  wave.writeUInt16LE(2, 32)
  wave.writeUInt16LE(16, 34)
  wave.write('data', 36)
  wave.writeUInt32LE(wave.length - 44, 40)
  for (let i = 0; i < 44100; i++)
    wave.writeInt16LE(Math.round(10000 * Math.sin((i * 2 * Math.PI * 440) / 44100)), 44 + 2 * i)
  await btn('Arkiv')
  await btn('Nytt projekt')
  await btn('Skapa nytt')
  await clips.first().waitFor({ state: 'detached' })
  await page
    .locator('input[accept^="audio"]')
    .first()
    .setInputFiles({ name: 'Testton.wav', mimeType: 'audio/wav', buffer: wave })
  await clips.first().waitFor()
  await btn('Effekter för Testton.wav')
  await btn('Lägg till Delay')
  await btn('Exportera')
  const long = await download('WAV · färdig mix')
  await btn('Exportera')
  await page.getByLabel(/Ta med efterklang/).uncheck()
  const exact = await download('WAV · färdig mix')
  assert(Math.abs(exact.length - 44 - 44100 * 4) <= 4)
  assert(long.length > exact.length + 44100)
  assert(long.subarray(exact.length).some((n) => n))
  assert.equal(long.readUInt32LE(40), long.length - 44)
  assert.deepEqual(errors, [])
  console.log('Offline WAV exact length and audible effect tail OK', exact.length, long.length)
} finally {
  await browser.close()
  await server.close()
}
