import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// The right clip starts in the middle of the same four-bar pattern.
const sound = {
  kind: 2,
  category: 'Ackord',
  name: 'C · G · Am · F',
  beats: 16,
  notes: [
    [60, 64, 67],
    [55, 59, 62],
    [57, 60, 64],
    [53, 57, 60],
  ].flatMap((triad, i) => triad.map((pitch) => [i * 16, pitch, 16])),
}
const song = {
  version: 1,
  title: 'Två delar',
  bpm: 120,
  master: 0.8,
  notebook: { lyrics: 'Min text', chords: 'Egen följd', notes: 'Anteckning' },
  tracks: [
    {
      id: 'piano',
      name: 'Piano',
      kind: 2,
      volume: 0.7,
      mute: false,
      solo: false,
      pan: 0,
      clips: [
        { id: 'one', start: 0, offset: 0, len: 8, sound },
        { id: 'two', start: 8, offset: 8, len: 8, sound },
      ],
      automation: {
        Volym: {
          points: [
            [0, 0.1],
            [8, 0.3],
            [12, 0.7],
            [16, 0.9],
          ],
        },
      },
    },
  ],
}
const server = await preview({ preview: { host: '127.0.0.1', port: 4397, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const project = async () => {
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const bytes = await readFile(await download.path())
    return JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(7500)
  const body = Buffer.from(JSON.stringify({ song, index: [] }))
  const header = Buffer.from('NAJ1....')
  header.writeUInt32LE(body.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Form.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([header, body]),
  })
  await page.locator('.title').getByText(song.title, { exact: true }).waitFor()
  await saved()
  await page.locator('[data-clip="two"]').click()
  await click('Form – Låtstruktur')
  await page.getByText('Skapa låtdel från intervall').press('Enter')
  assert.equal(await field('Från takt').inputValue(), '3')
  assert.equal(await field('Till och med takt').inputValue(), '4')
  await btn('Skapa låtdel').tap()
  assert.equal(await field('Namn på del 2').inputValue(), 'Vers')
  await click('Klar')
  assert.deepEqual((await project()).tracks, song.tracks)
  await click('Textstudio')
  const part = field('Text för låtdel')
  const chords = field('Ackord för texten')
  await part.selectOption({ index: 2 })
  await field('Låttext').fill('Min vers')
  await chords.fill('Eget ackord')
  await btn('Hämta ackord').tap()
  await page.getByText('Am | F', { exact: true }).waitFor()
  await page.setViewportSize({ width: 512, height: 350 })
  await page.evaluate(() => document.documentElement.classList.add('largeRead', 'moreContrast'))
  assert(await page.locator('.notebook').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  assert.equal(await chords.inputValue(), 'Eget ackord')
  await click('Avbryt hämtning')
  await page.setViewportSize({ width: 1024, height: 650 })
  await page.evaluate(() => document.documentElement.classList.remove('largeRead', 'moreContrast'))
  assert.equal(await chords.inputValue(), 'Eget ackord')
  await click('Hämta ackord')
  await part.selectOption({ index: 1 })
  assert.equal(await btn('Ersätt befintliga ackord').count(), 0)
  await click('Hämta ackord')
  await page.getByText('C | G', { exact: true }).waitFor()
  await click('Infoga ackord')
  await part.selectOption({ index: 2 })
  await click('Hämta ackord')
  await btn('Ersätt befintliga ackord').press('Enter')
  assert.equal(await chords.inputValue(), 'Am | F')
  await click('Stäng textstudio')
  await page.keyboard.press('Control+z')
  assert.equal((await project()).sections[1].chords, 'Eget ackord')
  await page.keyboard.press('Control+y')
  assert.equal((await project()).sections[1].chords, 'Am | F')
  await click('Form – Låtstruktur')
  assert.match(await page.locator('.partList small').last().innerText(), /1 klipp.*1 kurva.*låttext.*ackord/)
  await click('Duplicera del 2')
  await field('Namn på del 3').fill('Refräng')
  await click('Klar')
  await click('Textstudio')
  await part.selectOption({ index: 3 })
  assert.equal(await chords.inputValue(), 'Am | F')
  await chords.fill('Bara i refrängen')
  await saved()
  await page.reload()
  await ready()
  const after = await project()
  assert.deepEqual(after.notebook, song.notebook)
  assert.deepEqual(
    after.sections.map((s) => [s.chords, s.lyrics]),
    [
      ['C | G', ''],
      ['Am | F', 'Min vers'],
      ['Bara i refrängen', 'Min vers'],
    ],
  )
  const t = after.tracks[0]
  assert.deepEqual(t.clips.slice(0, 2), song.tracks[0].clips)
  assert.deepEqual(t.clips[2], { ...song.tracks[0].clips[1], id: t.clips[2].id, start: 16 })
  assert.notEqual(t.clips[2].id, t.clips[1].id)
  assert.equal(t.automation.Volym.points.find(([x]) => x === 20)[1], 0.7)
  await click('Tonart')
  await page.locator('select[name=key]').selectOption({ label: 'D dur' })
  await click('Spara')
  await click('Textstudio')
  await part.selectOption({ index: 2 })
  await click('Hämta ackord')
  await page.getByText('Bm | G', { exact: true }).waitFor()
  assert.equal(await chords.inputValue(), 'Am | F')
  await click('Lägg till sist')
  assert.equal(await chords.inputValue(), 'Am | F | Bm | G')
  await part.selectOption({ index: 3 })
  assert.equal(await chords.inputValue(), 'Bara i refrängen')
  assert.deepEqual(errors, [])
  console.log(
    'Form och Textstudio offline · markerat klipp, Am | F, egen text, ångra och fristående kopia OK',
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
