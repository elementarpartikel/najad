import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { writeMidi } from 'midi-file'
import { struckAt } from '../src/pattern.ts'

const percussion = { kind: 0, beats: 4, swing: 1 }
assert.equal(struckAt(3.85, percussion), 3.85)
assert.equal(struckAt(3.1, percussion), 3.6)
assert(Math.abs(struckAt(15.85, percussion) - 0.35) < 1e-6)

const track = (name, kind, notes, beats = 4) => ({
  id: crypto.randomUUID(),
  name,
  kind,
  volume: 0.8,
  pan: 0,
  mute: false,
  solo: false,
  clips: [
    {
      id: crypto.randomUUID(),
      start: 0,
      offset: 0,
      len: beats,
      sound: { name, category: 'Test', notes, kind, beats },
    },
  ],
})
const song = {
  title: 'Prov',
  version: 1,
  master: 0.8,
  bpm: 100,
  tracks: [
    track('Notbild', 2, [
      [0, 60, 8],
      [0, 64, 4],
      [8, 60, 4],
      [8, 64, 8],
      [12, 67, 4],
    ]),
    track('Pianorulle', 2, [
      [0.5, 60, 0.5],
      [1, 0, 1],
      [2, 127, 1],
    ]),
    track('Rytm', 0, [
      [3.85, 4, 1, 1.4],
      [4.05, 4, 1, 0.5],
      [8, 1, 1],
    ]),
    // At 480 PPQ, the last tick has less than the minimum duration (0.01 step) left.
    track('Sista pulsen', 2, [[(1919 * 4) / 480, 60, 0.25]], 8),
    // Five beats left over from 5/4. The last bar in 4/4 now has only four steps.
    track(
      'Kort sluttakt',
      2,
      [
        [3.85, 64, 1],
        [7.85, 67, 2],
      ],
      5,
    ),
  ],
  lesson: { id: 'okänd', done: [0, 1, 2] },
}
const data = Buffer.from(JSON.stringify({ song, index: [] }))
const prefix = Buffer.from('NAJ1....')
prefix.writeUInt32LE(data.length, 4)

const port = 4234
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => page.getByLabel(name, { exact: true })
  const clips = page.locator('.clip')
  const projectFile = async () => {
    await btn('Exportera').click()
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    return readFileSync(await file.path())
  }
  const decode = (archive) => JSON.parse(archive.subarray(8, 8 + archive.readUInt32LE(4))).song
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await page.context().setOffline(true)
  await page.reload()
  page.setDefaultTimeout(7500)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Prov.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([prefix, data]),
  })
  await clips.nth(3).waitFor()

  await btn('Noteditor').click()
  await page.locator('.abcjs-note').first().waitFor()
  assert.equal(await page.locator('.abcjs-tie').count(), 2)
  await field('Notposition').fill('4')
  await btn('D4').click()
  await btn('Spara noter').click()
  await clips.first().dblclick()
  const c4 = page.locator('[data-note="60"] .noteBlock')
  await c4.first().scrollIntoViewIfNeeded()
  const box = await c4.first().boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width, box.y + box.height / 2, { steps: 5 })
  await page.keyboard.press('Control+d')
  await c4.nth(2).waitFor()
  await page.mouse.up()
  await btn('Spara ändringar').click()
  await clips.nth(1).dblclick()
  await field('Oktav').selectOption('-3')
  assert.equal(await page.locator('[data-note="0"] .noteBlock').count(), 1)
  await field('Oktav').selectOption('4')
  assert.equal(await page.locator('[data-note="127"] .noteBlock').count(), 1)
  await field('Oktav').selectOption('0')
  await btn('C4, steg 1').press('Space')
  assert.equal(await page.locator('.noteBlock').count(), 2)
  const slider = field('Anslagsstyrka')
  const rect = await slider.boundingBox()
  await page.mouse.move(rect.x + rect.width * 0.6, rect.y + rect.height / 2)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width * 0.1, rect.y + rect.height / 2, { steps: 10 })
  await page.mouse.up()
  assert(Number(await slider.inputValue()) < 50)
  await btn('Ångra toner').click()
  await btn('Spara ändringar').click()

  await clips.nth(2).dblclick()
  const cell = page.locator('[data-pos="4"][data-row="4"]')
  await cell.click()
  assert.equal(await cell.getAttribute('aria-pressed'), 'false')
  await btn('Ångra toner').click()
  await btn('Kvantisera').click()
  await btn('Spara ändringar').click()
  await clips.nth(3).dblclick()
  await btn('Kopiera till nästa takt').click()
  await btn('Spara ändringar').click()
  await clips.nth(4).click()
  await btn('Noteditor').click()
  await field('Notposition').fill('4')
  await btn('Paus').click()
  await btn('Spara noter').click()
  await clips.nth(4).dblclick()
  await btn('Steginmatning').click()
  await btn('Spela C4').click()
  await btn('Spela D4').click()
  await btn('Kopiera till nästa takt').click()
  await btn('Steginmatning · 1').waitFor()
  await btn('Spela E4').click()
  await btn('Spara ändringar').click()
  await btn('Lärarverktyg').click()
  await field('Uppgiftens namn').fill('Min övning')
  await field('Mål och instruktioner').fill('Lyssna')
  await field('Deluppgift 1').fill('Öva')
  await btn('Återkoppling').click()
  await page.getByText('☐ Öva', { exact: true }).waitFor()
  await btn('Skapa uppgift').click()
  await btn('Spara uppgift').click()
  const archive = await projectFile()
  const saved = decode(archive)
  assert.deepEqual(saved.lesson.done, [])
  const [score, roll, drums, copied, partial] = saved.tracks.map((t) => t.clips[0].sound.notes)
  assert(partial.some(([x, n]) => x === 16 && n === 64))
  assert(!partial.some(([x]) => x === 3.85))
  assert(partial.some(([x, n, len]) => x === 7.85 && n === 67 && len === 2))
  assert.equal(copied.length, 2)
  assert.equal(copied[1][2], 0.01)
  assert.equal(score.find(([x, n]) => x === 0 && n === 60)[2], 4)
  assert(score.some(([x, n, len]) => x === 4 && n === 60 && len === 4))
  assert(roll.some(([x, n, , v]) => x === 0 && n === 60 && v === 1))
  assert(roll.some(([x, n]) => x === 0.5 && n === 60))
  assert.equal(drums.length, 2)
  assert(drums.some(([x, n, , v]) => x === 4 && n === 4 && v === 1.4))

  await btn('Arkiv').click()
  await btn('Importera MIDI-fil').click()
  const names = ['Körsång à', 'Ä'.repeat(49) + 'Aö', 'Ä'.repeat(110), 'Över gränsen']
  const onsets = [0, 1919, 15359, 15359]
  const midi = writeMidi({
    header: { format: 1, numTracks: names.length, ticksPerBeat: 480 },
    tracks: names.map((name, i) => [
      {
        deltaTime: 0,
        type: 'trackName',
        text: Buffer.from(name).toString('latin1'),
      },
      {
        deltaTime: onsets[i],
        type: 'noteOn',
        channel: 0,
        noteNumber: 60,
        velocity: 90,
      },
      {
        deltaTime: [480, 1, 1, 2][i],
        type: 'noteOff',
        channel: 0,
        noteNumber: 60,
        velocity: 0,
      },
      { deltaTime: 0, type: 'endOfTrack' },
    ]),
  })
  await page.locator('dialog input[type=file]').setInputFiles({
    name: 'test.mid',
    mimeType: 'audio/midi',
    buffer: Buffer.from(midi),
  })
  await btn('Öppna som ny låt').waitFor()
  for (const [i, name] of names.entries())
    assert((await page.locator('.midiTracks label').nth(i).innerText()).includes(name))
  await btn('Öppna som ny låt').click()
  await page.locator('.clip').first().filter({ hasText: names[0] }).waitFor()
  await clips.nth(1).click()
  await btn('Noteditor').click()
  await page.locator('.abcjs-note').first().waitFor()
  await field('Notposition').fill('15')
  assert.equal(await btn('C4').getAttribute('aria-pressed'), 'true')
  await btn('Stäng').click()
  const imported = decode(await projectFile())
  assert.deepEqual(
    imported.tracks.map((t) => t.clips.map((c) => [c.start, c.len])),
    [
      [[0, 4]],
      [[0, 4]],
      [[28, 4]],
      [
        [28, 4],
        [32, 4],
      ],
    ],
  )
  assert.equal(imported.tracks[2].clips[0].sound.notes[0][2], 0.01)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Sparat.najad',
    mimeType: 'application/x-najad',
    buffer: archive,
  })
  await btn('Öppna').click()
  await btn('Till studion').click()
  await clips.nth(4).filter({ hasText: 'Kort sluttakt' }).waitFor()
  assert.deepEqual(decode(await projectFile()).tracks, saved.tracks)
  assert.deepEqual(errors, [])
  console.log(
    'Bindebågar, paus, piano, kort sluttakt, ångra styrka, trumslag, uppgiftssteg och MIDI offline OK',
  )
} finally {
  await browser.close()
  await server.close()
}
