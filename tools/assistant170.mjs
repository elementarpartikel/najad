import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const server = await preview({
  build: { outDir: process.argv.includes('--old') ? 'checks/version-0170' : 'dist' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const focused = async (control) => assert(await control.evaluate((el) => el.matches(':focus-visible')))
  async function pressAtLimit(name) {
    const control = btn(name)
    await control.press('Enter')
    assert(await control.isDisabled(), name)
    await focused(control)
    await page.keyboard.press('Enter')
    await focused(control)
  }
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  const shot = async (label) => {
    if (process.argv.includes('--screens'))
      await page.screenshot({ path: 'checks/chords170-' + label + '.png' })
  }
  const open = async () => {
    await click('Ackordverktyg')
    await click('Ackordassistent')
  }
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const symbols = () =>
    page.locator('.barChoice select').evaluateAll((fields) => fields.map((el) => el.value))
  async function project() {
    await click('Exportera')
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const bytes = await readFile(await file.path())
    const { song, index } = JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4)))
    assert.deepEqual(index, [])
    return song
  }
  async function load(song) {
    const payload = Buffer.from(JSON.stringify({ song, index: [] }))
    const header = Buffer.from('NAJ1....')
    header.writeUInt32LE(payload.length, 4)
    await page.locator('input[accept=".najad"]').setInputFiles({
      name: 'Prov.najad',
      mimeType: 'application/x-najad',
      buffer: Buffer.concat([header, payload]),
    })
    await click('Öppna')
    await page.locator('.title').getByText(song.title, { exact: true }).waitFor()
    await saved()
  }
  const key = async (name) => {
    await page.locator('.keyBtn').click()
    await page.locator('select[name=key]').selectOption(name)
    await click('Spara')
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  if (process.argv.includes('--slow')) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  page.setDefaultTimeout(12000)
  // The analysis chunk must be cached before its very first use.
  assert(
    !(await page.evaluate(() =>
      performance.getEntriesByType('resource').some((e) => e.name.includes('HarmonyAssistant')),
    )),
  )
  await click('Enkelt läge')
  await click('Ackordverktyg')
  const cold = Date.now()
  await click('Ackordassistent')
  await page.getByText(/Lägg till en tonartsmärkt ljudloop/).waitFor()
  console.log('Första öppning utan klipp i ms', Date.now() - cold)
  await page.keyboard.press('Escape')
  await field('Sök loopar och ljud').fill('Rain Neon')
  await click('Lägg till Rain Neon')
  await saved()
  const original = await project()
  await click('Ackordverktyg')
  const sequence = () => page.locator('.sequence > div > button').allInnerTexts()
  const dm = 'Lägg till ackord Dm'
  await btn(dm).press('Enter')
  await focused(btn(dm))
  await click('Lägg till ackord Gm')
  await click('Lägg till ackord F')
  await btn('Flytta takt 2 åt höger').press('Enter')
  await focused(btn('Flytta takt 3 åt höger'))
  assert.deepEqual(await sequence(), ['Dm', 'F', 'Gm'])
  await page.keyboard.press('Enter')
  assert.deepEqual(await sequence(), ['Dm', 'F', 'Gm'])
  await btn('Flytta takt 3 åt vänster').press('Enter')
  await focused(btn('Flytta takt 2 åt vänster'))
  await page.keyboard.press('Enter')
  await focused(btn('Flytta takt 1 åt vänster'))
  await page.keyboard.press('Enter')
  assert.deepEqual(await sequence(), ['Gm', 'Dm', 'F'])
  await btn('Ta bort takt 2').press('Enter')
  await focused(btn('Ta bort takt 2'))
  assert.deepEqual(await sequence(), ['Gm', 'F'])
  await page.keyboard.press('Enter')
  await focused(btn('Ta bort takt 1'))
  assert.deepEqual(await sequence(), ['Gm'])
  await page.keyboard.press('Enter')
  await focused(btn(dm))
  assert.deepEqual(await sequence(), [])
  await page.evaluate(() => document.documentElement.classList.add('largeRead', 'moreContrast'))
  for (let i = 0; i < 7; i++) await page.keyboard.press('Enter')
  await pressAtLimit(dm)
  assert.deepEqual(await sequence(), Array(8).fill('Dm'))
  assert(await btn(dm).evaluate((el) => Number(getComputedStyle(el).opacity) < 1))
  assert(await btn(dm).evaluate((el) => parseFloat(getComputedStyle(el).outlineOffset) <= -3))
  assert(
    await page
      .locator('.sequence > div')
      .evaluateAll((bars) => bars.every((b) => b.scrollHeight <= b.clientHeight)),
  )
  await btn('Ta bort takt 8').press('Enter')
  await focused(btn('Ta bort takt 7'))
  assert.deepEqual(await sequence(), Array(7).fill('Dm'))
  assert(await btn(dm).isEnabled())
  await pressAtLimit('Rensa')
  assert.deepEqual(await sequence(), [])
  await page.evaluate(() => document.documentElement.classList.remove('largeRead', 'moreContrast'))
  await click(dm)
  await shot('manual')
  const before = Date.now()
  await click('Ackordassistent')
  await field('Ackord i takt 4').waitFor()
  console.log('Öppning med Rain Neon i ms', Date.now() - before)
  await shot('rain')
  const rain = ['Dm', 'B♭', 'Gm', 'A']
  assert.deepEqual(await symbols(), rain)
  await click('Prova A7 i takt 4')
  await click('Bygg själv')
  assert.equal(await page.locator('.sequence > div > button').first().innerText(), 'Dm')
  await click('Ackordassistent')
  assert.deepEqual(await symbols(), [...rain.slice(0, 3), 'A7'])
  await pressAtLimit('Återställ')
  assert.deepEqual(await symbols(), rain)
  await page.keyboard.press('Tab')
  await focused(btn('Bara klippet'))
  await field('Ackordinstrument').selectOption('Poly Pluck')
  await field('Spelsätt').selectOption({ label: 'Brutet ackord' })
  await page.evaluate(() => {
    window.starts = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) window.starts.push(args)
      return start.apply(this, args)
    }
  })
  await click('Lyssna tillsammans')
  await page.waitForFunction(() => window.starts.length === 2)
  const starts = await page.evaluate(() => window.starts)
  assert.equal(starts[0][0], starts[1][0])
  await click('Bara klippet')
  await page.waitForFunction(() => window.starts.length === 3)
  await click('Lyssna på takt 4')
  await page.waitForFunction(() => window.starts.length === 5)
  assert((await page.evaluate(() => window.starts[3][1])) > 0)
  await click('Lägg till kompspår')
  await saved()
  const created = await project()
  assert.deepEqual(created.tracks[0], original.tracks[0])
  const comp = created.tracks[1].clips[0]
  assert.equal(comp.sound.voice, 'Poly Pluck')
  assert.equal(comp.sound.name, rain.join(' · '))
  assert.equal(comp.sound.notes.length, 32)
  assert.equal(comp.len, 16)
  await click('Exportera')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('WAV · färdig mix', { exact: true }).click(),
  ])
  const wave = await readFile(await download.path())
  assert.equal(wave.length, 44 + 176400 * 9.6)
  for (let bar = 0; bar < 4; bar++) {
    let peak = 0
    for (let i = 44 + bar * 423360; i < 44 + (bar + 1) * 423360; i += 4)
      peak = Math.max(peak, Math.abs(wave.readInt16LE(i)))
    assert(peak > 1000, 'Hörbar takt ' + (bar + 1))
  }
  if (process.argv.includes('--screens')) await writeFile('checks/assistant170.wav', wave)
  await click('Ångra (Ctrl+Z)')
  assert.equal(await page.locator('.clip').count(), 1)
  await click('Gör om (Ctrl+Y)')
  await saved()
  await page.reload()
  await ready()
  assert.deepEqual((await project()).tracks, created.tracks)
  await key('C dur')
  await page.locator('.clip').last().click()
  await open()
  await field('Ackord i takt 4').waitFor()
  assert.deepEqual(await symbols(), ['Am', 'F', 'Dm', 'E'])
  await field('Spår för ackordanalys').selectOption({ index: 0 })
  assert.deepEqual(await symbols(), ['Am', 'F', 'Dm', 'E'])
  await page.keyboard.press('Escape')
  // Start and duration come from the selected slice, even with repeated cycles.
  const song = structuredClone(original)
  song.title = 'Klippt loop'
  const source = song.tracks[0].clips[0]
  Object.assign(source, { start: 3.75, offset: 4, len: 36.25 })
  song.tracks[0].clips.push({ ...source, start: 42, id: crypto.randomUUID() })
  await load(song)
  await open()
  await field('Ackord i takt 8').waitFor()
  assert.deepEqual(await symbols(), ['B♭', 'Gm', 'A', 'Dm', 'B♭', 'Gm', 'A', 'Dm'])
  await shot('eight')
  await pressAtLimit('Nästa takter')
  await page.keyboard.press('Tab')
  await focused(btn('Lyssna på takt 9'))
  assert.deepEqual(await symbols(), ['B♭', ''])
  await page.setViewportSize({ width: 512, height: 380 })
  const fontSize = (selector) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  const size = await fontSize('.barChoice select')
  await page.evaluate(() => document.documentElement.classList.add('largeRead', 'moreContrast'))
  await shot('narrow')
  for (const width of [512, 426, 320]) {
    await page.setViewportSize({ width, height: 380 })
    assert(await page.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth + 1))
    assert((await fontSize('.barChoice select')) >= size)
    for (const selector of ['.partPages span', '.barTop span', '.barInfo span', '.barInfo small'])
      assert((await fontSize(selector)) >= 16, selector)
  }
  await page.evaluate(() => document.documentElement.classList.remove('largeRead', 'moreContrast'))
  await page.setViewportSize({ width: 1024, height: 650 })
  await field('Ackord i takt 9').selectOption({ value: '' })
  await field('Ackord i takt 10').selectOption('A7')
  await btn('Återställ till paus i takt 10').press('Enter')
  await focused(field('Ackord i takt 10'))
  assert.deepEqual(await symbols(), ['', ''])
  assert(await btn('Lyssna tillsammans').isDisabled())
  await field('Ackord i takt 10').selectOption('A7')
  await field('Spelsätt').selectOption({ label: 'Motrytm' })
  await click('Bara klippet')
  assert.equal(await btn('Bara klippet').getAttribute('aria-pressed'), 'true')
  await pressAtLimit('Föregående takter')
  assert.equal(await btn('Bara klippet').getAttribute('aria-pressed'), 'false')
  await field('Ackord i takt 1').selectOption('A7')
  await pressAtLimit('Återställ')
  assert.equal(await field('Ackord i takt 1').inputValue(), 'B♭')
  await click('Nästa takter')
  assert.deepEqual(await symbols(), ['', 'A7'])
  await click('Lyssna tillsammans')
  assert.equal(await btn('Lyssna tillsammans').getAttribute('aria-pressed'), 'true')
  await field('Klipp för ackordanalys').selectOption({ index: 1 })
  assert.equal(await btn('Lyssna tillsammans').getAttribute('aria-pressed'), 'false')
  await click('Nästa takter')
  assert.deepEqual(await symbols(), ['B♭', ''])
  await field('Klipp för ackordanalys').selectOption({ index: 0 })
  assert.deepEqual(await symbols(), ['', 'A7'])
  await click('Lägg till kompspår')
  await saved()
  const result = await project()
  const tail = result.tracks[1].clips[0]
  assert.deepEqual([tail.start, tail.len, tail.offset], [35.75, 4.25, 0])
  assert.equal(tail.sound.notes[0][0], 16)
  assert.equal(tail.sound.name, '– · A7')
  await key('C dur')
  assert.equal(await page.locator('.clipTitle span').last().innerText(), '– · E7')
  await click(process.argv.includes('--old') ? 'Avsluta enkelt läge' : 'Enkelt läge')
  await click('Redigera')
  await click('Ackordassistent')
  await page.locator('.barChoices').waitFor()
  await page.keyboard.press('Escape')
  await click('Spela')
  await btn('Pausa').waitFor()
  await click('Stoppa')
  const test = structuredClone(original)
  test.title = 'Tunt material'
  test.tonality = 'Ingen tonart'
  const track = test.tracks[0]
  track.kind = 2
  const noteClip = (notes, start, len) => ({
    id: crypto.randomUUID(),
    start,
    offset: 0,
    len,
    sound: { name: 'Noter', kind: 2, category: 'Test', beats: 4, notes },
  })
  track.clips = [
    noteClip([[0, 60, 12]], 0, 32.0000004),
    noteClip(
      [
        [0, 60, 12],
        [0, 67, 12],
      ],
      36,
      4,
    ),
  ]
  test.tracks.push({
    ...track,
    id: crypto.randomUUID(),
    kind: 0,
    name: 'Trummor',
    clips: [
      {
        ...noteClip([], 0, 4),
        sound: { kind: 0, beats: 4, category: 'Test', name: 'Slag', notes: [[0, 0, 1]] },
      },
    ],
  })
  await load(test)
  await open()
  await field('Ackord i takt 8').waitFor()
  assert(!(await btn('Nästa takter').count()))
  assert(await btn('Lägg till kompspår').isDisabled())
  await field('Klipp för ackordanalys').selectOption({ index: 1 })
  assert.deepEqual(await symbols(), ['C'])
  assert.equal(await page.locator('.barInfo span').innerText(), 'Osäkert')
  await click('Prova Cm i takt 1')
  assert.deepEqual(await symbols(), ['Cm'])
  await field('Spår för ackordanalys').selectOption({ index: 1 })
  await page.getByText(/Trumslag ger ingen tydlig/).waitFor()
  assert(!(await btn('Lägg till kompspår').count()))
  await field('Spår för ackordanalys').selectOption({ index: 0 })
  await field('Klipp för ackordanalys').selectOption({ index: 1 })
  assert.deepEqual(await symbols(), ['Cm'])
  await page.keyboard.press('Escape')
  await open()
  await field('Klipp för ackordanalys').selectOption({ index: 1 })
  assert.deepEqual(await symbols(), ['C'])
  await page.keyboard.press('Escape')
  assert.deepEqual(errors, [])
  console.log(
    'Ackordassistent offline, två källor, transponering, omstart, klipp, pauser, export och ångra OK',
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
