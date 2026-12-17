import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0115' : process.argv.includes('--local') ? 'checks/roll116' : 'dist'
const port = 4251
const track = (name, kind, notes, offset = 0, len = 8) => ({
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
      start: offset,
      offset,
      len,
      sound: { name, category: 'Test', notes, kind, beats: 8 },
    },
  ],
})
const song = {
  title: 'Toner',
  version: 1,
  master: 0.8,
  bpm: 120,
  tracks: [
    track(
      'Höger del',
      2,
      [
        [1, 60, 1],
        [24, 60, 1],
      ],
      4,
      4,
    ),
    track('Trummor', 0, [[15.99, 4, 1]]),
    track(
      'Nästan fullt',
      0,
      Array.from({ length: 511 }, () => [31, 4, 1]),
    ),
    track('Flytta', 2, [[3, 60, 2]]),
    track(
      'Över skarven',
      2,
      [
        [30, 60, 1],
        [2, 62, 1],
      ],
      15,
      3,
    ),
  ],
}
const data = Buffer.from(JSON.stringify({ song, index: [] }))
const prefix = Buffer.from('NAJ1....')
prefix.writeUInt32LE(data.length, 4)
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const clips = page.locator('.clip')
  const cell = (i) => page.locator('[data-row="1"][data-pos="' + i + '"]')
  const state = (i) => cell(i).getAttribute('aria-pressed')
  const length = page.getByLabel('Klippets längd', { exact: true })
  const save = () => btn('Spara ändringar').click()
  const load = (buffer) =>
    page.locator('input[accept=".najad"]').setInputFiles({
      name: 'Prov.najad',
      mimeType: 'application/x-najad',
      buffer,
    })
  async function beginDrag(el) {
    await el.scrollIntoViewIfNeeded()
    const b = await el.boundingBox()
    const move = (x) => page.mouse.move(b.x + b.width * (0.5 + x), b.y + b.height / 2)
    await move(0)
    await page.mouse.down()
    return move
  }
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    window.starts = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.starts.push([args[1] ?? 0, this.loopStart, this.loopEnd, this.buffer.duration])
      return start.apply(this, args)
    }
  })
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await page.context().setOffline(true)
  await page.reload()
  page.setDefaultTimeout(7500)
  await load(Buffer.concat([prefix, data]))
  await clips.nth(4).waitFor()
  const r = {}
  async function listen() {
    await page.evaluate(() => (window.starts = []))
    await btn('Lyssna').click()
    await page.waitForFunction(() => window.starts.length)
    await page.locator('.editor').getByText('Stoppa', { exact: true }).click()
    return page.evaluate(() => window.starts[0])
  }
  await clips.first().dblclick()
  r.startBar = await btn('Takt 2').getAttribute('aria-pressed')
  r.preview = await listen()
  await btn('Inräkning').click()
  await btn('Spela in instrument').click()
  await page
    .locator('.edTransport span')
    .filter({ hasText: /Takt \d+ · / })
    .first()
    .waitFor()
  await page.keyboard.press('g', { delay: 100 })
  await btn('Avsluta tagning').waitFor({ state: 'hidden' })
  await save()
  await clips.nth(1).dblclick()
  const paint = await beginDrag(cell(1))
  await page.keyboard.press('Control+z')
  await paint(3)
  await page.mouse.up()
  r.cancelled = await state(4)
  await page.keyboard.press('Control+y')
  r.redo = [await state(1), await state(4)]
  await length.selectOption('4')
  r.shortened = await length.inputValue()
  if (!old) {
    await btn('Ångra toner').click()
    assert.equal(await length.inputValue(), '8')
    await btn('Gör om toner').click()
    assert.equal(await length.inputValue(), '4')
  }
  await save()
  await clips.nth(2).dblclick()
  const full = await beginDrag(cell(1))
  await full(3)
  await page.mouse.up()
  r.full = [await state(1), await state(4), await page.locator('.edBottom [role=status]').innerText()]
  await btn('Steginmatning').click()
  await page.keyboard.press('s')
  r.step = await btn('Steginmatning · 1').isVisible()
  await btn('Ångra toner').click()
  r.undone = await state(1)
  await btn('Inräkning').click()
  await btn('Spela in instrument').click()
  await page
    .locator('.edTransport span')
    .filter({ hasText: /Takt 1 · / })
    .first()
    .waitFor()
  await page.keyboard.press('s')
  await page.keyboard.press('d')
  await btn('Avsluta tagning').click()
  r.overflow = await page.locator('.edBottom [role=status]').innerText()
  await btn('Ångra toner').click()
  await save()
  await clips.nth(3).dblclick()
  const drag = await beginDrag(page.locator('.noteBlock'))
  await drag(1)
  await drag(0)
  await page.mouse.up()
  r.returned = await page.locator('.noteBlock').getAttribute('aria-label')
  await save()
  await clips.nth(4).dblclick()
  r.wrapped = await listen()
  await save()
  await btn('Exportera').click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const archive = readFileSync(await file.path())
  const saved = JSON.parse(archive.subarray(8, 8 + archive.readUInt32LE(4))).song
  const [right, drums, fullClip] = saved.tracks.map((t) => t.clips[0])
  r.notes = right.sound.notes
  r.last = drums.sound.notes[0]
  console.log(r)
  assert.deepEqual(errors, [])
  if (!old) {
    assert.equal(r.startBar, 'true')
    assert.deepEqual(r.preview, [2, 2, 4, 4])
    assert.equal(r.wrapped[3], 1.5)
    assert.deepEqual(r.notes.slice(0, 2), song.tracks[0].clips[0].sound.notes)
    assert.equal(r.notes.length, 3)
    assert(r.notes[2][0] >= 16 && r.notes[2][0] < 32 && r.notes[2][1] === 55)
    assert.equal(r.cancelled, 'false')
    assert.deepEqual(r.redo, ['true', 'false'])
    assert.equal(r.shortened, '4')
    assert.deepEqual(r.last, [15.99, 4, 1])
    assert.deepEqual(r.full.slice(0, 2), ['true', 'false'])
    assert.match(r.full[2], /512/)
    assert(r.step)
    assert.equal(r.undone, 'false')
    assert.match(r.overflow, /512/)
    assert.equal(fullClip.sound.notes.length, 511)
    assert.match(r.returned, /steg 4\.00/)
    await btn('Arkiv').click()
    await btn('Nytt projekt').click()
    await btn('Skapa nytt').click()
    await load(archive)
    await clips.first().dblclick()
    assert.equal(await page.locator('[data-note="55"] .noteBlock').count(), 1)
    await btn('Rensa').click()
    await btn('Steginmatning').click()
    await page.keyboard.press('g')
    assert.match(await page.locator('.noteBlock').getAttribute('aria-label'), /steg 17\.00/)
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
  await server.close()
}
