import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0161' : process.argv.includes('--local') ? 'checks/spel162/dist' : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4471, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 }, hasTouch: true })
  const err = []
  page.on('pageerror', (e) => err.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => page.getByLabel(name, { exact: true })
  const click = (name) => btn(name).click()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(6000)
  const track = (name, kind, notes, offset) => ({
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
        offset,
        len: 4 - offset,
        sound: { name, category: 'Test', notes, kind, beats: 4 },
      },
    ],
  })
  const song = {
    title: 'Prov',
    version: 1,
    master: 0.8,
    bpm: 100,
    tonality: 'D dur',
    tracks: [
      track(
        'Slag',
        0,
        [
          [1.3, 2, 1, 1],
          [2.8, 4, 1, 0.8],
        ],
        0.65,
      ),
      track('Melodi', 2, [[1, 60, 1]], 0),
      track('Befintlig', 2, [[1, 127, 1]], 0),
    ],
  }
  const data = Buffer.from(JSON.stringify({ song, index: [] }))
  const prefix = Buffer.from('NAJ1....')
  prefix.writeUInt32LE(data.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Prov.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([prefix, data]),
  })
  const clips = page.locator('.clip')
  await clips.nth(1).waitFor()
  await clips.first().dblclick()
  await field('Kvantisering').selectOption('2')
  await click('Kvantisera')
  await click('Spara ändringar')
  await click('Exportera')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const file = await readFile(await download.path())
  const saved = JSON.parse(file.subarray(8, 8 + file.readUInt32LE(4))).song
  const hits = saved.tracks[0].clips[0].sound.notes
  console.log(outDir, hits)
  assert.deepEqual(
    hits.map((n) => n[0]),
    old ? [2, 2] : [1.3, 4],
  )
  await clips.first().dblclick()
  await click('Steginmatning')
  const pad = page.locator('.padBoard button').first()
  await pad.click({ button: 'right' })
  const cursor = async () => await page.getByText(/Steginmatning ·/).textContent()
  const right = await cursor()
  console.log({ right })
  assert.equal(right, 'Steginmatning · ' + (old ? 5 : 4))
  if (old) page.once('dialog', (d) => d.accept())
  await click('Stäng')
  await clips.first().dblclick()
  await click('Steginmatning')
  const { x, y, width, height } = await pad.boundingBox()
  const touchPoints = [1, 2].map((id) => ({ id, x: x + width / 2 + id * 3, y: y + height / 2 }))
  const cdp = await page.context().newCDPSession(page)
  for (let n = 1; n <= 2; n++)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoints.slice(0, n) })
  const two = await cursor()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  console.log({ two })
  assert.equal(two, 'Steginmatning · ' + (old ? 5 : 6))
  page.once('dialog', (d) => d.accept())
  await click('Stäng')
  await clips.nth(2).dblclick()
  await field('Oktav').selectOption('4')
  const row = page.locator('[data-note="127"]')
  assert.equal(await row.locator('.noteBlock').count(), 1)
  assert.equal(await row.locator('.cell').first().isDisabled(), !old)
  await click('Stäng')
  await clips.nth(1).dblclick()
  await field('Oktav').selectOption('4')
  const edge = await page.locator('[data-note="127"]').count()
  assert.equal(edge, old ? 1 : 0)
  assert.equal(await page.locator('[data-note="125"]').count(), 1)
  await field('Klang').dispatchEvent('pointerdown', { button: 2, buttons: 2 })
  await field('Klang').focus()
  await field('Klang').press('ArrowLeft')
  await field('Klang').press('ArrowLeft')
  const after = Number(await field('Klang').inputValue())
  await click('Ångra toner')
  const before = Number(await field('Klang').inputValue())
  console.log({ edge, after, before })
  assert.equal(before - after, old ? 2 : 1)
  // Trigger the fault *after* keyup, then repeat with the same instrument.
  await page.evaluate(() => {
    Object.defineProperty(AudioContext.prototype, 'state', { get: () => 'suspended' })
    const pending = []
    AudioContext.prototype.resume = () => new Promise((resolve, reject) => pending.push(reject))
    window.failDevice = async () => {
      if (!pending.length) throw Error('Missing device request')
      for (const fail of pending.splice(0)) fail(Error('device'))
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }
  })
  const fault = page.getByText(/Ljudet kunde inte spelas/)
  await page.keyboard.press('a')
  await field('Instrument').selectOption({ index: 1 })
  await page.evaluate(() => window.failDevice())
  assert.equal(await fault.count(), 0)
  await field('Klang').focus()
  await page.keyboard.press('a')
  await page.evaluate(() => window.failDevice())
  if (!old) await fault.first().waitFor()
  assert.equal(await fault.count(), old ? 0 : 1)
  assert.deepEqual(err, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
