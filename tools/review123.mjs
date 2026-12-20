import { openDevice } from './openDevice.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const port = 4314
const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0122' : 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const pilot = () => openDevice(page, old)
  await page.goto('http://127.0.0.1:' + port)
  await ready()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await pilot()
  // Simulate a resume that resolves without actually starting the device.
  const suspendDevice = () =>
    page.evaluate(() => {
      const resume = AudioContext.prototype.resume
      Object.defineProperty(AudioContext.prototype, 'state', { configurable: true, get: () => 'suspended' })
      AudioContext.prototype.resume = async () => {
        window.resumeCalled = true
      }
      window.restoreDevice = () => {
        delete AudioContext.prototype.state
        AudioContext.prototype.resume = resume
      }
    })
  await suspendDevice()
  const run = () => click('Kör kontroll med ljud')
  const heard = page.getByLabel('Jag hörde basen i hörlurarna')
  async function checkSound(success) {
    await run()
    await page.getByText(success ? /Ljud startat/ : /Kunde inte starta ljudet/).waitFor({ timeout: 90000 })
    assert.equal(await heard.isVisible(), success)
    const [download] = await Promise.all([page.waitForEvent('download'), click('Hämta provrapport')])
    const text = readFileSync(await download.path(), 'utf8')
    assert(text.includes('Ljudstart – ' + (success ? 'godkänt' : 'misslyckat')))
  }
  await checkSound(old)
  if (!old) {
    await page.evaluate(() => {
      AudioContext.prototype.resume = async () => {
        throw Error('Nekad')
      }
    })
    await checkSound(false)
    await page.evaluate(() => {
      AudioContext.prototype.resume = () => new Promise(() => {})
    })
    await checkSound(false)
  }
  await page.evaluate(() => {
    window.restoreDevice()
    const now = Date.now
    Date.now = () => now() - 3600000
  })
  await checkSound(true)
  await heard.check()
  await click('Förbered omstartsprov')
  await page.getByText(old ? 'Provmarkören finns kvar.' : 'Provmarkören är sparad.').waitFor()
  assert.equal(await button('Bekräfta omstart utan wifi').isVisible(), old)
  await page.keyboard.press('Escape')
  await pilot()
  await checkSound(true)
  await heard.check()
  assert.equal(await button('Bekräfta omstart utan wifi').isVisible(), old)
  console.log(outDir, 'Godkänd ljudstart med låst ljud och tillåten omstart i samma dokument', old)
  await page.reload()
  await ready()
  const track = (name, len) => ({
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
        offset: len < 4 ? 1.5 : 0,
        len,
        sound: { name, category: 'Test', notes: [[7, 64, 1]], kind: 2, beats: 4 },
      },
    ],
  })
  const song = {
    version: 1,
    title: 'Tätt',
    bpm: 120,
    master: 0.8,
    tracks: [track('Piano', 4), track('Kort', 0.5)],
  }
  const header = Buffer.from(JSON.stringify({ song, index: [] }))
  const prefix = Buffer.from('NAJ1....')
  prefix.writeUInt32LE(header.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Test.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([prefix, header]),
  })
  const clips = page.locator('.clip')
  // Opening the instrument now primes the output for the first key. Simulate
  // the missing device before the dialog has a chance to acquire it.
  if (!old) {
    await page.evaluate(() => {
      const Device = AudioContext
      window.restoreConstructor = () => {
        window.AudioContext = Device
      }
      window.AudioContext = class extends Device {
        constructor() {
          throw new DOMException('Ljudenhet saknas', 'NotSupportedError')
        }
      }
    })
  }
  await clips.first().dblclick()
  if (!old) {
    await page.keyboard.press('a')
    await page.getByText(/Ljudet kunde inte spelas/).waitFor()
    await click('Spela in instrument')
    await page.getByText(/Ljudet kunde inte spelas/).waitFor()
    await button('Spela in instrument').waitFor()
    await page.evaluate(() => window.restoreConstructor())
    // A device can stay suspended even when resume succeeds. The editor must
    // release recording protection and allow a new attempt on the same clip.
    await suspendDevice()
    await click('Spela in instrument')
    assert.equal(await page.evaluate(() => window.resumeCalled), true)
    await page.getByText(/Ljudet kunde inte spelas/).waitFor()
    await button('Spela in instrument').waitFor()
    await page.evaluate(() => window.restoreDevice())
  }
  await click('Steginmatning')
  await page.evaluate(() => {
    for (const key of ['a', 'w', 'a'])
      for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key }))
  })
  await click('Spara ändringar')
  await clips.nth(1).dblclick()
  assert.equal(await button('Steginmatning').isDisabled(), !old)
  if (!old) {
    await page.getByLabel('Notlängd', { exact: true }).selectOption('1')
    await click('Steginmatning')
    await page.keyboard.press('a')
    await button('Steginmatning · 8').waitFor()
    await page.keyboard.press('w')
    await button('Steginmatning · 7').waitFor()
  }
  await click('Spara ändringar')
  await click('Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const buf = readFileSync(await file.path())
  const saved = JSON.parse(buf.subarray(8, 8 + buf.readUInt32LE(4))).song
  const positions = saved.tracks[0].clips[0].sound.notes.map((n) => n[0]).sort()
  assert.deepEqual(positions, old ? [0, 0, 7] : [0, 2, 4, 7])
  assert.deepEqual(errors, [])
  console.log(outDir, 'Tre snabba tryck och befintlig ton', positions)
} finally {
  await browser.close()
  await server.close()
}
