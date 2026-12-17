import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { writeMidi } from 'midi-file'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const port = 4215
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const by = (name) => page.getByRole('button', { name, exact: true })
  const btn = (name) => by(name).click()
  const save = async () => {
    await btn('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const file = fs.readFileSync(await download.path())
    return JSON.parse(file.subarray(8, 8 + file.readUInt32LE(4)))
  }
  const makeFile = (song, i) => {
    const header = Buffer.from(JSON.stringify({ song, index: [] }))
    const prefix = Buffer.from('NAJ1....')
    prefix.writeUInt32LE(header.length, 4)
    return {
      name: 'elev' + i + '.najad',
      mimeType: 'application/octet-stream',
      buffer: Buffer.concat([prefix, header]),
    }
  }
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  await page.context().setOffline(true)
  page.setDefaultTimeout(6000)
  // Exercise an error in the editor render while recording protects the dialog.
  await btn('Spela instrument')
  await page.evaluate(() => {
    const stringify = JSON.stringify
    JSON.stringify = (obj, ...args) => {
      if (obj?.notes && obj.beats && 'tone' in obj) throw Error('Simulerat fel i pianorullen')
      return stringify(obj, ...args)
    }
    window.restoreStringify = () => {
      JSON.stringify = stringify
    }
  })
  await page.locator('.take').click()
  await page.locator('dialog').getByText('Något gick fel').waitFor()
  await page.evaluate(() => window.restoreStringify())
  await btn('Stäng')
  await page.locator('dialog').waitFor({ state: 'detached' })
  await btn('Byt projektnamn')
  const field = page.getByLabel('Värde')
  await field.fill('Testprojekt')
  const box = await field.boundingBox()
  await page.mouse.move(box.x + 20, box.y + 10)
  await page.mouse.down()
  await page.mouse.move(5, 5, { steps: 10 })
  await page.mouse.up()
  assert.equal(await field.inputValue(), 'Testprojekt')
  await btn('Spara')
  const master = page.getByLabel('Huvudvolym', { exact: true })
  await master.press('Home')
  await master.press('ArrowRight')
  await btn('Huvudvolym av eller på')
  await btn('Huvudvolym av eller på')
  assert.equal(await master.inputValue(), '1')
  await btn('Mixer')
  const fader = page.getByLabel('Mastervolym', { exact: true })
  await page.setViewportSize({ width: 1024, height: 600 })
  assert((await page.locator('.timeline').boundingBox()).height >= 120)
  await page.setViewportSize({ width: 701, height: 600 })
  assert(await master.isVisible())
  await page.setViewportSize({ width: 1366, height: 768 })
  await fader.press('End')
  assert.equal(await fader.evaluate((el) => el.style.getPropertyValue('--value')), '100%')
  await fader.press('Home')
  await fader.press('ArrowUp')
  const low = await fader.inputValue()
  await btn('Tysta master')
  await btn('Tysta master')
  assert.equal(await fader.inputValue(), low)
  await fader.press('End')
  await btn('Mixer')
  await btn('Lägg till Norrsken · Melodi')
  await btn('Lägg till Boom Bap')
  const original = await save()
  assert.equal(original.appVersion, JSON.parse(fs.readFileSync('package.json')).version)
  const clips = page.locator('.clip')
  await clips.first().click()
  await clips.nth(1).click({ modifiers: ['Shift'] })
  assert.equal(await page.locator('.clip.selected').count(), 2)
  await clips.first().dblclick()
  await page.locator('.noteBlock').first().dblclick()
  await btn('Spara ändringar')
  const { song } = await save()
  assert.equal(
    song.tracks[0].clips[0].sound.notes.length,
    original.song.tracks[0].clips[0].sound.notes.length - 1,
  )
  assert.deepEqual(song.tracks[1], original.song.tracks[1])
  await clips.first().click()
  await clips.nth(1).click({ modifiers: ['Shift'] })
  assert.equal(await page.locator('.clip.selected').count(), 2)
  await clips.nth(1).dblclick()
  await page.getByRole('dialog', { name: 'Redigera ljudklipp' }).waitFor()
  await btn('Stäng')
  await btn('Till början')
  await btn('Spela')
  await btn('En takt framåt')
  await by('Pausa').waitFor()
  const region = page.locator('.region')
  await region.click({ position: { x: 50, y: 4 } })
  assert(!(await region.evaluate((r) => r.classList.contains('active'))))
  await by('Pausa').waitFor()
  const b = await region.boundingBox()
  await page.mouse.move(b.x + 50, b.y + 4)
  await page.mouse.down()
  await page.mouse.move(b.x + 100, b.y + 4, { steps: 4 })
  await page.mouse.up()
  await page.locator('.region.active').waitFor()
  await by('Pausa').waitFor()
  await btn('Stoppa')
  console.log('Textmarkering, volym, dubbelklick i flermarkering och loopband under uppspelning OK')
  const invalid = [{ bars: 5 }, { bars: ['hej'] }, { category: [] }, { bars: Array(5000).fill(1) }].map(
    (fields, i) => {
      const p = structuredClone(song)
      Object.assign(p.tracks[0].clips[0].sound, fields)
      return makeFile(p, i + 10)
    },
  )
  for (const file of invalid) {
    await page.locator('input[accept=".najad"]').setInputFiles(file)
    await page.locator('dialog').waitFor()
    await btn('Öppna')
    await page.getByText('Kunde inte öppna filen som ett Najad-projekt.').first().waitFor()
  }
  const assignments = ['beat', 'pop', 'voice', 'story', 'form', 'mix'].map((id, i) =>
    makeFile({ ...song, lesson: { id, done: [0] } }, i),
  )
  if (await page.locator('.teacherButton').isVisible()) await btn('Lärarverktyg')
  else {
    await btn('Arkiv')
    await page.locator('.dropdown').getByText('Lärarverktyg').click()
  }
  await btn('Elevsvar')
  await page.locator('.inbox input').setInputFiles([...assignments, ...invalid])
  await page.getByText(/Ogiltig fil eller/).waitFor()
  assert.equal(await page.locator('.inbox details').count(), 6)
  await btn('Stäng')
  console.log('Sex inbyggda mallar godkända och fyra trasiga projekt avvisade OK')
  const note = (type, deltaTime, channel = 0, noteNumber = 60) => ({
    type,
    deltaTime,
    channel,
    noteNumber,
    velocity: type === 'noteOn' ? 1 : 0,
  })
  const pedal = (value, deltaTime) => ({
    type: 'controller',
    channel: 0,
    controllerType: 64,
    value,
    deltaTime,
  })
  const midi = Buffer.from(
    writeMidi({
      header: { format: 0, numTracks: 1, ticksPerBeat: 96 },
      tracks: [
        [
          pedal(127, 0),
          note('noteOn', 0),
          note('noteOn', 0, 9, 41),
          note('noteOff', 48),
          note('noteOn', 48),
          note('noteOff', 48),
          pedal(0, 48),
          note('noteOff', 3072, 9, 41),
          { type: 'endOfTrack', deltaTime: 0 },
        ],
      ],
    }),
  )
  await btn('Arkiv')
  await btn('Importera MIDI-fil')
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'pedal.mid', mimeType: 'audio/midi', buffer: midi })
  await btn('Öppna som ny låt')
  const result = (await save()).song
  assert.deepEqual(result.tracks[0].clips[0].sound.notes, [
    [0, 60, 4, 1 / 127],
    [4, 60, 4, 1 / 127],
  ])
  assert.equal(result.tracks[1].clips.length, 1)
  assert.deepEqual(result.tracks[1].clips[0].sound.notes, [[0, 4, 1, 1 / 127]])
  assert.deepEqual(errors, [])
  console.log('Sustain, svagaste anslag och långa MIDI-trumslag utan extra anslag OK')
} finally {
  await browser.close()
  await server.close()
}
