import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { parseMidi } from 'midi-file'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const variants = async () => {
    await click('Ackordverktyg')
    await click('Variationer')
  }
  async function download(name) {
    await click('Exportera')
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText(name, { exact: true }).click(),
    ])
    return readFile(await file.path())
  }
  const decode = (bytes) => JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
  const project = async () => decode(await download('Najad-projekt'))
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(15000)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  if (process.argv.includes('--slow')) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await click('Enkelt läge')
  await field('Sök loopar och ljud').fill('Rain Neon')
  await click('Lägg till Rain Neon')
  await click('Ackordverktyg')
  await click('Ackordassistent')
  await field('Ackord i takt 4').waitFor()
  await field('Ackordinstrument').selectOption('Poly Pluck')
  await click('Lägg till kompspår')
  await saved()
  const original = await project()
  const starts = async (count) => {
    await page.waitForFunction((n) => window.starts.length >= n, count)
    return page.evaluate(() => window.starts.splice(0))
  }
  const capture = () =>
    page.evaluate(() => {
      const start = AudioBufferSourceNode.prototype.start
      window.starts = []
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.context instanceof AudioContext && this.buffer) {
          const samples = this.buffer.getChannelData(0)
          let energy = 0
          for (let i = 0; i < samples.length; i += 257) energy += samples[i] ** 2
          window.starts.push({
            time: args[0],
            energy,
            bytes: this.buffer.numberOfChannels * samples.byteLength,
          })
        }
        return start.apply(this, args)
      }
    })
  await capture()
  const rain = ['Dm', 'B♭', 'Gm', 'A']
  await variants()
  assert.deepEqual(await page.locator('.variationBars strong').allTextContents(), rain)
  await click('Original')
  const baseline = await starts(2)
  assert.equal(baseline.length, 2)
  await click('Med förslag')
  await starts(3)
  await page.keyboard.press('Escape')
  assert.deepEqual(await project(), original)
  await page.locator('.clip').last().click()
  await variants()
  const locks = page.locator('.variationBars button')
  await locks.first().press('Enter')
  await locks.nth(1).tap()
  await click('Prova igen')
  assert.deepEqual(await locks.locator('small:last-child').allTextContents(), [
    'Variant 1',
    'Variant 1',
    'Variant 2',
    'Variant 2',
  ])
  const start = await button('Med förslag').evaluate((b) => {
    const t = performance.now()
    b.click()
    return t
  })
  const played = await starts(3)
  const elapsed = (await page.evaluate(() => performance.now())) - start
  assert.equal(played.length, 3)
  assert(played.every((s) => s.time === played[0].time && s.energy > 0))
  console.log(
    'Tre schemalagda källor, observerad tid i ms',
    Math.round(elapsed),
    'ljudbuffertar i byte',
    played.reduce((n, s) => n + s.bytes, 0),
    'JS-heap i byte',
    (await cdp.send('Runtime.getHeapUsage')).usedSize,
  )
  if (process.argv.includes('--screens')) await page.screenshot({ path: 'checks/compose190.png' })
  await click('Lägg till basspår')
  await saved()
  await click('Ångra (Ctrl+Z)')
  assert.deepEqual(await project(), original)
  await click('Gör om (Ctrl+Y)')
  await saved()
  const file = await download('Najad-projekt')
  const song = decode(file)
  assert.equal(song.tracks.length, 3)
  assert.deepEqual(song.tracks.slice(0, 2), original.tracks)
  const bass = song.tracks[2].clips[0]
  assert.equal(bass.len, 16)
  assert.deepEqual(
    bass.sound.notes.map(([x]) => x),
    [0, 8, 16, 24, 32, 36, 40, 44, 48, 52, 56, 60],
  )
  await page.evaluate(() => (window.starts = []))
  await click('Spela')
  const replay = await starts(3)
  assert.deepEqual(
    replay.slice(0, 3).map((s) => s.energy),
    played.map((s) => s.energy),
  )
  await click('Stoppa')
  const wav = await download('WAV · färdig mix')
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({ name: 'Variation.najad', mimeType: 'application/x-najad', buffer: file })
  await click('Öppna')
  await page.locator('dialog').waitFor({ state: 'detached' })
  await saved()
  await page.reload()
  await ready()
  assert.deepEqual((await project()).tracks, song.tracks)
  await page.locator('.clip').nth(1).click()
  await variants()
  await page.getByRole('combobox', { name: 'Stämma', exact: true }).selectOption('Melodi')
  await click('Lägg till melodispår')
  await saved()
  assert.equal((await project()).tracks.length, 4)
  await click('Enkelt läge')
  await click('Form – Låtstruktur')
  await click('Vers')
  await click('Duplicera del 1')
  await field('Namn på del 2').fill('Refräng')
  await click('Klar')
  const copy = await project()
  const chorus = copy.tracks[1].clips[1]
  await page.locator('[data-clip="' + chorus.id + '"]').click()
  await variants()
  await page.getByRole('combobox', { name: 'Stämma', exact: true }).selectOption('Komp')
  await field('Ersätt bara markerat klipp').check()
  await click('Prova igen')
  await click('Ersätt markerat klipp')
  const varied = await project()
  assert.equal(varied.tracks.length, 4)
  assert.deepEqual(varied.tracks[1].clips[0], copy.tracks[1].clips[0])
  assert.notDeepEqual(varied.tracks[1].clips[1].sound.notes, chorus.sound.notes)
  for (const i of [0, 2, 3]) assert.deepEqual(varied.tracks[i], copy.tracks[i])
  await click('Ångra (Ctrl+Z)')
  assert.deepEqual(await project(), copy)
  // The backing is the only audible track. Compare the preview buffers with
  // the ones actually passed to the WAV renderer and measure the silent bar.
  await capture()
  await page.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start
    window.inputs = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof OfflineAudioContext && this.buffer) {
        const samples = this.buffer.getChannelData(0)
        let energy = 0
        for (let i = 0; i < samples.length; i += 257) energy += samples[i] ** 2
        window.inputs.push({ time: args[0], energy })
      }
      return start.apply(this, args)
    }
  })
  for (const [meter, bar] of [
    ['4/4', 4],
    ['3/4', 3],
    ['6/8', 3],
    ['2/4', 2],
    ['5/4', 5],
  ]) {
    const beats = 4 * bar,
      len = meter === '5/4' ? 8 * bar : beats
    const notes = [[48, 52, 55], [55, 59, 62], [], [53, 57, 60]].flatMap((a, i) =>
      a.map((n) => [i * 4 * bar, n, 4 * bar - 0.2]),
    )
    const sound = { kind: 2, name: 'C · G · – · F', category: 'Ackord', beats, notes }
    const clips = [{ sound, id: 'test', start: 0, offset: 0, len }]
    const tracks = [
      { id: 'piano', kind: 2, name: 'Källa', mute: true, volume: 0.8, solo: false, pan: 0, clips },
    ]
    const input = { version: 1, title: 'Taktart ' + meter, bpm: 120, master: 0.8, tracks, meter }
    const payload = Buffer.from(JSON.stringify({ song: input, index: [] }))
    const header = Buffer.from('NAJ1....')
    header.writeUInt32LE(payload.length, 4)
    await page.locator('input[accept=".najad"]').setInputFiles({
      name: 'Taktart.najad',
      mimeType: 'application/x-najad',
      buffer: Buffer.concat([header, payload]),
    })
    await click('Öppna')
    await page.locator('.title').getByText(input.title, { exact: true }).waitFor()
    await saved()
    await variants()
    if (len > 32) {
      for (const i of [5, 6, 7]) await page.locator('.variationBars button').nth(i).click()
      await click('Prova igen')
    }
    await page.evaluate(() => {
      window.starts = []
      window.inputs = []
    })
    await click('Med förslag')
    const scheduled = await starts(len > 32 ? 3 : 2)
    await click('Lägg till basspår')
    const result = await project()
    const parts = result.tracks[1].clips
    assert.deepEqual(
      parts.map((c) => c.len),
      len > 32 ? [30, 10] : [len],
    )
    assert(!parts[0].sound.notes.some(([x]) => x >= bar * 8 && x < bar * 12))
    if (len > 32) {
      const attacks = (i) =>
        parts.flatMap((c) =>
          c.sound.notes
            .map(([step, pitch]) => [step + (c.start - i * bar) * 4, pitch])
            .filter(([step]) => step >= 0 && step < bar * 4),
        )
      assert.deepEqual(attacks(4), [
        [0, 36],
        [4, 43],
        [8, 48],
        [12, 43],
        [16, 36],
      ])
      assert.deepEqual(attacks(5), [
        [0, 43],
        [8, 43],
        [16, 43],
      ])
      assert.deepEqual(attacks(6), [])
      assert.deepEqual(attacks(7), [
        [0, 41],
        [8, 41],
        [16, 41],
      ])
    }
    await click('Exportera')
    await page.getByText('MIDI-fil', { exact: true }).click()
    await field('Exportera MIDI-spår').selectOption(result.tracks[1].id)
    const [file] = await Promise.all([page.waitForEvent('download'), click('Hämta MIDI-fil')])
    const midi = parseMidi(await readFile(await file.path()))
    const signature = midi.tracks[0].find((e) => e.type === 'timeSignature')
    assert.equal(signature.numerator + '/' + signature.denominator, meter)
    assert.equal(midi.header.ticksPerBeat, 480)
    assert.equal(midi.tracks[0].find((e) => e.type === 'setTempo').microsecondsPerBeat, 500000)
    let tick = 0
    const events = midi.tracks[1].flatMap((e) => {
      tick += e.deltaTime
      return e.type === 'noteOn' || e.type === 'noteOff' ? [[e.type, tick, e.noteNumber]] : []
    })
    assert.deepEqual(
      events,
      parts.flatMap((c) =>
        c.sound.notes.flatMap(([x, n, d]) => [
          ['noteOn', Math.round(c.start * 480 + x * 120), n],
          ['noteOff', Math.round(c.start * 480 + (x + d) * 120), n],
        ]),
      ),
    )
    await page.keyboard.press('Escape')
    const bytes = await download('WAV · färdig mix')
    const rate = bytes.readUInt32LE(24)
    assert.equal(bytes.length, 44 + rate * len * 2)
    const rendered = await page.evaluate(() => window.inputs)
    assert.deepEqual(
      rendered.map((s) => s.energy),
      scheduled.slice(1).map((s) => s.energy),
    )
    assert.deepEqual(
      rendered.map((s) => s.time),
      parts.map((c) => c.start / 2),
    )
    let peak = 0,
      quiet = 0
    for (let i = 0; i < (rate * len) / 2; i += 31) {
      const sample = Math.abs(bytes.readInt16LE(44 + 4 * i))
      peak = Math.max(peak, sample)
      if (i > rate * bar * 1.25 && i < rate * bar * 1.45) quiet = Math.max(quiet, sample)
    }
    assert(peak > 1000 && quiet < 100, JSON.stringify({ meter, peak, quiet }))
    console.log(meter, 'bas från förslag till WAV i sekunder', len / 2)
  }
  assert.deepEqual(errors, [])
  console.log('Rain Neon, Poly Pluck, bas, lås, avbrott, ångra/gör om, WAV, filöppning och melodi offline OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
