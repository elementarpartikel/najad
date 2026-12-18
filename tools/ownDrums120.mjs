import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { newProject } from './newProject.mjs'

const port = 4294
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const clips = page.locator('.clip')
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
function tone(seconds) {
  // Synthetic 300 Hz tone in the right channel only. Dropping that channel means silence.
  const length = Math.round(44100 * seconds)
  const data = Buffer.alloc(44 + 4 * length)
  data.write('RIFF')
  data.writeUInt32LE(data.length - 8, 4)
  data.write('WAVEfmt ', 8)
  for (const [offset, value] of [
    [16, 16],
    [24, 44100],
    [28, 176400],
    [40, 4 * length],
  ])
    data.writeUInt32LE(value, offset)
  for (const [offset, value] of [
    [20, 1],
    [22, 2],
    [32, 4],
    [34, 16],
  ])
    data.writeUInt16LE(value, offset)
  data.write('data', 36)
  for (let i = 0; i < length; i++)
    data.writeInt16LE(Math.round(18000 * Math.sin((i * Math.PI * 2) / 147)), 46 + 4 * i)
  return data
}
async function download(label = 'Najad-projekt') {
  await click('Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText(label, { exact: true }).click(),
  ])
  return readFileSync(await file.path())
}
const header = (buf) => JSON.parse(buf.subarray(8, 8 + buf.readUInt32LE(4)))
const wav = () => download('WAV · färdig mix')
try {
  await page.goto('http://127.0.0.1:' + port + '/')
  await ready()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(7500)
  const sample = tone(0.4)
  for (const [i, name] of ['Handklapp.wav', 'För lång.wav'].entries()) {
    await page
      .locator('input[accept^="audio/"]')
      .first()
      .setInputFiles({ name, buffer: i ? tone(1.26) : sample, mimeType: 'audio/wav' })
    await clips.nth(i).waitFor()
  }
  await click('Öppna trummaskin')
  const row = page.getByLabel('Ljud för Bastrumma', { exact: true })
  await row.selectOption({ label: 'Handklapp.wav' })
  assert.equal(await row.locator('option').filter({ hasText: 'För lång.wav' }).count(), 0)
  await click('Bastrumma, steg 1')
  await click('Lägg till i låten')
  await clips.nth(2).waitFor()
  for (const count of [3, 2]) {
    await clips.first().press('Enter')
    await page.keyboard.press('Delete')
    await clips.nth(count - 1).waitFor({ state: 'detached' })
  }
  await clips.first().press('Enter')
  await page.keyboard.press('Control+x')
  await clips.first().waitFor({ state: 'detached' })
  await page.keyboard.press('Control+v')
  await clips.first().waitFor()
  const file = await download()
  const { song, index } = header(file)
  const id = song.tracks.flatMap((t) => t.clips)[0].sound.drums[4]
  assert.match(id, /^user-/)
  assert.equal(index.length, 1)
  assert.equal(index[0][0], id)
  assert(file.subarray(8 + file.readUInt32LE(4)).equals(sample))
  const audio = await wav()
  assert(audio.subarray(44).some(Boolean))
  await page.reload()
  await ready()
  await clips.first().waitFor()
  assert(audio.equals(await wav()))
  await newProject(page)
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({ name: 'Egna slag.najad', mimeType: 'application/x-najad', buffer: file })
  await clips.first().waitFor()
  assert(audio.equals(await wav()))
  assert.deepEqual(errors, [])
  console.log(
    'Eget stereoljud offline, längdgräns, radering, klipp ut/klistra in, lokal omladdning och projektfil med identisk WAV OK',
  )
} finally {
  await browser.close()
  await server.close()
}
