import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const local = process.argv.includes('--local')
const outDir = old ? 'checks/version-0120' : local ? 'checks/editor121-dist' : 'dist'
const port = 4296
function track(name, notes, offset = 0, length = 24, kind = 0) {
  return {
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
        offset: offset / 4,
        len: length / 4,
        sound: { name, category: 'Test', notes, kind, beats: 6 },
      },
    ],
  }
}
const song = {
  version: 1,
  title: 'Takter',
  bpm: 120,
  master: 0.8,
  meter: '6/8',
  tracks: [
    track('Slag', [[9, 1, 1]]),
    track('Val', [
      [0, 4, 1],
      [12, 3, 1],
    ]),
    track('Utsnitt', [[18, 4, 1]], 0, 12),
    track('Kort', [[6.2, 3, 1]], 6.1, 0.4),
    track('Piano', [[4, 64, 1]], 0, 24, 2),
  ],
}
for (const index of [0, 2]) song.tracks[index].clips[0].sound.drumPan = [0, 0.6, 0, 0.6, 0.6]
const header = Buffer.from(JSON.stringify({ song, index: [] }))
const prefix = Buffer.from('NAJ1....')
prefix.writeUInt32LE(header.length, 4)
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 690 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const clips = page.locator('.clip')
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const field = (name) => page.locator('.editor').getByLabel(name, { exact: true })
  const key = (name) => page.keyboard.press(name)
  const hits = (row) =>
    page
      .locator('[data-row="' + row + '"][aria-pressed=true]')
      .evaluateAll((list) => list.map((el) => Number(el.dataset.pos)))
  const save = () => click('Spara ändringar')
  await page.goto('http://127.0.0.1:' + port + '/')
  if (!local) {
    await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
    await page.context().setOffline(true)
    await page.reload()
  }
  page.setDefaultTimeout(7500)
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({
      name: 'Takter.najad',
      mimeType: 'application/x-najad',
      buffer: Buffer.concat([prefix, header]),
    })
  await clips.nth(4).waitFor()
  await clips.first().dblclick()
  await click('Steginmatning')
  await key('a')
  await key('a')
  assert.deepEqual(await hits(4), old ? [0, 2] : [0, 1])
  // Simulate two taps queued before the next render. Both must survive.
  await page.evaluate(() => {
    for (let i = 0; i < 2; i++)
      for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: 'd' }))
  })
  assert.deepEqual(await hits(2), old ? [4] : [2, 3])
  if (!old) {
    await field('Kvantisering').selectOption('2')
    await click('Takt 2')
    await key('a')
    await key('a')
    assert.deepEqual(await hits(4), [12, 14])
    await field('Kvantisering').selectOption('0.5')
    await click('Takt 1')
    await key('s')
    await key('s')
    assert.deepEqual(await hits(3), [0, 1])
  }
  await save()
  await clips.nth(1).dblclick()
  const kit = field('Instrument'),
    row = field('Ljud för Bastrumma')
  await row.selectOption({ index: 2 })
  const custom = await row.inputValue()
  await kit.selectOption({ label: 'Kit Tabla' })
  assert.equal(await row.inputValue(), old ? '' : custom)
  if (!old) {
    await kit.focus()
    await key('Control+z')
    assert.equal(await kit.inputValue(), '')
    assert.equal(await row.inputValue(), custom)
    await key('Control+z')
    assert.equal(await row.inputValue(), '')
    await key('Control+y')
    await key('Control+y')
    assert.equal(await kit.inputValue(), 'Kit Tabla')
    assert.equal(await row.inputValue(), custom)
  }
  await click('Trummix')
  const pan = field('Panorering Bastrumma'),
    level = field('Volym Bastrumma')
  await pan.fill('-80')
  await level.fill('33')
  await click('Återställ mix')
  await key('Control+z')
  assert.equal(await pan.inputValue(), old ? '0' : '-80')
  assert.equal(await level.inputValue(), old ? '100' : '33')
  if (!old) {
    await pan.focus()
    await level.scrollIntoViewIfNeeded()
    const box = await level.boundingBox()
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height / 2, { steps: 10 })
    await page.mouse.up()
    assert(Number(await level.inputValue()) > 70)
    await key('Control+z')
    assert.equal(await level.inputValue(), '33')
  }
  await click('Takt 1')
  await key('Control+a')
  await key('Delete')
  assert.deepEqual(await hits(4), old ? [] : [0])
  if (old) await key('Control+z')
  await save()
  await clips.nth(2).dblclick()
  await field('Välj trummönster').selectOption({ label: 'Hiphop' })
  assert.deepEqual(await hits(3), old ? [4] : [6])
  if (!old) assert(await btn('Kopiera till nästa takt').isDisabled())
  await click('Takt 2')
  assert.deepEqual(await hits(4), old ? [12, 18, 20, 23] : [18])
  await save()
  await clips.nth(3).dblclick()
  assert.equal(await btn('Steginmatning').isDisabled(), !old)
  if (!old) assert(await field('Välj trummönster').isDisabled())
  await save()
  await clips.nth(4).dblclick()
  await click('Steginmatning')
  await key('a')
  await key('a')
  await save()
  await click('Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const buf = readFileSync(await file.path())
  const { song: out } = JSON.parse(buf.subarray(8, 8 + buf.readUInt32LE(4)))
  const sounds = out.tracks.map((t) => t.clips[0].sound)
  assert.deepEqual(sounds[4].notes.map((n) => n[0]).sort(), [0, 2, 4])
  if (!old) {
    assert.equal(sounds[1].drums[4], custom)
    assert.equal(sounds[1].drumLevels[4], 0.33)
    assert.deepEqual(sounds[1].notes, song.tracks[1].clips[0].sound.notes)
    assert.deepEqual(
      sounds[2].notes.filter(([x]) => x >= 12),
      [[18, 4, 1]],
    )
  }
  // Inspect the gain before the amplifier, not its nonlinear output.
  await page.evaluate(() => {
    const connect = AudioBufferSourceNode.prototype.connect
    window.inputs = []
    AudioBufferSourceNode.prototype.connect = function (node, ...args) {
      if (this.loop && this.context instanceof AudioContext) window.inputs.push(node.gain.value)
      return connect.call(this, node, ...args)
    }
  })
  await click('Gitarrstudio')
  for (const [i, label] of ['Slag', 'Utsnitt', 'Piano'].entries()) {
    await page.getByLabel('Gitarrspår').selectOption({ label })
    await click('Provspela klipp')
    await page.waitForFunction((i) => window.inputs.length > i, i)
    const gain = await page.evaluate((i) => window.inputs[i], i)
    assert(Math.abs(gain - (old || i === 2 ? 1 : Math.SQRT2)) < 1e-6, label + ' ' + gain)
    await click('Stoppa prov')
  }
  assert.deepEqual(errors, [])
  console.log(outDir, 'Steginmatning, trummix, egna slag, taktart, delade klipp och pianorulle OK')
} finally {
  await browser.close()
  await server.close()
}
