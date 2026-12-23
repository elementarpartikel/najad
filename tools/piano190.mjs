import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Two slices of the same four-bar pattern and a melody starting at the cut.
const chords = {
  kind: 2,
  category: 'Ackord',
  name: 'C · G · Am · F',
  beats: 16,
  notes: [
    [48, 52, 55],
    [55, 59, 62],
    [57, 60, 64],
    [53, 57, 60],
  ].flatMap((triad, i) => triad.map((pitch) => [i * 16, pitch, 15.8])),
}
const track = (id, clips) => ({
  id,
  name: id,
  clips,
  kind: 2,
  volume: 0.75,
  mute: false,
  solo: false,
  pan: 0,
})
const cuts = [3, 3.0000000000000004, 3.00001].map((offset, i) => ({
  id: 'cut' + i,
  start: 16 + i * 4,
  offset,
  len: 6 - offset,
  sound: {
    kind: 2,
    category: 'Ackord',
    name: 'C · F',
    beats: 6,
    notes: [
      [48, 52, 55],
      [53, 57, 60],
    ].flatMap((triad, bar) => triad.map((n) => [bar * 12, n, 12])),
  },
}))
const original = {
  version: 1,
  title: 'Delade ackord',
  tonality: 'C dur',
  bpm: 120,
  master: 0.8,
  tracks: [
    track('Komp', [
      { id: 'left', start: 0, offset: 0, len: 8, sound: chords },
      { id: 'right', start: 8, offset: 8, len: 8, sound: chords },
      ...cuts,
    ]),
    track('Melodi', [
      {
        id: 'melody',
        start: 8,
        offset: 0,
        len: 8,
        sound: { kind: 2, category: 'Piano', name: 'Idé', beats: 8, notes: [[0, 60, 2]] },
      },
    ]),
  ],
}
const server = await preview({ preview: { host: '127.0.0.1', port: 47191, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(7500)
  if (process.argv.includes('--slow')) {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  }
  const body = Buffer.from(JSON.stringify({ song: original, index: [] }))
  const header = Buffer.from('NAJ1....')
  header.writeUInt32LE(body.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Tonstöd.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([header, body]),
  })
  await page.locator('.title').getByText(original.title, { exact: true }).waitFor()
  await saved()
  await click('Enkelt läge')
  const source = page.getByLabel('Ackord från spår', { exact: true })
  const scale = page.getByLabel('Skala i pianorullen', { exact: true })
  const chord = page.locator('.guideSummary strong')
  const cell = (n, x) => page.locator(`.cell[data-row="${n}"][data-pos="${x}"]`)
  async function guide(id) {
    await page.locator(`[data-clip="${id}"]`).press('F2')
    assert.equal(await page.locator('.cell[data-chord],.cell[data-scale]').count(), 0)
    await button('Tonstöd').tap()
    assert.equal(await source.inputValue(), '')
    const option = source.locator('option').filter({ hasText: 'Komp' })
    await source.selectOption(await option.getAttribute('value'))
  }
  await guide('right')
  assert.equal(await chord.textContent(), 'Am')
  assert.equal(await cell(57, 32).getAttribute('data-chord'), 'verified')
  assert.match(await cell(57, 32).getAttribute('aria-description'), /Ackordton.*Am.*Skalton/)
  assert.equal(await cell(65, 32).getAttribute('data-chord'), null)
  await click('Takt 4')
  assert.equal(await chord.textContent(), 'F')
  assert.equal(await cell(65, 48).getAttribute('data-chord'), 'verified')
  await click('Takt 1')
  assert.equal(await page.locator('.cell[data-chord],.cell[data-scale]').count(), 0)
  await page.keyboard.press('Escape')
  await click('Tonart')
  await page.locator('select[name=key]').selectOption({ label: 'D dur' })
  await click('Spara')
  await guide('melody')
  assert.equal(await chord.textContent(), 'Bm')
  assert.equal(await scale.inputValue(), 'D dur')
  assert.match(await cell(57, 0).getAttribute('aria-label'), /B3/)
  assert.equal(await cell(57, 0).getAttribute('data-chord'), 'verified')
  assert.equal(await cell(61, 2).getAttribute('data-scale'), null)
  await scale.selectOption({ label: 'E♭ dur' })
  assert.equal(await cell(61, 2).getAttribute('data-scale'), 'true')
  await scale.selectOption({ label: 'D dur' })
  await click('Takt 2')
  assert.equal(await chord.textContent(), 'G')
  await page.setViewportSize({ width: 512, height: 400 })
  await page.evaluate(() => document.documentElement.classList.add('largeRead', 'moreContrast'))
  assert(await page.locator('.pianoGuide').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await click('Takt 1')
  await cell(61, 2).press('Enter') // E♭ lies outside both D major and B minor
  assert.equal(await cell(61, 2).getAttribute('aria-pressed'), 'true')
  await button('Tonstöd').press('Enter')
  assert.equal(await page.locator('.cell[data-chord],.cell[data-scale]').count(), 0)
  await click('Spara ändringar')
  await page.setViewportSize({ width: 1024, height: 650 })
  await saved()
  await page.reload()
  await ready()
  await click('Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const bytes = await readFile(await file.path())
  const { song } = JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4)))
  assert.equal(song.tonality, 'D dur')
  assert.deepEqual(song.tracks[0].clips, original.tracks[0].clips)
  assert.deepEqual(
    song.tracks[1].clips[0].sound.notes.map((n) => n.slice(0, 3)),
    [
      [0, 60, 2],
      [2, 61, 2],
    ],
  )
  await click('Tonart')
  await page.locator('select[name=key]').selectOption({ label: 'F moll' })
  await page.locator('select[name=meter]').selectOption({ label: '6/8' })
  await click('Spara')
  for (const [i, cut] of cuts.entries()) {
    await page.locator(`[data-clip="${cut.id}"]`).press('F2')
    await click('Steginmatning')
    const first = i === 2 ? 13 : 12
    assert.equal(await page.locator('.cell.now').first().getAttribute('data-pos'), String(first))
    await click('Tonstöd')
    assert.equal(await cell(53, 12).getAttribute('data-chord'), i === 2 ? null : 'verified')
    assert.equal(await cell(53, 13).getAttribute('data-chord'), 'verified')
    await page.keyboard.press('Escape')
  }
  assert.deepEqual(errors, [])
  console.log(
    'Tonstöd offline i Enkelt läge, delad följd, dolda takter, transponering och fri notinmatning OK',
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
