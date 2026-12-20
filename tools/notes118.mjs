import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0117' : process.argv.includes('--local') ? 'checks/notes118' : 'dist'
const port = 4273
const track = (name, offset, len, beats = 8) => ({
  id: crypto.randomUUID(),
  name,
  kind: 2,
  volume: 0.8,
  pan: 0,
  mute: false,
  solo: false,
  clips: [
    {
      id: crypto.randomUUID(),
      start: 0,
      offset: offset / 4,
      len: len / 4,
      sound: { name, category: 'Test', notes: [[3, 60, 2]], kind: 2, beats },
    },
  ],
})
const song = {
  title: 'Steg',
  version: 1,
  master: 0.8,
  bpm: 120,
  tracks: [
    track('Del', 16 / 3, 6),
    track('Över skarven', 21.5, 6, 5.5),
    track('Mellan slag', 5.25, 2),
    track('Flytta', 0, 32),
  ],
}
const header = Buffer.from(JSON.stringify({ song, index: [] }))
const prefix = Buffer.from('NAJ1....')
prefix.writeUInt32LE(header.length, 4)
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
  const save = () => btn('Spara ändringar').click()
  const load = (buffer) =>
    page.locator('input[accept=".najad"]').setInputFiles({
      name: 'Steg.najad',
      mimeType: 'application/x-najad',
      buffer,
    })
  // Hold the editor's audio clock at known onsets, including the last
  // fraction of a step. Keep the event clock in sync for those exact
  // onsets. record119 separately exercises real and queued input.
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    Object.defineProperty(AudioContext.prototype, 'outputLatency', { value: 0 })
    const read = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get
    Object.defineProperty(AudioContext.prototype, 'currentTime', {
      get() {
        return window.clock ? window.clock.origin + window.clock.step / 8 : read.call(this)
      },
    })
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        const ac = this.context
        window.clock = {
          origin: args[0] + ac.baseLatency + ac.outputLatency,
          step: 0.05,
        }
      }
      return start.apply(this, args)
    }
  })
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await page.context().setOffline(true)
  await page.reload()
  page.setDefaultTimeout(7500)
  await load(Buffer.concat([prefix, header]))
  await clips.nth(3).waitFor()
  const pressAtClock = (key) =>
    page.evaluate((key) => {
      const now = performance.now()
      performance.now = () => now
      try {
        for (const type of ['keydown', 'keyup']) {
          const event = new KeyboardEvent(type, { key })
          Object.defineProperty(event, 'timeStamp', { value: now })
          window.dispatchEvent(event)
        }
      } finally {
        delete performance.now
      }
    }, key)
  const record = async (grid, last) => {
    await page.getByLabel('Kvantisering', { exact: true }).selectOption(grid)
    await btn('Auto-kvantisera').click()
    await btn('Inräkning').click()
    await btn('Spela in instrument').click()
    await page
      .locator('.edTransport span')
      .filter({ hasText: /Takt \d+ · / })
      .first()
      .waitFor()
    await pressAtClock('g')
    if (last) {
      await page.evaluate((step) => (window.clock.step = step), last)
      await pressAtClock('h')
    }
    // Audio is frozen only 6.25 ms into the shortest take. A real queue
    // delay on Stop would move it back into the count-in and erase the note.
    // Use the same event clock as the keys. record119 covers queued input.
    await btn('Avsluta tagning').evaluate((button) => {
      const event = new MouseEvent('click', { bubbles: true })
      const now = performance.now()
      Object.defineProperty(event, 'timeStamp', { value: now })
      performance.now = () => now
      try {
        button.dispatchEvent(event)
      } finally {
        delete performance.now
      }
    })
    if (!last && !old)
      await page
        .getByText(/^Tagningen innehåller 1 ton\./)
        .first()
        .waitFor()
    await page.evaluate(() => (window.clock = null))
    await save()
  }
  await clips.first().dblclick()
  await btn('Steginmatning').click()
  const label = await page.getByRole('button', { name: /Steginmatning/ }).innerText()
  const now = page.locator('[data-row="60"].now')
  if (!old) {
    assert.equal(label, 'Steginmatning · 7')
    assert.equal(await now.getAttribute('data-pos'), '6')
    for (const key of ['a', 's', 'd']) await page.keyboard.press(key)
    assert.equal(await now.getAttribute('data-pos'), '6')
    await btn('Takt 2').click()
    await btn('Takt 1').click()
    assert.equal(await now.getAttribute('data-pos'), '6')
  }
  await record('1', 5.95)
  await clips.nth(1).dblclick()
  await record('4', 5.95)
  await clips.nth(2).dblclick()
  await record('4')
  await clips.nth(3).dblclick()
  const note = page.locator('.noteBlock')
  await note.scrollIntoViewIfNeeded()
  const box = await note.boundingBox()
  const move = (dx) => page.mouse.move(box.x + box.width * (0.5 + dx), box.y + box.height / 2)
  const left = () => note.evaluate((n) => n.style.left)
  const before = await left()
  await note.evaluate((n) =>
    n.addEventListener('gotpointercapture', (e) => (window.pointer = e.pointerId), { once: true }),
  )
  await move(0)
  await page.mouse.down()
  await move(1)
  await page.waitForFunction((left) => document.querySelector('.noteBlock').style.left !== left, before)
  await note.evaluate((n) => n.releasePointerCapture(window.pointer))
  await move(2)
  if (!old)
    await page.waitForFunction((left) => document.querySelector('.noteBlock').style.left === left, before)
  const after = await left()
  await page.mouse.up()
  if (!old) {
    assert.equal(after, before)
    await move(0)
    await page.mouse.down()
    await move(1)
    await page.mouse.up()
    assert.match(await note.getAttribute('aria-label'), /steg 6\.00/)
  }
  await save()
  await btn(old ? 'Noteditor' : 'Noter – Noteditor').click()
  await page.getByLabel('Notklipp', { exact: true }).selectOption('')
  assert.equal(await page.getByLabel('Antal takter').inputValue(), '4')
  await page.getByLabel('Notinstrument').selectOption('Pulsbas')
  await btn('C4').click()
  await btn('Lägg till melodi').click()
  await btn('Exportera').click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const archive = readFileSync(await file.path())
  const saved = JSON.parse(archive.subarray(8, 8 + archive.readUInt32LE(4))).song
  const [slice, wrap, gap, moved, melody] = saved.tracks.map((t) => t.clips[0].sound)
  console.log({
    label,
    before,
    after,
    slice: slice.notes,
    wrap: wrap.notes,
    gap: gap.notes,
    category: melody.category,
  })
  assert.deepEqual(errors, [])
  if (!old) {
    assert.deepEqual(
      slice.notes.map(([x]) => x),
      [3, 6, 8, 10, 6, 11],
    )
    assert(Math.abs(slice.notes.at(-1)[2] - 1 / 3) < 1e-6)
    assert.deepEqual(
      wrap.notes.map(([x]) => x),
      [3, 0, 4],
    )
    assert(Math.abs(gap.notes.at(-1)[0] - 5.3) < 1e-6)
    assert.equal(moved.notes[0][0], 5)
    assert.deepEqual([melody.kind, melody.category, melody.pack, melody.beats], [1, 'Bas', 'AT101V', 16])
    await btn('Arkiv').click()
    await btn('Nytt projekt').click()
    await btn('Skapa nytt').click()
    await clips.first().waitFor({ state: 'detached' })
    await load(archive)
    await clips.nth(4).waitFor()
    await clips.first().dblclick()
    assert.equal(await page.locator('[data-note="55"] .noteBlock').count(), 1)
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
  await server.close()
}
