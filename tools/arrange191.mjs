import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0190' : (process.env.NAJAD_WEB ?? 'dist')
const song = {
  version: 1,
  title: 'Kurvor och ackord',
  bpm: 120,
  master: 0.8,
  sections: [
    { id: 'a', bars: 2, name: 'Vers', color: 1, lyrics: 'Min text', chords: 'Mitt ackord' },
    { id: 'b', bars: 1, name: 'Stick', color: 2, lyrics: 'Sticktext', chords: 'Am' },
  ],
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
        [
          [60, 64, 67],
          [55, 59, 62],
        ],
        [
          [57, 60, 64],
          [53, 57, 60],
        ],
      ].map((bars, i) => ({
        id: 'part' + i,
        start: i * 8,
        offset: 0,
        len: 8,
        sound: {
          kind: 2,
          category: 'Ackord',
          name: i ? 'Am · F' : 'C · G',
          beats: 8,
          notes: bars.flatMap((triad, k) => triad.map((pitch) => [k * 16, pitch, 16])),
        },
      })),
      automation: {
        Volym: {
          points: [
            [0, 0.15],
            [8, 0.95],
            [9.99995, 0.1],
            [10, 0.75],
            [12, 0.45],
            [16, 0.3],
          ],
        },
      },
    },
  ],
}
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 47194, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, hasTouch: true })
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
  const open = async (data, confirm = false) => {
    const body = Buffer.from(JSON.stringify({ song: data, index: [] }))
    const header = Buffer.from('NAJ1....')
    header.writeUInt32LE(body.length, 4)
    await page.locator('input[accept=".najad"]').setInputFiles({
      name: 'Form.najad',
      mimeType: 'application/x-najad',
      buffer: Buffer.concat([header, body]),
    })
    if (confirm) await click('Öppna')
    await page.locator('.title').getByText(data.title, { exact: true }).waitFor()
    await saved()
  }
  const points = (p) => p.tracks[0].automation.Volym.points
  const drag = async (data, x) => {
    const i = points(data).findIndex(([time]) => time === x)
    assert(i >= 0)
    const point = btn('Volym punkt ' + (i + 1))
    await point.scrollIntoViewIfNeeded()
    const box = await point.boundingBox()
    const lane = await page.locator('.automationLane').boundingBox()
    const left = box.x + box.width / 2
    await page.mouse.move(left, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(left, lane.y + 48)
    await page.mouse.up()
    return project()
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(7500)
  await open(song)
  await click('Form – Låtstruktur')
  await btn('Duplicera del 1').tap()
  await field('Namn på del 2').fill('Refräng')
  await click('Klar')
  await click('Automatisering Piano')
  const copy = await project()
  const key = (k) => page.keyboard.press(k)
  const move = async (data, x, arrow) => {
    const i = points(data).findIndex(([time]) => time === x)
    await btn('Volym punkt ' + (i + 1)).press(arrow)
    const moved = await project()
    if (JSON.stringify(points(data)) !== JSON.stringify(points(moved))) await key('Control+z')
    return points(moved)[i]
  }
  assert.deepEqual(await move(copy, 8, 'ArrowLeft'), [old ? 8.0009 : 8, 0.15])
  assert.deepEqual(await move(copy, 7.9999, 'ArrowRight'), [old ? 7.999 : 7.9999, 0.94999])
  assert.deepEqual(await move(copy, 8, 'ArrowUp'), [8, 0.175])
  assert((await move(copy, 8, 'ArrowRight'))[0] > 8)
  const changed = await drag(copy, 8)
  const modified = (data, x) => points(data).map(([time, v]) => [time, time === x ? 0.5 : v])
  assert.deepEqual(
    points(changed),
    modified(copy, 8).filter(([x]) => !old || x !== 7.9999),
  )
  await key('Control+z')
  assert.deepEqual(points(await project()), points(copy))
  await key('Control+y')
  assert.deepEqual(points(await project()), points(changed))
  await click('Form – Låtstruktur')
  await click('Flytta ned del 2')
  await click('Klar')
  const arranged = await project()
  const right = await drag(arranged, 19.9999)
  assert.deepEqual(
    points(right),
    modified(arranged, old ? 20 : 19.9999).filter(([x]) => !old || x !== 19.9999),
  )
  await key('Control+z')
  const adjacent = await drag(arranged, 10)
  assert.deepEqual(
    points(adjacent),
    modified(arranged, 10).filter(([x]) => !old || Math.abs(x - 9.99995) > 1e-8),
  )
  await key('Control+z')
  assert.deepEqual((await project()).tracks, arranged.tracks)
  console.log(
    old
      ? '0.19.0 · förlorade gränspunkter och omvända piltangenter bekräftade'
      : 'Kurvskarvar, grannpunkter och piltangenter OK',
  )
  const { clips } = arranged.tracks[0]
  assert.deepEqual(
    clips.map((c) => [c.start, c.offset, c.len]),
    [
      [0, 0, 8],
      [8, 0, 4],
      [12, 0, 8],
      [20, 4, 4],
    ],
  )
  assert.deepEqual(clips[0], song.tracks[0].clips[0])
  assert.deepEqual(clips[2].sound, clips[0].sound)
  assert.notEqual(clips[2].id, clips[0].id)
  assert.deepEqual(arranged.sections.slice(0, 2), song.sections)
  assert.deepEqual(arranged.sections[2], copy.sections[1])
  await click('Textstudio')
  await field('Text för låtdel').selectOption({ index: 3 })
  await click('Hämta ackord')
  await page.getByText('C | G', { exact: true }).waitFor()
  await click('Avbryt hämtning')
  assert.equal(await field('Ackord för texten').inputValue(), 'Mitt ackord')
  await click('Hämta ackord')
  await click('Ersätt befintliga ackord')
  await field('Låttext').fill('Min refräng')
  await click('Stäng textstudio')
  const lyrics = await project()
  assert.deepEqual(lyrics.sections.slice(0, 2), song.sections)
  assert.deepEqual(lyrics.sections[2], { ...copy.sections[1], chords: 'C | G', lyrics: 'Min refräng' })
  assert.deepEqual(lyrics.tracks, arranged.tracks)
  for (const accept of [false, true]) {
    await page.locator('[data-clip="' + clips[2].id + '"]').click()
    await click('Ackordverktyg')
    await click('Variationer')
    await page.getByRole('combobox', { name: 'Stämma', exact: true }).selectOption('Komp')
    await field('Ersätt bara markerat klipp').check()
    await click('Prova igen')
    if (accept) await click('Ersätt markerat klipp')
    else {
      await key('Escape')
      assert.deepEqual(await project(), lyrics)
    }
  }
  const varied = await project()
  const variation = varied.tracks[0].clips[2]
  assert.equal(variation.start, 12)
  assert.equal(variation.len, 8)
  assert.notDeepEqual(variation.sound.notes, clips[2].sound.notes)
  const expected = structuredClone(lyrics)
  expected.tracks[0].clips[2] = variation
  assert.deepEqual(varied, expected)
  await key('Control+z')
  assert.deepEqual(await project(), lyrics)
  await key('Control+y')
  assert.deepEqual(await project(), varied)
  await open({ ...song, title: 'Annat projekt' }, true)
  assert.deepEqual((await project()).tracks, song.tracks)
  await open(varied, true)
  await page.reload()
  await ready()
  assert.deepEqual(await project(), varied)
  console.log('Flytt, text, avbrott, variation, ångra/gör om, filbyte och omladdning offline OK')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
