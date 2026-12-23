import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { n5Presets } from '../src/n5.ts'

const server = await preview({ preview: { host: '127.0.0.1', port: 4362, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const patch = { ...n5Presets[0].patch, cutoff: 320, lfoDepth: 0.03 }
const notes = Array.from({ length: 16 }, (_, i) =>
  [0, 4, 8].map((n, j) => [
    i * 4,
    [48, 43, 45, 41][Math.floor(i / 4)] + (j === 2 ? 7 : j === 1 && i >= 8 && i < 12 ? 3 : n),
    3.7,
    0.68,
  ]),
).flat()
const song = {
  version: 4,
  title: 'Ljus över sundet',
  bpm: 140,
  master: 0.8,
  sections: ['Vers', 'Refräng'].map((name, i) => ({
    id: 's' + i,
    name,
    bars: 4,
    color: i,
    lyrics: '',
    chords: '',
  })),
  tracks: [
    {
      id: 'one',
      name: 'Svep',
      kind: 3,
      volume: 0.8,
      pan: 0,
      mute: false,
      solo: false,
      instrument: patch,
      clips: [
        {
          id: 'four',
          start: 0,
          len: 16,
          offset: 0,
          sound: { name: 'Fyra takter', category: 'Piano', kind: 2, beats: 16, notes },
        },
      ],
    },
  ],
}
const payload = Buffer.from(JSON.stringify({ song, index: [] }))
const header = Buffer.from('NAJ1....')
header.writeUInt32LE(payload.length, 4)
const upload = (p, buffer) =>
  p
    .locator('input[accept=".najad"]')
    .setInputFiles({ name: 'Svep.najad', mimeType: 'application/octet-stream', buffer })
const decode = (b) => JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4))).song
try {
  const p = await browser.newPage()
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    window.attacks = []
    const post = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (data, ...args) {
      if (data?.type === 'hits') window.attacks.push(...data.hits)
      return post.call(this, data, ...args)
    }
    const add = Worklet.prototype.addModule
    Worklet.prototype.addModule = function (url, ...args) {
      if (window.broken && String(url).includes('n5Worklet')) return Promise.reject(Error('saknad ljudmodul'))
      return add.call(this, url, ...args)
    }
  })
  const btn = (name) => p.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const ready = () => p.locator('.offline.ok').waitFor({ timeout: 90000 })
  const saved = () => p.getByText('Sparat lokalt', { exact: true }).waitFor()
  async function download(name = 'Najad-projekt') {
    await saved()
    await click('Exportera')
    const [file] = await Promise.all([p.waitForEvent('download'), p.getByText(name, { exact: true }).click()])
    return readFile(await file.path())
  }
  const wav = () => download('WAV · färdig mix')
  await p.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await p.context().setOffline(true)
  await p.reload()
  await ready()
  await upload(p, Buffer.concat([header, payload]))
  const clip = p.locator('[data-clip="four"]')
  await clip.waitFor()
  const plain = await wav()
  await clip.press('F2')
  await click('Inräkning')
  await click('Spela in filter')
  await click('Spela in instrument')
  await p.locator('.redTime').filter({ hasText: 'Takt 1' }).waitFor()
  const hz = p.getByRole('slider', { name: 'Filterfrekvens', exact: true })
  // One continuous gesture using the actual audio clock, not a series of separate notes.
  const box = await hz.boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await p.mouse.move(x, y)
  await p.mouse.down()
  for (let i = 1; i <= 128; i++) {
    if (!(await p.locator('.redTime').count())) break
    await p.mouse.move(x + 106 * Math.sin((Math.PI * i) / 128), y)
    await p.waitForTimeout(48)
  }
  await btn('Spela in instrument').waitFor()
  await p.mouse.up()
  assert.equal(await hz.inputValue(), '320')
  assert.equal(await p.evaluate(() => window.attacks.length), 48)
  await click('Spara ändringar')
  const file = await download(),
    final = decode(file),
    t = final.tracks[0]
  assert.equal(final.version, 5)
  assert.deepEqual(t.instrument, patch)
  assert.deepEqual(t.clips[0].sound.notes, notes)
  const points = t.automation.Filterfrekvens.points
  assert(points.length > 60 && points[0][0] < 1 && points.at(-1)[0] === 16)
  assert(points.some(([x, v]) => x > 5 && x < 11 && v > 0.9))
  const sweep = await wav()
  assert(!sweep.equals(plain))
  console.log(
    'Fyra takter',
    points.length,
    'punkter, 48 anslag, oförändrad grundklang och andra ljuddata med kurva',
    sweep.length,
  )
  if (process.argv.includes('--demo')) {
    for (const [ext, data] of [
      ['wav', sweep],
      ['najad', file],
    ])
      await writeFile('checks/N5-svep-0241.' + ext, data, { flag: 'wx' })
  }
  const width = (await clip.boundingBox()).width
  await p.locator('.ruler .numbers').click({ position: { x: width / 2, y: 34 } })
  await p.evaluate(() => (window.attacks = []))
  await click('Spela')
  await btn('Pausa').waitFor()
  await click('Stoppa')
  const attackCount = await p.evaluate(() => window.attacks.length)
  assert(attackCount >= 21 && attackCount <= 27, String(attackCount))
  await click('Form – Låtstruktur')
  await p.getByLabel(/Flytta och duplicera/).check()
  await click('Flytta ned del 1')
  await click('Klar')
  const moved = decode(await download()).tracks[0]
  assert.equal(moved.clips[0].start, 16)
  for (const [x, v] of points)
    if (x > 0 && x < 15.9999)
      assert(moved.automation.Filterfrekvens.points.some(([a, b]) => a === x + 16 && b === v))
  await click('Ångra (Ctrl+Z)')
  assert.deepEqual(decode(await download()).tracks, [t])
  await click('Automatisering Svep')
  await p.getByLabel('Automatisera Svep').selectOption('Filterfrekvens')
  const point = btn('Filterfrekvens punkt 3')
  assert.match(await point.getAttribute('title'), /Hz/)
  await point.press('ArrowDown')
  assert.notDeepEqual(decode(await download()).tracks, [t])
  await click('Ångra (Ctrl+Z)')
  await click('Aktivera kurva')
  assert((await wav()).equals(plain))
  await click('Aktivera kurva')
  await saved()
  await p.reload()
  await ready()
  await clip.waitFor()
  assert((await wav()).equals(sweep))
  console.log('Insteg, Form, ångra, punktredigering, av/på, återöppning offline och identisk WAV OK')
  await p.reload()
  await ready()
  await p.evaluate(() => (window.broken = true))
  let downloads = 0
  p.on('download', () => downloads++)
  await click('Spela')
  await p
    .getByText(/ladda ljudmodulen för N-5/)
    .first()
    .waitFor()
  await click('Exportera')
  await p.getByText('WAV · färdig mix', { exact: true }).click()
  await p.getByText('Mixar WAV…', { exact: true }).waitFor({ state: 'hidden' })
  await p
    .getByText(/ladda ljudmodulen för N-5/)
    .first()
    .waitFor()
  assert.equal(downloads, 0)
  assert.deepEqual(decode(await download()).tracks[0].automation.Filterfrekvens.points, points)
  await p.evaluate(() => (window.broken = false))
  assert((await wav()).equals(sweep))
  assert.deepEqual(errors, [])
  console.log('Saknad modul stoppade uppspelning och WAV, projekt bevarat och nytt försök OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
