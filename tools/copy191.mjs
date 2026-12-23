import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0190' : 'dist' },
  preview: { host: '127.0.0.1', port: 47196, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(7500)
  const notes = [
    [0, 60, 8],
    [16, 64, 8],
    [32, 67, 8],
    [48, 71, 8],
  ]
  const part = (id, len, offset = 0, list = notes) => ({
    id,
    start: 0,
    len,
    offset,
    sound: { name: id, kind: 2, category: 'Piano', beats: 16, notes: list },
  })
  const tracks = [
    part('left', 4),
    part('partial', 7),
    part('pair', 8, 4),
    part('right', 8, 8),
    part('full', 16),
    part('intoHidden', 8, 0, [
      [14, 60, 6],
      [16, 64, 8],
      [32, 67, 8],
    ]),
    part('fromHidden', 8, 0, [
      [0, 60, 8],
      [30, 64, 6],
      [32, 67, 8],
    ]),
    part('loop', 8, 12),
    part('pickup', 9, 0.5),
  ].map((c) => ({
    id: 't' + c.id,
    kind: 2,
    name: c.id,
    volume: 0.8,
    mute: false,
    solo: false,
    pan: 0,
    clips: [c],
  }))
  const song = { version: 1, title: 'Taktkopior', master: 0.8, bpm: 120, tracks }
  const body = Buffer.from(JSON.stringify({ song, index: [] }))
  const header = Buffer.from('NAJ1....')
  header.writeUInt32LE(body.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Takter.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([header, body]),
  })
  await page.locator('.title').getByText(song.title, { exact: true }).waitFor()
  await click('Enkelt läge')
  const save = async () => {
    await click('Exportera')
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const bytes = await readFile(await file.path())
    return JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
  }
  const copy = btn('Kopiera till nästa takt')
  const open = async (id) => page.locator('[data-clip="' + id + '"]').press('F2')
  for (const id of ['left', 'partial', 'intoHidden', 'fromHidden', 'pickup']) {
    await open(id)
    assert.equal(await copy.isEnabled(), old, id)
    if (old) {
      await copy.press('Enter')
      await click('Spara ändringar')
    } else await page.keyboard.press('Escape')
  }
  const result = await save()
  for (const i of [0, 1, 5, 6, 8]) {
    const before = tracks[i].clips[0],
      after = result.tracks[i].clips[0]
    if (old) assert.notDeepEqual(after.sound.notes, before.sound.notes)
    else assert.deepEqual(after, before)
    console.log(before.id, after.sound.notes)
  }
  await open('loop')
  await click('Takt 1')
  assert.equal(await copy.isEnabled(), old)
  await page.keyboard.press('Escape')
  for (const id of ['pair', 'right', 'full']) {
    await open(id)
    await copy.tap()
    await click('Spara ändringar')
  }
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.reload()
  await ready()
  const changed = await save()
  for (const i of [2, 3, 4]) {
    const c = changed.tracks[i].clips[0]
    const start = c.offset * 4
    assert.equal(c.sound.notes.find((n) => n[0] === start + 16)[1], notes[start / 16][1])
    assert.deepEqual(
      c.sound.notes.filter((n) => n[0] !== start + 16),
      notes.filter((n) => n[0] !== start + 16),
    )
  }
  assert.deepEqual(errors, [])
  console.log(
    old ? '0.19.0 tillåter ändring av dolda toner' : 'Delat notklipp skyddar dolda toner',
    '· hela takter går att kopiera offline',
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
