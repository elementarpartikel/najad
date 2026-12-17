import { newProject } from './newProject.mjs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const port = 4195
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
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
  await newProject(page)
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
  await ctx.setOffline(true)
  page.setDefaultTimeout(6000)
  await fresh()
  await rename('Min testlåt')
  await page.locator('input[type=file]').first().setInputFiles(wave())
  const clip = page.locator('.clip').first()
  await clip.waitFor()
  const dry = await mix()
  assert(power(dry, 22050) > 100)
  await btn('Automatisering Testton.wav')
  const lane = page.locator('.automationLane')
  await lane.press('Enter')
  const added = page.getByRole('button', { name: 'Volym punkt 1' })
  await added.press('ArrowDown')
  assert.match(await added.getAttribute('title'), /98 %/)
  await added.press('Delete')
  await added.waitFor({ state: 'detached' })
  const px = (await page.locator('.numbers>span').first().boundingBox()).width / 4
  const point = (x, y) => lane.click({ position: { x: Math.max(1, x * px), y } })
  await point(0, 88)
  await point(3, 8)
  const fade = await mix()
  assert(power(fade, 1200) < power(dry, 1200) * 0.15)
  assert(power(fade, 73000) > power(dry, 73000) * 0.8)
  await btn('Aktivera kurva')
  assert((await mix()).equals(dry))
  await btn('Aktivera kurva')
  await field('Automatisera Testton.wav').selectOption('Panorering')
  await point(0, 8)
  await point(3, 88)
  const pan = await mix()
  const level = (offset, side) => {
    let value = 0
    for (let i = offset; i < offset + 1000; i++) value += Math.abs(pan.readInt16LE(44 + 4 * i + 2 * side))
    return value
  }
  assert(level(5000, 1) > level(5000, 0) * 5 && level(80000, 0) > level(80000, 1) * 5)
  await btn('Rensa kurva')
  await btn('Effekter för Testton.wav')
  await btn('Lägg till Distortion')
  await field('Automatisera Testton.wav').selectOption('Distortion')
  await point(0, 88)
  await point(1.5, 88)
  await point(3, 8)
  await shot('automation')
  const wet = await mix()
  assert(power(wet, 73000) > power(fade, 73000) * 1.3)
  await btn('Spela')
  await by('Pausa').waitFor()
  await page.waitForTimeout(300)
  await btn('Stoppa')
  console.log('Automatisering av volym och effektmängd, bypass och mätning av WAV OK')
  await clip.dblclick()
  await field('Markering start').fill('0.25')
  await field('Markering slut').fill('1.75')
  await btn('Baklänges')
  await btn('Normalisera')
  await field('Tona in').press('ArrowRight')
  await field('Tona ut').press('ArrowRight')
  await field('Ljudnamn').fill('Vänd ton')
  await btn('Provlyssna')
  await btn('Stoppa ljud')
  await shot('wave')
  await btn('Använd på klipp')
  const changed = decode(await save())
  assert.equal(changed.tracks[0].clips[0].sound.name, 'Vänd ton')
  assert(Math.abs(changed.tracks[0].clips[0].sound.seconds - 1.5) < 0.001)
  await btn('Ångra (Ctrl+Z)')
  assert.equal((await mix()).length, wet.length)
  await btn('Gör om (Ctrl+Y)')
  await btn('Till början')
  await btn('Sampler')
  await field('Välj ljudklipp').selectOption('0')
  await field('Ljudnamn').fill('Min synth')
  await btn('Spela som instrument')
  await field('Grundton').selectOption('60')
  await btn('Loopa ljud')
  await btn('C4, steg 1')
  await btn('C5, steg 5')
  await shot('sampler')
  await btn('Lägg till i låten')
  await btn('Tysta Testton.wav')
  const song = await save(),
    head = decode(song)
  assert.equal(head.tracks.length, 2)
  assert.equal(head.tracks[1].clips[0].sound.sampler.loop, true)
  const sampled = await mix()
  assert(power(sampled, 2000) > 200)
  function frequency(start) {
    let count = 0
    for (let i = start; i < start + 8820; i++)
      if (sampled.readInt16LE(44 + 4 * i) < 0 && sampled.readInt16LE(48 + 4 * i) >= 0) count++
    return count * 5
  }
  assert(Math.abs(frequency(2000) - 220) < 8)
  assert(Math.abs(frequency(29000) - 440) < 8)
  console.log('Trimning, effektbearbetning, ångra och samplerns C4/C5 på 220/440 Hz OK')
  await fresh()
  await rename('Nästa låt')
  await btn('Mina projekt')
  await btn('Kopiera Min testlåt')
  await by('Öppna Min testlåt (kopia)').waitFor()
  await shot('projects')
  await btn('Byt namn på Min testlåt (kopia)')
  await field('Nytt projektnamn').fill('En kopia')
  await btn('Spara')
  await by('Öppna En kopia').waitFor()
  page.once('dialog', (d) => d.accept())
  await btn('Radera En kopia')
  await by('Öppna En kopia').waitFor({ state: 'detached' })
  await btn('Öppna Min testlåt')
  // The outgoing project already says "Sparat lokalt". Wait for the
  // selected song itself before simulating a browser restart.
  await page.locator('dialog').waitFor({ state: 'detached' })
  await page.getByText(head.title, { exact: true }).waitFor()
  await page.locator('.clip').first().waitFor()
  await page.getByText('Sparat lokalt').waitFor()
  await page.reload()
  await page.getByText('Redo offline').waitFor()
  assert.deepEqual(decode(await save()), head)
  assert((await mix()).equals(sampled))
  await fresh()
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({ name: 'studio.najad', mimeType: 'application/octet-stream', buffer: song })
  await clip.waitFor()
  assert.deepEqual(decode(await save()), head)
  assert((await mix()).equals(sampled))
  await page.setViewportSize({ width: 1024, height: 690 })
  await btn('Automatisering Testton.wav')
  await shot('smallAuto')
  await btn('Sampler')
  await page.locator('.sampleSources input').setInputFiles(wave())
  await btn('Spela som instrument')
  await btn('A4, steg 1')
  await btn('Lägg till i låten')
  assert.equal(await page.locator('.clip').count(), 3)
  console.log(
    'Egna filer, projektlista, kopia, namnbyte, radering, omstart, arkiv och identisk WAV offline OK',
  )
  assert.deepEqual(errors, [])
} catch (err) {
  await shot('production-fail')
  throw err
} finally {
  await browser.close()
  await server.close()
}
