import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Four beats per bar, 120 BPM. Opposite channels would cancel in a naïve mono mix.
function wave(seconds, silent = false, fifth = false) {
  const rate = 22050,
    n = Math.round(seconds * rate)
  const out = Buffer.alloc(44 + 4 * n)
  out.write('RIFF')
  out.writeUInt32LE(out.length - 8, 4)
  out.write('WAVEfmt ', 8)
  out.writeUInt32LE(16, 16)
  out.writeUInt16LE(1, 20)
  out.writeUInt16LE(2, 22)
  out.writeUInt32LE(rate, 24)
  out.writeUInt32LE(rate * 4, 28)
  out.writeUInt16LE(4, 32)
  out.writeUInt16LE(16, 34)
  out.write('data', 36)
  out.writeUInt32LE(n * 4, 40)
  if (silent) return out
  const chords = [fifth ? [60, 67] : [60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]].map((a) =>
    a.map((x) => Math.PI * 880 * 2 ** ((x - 69) / 12)),
  )
  for (let i = 0; i < n; i++) {
    const t = i / rate - 0.25
    if (t < 0) continue
    const x = t % 0.5
    let amp = 0.46 * Math.sin(2 * Math.PI * 72 * x) * Math.exp(-x / 0.04)
    for (const omega of chords[Math.floor(t / 2) % 4]) amp += 0.13 * Math.sin(omega * t)
    const v = Math.round(32767 * amp)
    out.writeInt16LE(v, 44 + i * 4)
    out.writeInt16LE(-v, 46 + i * 4)
  }
  return out
}
const baseline = process.argv.includes('--before182')
const slow = process.argv.includes('--slow')
const server = await preview({
  build: { outDir: baseline ? 'checks/version-0181' : 'dist' },
  preview: { host: '127.0.0.1', port: 4494, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const open = async () => {
    await click('Ackordverktyg')
    await click('Ackordassistent')
  }
  const close = () => page.keyboard.press('Escape')
  const summary = page.locator('.scanSummary')
  const symbols = () =>
    page.locator('.barChoice select').evaluateAll((fields) => fields.map((el) => el.value))
  const attach = async (buffer, name) => {
    await page.locator('input[accept^="audio/"]').setInputFiles({ buffer, name, mimeType: 'audio/wav' })
    await page.locator('.clipTitle').filter({ hasText: name }).first().waitFor()
    await saved()
  }
  const download = async (label) => {
    await click('Exportera')
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText(label, { exact: true }).click(),
    ])
    return readFile(await file.path())
  }
  const archive = async () => {
    const bytes = await download('Najad-projekt')
    const end = 8 + bytes.readUInt32LE(4)
    return { ...JSON.parse(bytes.subarray(8, end)), data: bytes.subarray(end) }
  }
  const shot = async (label) => {
    if (process.argv.includes('--screens'))
      await page.screenshot({ path: 'checks/analysis180-' + label + '.png' })
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  page.setDefaultTimeout(20000)
  if (!baseline) {
    await click('Arkiv')
    await click('Hjälp och licenser')
    const help = await page.locator('dialog').innerText()
    for (const phrase of ['Ackordassistent', '90 sekunder och 24 MiB', 'Behåll tidigare Auto', 'åtta taktindelningar'])
      assert(help.replace(/\s+/g, ' ').includes(phrase), phrase)
    await close()
  }
  await page.evaluate(() => {
    window.scans = []
    window.hold = true
    window.starts = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) window.starts.push(args)
      return start.apply(this, args)
    }
    window.Worker = class extends Worker {
      constructor(url, opts) {
        super(url, opts)
        if (String(url).includes('analysis.worker')) {
          this.log = { stopped: false }
          window.scans.push(this.log)
        }
      }
      postMessage(data, transfer) {
        if (this.log) {
          this.log.bytes = data.channels.reduce((sum, c) => sum + c.byteLength, 0)
          if (window.hold) return
        }
        super.postMessage(data, transfer)
        if (this.log) this.log.transferred = data.channels.every((c) => c.byteLength === 0)
      }
      terminate() {
        if (this.log) this.log.stopped = true
        super.terminate()
      }
    }
  })
  const wav = wave(8.25)
  await attach(wav, 'Ackordprov.wav')
  const before = await archive()
  assert(before.data.equals(wav))
  await open()
  await btn('Analysera klipp').waitFor()
  await shot('start')
  assert.equal(await page.evaluate(() => window.scans.length), 0)
  for (const action of ['Avbryt analys', 'Bygg själv', 'close']) {
    await click('Analysera klipp')
    await page.waitForFunction(() => window.scans.at(-1)?.bytes > 0 && !window.scans.at(-1).stopped)
    if (action === 'close') await close()
    else await click(action)
    await page.waitForFunction(() => window.scans.at(-1).stopped)
    if (action === 'close') await open()
    if (action === 'Bygg själv') await click('Ackordassistent')
    await btn('Analysera klipp').waitFor()
  }
  await page.evaluate(() => (window.hold = false))
  const start = Date.now()
  await click('Analysera klipp')
  await summary.waitFor()
  console.log('Analys offline', Date.now() - start, await summary.innerText(), await symbols())
  assert.match(await summary.innerText(), /120 BPM/)
  assert.equal(await page.getByRole('combobox', { name: 'Tonart för förslag' }).inputValue(), 'C')
  const ms = field('Första slag (ms)'),
    bpm = field('Tempo (BPM)')
  assert(Math.abs(Number(await ms.inputValue()) - 250) < 12)
  assert.equal(await bpm.inputValue(), '120')
  await click('Låtens 100 BPM')
  assert.equal(await bpm.inputValue(), '100')
  await click('Prova 120 BPM')
  await ms.fill('250')
  await shot('result')
  assert.deepEqual(await symbols(), ['C', 'G', 'Am', 'F'])
  await field('Ackord i takt 1').selectOption({ value: 'Am' })
  await ms.fill('2250')
  assert.equal((await symbols())[0], baseline ? 'Am' : 'G')
  await ms.fill('250')
  assert.equal((await symbols())[0], 'Am')
  await bpm.fill('100')
  assert.equal(await page.locator('.barChoice').first().getByText('Eget val').count(), baseline ? 1 : 0)
  await bpm.fill('120')
  assert.equal((await symbols())[0], 'Am')
  await click('Återställ')
  await ms.fill('12.5')
  if (!baseline) {
    assert.equal(await ms.getAttribute('aria-invalid'), 'true')
    assert.match(await page.locator('.scanResult [role=alert]').innerText(), /hela millisekunder/)
  }
  await ms.fill('250')
  await bpm.fill('201')
  if (!baseline) {
    assert.equal(await bpm.getAttribute('aria-invalid'), 'true')
    assert.equal(await ms.getAttribute('aria-invalid'), 'false')
  }
  assert.equal(await page.locator('.barChoices').count(), 0)
  await bpm.fill('120')
  await ms.fill('8250')
  assert.equal(await page.locator('.barChoices').count(), 0)
  await ms.fill('250')
  await page.getByRole('combobox', { name: 'Tonart för förslag' }).selectOption({ value: 'Dm' })
  await field('Ackord i takt 4').selectOption({ value: 'Fmaj7' })
  await field('Ackordinstrument').selectOption('Poly Pluck')
  await click('Lyssna tillsammans')
  await page.waitForFunction(() => window.starts.length === 2)
  const starts = await page.evaluate(() => window.starts)
  assert.equal(starts[0][0], starts[1][0])
  assert(Math.abs(starts[0][1] - 0.25) < 1e-6 && Math.abs(starts[0][2] - 8) < 1e-6)
  const scanned = await page.evaluate(() => window.scans)
  assert.equal(scanned.length, 4)
  assert(scanned.every((s) => s.stopped))
  assert(scanned.at(-1).transferred)
  await page.setViewportSize({ width: 360, height: 540 })
  await page.evaluate(() => document.documentElement.classList.add('largeRead', 'moreContrast'))
  await shot('mobile')
  if (!baseline)
    assert.equal(
      await field('Tonart för förslag').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(0, 0, 0)',
    )
  assert(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await page.evaluate(() => document.documentElement.classList.remove('largeRead', 'moreContrast'))
  await page.setViewportSize({ width: 1024, height: 650 })
  await click('Lägg till komp och byt till 120 BPM')
  await saved()
  const after = await archive()
  assert.equal(after.song.bpm, 120)
  assert.equal(after.song.tonality, before.song.tonality)
  assert.deepEqual(after.song.tracks[0].clips[0].sound, before.song.tracks[0].clips[0].sound)
  assert(after.data.equals(wav))
  const comp = after.song.tracks[1].clips[0]
  assert.equal(comp.sound.name, 'C · G · Am · Fmaj7')
  assert.equal(comp.start, 0.5)
  assert.equal(comp.len, 16)
  await click('Arkiv')
  await click('Versionshistorik')
  await page
    .getByText(baseline ? 'Före nytt spår' : 'Före nytt spår och tempobyte', { exact: true })
    .first()
    .waitFor()
  await close()
  await click('Ångra (Ctrl+Z)')
  assert.deepEqual((await archive()).song, before.song)
  await click('Gör om (Ctrl+Y)')
  await saved()
  await page.reload()
  await ready()
  assert.deepEqual((await archive()).song, after.song)
  await click('Spela')
  await btn('Pausa').waitFor()
  await click('Stoppa')
  await attach(wave(2, true), 'Tyst.wav')
  await open()
  await click('Analysera klipp')
  await summary.waitFor()
  assert.match(await summary.innerText(), /Ingen tydlig puls/)
  assert.match(await summary.innerText(), /Ingen tydlig tonart/)
  assert.deepEqual(await symbols(), [''])
  assert(await btn('Lägg till kompspår').isDisabled())
  await close()
  await attach(wave(2.25, false, true), 'Kvint.wav')
  await open()
  await click('Analysera klipp')
  await summary.waitFor()
  await bpm.fill('120')
  await ms.fill('250')
  await field('Tonart för förslag').selectOption('C')
  assert.equal((await symbols())[0], 'C')
  await field('Ackord i takt 1').selectOption({ value: 'Cm' })
  await field('Tonart för förslag').selectOption('Cm')
  assert.equal((await symbols())[0], 'Cm')
  assert.equal(await btn('Återställ till Cm i takt 1').count(), baseline ? 1 : 0)
  assert.equal(await btn('Återställ').isDisabled(), !baseline)
  if (slow && !baseline) {
    // The first grid holds Cm. Seven more grids can each hold their own pause.
    for (let i = 1; i <= 7; i++) {
      await ms.fill(String(250 + i))
      assert.equal((await symbols())[0], 'Cm')
      await field('Ackord i takt 1').selectOption({ value: '' })
    }
    // Typing intermediate offsets alone must not evict an edited grid.
    for (let i = 1; i <= 10; i++) await ms.fill(String(i))
    await field('Tonart för förslag').selectOption('C')
    await ms.fill('250')
    assert.equal((await symbols())[0], 'Cm')
    await ms.fill('258')
    await field('Ackord i takt 1').selectOption({ value: 'Am' })
    await ms.fill('250')
    assert.equal((await symbols())[0], 'C')
    await ms.fill('251')
    assert.equal((await symbols())[0], '')
  }
  await close()
  // Import a split microphone recording. The contiguous cut must follow
  // its predecessor at a new project tempo, even in reverse storage order.
  const song = structuredClone(before.song)
  song.title = 'Delad tagning'
  const track = song.tracks[0]
  const clip = track.clips[0]
  track.kind = clip.sound.kind = 5
  track.name = 'Mikrofon'
  const prefix = (2.25 * song.bpm) / 60
  track.clips = [
    { ...clip, id: crypto.randomUUID(), offset: prefix, len: clip.len - prefix, start: 3 + prefix },
    { ...clip, start: 3, len: prefix },
  ]
  const body = Buffer.from(JSON.stringify({ song, index: before.index }))
  const header = Buffer.from('NAJ1....')
  header.writeUInt32LE(body.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Prov.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([header, body, wav]),
  })
  await click('Öppna')
  await page.locator('.title').getByText(song.title, { exact: true }).waitFor()
  await saved()
  await open()
  assert.equal(await field('Klipp för ackordanalys').evaluate((el) => el.selectedIndex), baseline ? 1 : 0)
  await field('Klipp för ackordanalys').selectOption({ index: 1 })
  await click('Analysera klipp')
  await summary.waitFor()
  await bpm.fill('120')
  await ms.fill('0')
  assert.deepEqual(await symbols(), ['G', 'Am', 'F'])
  await field('Ackord i takt 3').selectOption({ value: 'C' })
  await field('Klipp för ackordanalys').selectOption({ index: 0 })
  await btn('Analysera klipp').waitFor()
  await field('Klipp för ackordanalys').selectOption({ index: 1 })
  assert.deepEqual(await symbols(), ['G', 'Am', 'C'])
  await click('Lägg till komp och byt till 120 BPM')
  await saved()
  const cut = await archive()
  assert.equal(cut.song.tracks[0].clips[0].start, 7.5)
  assert.equal(cut.song.tracks[1].clips[0].start, 7.5)
  assert.equal(cut.song.tracks[1].clips[0].len, 12)
  assert(cut.data.equals(wav))
  if (slow) {
    await attach(wave(90), 'Nittio.wav')
    await open()
    await btn('Analysera klipp').waitFor()
    const t = Date.now()
    await click('Analysera klipp')
    await summary.waitFor()
    console.log('90 s stereo med CPU-broms', Date.now() - t, 'ms', await summary.innerText())
    await bpm.fill('100')
    await ms.fill('250')
    await click('Nästa takter')
    await field('Ackord i takt 9').selectOption({ value: 'C' })
    await click('Lägg till komp och byt till 100 BPM')
    await saved()
    const { song: second } = await archive()
    const source = second.tracks.at(-2).clips[0]
    const comp = second.tracks.at(-1).clips[0]
    assert.equal(second.bpm, 100)
    assert(Math.abs(comp.start - (source.start + 32 + (0.25 * 100) / 60)) < 1e-6)
    assert.equal(comp.len, 32)
    // Keep edits even when three newer analyses displace the first profile.
    await attach(wav, 'Fjärde.wav')
    await open()
    await click('Analysera klipp')
    await summary.waitFor()
    await ms.fill('217')
    await field('Ackord i takt 1').selectOption({ value: 'Fmaj7' })
    const tracks = field('Spår för ackordanalys')
    const original = await tracks.inputValue()
    for (const [index, cut] of [
      [0, 0],
      [0, 1],
      [2, 0],
    ]) {
      await tracks.selectOption({ index })
      await field('Klipp för ackordanalys').selectOption({ index: cut })
      await click('Analysera klipp')
      await summary.waitFor()
    }
    await tracks.selectOption(original)
    await click('Analysera klipp')
    await summary.waitFor()
    assert.equal(await ms.inputValue(), '217')
    assert.equal((await symbols())[0], 'Fmaj7')
    await close()
    await attach(wave(90.2, true), 'För lång.wav')
    await open()
    await page.getByText(/Hela ljudfilen/).waitFor()
    assert.equal(await btn('Analysera klipp').count(), 0)
    await close()
  }
  // A nearly full song permits one more backing. At the limit give notice
  // before the user edits, but allow auditioning. Also check a narrow FX clip.
  const wet = JSON.parse(await readFile('src/collection.json', 'utf8')).sounds.find(
    (s) => s.file === '@4e8d971bc15c',
  )
  for (const size of [127, 128]) {
    const full = structuredClone(before.song)
    full.title = 'Spårprov ' + size
    const base = full.tracks[0]
    const make = (sound, start, len) => ({ id: crypto.randomUUID(), sound, start, len, offset: 0 })
    const notes = {
      kind: 3,
      category: 'Synth',
      name: 'Treklang',
      beats: 4,
      notes: [60, 64, 67].map((n) => [0, n, 12]),
    }
    full.tracks = Array.from({ length: size }, (_, i) => ({
      ...base,
      kind: 3,
      id: crypto.randomUUID(),
      name: 'Spår ' + (i + 1),
      clips: [],
    }))
    full.tracks[0].clips = [make(notes, 6, 4), make(notes, 0, 4)]
    full.tracks[1].clips = [make(wet, 0, 0.5)]
    const bytes = Buffer.from(JSON.stringify({ song: full, index: [] }))
    const head = Buffer.from('NAJ1....')
    head.writeUInt32LE(bytes.length, 4)
    await page
      .locator('input[accept=".najad"]')
      .setInputFiles({
        name: 'Spår.najad',
        mimeType: 'application/x-najad',
        buffer: Buffer.concat([head, bytes]),
      })
    await click('Öppna')
    await page.locator('.title').getByText(full.title, { exact: true }).waitFor()
    await saved()
    await open()
    await field('Ackord i takt 1').waitFor()
    const blocked = size === 128 && !baseline
    assert.equal(await btn('Lägg till kompspår').isDisabled(), blocked)
    assert.equal(await page.getByText(/Gränsen är 128 spår/).count(), Number(blocked))
    assert.equal(await btn('Lyssna tillsammans').isDisabled(), false)
    await field('Spår för ackordanalys').selectOption({ index: 1 })
    await page.getByText(/Tonhöjden i den här äldre/).waitFor()
    await field('Spår för ackordanalys').selectOption({ index: 0 })
    assert.equal(await field('Klipp för ackordanalys').evaluate((el) => el.selectedIndex), baseline ? 1 : 0)
    await close()
    const tag = page.locator('.clipTitle strong').first()
    assert.equal(await tag.innerText(), baseline ? 'C♯' : 'C♯*')
    await tag.locator('xpath=../..').press('Enter')
    assert.equal(await page.locator('.tuneLoop').innerText(), baseline ? 'C♯' : 'C♯*')
  }
  assert.deepEqual(errors, [])
  console.log('Offline, klipp, ändringar, avbrott, tempo, ljud, återöppning och tystnad OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
