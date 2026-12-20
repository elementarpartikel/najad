import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0115' : 'dist' },
  preview: { port: 4254, host: '127.0.0.1', strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const key = (k) => page.keyboard.press(k)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:4254/')
  await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  await page.context().setOffline(true)
  await page.reload()
  page.setDefaultTimeout(7500)
  const notes = Array.from({ length: 15 }, (_, i) => [1 + (i % 3), 48 + Math.floor(i / 3), 1])
  const clip = {
    id: 'c',
    start: 0,
    offset: 0,
    len: 256,
    sound: { name: 'Kort', category: 'Test', kind: 2, beats: 1, notes },
  }
  const track = {
    id: 't',
    name: 'Piano',
    kind: 2,
    volume: 0.8,
    pan: 0,
    mute: false,
    solo: false,
    clips: [clip],
  }
  const song = { title: 'Prov', version: 1, master: 0.8, bpm: 100, tracks: [track] }
  const data = Buffer.from(JSON.stringify({ song, index: [] }))
  const prefix = Buffer.from('NAJ1....')
  prefix.writeUInt32LE(data.length, 4)
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({
      name: 'Prov.najad',
      mimeType: 'application/x-najad',
      buffer: Buffer.concat([prefix, data]),
    })
  await page.locator('.clip').waitFor()
  await btn(old ? 'Noteditor' : 'Noter – Noteditor').click()
  const expand = btn('Visa hela spåret')
  assert(await expand.isEnabled())
  await btn('C4').click()
  assert.equal(await expand.isDisabled(), !old)
  await btn('Spara noter').click()
  await btn('Automatisering Piano').click()
  const lane = page.locator('.automationLane')
  const points = lane.locator('button')
  await lane.focus()
  await key('Enter')
  await points.first().waitFor()
  await points.first().focus()
  await key('ArrowDown')
  await key('Control+z')
  const undo = await points
    .first()
    .getAttribute('title')
    .catch(() => null)
  console.log('Helvisning och Ctrl+Z vid automationspunkt', !old, undo)
  if (old) {
    assert.match(undo, /98 %/)
  } else {
    assert.match(undo, /100 %/)
    await key('Control+y')
    assert.match(await points.first().getAttribute('title'), /98 %/)
    await key('Space')
    await btn('Pausa').waitFor()
    await btn('Stoppa').click()
    const b = await points.first().boundingBox()
    await page.mouse.move(b.x + 5, b.y + 5)
    await page.mouse.down()
    await page.mouse.move(b.x + 70, b.y + 45, { steps: 5 })
    await key('Control+z')
    await key('Control+y')
    await page.mouse.up()
    assert.equal(await points.first().getAttribute('title'), 'Slag 0.00 · 98 %')
    await points.first().focus()
    await key('Delete')
    assert.equal(await points.count(), 0)
    assert.equal(await page.locator('.clip').count(), 1)
    await btn('Exportera').click()
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const buffer = readFileSync(await file.path())
    const saved = JSON.parse(buffer.subarray(8, 8 + buffer.readUInt32LE(4))).song
    assert.equal(saved.tracks[0].clips[0].sound.notes.length, 16)
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
  await server.close()
}
