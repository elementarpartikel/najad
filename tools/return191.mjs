import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const click = (page, name) => button(page, name).click()
const saved = (page) => page.getByText('Sparat lokalt', { exact: true }).waitFor()
async function project(page) {
  await click(page, 'Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const bytes = await readFile(await file.path())
  return JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
}

export async function arrangeOffline(page) {
  const press = (name) => click(page, name)
  const sound = {
    kind: 2,
    category: 'Ackord',
    name: 'C · G · Am · F',
    beats: 20,
    notes: [
      [48, 52, 55],
      [55, 59, 62],
      [57, 60, 64],
      [53, 57, 60],
    ].flatMap((triad, i) => triad.map((n) => [i * 20, n, 19.8])),
  }
  const track = {
    id: 'piano',
    name: 'Komp',
    kind: 2,
    mute: false,
    solo: false,
    volume: 0.75,
    pan: 0,
    clips: [0, 20].map((start) => ({ id: 'c' + start, sound, start, offset: 0, len: 20 })),
    automation: {
      Volym: {
        points: [
          [0, 0.2],
          [10, 0.9],
          [20, 0.2],
          [30, 0.6],
          [40, 0.4],
        ],
      },
    },
  }
  const sections = ['Vers', 'Stick'].map((name, i) => ({
    name,
    id: 's' + i,
    bars: 4,
    color: i,
    lyrics: 'Rad ' + i,
    chords: 'Eget ' + i,
  }))
  const song = {
    title: 'Tillbaka i 5-4',
    version: 1,
    bpm: 120,
    master: 0.8,
    meter: '5/4',
    tonality: 'D dur',
    tracks: [track],
    sections,
  }
  const body = Buffer.from(JSON.stringify({ song, index: [] }))
  const header = Buffer.from('NAJ1....')
  header.writeUInt32LE(body.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Återkomst.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([header, body]),
  })
  await press('Öppna')
  await page.locator('.title').getByText(song.title, { exact: true }).waitFor()
  await saved(page)
  await press('Form – Låtstruktur')
  await press('Duplicera del 1')
  await page.getByLabel('Namn på del 2', { exact: true }).fill('Refräng')
  await press('Flytta ned del 2')
  await press('Klar')
  const moved = await project(page)
  assert.deepEqual(
    moved.sections.map((s) => s.name),
    ['Vers', 'Stick', 'Refräng'],
  )
  assert.deepEqual(
    moved.sections.map((s) => s.lyrics),
    ['Rad 0', 'Rad 1', 'Rad 0'],
  )
  assert.deepEqual(moved.tracks[0].clips.slice(0, 2), track.clips)
  const copy = moved.tracks[0].clips[2]
  assert.equal(copy.start, 40)
  assert.equal(moved.tracks[0].automation.Volym.points.find(([x]) => x === 50)[1], 0.9)
  async function change() {
    await page.locator('[data-clip="' + copy.id + '"]').click()
    await press('Ackordverktyg')
    await press('Variationer')
    await page.getByRole('combobox', { name: 'Stämma', exact: true }).selectOption('Komp')
    assert.deepEqual(await page.locator('.variationBars strong').allTextContents(), ['D', 'A', 'Bm', 'G'])
    await page.getByLabel('Ersätt bara markerat klipp').check()
    await press('Prova igen')
  }
  await change()
  await press('Med förslag')
  await page.keyboard.press('Escape')
  assert.deepEqual(await project(page), moved)
  await change()
  await press('Ersätt markerat klipp')
  const varied = await project(page)
  assert.notDeepEqual(varied.tracks[0].clips[2].sound.notes, copy.sound.notes)
  assert.deepEqual(varied.tracks[0].clips.slice(0, 2), track.clips)
  assert.deepEqual(varied.tracks[0].automation, moved.tracks[0].automation)
  assert.deepEqual(varied.sections, moved.sections)
  await press('Ångra (Ctrl+Z)')
  assert.deepEqual(await project(page), moved)
  await press('Gör om (Ctrl+Y)')
  await saved(page)
  assert.deepEqual(await project(page), varied)
  for (const name of ['Nattmusik', song.title]) {
    await press('Mina projekt')
    await press('Öppna ' + name)
    await page.locator('.title').getByText(name, { exact: true }).waitFor()
    await saved(page)
  }
  assert.deepEqual(await project(page), varied)
  return varied
}

export async function checkReturn(page, expected) {
  await page.locator('.title').getByText(expected.title, { exact: true }).waitFor()
  await page.locator('.offline.ok').waitFor()
  assert.deepEqual(await project(page), expected)
  console.log(
    '5/4 · flytt, avbrott, varierad kopia, Ångra, Gör om, projektbyte och andra omstarten utan nät OK',
  )
}
