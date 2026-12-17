import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0117' : process.argv.includes('--local') ? 'checks/memory118' : 'dist'
const count = 32

// Two seconds of mono PCM per file. Each sound has two clips sharing one asset.
function fixture() {
  const index = [],
    files = [],
    tracks = []
  for (let i = 0; i <= count; i++) {
    const file = 'user-' + randomUUID()
    const sound = { name: 'Prov', kind: 6, category: 'Test', file: i ? file : 'Boom Bap 90 BPM', seconds: 2 }
    const clip = { id: 'c' + i, start: 0, offset: 0, len: 3, sound }
    const track = {
      id: 't' + i,
      name: 'Spår ' + i,
      kind: 6,
      volume: 0.8,
      pan: 0,
      mute: false,
      solo: false,
      clips: [clip],
    }
    tracks.push(track)
    if (!i) continue
    track.clips.push({ ...clip, id: 'copy' + i, start: 233.125 })
    const wav = Buffer.alloc(44 + 44100 * 4)
    wav.write('RIFF')
    wav.writeUInt32LE(wav.length - 8, 4)
    wav.write('WAVEfmt ', 8)
    wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20)
    wav.writeUInt16LE(1, 22)
    wav.writeUInt32LE(44100, 24)
    wav.writeUInt32LE(88200, 28)
    wav.writeUInt16LE(2, 32)
    wav.writeUInt16LE(16, 34)
    wav.write('data', 36)
    wav.writeUInt32LE(wav.length - 44, 40)
    for (let n = 0; n < 88200; n++) wav.writeInt16LE(12000 * Math.sin((n * i) / 128), 44 + 2 * n)
    index.push([file, wav.length, 'audio/wav'])
    files.push(wav)
  }
  const song = { title: 'Ljudprov', version: 1, master: 0.8, bpm: 90, tracks }
  const header = Buffer.from(JSON.stringify({ song, index }))
  const prefix = Buffer.from('NAJ1....')
  prefix.writeUInt32LE(header.length, 4)
  return Buffer.concat([prefix, header, ...files])
}

const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4272, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const first = page.locator('[data-clip="c0"]')
  const path = () => first.locator('.shape path').getAttribute('d')
  await page.goto('http://127.0.0.1:4272/')
  await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  await page.context().setOffline(true)
  await page.reload()
  await page.evaluate(() => {
    const decode = BaseAudioContext.prototype.decodeAudioData
    const stats = (window.probe = { active: 0, peak: 0, calls: 0, bytes: 0, maxBytes: 0, descriptions: 0 })
    // Hold each request briefly so overlap is reproducible on fast machines.
    BaseAudioContext.prototype.decodeAudioData = async function (bytes, ...args) {
      const size = bytes.byteLength
      stats.calls++
      stats.active++
      stats.bytes += size
      stats.peak = Math.max(stats.peak, stats.active)
      stats.maxBytes = Math.max(stats.maxBytes, stats.bytes)
      try {
        await new Promise((resolve) => setTimeout(resolve, 50))
        return await decode.call(this, bytes, ...args)
      } finally {
        stats.active--
        stats.bytes -= size
      }
    }
    // Only the other tracks' accessibility descriptions format beat 234.125.
    const format = Number.prototype.toFixed
    Number.prototype.toFixed = function (n) {
      if (n === 2 && Number(this) === 234.125) stats.descriptions++
      return format.call(this, n)
    }
  })
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({ name: 'Ljudprov.najad', mimeType: 'application/x-najad', buffer: fixture() })
  await first.waitFor()
  await page.waitForFunction(
    (n) => document.querySelectorAll('.clip .shape path[d^="M"]').length === n,
    2 * count + 1,
  )
  const stats = await page.evaluate(() => window.probe)
  console.log(outDir, stats)
  assert.equal(stats.calls, count)
  assert.ok(stats.descriptions >= count)
  assert.ok(old ? stats.peak > 2 : stats.peak <= 2)

  const volume = page.getByLabel('Volym Spår 0', { exact: true })
  const reset = () => page.evaluate(() => (window.probe.descriptions = 0))
  await reset()
  await volume.press('ArrowLeft')
  const level = await volume.inputValue()
  assert.equal(+level, 79)
  const volumeUpdates = await page.evaluate(() => window.probe.descriptions)
  const box = await first.boundingBox()
  await page.mouse.move(box.x + 24, box.y + 24)
  await page.mouse.down()
  await page.waitForFunction(
    () => document.querySelector('[data-clip="c0"]').getAttribute('aria-pressed') === 'true',
  )
  await reset()
  await page.mouse.move(box.x + 84, box.y + 24, { steps: 5 })
  await page.waitForFunction(() => parseFloat(document.querySelector('[data-clip="c0"]').style.left) > 0)
  const dragUpdates = await page.evaluate(() => window.probe.descriptions)
  await page.mouse.up()
  assert.equal(await volume.inputValue(), level)
  console.log('Omritade klippbeskrivningar på övriga spår', { volumeUpdates, dragUpdates })
  assert.ok(old ? volumeUpdates > 0 && dragUpdates > 0 : volumeUpdates === 0 && dragUpdates === 0)

  const original = await path()
  await first.press('F2')
  await button('Baklänges').click()
  await page.getByLabel('Ljudnamn', { exact: true }).fill('Vänt klipp')
  await button('Använd på klipp').click()
  await page.locator('dialog[open]').waitFor({ state: 'hidden' })
  await page.waitForFunction((d) => {
    const current = document.querySelector('[data-clip="c0"] .shape path').getAttribute('d')
    return current && current !== d
  }, original)
  const edited = await path()
  await page.keyboard.press('Control+z')
  await first.getByText('Boom Bap', { exact: true }).waitFor()
  assert.equal((await path()) === original, !old)
  await page.keyboard.press('Control+y')
  await page.waitForFunction(
    (d) => document.querySelector('[data-clip="c0"] .shape path').getAttribute('d') === d,
    edited,
  )
  await page.getByText('Sparat lokalt', { exact: true }).waitFor({ state: 'attached' })
  await page.reload()
  await first.getByText('Vänt klipp', { exact: true }).waitFor()
  await page.waitForFunction(
    (n) => document.querySelectorAll('.clip .shape path[d^="M"]').length === n,
    2 * count + 1,
  )
  assert.equal(await path(), edited)
  assert.equal(await volume.inputValue(), level)
  assert.deepEqual(errors, [])
  console.log(old ? 'Tidigare vågformsfel reproducerat' : 'Ångra och gör om återställer rätt vågform')
} finally {
  await browser.close()
  await server.close()
}
