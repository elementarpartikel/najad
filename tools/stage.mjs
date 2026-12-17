import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'

import { parseMidi, writeMidi } from 'midi-file'
import path from 'node:path'
fs.mkdirSync('checks', { recursive: true })
const input = path.resolve('checks/guitar.wav')
fs.writeFileSync(input, wave().buffer)
const port = 4185
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + input],
})
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
await ctx.grantPermissions(['microphone'])
const page = await ctx.newPage()
const cdp = await ctx.newCDPSession(page)
await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
const errors = []
page.on('pageerror', (err) => {
  errors.push(err.message)
  console.error(err.message)
})
const by = (name) => page.getByRole('button', { name, exact: true })
const btn = (name) => by(name).click()
const shot = (name) => page.screenshot({ path: 'checks/' + name + '.png' })
const field = (name) => page.getByLabel(name, { exact: true })
const exportFile = async (name) => {
  await btn('Exportera')
  const [f] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.getByText(name, { exact: true }).click(),
  ])
  return fs.readFileSync(await f.path())
}
const save = () => exportFile('Najad-projekt')
const decode = (b) => JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4))).song
const mix = () => exportFile('WAV · färdig mix')
const power = (b, at) => {
  let sum = 0
  for (let i = at; i < at + 2000; i++) sum += Math.abs(b.readInt16LE(44 + 4 * i))
  return sum / 2000
}
const fresh = async () => {
  await btn('Arkiv')
  await btn('Nytt projekt')
  await btn('Skapa nytt')
}
const rename = async (name) => {
  await btn('Byt projektnamn')
  await field('Värde').fill(name)
  await btn('Spara')
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
}
function wave() {
  const b = Buffer.alloc(44 + 44100 * 4)
  b.write('RIFF')
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(44100, 24)
  b.writeUInt32LE(88200, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(b.length - 44, 40)
  for (let i = 0; i < 88200; i++)
    b.writeInt16LE(Math.round(10000 * Math.sin((i * 2 * Math.PI * 220) / 44100)), 44 + i * 2)
  return { name: 'Testton.wav', mimeType: 'audio/wav', buffer: b }
}
try {
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  await page.getByText('Redo offline').waitFor()
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  page.setDefaultTimeout(18000)

  page.setDefaultTimeout(5800)
  await fresh()
  await shot('studio08')
  const fixture = Buffer.from(
    writeMidi(
      {
        header: { format: 0, numTracks: 1, ticksPerBeat: 96 },
        tracks: [
          [
            { deltaTime: 0, type: 'trackName', text: 'Melodi' },
            { deltaTime: 0, type: 'setTempo', microsecondsPerBeat: 500000 },
            {
              deltaTime: 0,
              type: 'timeSignature',
              numerator: 3,
              denominator: 4,
              metronome: 24,
              thirtyseconds: 8,
            },
            { deltaTime: 0, type: 'noteOn', channel: 0, noteNumber: 60, velocity: 85 },
            { deltaTime: 0, type: 'noteOn', channel: 0, noteNumber: 64, velocity: 95 },
            { deltaTime: 0, type: 'noteOn', channel: 9, noteNumber: 36, velocity: 91 },
            { deltaTime: 48, type: 'noteOff', channel: 9, noteNumber: 36, velocity: 0 },
            { deltaTime: 48, type: 'noteOff', channel: 0, noteNumber: 60, velocity: 0 },
            { deltaTime: 0, type: 'noteOff', channel: 0, noteNumber: 64, velocity: 0 },
            { deltaTime: 0, type: 'noteOn', channel: 0, noteNumber: 63, velocity: 90 },
            { deltaTime: 96, type: 'noteOff', channel: 0, noteNumber: 63, velocity: 0 },
            { deltaTime: 0, type: 'endOfTrack' },
          ],
        ],
      },
      { running: true },
    ),
  )
  const load = async (buffer) => {
    await btn('Arkiv')
    await btn('Importera MIDI-fil')
    await page
      .locator('dialog input[type=file]')
      .setInputFiles({ name: 'Sommar.mid', mimeType: 'audio/midi', buffer })
  }
  await load(Buffer.alloc(12))
  await page.locator('dialog [role=status]').filter({ hasText: 'PPQ' }).waitFor()
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'Sommar.mid', mimeType: 'audio/midi', buffer: fixture })
  await by('Öppna som ny låt').waitFor()
  await shot('midi-import')
  await btn('Öppna som ny låt')
  await page.locator('.clip').first().waitFor()
  const song = decode(await save())
  assert.equal(song.tracks.length, 2)
  assert.equal(song.bpm, 120)
  assert.equal(song.meter, '3/4')
  assert.deepEqual(song.tracks[0].clips[0].sound.notes[0], [0, 60, 4, 85 / 127])
  await btn('Noteditor')
  await page.locator('.abcjs-note').first().waitFor()
  await shot('score')
  await page.locator('.abcjs-note').nth(1).click()
  assert.equal(await field('Notposition').inputValue(), '4')
  await btn('D4')
  await btn('G4')
  await btn('Lyssna på klipp')
  await btn('Visa hela spåret')

  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printed = String(document.querySelectorAll('.printedScore svg').length)
      document.body.appendChild(document.querySelector('.printedScore').cloneNode(true))
    }
  })
  await btn('Skriv ut noter')
  assert.ok(Number(await page.locator('body').getAttribute('data-printed')) > 0)
  await page.emulateMedia({ media: 'print' })
  await shot('printed')
  assert(
    await page
      .locator('.printedScore svg')
      .first()
      .evaluate(
        (s) => s.getBoundingClientRect().height <= s.parentElement.getBoundingClientRect().height + 1,
      ),
  )
  await page.pdf({ path: 'checks/score.pdf', format: 'A4' })
  await page.evaluate(() => document.querySelector('.printedScore').remove())
  await page.emulateMedia({ media: 'screen' })
  await btn('Spara noter')
  await btn('Exportera')
  await page.getByText('MIDI-fil', { exact: true }).click()
  const [f] = await Promise.all([page.waitForEvent('download'), btn('Hämta MIDI-fil')])
  const data = fs.readFileSync(await f.path())
  const midi = parseMidi(data)
  assert.equal(midi.header.format, 1)
  assert.equal(midi.tracks.length, 3)
  assert.deepEqual(
    midi.tracks[1].filter((e) => e.type === 'noteOn').map((e) => e.noteNumber),
    [60, 64, 62, 67],
  )
  assert.equal(midi.tracks[2].find((e) => e.type === 'noteOn').channel, 9)
  assert.equal(midi.tracks[2].find((e) => e.type === 'noteOn').velocity, 91)
  await btn('Stäng')
  await load(data)
  await btn('Infoga vid spelhuvudet')
  assert.equal(decode(await save()).tracks.length, 4)
  console.log('SMF 0 + 1, trummor, ackord, klickredigering, notblad, återimport OK')
  await fresh()
  await btn('Noteditor')
  await page.locator('.abcjs-rest').first().waitFor()
  await page.evaluate(() => document.documentElement.classList.add('moreContrast', 'largeRead'))
  const keys = await page
    .locator('.pitchKeys button')
    .evaluateAll((nodes) => nodes.slice(1, 3).map((n) => getComputedStyle(n).backgroundColor))
  assert.notEqual(keys[0], keys[1])
  await page.evaluate(() => document.documentElement.classList.remove('moreContrast', 'largeRead'))
  await btn('Ackord')
  await btn('C4')
  await btn('E4')
  await btn('Lägg till melodi')
  await page.locator('.clip').first().waitFor()
  const dry = await mix()
  await btn('Gitarrstudio')
  await btn('Arena Rock')
  await btn('Fuzz')
  await btn('Provspela klipp')
  await btn('Starta stämapparat')
  await page.locator('.guitarLab output').filter({ hasText: 'A3' }).waitFor()
  await shot('guitar')
  await btn('Medhörning')
  await btn('Stäng ingång')
  await btn('Spara spårljud')
  const wet = await mix()
  assert.notDeepEqual(wet, dry)
  assert(power(wet, 3000) > 0)
  const project = await save()
  assert.equal(decode(project).tracks[0].amp.pedal, 2)
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({ name: 'Gitarr.najad', mimeType: 'application/octet-stream', buffer: project })
  await btn('Öppna')
  await btn('Gitarrstudio')
  assert.equal(await by('Fuzz').getAttribute('aria-pressed'), 'true')
  await btn('Spela in gitarr')
  await by('Avsluta inspelning').waitFor()
  await page.waitForTimeout(1300)
  await btn('Avsluta inspelning')
  await page.locator('.clip').nth(1).waitFor()
  assert.equal(decode(await save()).tracks[1].amp.pedal, 2)
  console.log('Stämning, gitarrinspelning, förstärkare, WAV och projektfil OK')
  await page.setViewportSize({ width: 1024, height: 650 })
  await btn('Elevläge')
  await btn('Börja i ett nytt projekt')
  await btn('Skapa nytt')
  for (let i = 0; i < 3; i++) await page.locator('.pupilStep.next').click()
  await btn('Lyssna från början av delen')
  await by('Nästa övning').waitFor()
  assert(
    await by('Nästa övning').evaluate(
      (b) => b.getBoundingClientRect().bottom <= b.closest('aside').getBoundingClientRect().bottom,
    ),
  )
  await shot('elev')
  await btn('Nästa övning')
  for (let i = 0; i < 3; i++) await page.locator('.pupilStep.next').click()
  await btn('Lyssna från början av delen')
  await by('Spara din låt').waitFor()
  await btn('Stoppa')
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.reload()
  await btn('Avsluta elevläge')
  assert.equal(await page.locator('.clip').count(), 6)
  await shot('compact08')
  console.log('Elevläge och två övningar offline OK')
  assert.deepEqual(errors, [])
} catch (e) {
  console.log((await page.locator('dialog').allTextContents()).join('').slice(0, 350))
  await shot('stage-error')
  throw e
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
