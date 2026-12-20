import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const port = 4197
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
const page = await ctx.newPage()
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
  await page.locator('.track').first().waitFor({ state: 'detached' })
  await page.locator('dialog').waitFor({ state: 'detached' })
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
    b.writeInt16LE(
      Math.round((i < 65000 ? 10000 : 40) * Math.sin((i * 2 * Math.PI * 228) / 44100)),
      44 + i * 2,
    )
  return { name: 'Testton.wav', mimeType: 'audio/wav', buffer: b }
}
try {
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await ctx.setOffline(true)
  await page.reload()
  await by('Sångstudio').waitFor()
  page.setDefaultTimeout(10000)
  await fresh()
  const key = (k) => page.keyboard.press(k)
  const open = async (buffer) => {
    const confirm = await page.locator('.track').count()
    await page
      .locator('input[accept=".najad"]')
      .setInputFiles({ name: 'Test.najad', mimeType: 'application/octet-stream', buffer })
    if (confirm) await btn('Öppna')
    await page.locator('dialog').waitFor({ state: 'detached' })
    await page.locator('.toast').filter({ hasText: 'Öppnar…' }).waitFor({ state: 'hidden' })
    await page.locator('.clip').first().waitFor()
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  }
  await btn('Sångstudio')
  await page.locator('.vocals input[type=file]').setInputFiles(wave())
  await page.locator('.voiceShape').waitFor()
  await field('Skala för tonhöjd').selectOption({ label: 'C dur' })
  await field('Tonhöjdskorrigering').press('End')
  await field('Brusgrind').press('End')
  await btn('Bearbeta röst')
  await page.getByText(/Tonhöjd hittades/).waitFor()
  await shot('sang')
  await btn('Före')
  await btn('Efter')
  await btn('Använd sång')
  const song = await save()
  const raw = song.subarray(8 + song.readUInt32LE(4))
  const step = raw.readUInt16LE(22) * 2
  const val = (i) => raw.readInt16LE(44 + step * i)
  let crossings = 0,
    peak = 0
  for (let i = 9000; i < 53100; i++) if (val(i) > 0 && val(i - 1) <= 0) crossings++
  for (let i = 76000; i < 85000; i++) peak = Math.max(peak, Math.abs(val(i)))
  console.log('Tonhöjd 228 Hz →', crossings, 'Hz, brus 40 →', peak)
  assert(Math.abs(crossings - 220) <= 2)
  assert(peak < 10)
  await btn('Sångstudio')
  await page.locator('.voicePresets').getByText('Pop', { exact: true }).click()
  await btn('Bearbeta röst')
  await page.getByText(/Tonhöjd hittades/).waitFor()
  await btn('Använd sång')
  assert.match(decode(await save()).tracks[0].clips[0].sound.name, /Pop/)
  await key('Control+z')
  assert.doesNotMatch(decode(await save()).tracks[0].clips[0].sound.name, /Pop/)
  await btn('Sångstudio')
  await btn('Spela in sång')
  await by('Avsluta inspelning').waitFor()
  await page.waitForTimeout(1000)
  await btn('Stoppa')
  await page.locator('.voiceShape').waitFor()
  await page.locator('.voicePresets').getByText('Tal', { exact: true }).click()
  await btn('Bearbeta röst')
  await btn('Använd sång')
  assert.equal(decode(await save()).tracks.length, 2)
  console.log('Sång och mikrofon offline OK')
  await fresh()
  await btn('Ackordverktyg')
  await btn('Lyssna på ackord C')
  await btn('C – G – Am – F')
  await field('Spelsätt').selectOption({ label: 'Brutet ackord' })
  await btn('Lyssna på följden')
  await shot('ackord')
  await btn('Fyrklanger')
  await field('Vändning').selectOption({ label: 'Första' })
  await btn('Lägg till ackord Cmaj7/E')
  await btn('Flytta takt 5 åt vänster')
  await btn('Ta bort takt 5')
  await btn('Lägg till ackordspår')
  const chord = decode(await save()).tracks[0].clips[0].sound
  assert.equal(chord.notes.length, 32)
  assert.deepEqual(
    chord.notes.slice(0, 4).map((n) => n[1]),
    [48, 52, 55, 52],
  )
  assert.equal(chord.notes[24][1], 52)
  assert(power(await mix(), 2000) > 10)
  console.log('Ackord OK')
  for (let i = 0; i < 6; i++) {
    await btn('Musikmallar')
    if (!i) await shot('mallar')
    await page.locator('.templates button').nth(i).click()
    await page.locator('dialog').waitFor({ state: 'detached' })
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    const project = await save()
    assert.equal(decode(project).tracks.length, [1, 2, 2, 1, 3, 4][i])
    assert(!('lesson' in decode(project)))
    assert(power(await mix(), 5000) > 4)
    if (i === 5) await open(project)
  }
  const clips = page.locator('.clip')
  const selected = page.locator('.clip[aria-pressed=true]')
  const first = await clips.first().boundingBox(),
    second = await clips.nth(1).boundingBox()
  await page.mouse.move(first.x + first.width + 12, first.y + 10)
  await page.mouse.down()
  await page.mouse.move(second.x + 30, second.y + 10, { steps: 10 })
  await page.mouse.up()
  assert.equal(await selected.count(), 2)
  await clips.nth(2).click({ modifiers: ['Shift'] })
  assert.equal(await selected.count(), 3)
  await clips.nth(2).click({ modifiers: ['Shift'] })
  await key('Shift+ArrowRight')
  const moved = decode(await save())
  assert.deepEqual(
    moved.tracks.map((t) => t.clips[0].start),
    [0.5, 0.5, 0, 0],
  )
  await key('Control+x')
  assert.equal(await clips.count(), 2)
  await key('Home')
  await key('Control+v')
  assert.equal(await clips.count(), 4)
  await key('Control+g')
  await field('Gruppnamn').fill('Rytm')
  await btn('Gruppera 2 spår')
  await btn('Fäll ihop Rytm')
  assert.equal(await clips.count(), 2)
  await btn('Visa Rytm')
  await btn('Solo grupp Rytm')
  await field('Gruppvolym Rytm').press('Home')
  assert.equal(power(await mix(), 4000), 0)
  await field('Gruppvolym Rytm').press('End')
  assert(power(await mix(), 4000) > 4)
  await btn('Tysta grupp Rytm')
  assert.equal(power(await mix(), 4000), 0)
  await btn('Tysta grupp Rytm')
  await btn('Solo grupp Rytm')
  await btn('Markera klipp i Rytm')
  await key('Control+c')
  await page.locator('.numbers').click({ position: { x: 220, y: 24 } })
  await key('Control+v')
  assert.equal(await clips.count(), 6)
  await key('Control+a')
  await key('Control+d')
  assert.equal(await clips.count(), 12)
  await key('Delete')
  assert.equal(await clips.count(), 6)
  await key('Control+z')
  assert.equal(await clips.count(), 12)
  const grouped = await save()
  await fresh()
  await open(grouped)
  await by('Fäll ihop Rytm').waitFor()
  await page.reload()
  await by('Fäll ihop Rytm').waitFor()
  assert.equal(await clips.count(), 12)
  assert.deepEqual(decode(await save()).tracks, decode(grouped).tracks)
  await page.setViewportSize({ width: 1366, height: 768 })
  await shot('grupper')
  await btn('Spårgrupper')
  await btn('Lös upp Rytm')
  assert.equal(await page.locator('.groupRow').count(), 0)
  assert.deepEqual(errors, [])
  console.log('Sex musikmallar, flermarkering, gruppmix, export och omladdning offline OK')
} catch (error) {
  await shot('templates-error')
  throw error
} finally {
  await browser.close()
  await server.close()
}
