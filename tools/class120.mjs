import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { newProject } from './newProject.mjs'

const port = 4293
const server = await preview({
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
const cdp = await page.context().newCDPSession(page)
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
const btn = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => btn(name).click()
const field = (name) => page.getByLabel(name, { exact: true })
const clips = page.locator('.clip')
const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
const save = async (label = 'Najad-projekt') => {
  await click('Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.getByText(label, { exact: true }).click(),
  ])
  return readFileSync(await file.path())
}
const wav = () => save('WAV · färdig mix')
const decode = (buf) => JSON.parse(buf.subarray(8, 8 + buf.readUInt32LE(4))).song
function encode(song) {
  const header = Buffer.from(JSON.stringify({ song, index: [] }))
  const prefix = Buffer.from('NAJ1....')
  prefix.writeUInt32LE(header.length, 4)
  return Buffer.concat([prefix, header])
}
const drum = (song) => song.tracks[0].clips[0].sound
const reopen = async (buffer) => {
  await newProject(page)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Rytmtest.najad',
    mimeType: 'application/x-najad',
    buffer,
  })
  await clips.first().waitFor()
  assert.deepEqual(decode(await save()), decode(buffer))
}
const fits = async () => {
  const dialog = page.locator('dialog')
  assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
}
const hits = () =>
  page
    .locator('[data-row][aria-pressed=true]')
    .evaluateAll((buttons) => buttons.map((el) => [Number(el.dataset.pos), Number(el.dataset.row)]))

// Independently decode the expected source offline and compare the PCM waveform
// after its attack, ignoring overall gain. Substituting a different sample fails.
async function checkHit(wave, file, channel) {
  assert.equal(wave.readUInt16LE(22), 2)
  assert.equal(wave.readUInt32LE(24), 44100)
  const ref = await page.evaluate(async (file) => {
    const data = await (await fetch('./sonic/' + file + '.flac')).arrayBuffer()
    const buffer = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(data)
    const left = buffer.getChannelData(0)
    const right = buffer.getChannelData(buffer.numberOfChannels - 1)
    return Array.from(left.subarray(0, Math.min(8820, buffer.length - 300)), (l, i) => (l + right[i]) / 2)
  }, file)
  let xx = 0,
    yy = 0,
    xy = 0,
    sx = 0,
    sy = 0,
    other = 0
  for (let i = 160; i < ref.length; i++) {
    const x = ref[i]
    const y = wave.readInt16LE(44 + 4 * i + 2 * channel)
    xx += x * x
    yy += y * y
    xy += x * y
    sx += x
    sy += y
    other += wave.readInt16LE(44 + 4 * i + 2 * (1 - channel)) ** 2
  }
  const n = ref.length - 160
  const similarity = (xy - (sx * sy) / n) / Math.sqrt((xx - (sx * sx) / n) * (yy - (sy * sy) / n))
  assert(similarity > 0.97, file + ' likhet ' + similarity)
  assert(other === 0, file + ' läcker till andra kanalen')
  return Math.sqrt(yy)
}

try {
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  await page.goto('http://127.0.0.1:' + port + '/')
  await ready()
  await server.close()
  await page.context().setOffline(true)
  if (process.argv.includes('--slow')) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.reload()
  await ready()
  page.setDefaultTimeout(9000)
  const cached = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0])
    return (await cache.keys()).filter((r) => /\/sonic\/.+\.flac$/.test(r.url)).length
  })
  assert.equal(cached, 39)
  await click('Alla')
  const search = field('Sök loopar och ljud')
  await search.fill('Sonic Pi')
  await btn('Lägg till Tabla · Ghe 1').waitFor()
  await btn('Lägg till Glitch · Robot 1').waitFor()
  await search.fill('Vinyl')
  await click('Lägg till Vinyl · Scratch')
  await clips.first().waitFor()
  const vinyl = await save()
  const scratch = await wav()
  assert(scratch.subarray(44).some(Boolean))
  await reopen(vinyl)
  assert(scratch.equals(await wav()))
  console.log('Sonic Pi i offlinebiblioteket, sökning och identisk WAV efter filimport OK')

  await newProject(page)
  await click('Öppna trummaskin')
  const kit = page.locator('.editor select[aria-label="Instrument"]')
  await kit.selectOption({ label: 'Kit Tabla' })
  await click('Bastrumma, steg 1')
  await click('Trummix')
  await fits()
  const pan = field('Panorering Bastrumma')
  const level = field('Volym Bastrumma')
  await pan.press('Home')
  await click('Lägg till i låten')
  await clips.first().waitFor()
  const tabla = await wav()
  const left = await checkHit(tabla, 'tabla_ghe1', 0)
  await clips.first().dblclick()
  await click('Trummix')
  await level.fill('40')
  await pan.press('End')
  await click('Tysta Bastrumma')
  assert.equal(await level.inputValue(), '0')
  await click('Tysta Bastrumma')
  assert.equal(await level.inputValue(), '40')
  await click('Spara ändringar')
  const right = await checkHit(await wav(), 'tabla_ghe1', 1)
  assert(Math.abs(right / left - 0.4) < 0.001)
  const mixed = await save()
  assert.equal(drum(decode(mixed)).drumPan[4], 1)
  assert.equal(drum(decode(mixed)).drumLevels[4], 0.4)
  await reopen(mixed)
  await checkHit(await wav(), 'tabla_ghe1', 1)
  await clips.first().dblclick()
  await kit.selectOption({ label: 'Kit Glitch' })
  await click('Spara ändringar')
  await checkHit(await wav(), 'glitch_perc2', 1)
  console.log('Båda trumseten, nivå, panorering, tystning och rätt ljud i WAV OK')

  await clips.first().dblclick()
  await click('Takt 2')
  await click('Rytmverktyg')
  await fits()
  await click('Nytt komp')
  const basic = await hits()
  assert(basic.length > 1)
  await field('Antal nya slag vid variation').selectOption('2')
  await click('Variera')
  const varied = await hits()
  assert.equal(varied.length, basic.length + 2)
  await click('Ångra toner')
  assert.deepEqual(await hits(), basic)
  await click('Gör om toner')
  assert.deepEqual(await hits(), varied)
  await click('Gör ett fill')
  const fill = await hits()
  for (const tick of [28, 29, 30, 31]) assert(fill.some(([pos]) => pos === tick))
  await click('Levande anslag')
  assert.deepEqual(await hits(), fill)
  await click('Mina beats')
  await fits()
  await field('Namn på beat').fill('Min övergång')
  await click('Spara takt')
  await click('Spara ändringar')
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const final = await save()
  const sound = drum(decode(final))
  assert.equal(sound.voice, 'Kit Glitch')
  assert.deepEqual(
    sound.notes.filter(([x]) => x < 16),
    drum(decode(mixed)).notes,
  )
  const second = sound.notes.filter(([x]) => x >= 16)
  assert.equal(second.length, fill.length)
  const mix = await wav()
  await page.reload()
  await ready()
  await clips.first().waitFor()
  assert.deepEqual(decode(await save()), decode(final))
  assert(mix.equals(await wav()))

  // A late hit still belongs to the first bar. A different meter and
  // the partial second bar must both prevent overwriting hidden beats.
  const sliced = decode(mixed)
  sliced.meter = '6/8'
  sliced.tracks[0].clips[0].len = 4
  drum(sliced).notes = [
    [11.99, 4, 1],
    [16, 3, 1],
  ]
  await reopen(encode(sliced))
  await clips.first().dblclick()
  await click('Mina beats')
  const beats = field('Sparade beats')
  await beats.selectOption({ label: 'Min övergång' })
  assert(await btn('Använd i takt').isDisabled())
  assert.deepEqual(await hits(), [[11, 4]])
  await click('Rytmverktyg')
  assert(await btn('Nytt komp').isEnabled())
  await click('Takt 2')
  assert(await btn('Nytt komp').isDisabled())
  assert.deepEqual(await hits(), [[16, 3]])
  await click('Mina beats')
  await field('Namn på beat').fill('Del av takt')
  assert(await btn('Spara takt').isDisabled())
  await click('Spara ändringar')
  assert.deepEqual(drum(decode(await save())).notes, drum(sliced).notes)

  await newProject(page)
  await click('Öppna trummaskin')
  const defaultKit = await kit.inputValue()
  await click('Mina beats')
  await beats.selectOption({ label: 'Min övergång' })
  await click('Använd i takt')
  assert.deepEqual(
    await hits(),
    fill.map(([at, row]) => [at - 16, row]),
  )
  await click('Radera beat')
  await click('Bekräfta radering')
  assert(await beats.isDisabled())
  await click('Lägg till i låten')
  const restored = drum(decode(await save()))
  assert.equal(restored.voice ?? '', defaultKit)
  assert.deepEqual(
    restored.notes,
    second.map(([x, ...note]) => [x - 16, ...note]),
  )
  assert.deepEqual(errors, [])
  console.log('Komp, variationer, fill, ångra/gör om och sparade beats i nytt projekt offline OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
