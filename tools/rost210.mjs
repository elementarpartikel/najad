import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const server = await preview({
  build: { outDir: process.argv.includes('--isolated') ? 'checks/rost210-dist' : 'dist' },
  preview: { host: '127.0.0.1', port: 4243, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const rate = 44100
const source = Buffer.alloc(44 + 8 * rate)
source.write('RIFF')
source.writeUInt32LE(source.length - 8, 4)
source.write('WAVEfmt ', 8)
source.writeUInt32LE(16, 16)
source.writeUInt16LE(1, 20)
source.writeUInt16LE(2, 22)
source.writeUInt32LE(rate, 24)
source.writeUInt32LE(rate * 4, 28)
source.writeUInt16LE(4, 32)
source.writeUInt16LE(16, 34)
source.write('data', 36)
source.writeUInt32LE(source.length - 44, 40)
for (let i = 0; i < 2 * rate; i++) {
  const tone = Math.sin((2 * Math.PI * 228 * i) / rate)
  source.writeInt16LE(Math.round(10000 * tone), 44 + 4 * i)
  source.writeInt16LE(Math.round(6000 * tone), 46 + 4 * i)
}

try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name) => button(name).click()
  const button = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => page.getByLabel(name, { exact: true })
  const from = field('Sång från sekunder'),
    to = field('Sång till sekunder')
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const save = async () => {
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const data = await readFile(await download.path())
    const end = 8 + data.readUInt32LE(4)
    return { song: JSON.parse(data.subarray(8, end)).song, audio: data.subarray(end) }
  }
  await page.addInitScript(() => {
    window.previews = []
    const play = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) window.previews.push(args.slice(1))
      return play.apply(this, args)
    }
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (data, ...args) {
      if (window.hold && data?.strength !== undefined) {
        window.held = true
        return
      }
      return post.call(this, data, ...args)
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'Sång.wav', mimeType: 'audio/wav', buffer: source })
  await page.locator('.clip').first().waitFor()
  const original = await save()
  assert.deepEqual(original.audio, source)
  await click('Sångstudio')
  await from.waitFor()
  const box = await page.locator('.voiceSelect').boundingBox()
  const point = async (x) => page.mouse.move(box.x + box.width * x, box.y + box.height / 2)
  await point(0.75)
  await page.mouse.down()
  await point(0.25)
  await page.mouse.up()
  assert(Math.abs(Number(await from.inputValue()) - 0.5) < 0.02)
  assert(Math.abs(Number(await to.inputValue()) - 1.5) < 0.02)
  await from.fill('1.98')
  assert(await button('Bearbeta röst').isDisabled())
  assert(await button('Före').isDisabled())
  await click('Välj hela')
  assert.equal(await from.inputValue(), '0')
  assert.equal(await to.inputValue(), '2')
  await from.fill('0.5')
  await to.fill('1.5')
  await field('Skala för tonhöjd').selectOption({ label: 'C dur' })
  await field('Tonhöjdskorrigering').press('End')
  await page.evaluate(() => (window.hold = true))
  await click('Bearbeta röst')
  await page.waitForFunction(() => window.held)
  await click('Avbryt')
  assert(await button('Efter').isDisabled())
  assert(await button('Lägg till sångspår').isDisabled())
  await page.evaluate(() => {
    window.hold = false
    window.previews = []
  })
  const processVoice = async () => {
    await click('Bearbeta röst')
    await page.getByText(/Tonhöjd hittades/).waitFor()
  }
  await processVoice()
  await click('Före')
  await page.waitForFunction(() => window.previews.length === 1)
  await click('Efter')
  await page.waitForFunction(() => window.previews.length === 2)
  await field('Lyssna på hela klippet').check()
  await click('Efter')
  await page.waitForFunction(() => window.previews.length === 3)
  assert.deepEqual(await page.evaluate(() => window.previews), [[0.5, 1], [0.5, 1], []])
  for (const width of [1024, 512, 320]) {
    await page.setViewportSize({ width, height: 650 })
    assert(
      await page.locator('dialog section').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      'Bredd ' + width,
    )
  }
  await page.setViewportSize({ width: 1024, height: 650 })
  await click('Lägg till sångspår')
  const result = await save()
  assert.equal(result.song.tracks.length, 2)
  assert.deepEqual(result.song.tracks[0].clips, original.song.tracks[0].clips)
  assert.deepEqual(result.audio.subarray(0, source.length), source)
  const output = result.audio.subarray(source.length)
  assert.equal(output.length, source.length)
  assert.equal(output.readUInt16LE(22), 2)
  let delta = 0,
    crossings = 0
  for (let i = 0; i < 2 * rate; i++) {
    const j = 44 + i * 4
    if (i <= rate / 2 || i >= 1.5 * rate - 1) {
      for (const pos of [j, j + 2])
        delta = Math.max(delta, Math.abs(source.readInt16LE(pos) - output.readInt16LE(pos)))
    }
    if (i >= 0.6 * rate && i < 1.4 * rate && output.readInt16LE(j) > 0 && output.readInt16LE(j - 4) <= 0)
      crossings++
  }
  console.log(
    'Före och Efter 0,5–1,5 s. 228 Hz till',
    crossings / 0.8,
    'Hz. Största avvikelse utanför avsnittet i PCM-steg',
    delta,
  )
  assert(delta <= 1)
  assert(Math.abs(crossings / 0.8 - 220) <= 2)
  await page.keyboard.press('Control+z')
  assert.deepEqual(await save(), original)
  await click('Sångstudio')
  await from.fill('0.5')
  await to.fill('1.5')
  await field('Körstämma').selectOption('2')
  await field('Eget körspår').check()
  await processVoice()
  await click('Lägg till körspår')
  const choir = (await save()).audio.subarray(source.length)
  assert.equal(choir.length, 44 + rate * 4)
  assert(!choir.subarray(44, 44 + rate).some(Boolean))
  assert(choir.subarray(44 + rate, 44 + rate * 3).some(Boolean))
  assert(!choir.subarray(44 + rate * 3).some(Boolean))
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.reload()
  await ready()
  await click('Sångstudio')
  await from.waitFor()
  assert.equal(await from.inputValue(), '0')
  await processVoice()
  await from.fill('0.25')
  assert(await button('Efter').isDisabled())
  assert(await button('Använd sång').isDisabled())
  await page.locator('.voicePresets').getByText('Rymd', { exact: true }).click()
  await processVoice()
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.locator('.vocals').getByRole('button', { name: 'Tagningar' }).click()
  assert(await button('Använd sång').isEnabled())
  await page.evaluate(() => {
    window.hold = true
    window.held = false
  })
  await click('Bearbeta röst')
  await page.waitForFunction(() => window.held)
  await page.locator('.vocals').getByRole('button', { name: 'Tagningar' }).click()
  await page.locator('.takeStudio').waitFor()
  await page.keyboard.press('Escape')
  assert.deepEqual((await save()).audio.subarray(source.length), choir)
  assert.deepEqual(errors, [])
  console.log('Avbrott, ångra, tyst kör utanför avsnittet och omstart offline godkända')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
