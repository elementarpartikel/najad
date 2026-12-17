import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const port = 4198
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (err) => {
  errors.push(err.message)
  console.error(err.message)
})
const by = (name) => page.getByRole('button', { name, exact: true })
const btn = (name) => by(name).click()
const shot = (name) => page.screenshot({ path: 'checks/' + name + '.png' })
const field = (name) => page.getByLabel(name, { exact: true })
const exportFile = async (name) => {
  await btn('Exportera')
  const [f] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.getByText(name, { exact: true }).click(),
  ])
  return fs.readFileSync(await f.path())
}
const save = () => exportFile('Najad-projekt')
const decode = (b) => JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4))).song
const mix = () => exportFile('WAV · färdig mix')
const getFile = async (name) => {
  const [f] = await Promise.all([page.waitForEvent('download'), btn(name)])
  return fs.readFileSync(await f.path())
}
const key = (k) => page.keyboard.press(k)
async function open(buffer) {
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({ name: 'Test.najad', mimeType: 'application/octet-stream', buffer })
  await btn('Öppna')
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
}
const teacher = async () => {
  if (await page.locator('.teacherButton').isVisible()) return btn('Lärarverktyg')
  await btn('Arkiv')
  await page.locator('.dropdown').getByText('Lärarverktyg').click()
}
function compareAudio(a, b) {
  assert.equal(a.length, b.length)
  let different = 0,
    maxDelta = 0,
    first = -1,
    energy = 0
  for (let i = 44; i < a.length; i += 2) {
    const delta = Math.abs(a.readInt16LE(i) - b.readInt16LE(i))
    if (delta) {
      if (first < 0) first = (i - 44) / 4
      different++
      maxDelta = Math.max(maxDelta, delta)
      energy += delta * delta
    }
  }
  const rms = Math.sqrt(energy / ((a.length - 44) / 2))
  console.log({ different, maxDelta, first, rms })
  // Web Audio may sum parallel floating point tracks in a different order.
  // Limit peak difference to -80 dBFS and RMS error to below -96 dBFS.
  assert(maxDelta / 32767 < 1e-4 && rms / 32767 < 10 ** (-96 / 20))
}
async function midi(...messages) {
  await page.evaluate((m) => window.sendMidi(m), messages)
}
try {
  await page.addInitScript(() => {
    const access = new EventTarget(),
      input = new EventTarget()
    Object.assign(input, { id: 'usb-piano', name: 'Testkeyboard', state: 'connected' })
    access.inputs = new Map([[input.id, input]])
    window.sendMidi = (events) => {
      for (const data of events) {
        if (typeof data === 'string') {
          input.state = data
          access.dispatchEvent(new Event('statechange'))
          continue
        }
        const msg = new Event('midimessage')
        msg.data = Uint8Array.from(data)
        input.dispatchEvent(msg)
      }
    }
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      value: async (options) => {
        if (options.sysex !== false || window.deny) throw Error('MIDI')
        return access
      },
    })
  })
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await ctx.setOffline(true)
  await page.reload()
  page.setDefaultTimeout(9000)
  await by('Textstudio').waitFor()
  await btn('Arkiv')
  await btn('Öppna exempellåt')
  await btn('Öppna')
  await shot('studio07')
  await btn('Spela instrument')
  await page.evaluate(() => (window.deny = true))
  await btn('MIDI')
  await page.getByText(/MIDI kunde inte aktiveras/).waitFor()
  await page.evaluate(() => (window.deny = false))
  await btn('MIDI')
  await field('MIDI-ingång').waitFor()
  await midi('disconnected')
  await page.getByText(/Anslut ett MIDI-keyboard/).waitFor()
  await midi('connected')
  await page.getByText(/MIDI anslutet/).waitFor()
  await btn('Inräkning')
  await btn('Spela in instrument')
  await page.getByText(/Takt 1 · /).waitFor()
  await midi([144, 60, 55], [144, 64, 100], [144, 67, 127], [176, 64, 127])
  await page.waitForTimeout(190)
  await midi([128, 60, 0], [144, 64, 0], [128, 67, 0])
  await page.waitForTimeout(240)
  assert.equal(await by('Spela C4').getAttribute('aria-pressed'), 'true')
  await midi([176, 64, 0])
  await btn('Avsluta tagning')
  await shot('midikeys')
  await btn('Lägg till i låten')
  const midiSong = decode(await save())
  const notes = midiSong.tracks.at(-1).clips[0].sound.notes
  assert.deepEqual(
    notes.map((n) => n[1]),
    [60, 64, 67],
  )
  assert.deepEqual(
    notes.map((n) => Math.round(n[3] * 127)),
    [55, 100, 127],
  )
  assert(notes[0][2] > 2)
  await btn('Öppna trummaskin')
  await btn('MIDI')
  await field('MIDI-ingång').waitFor()
  await btn('Steginmatning')
  await midi([153, 36, 110], [137, 36, 0])
  await btn('Lägg till i låten')
  assert.equal(decode(await save()).tracks.at(-1).clips[0].sound.notes[0][1], 4)
  console.log('Simulerad MIDI offline, nekad åtkomst, återanslutning, pedal, anslag och trummor OK')
  await key('Control+z')
  await key('Control+z')
  await btn('Låtstruktur')
  for (const name of ['Intro', 'Vers', 'Refräng']) await btn(name)
  await field('Längd på del 2').selectOption('2')
  await btn('Byt färg på del 2')
  await shot('struktur')
  await btn('Klar')
  await btn('Textstudio')
  await field('Text för låtdel').selectOption({ index: 2 })
  await field('Ackord för texten').fill('Am  F  C  G')
  await field('Låttext').fill('När tåget rullar genom natten\nlyser staden i blått')
  await field('Låttext').press('End')
  await key('Space')
  await page.keyboard.type('igen')
  await btn('Anteckningar')
  await page.locator('textarea').fill('Pröva två röster i refrängen.')
  await btn('Låttext')
  await btn('Gå till vald låtdel')
  await page.waitForTimeout(250)
  await shot('textstudio')
  const lyrics = (await getFile('Hämta allt som textfil')).toString()
  assert.match(lyrics, /blått igen/)
  assert.match(lyrics, /Am  F/)
  assert.match(lyrics, /två röster/)
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.reload()
  await btn('Redigera låtdelar')
  await btn('Flytta upp del 2')
  await btn('Duplicera del 1')
  await btn('Klar')
  const arranged = decode(await save())
  assert.equal(arranged.sections[1].name, 'Vers')
  assert.equal(arranged.sections[1].lyrics, arranged.sections[0].lyrics)
  assert.match(arranged.sections[0].lyrics, /igen/)
  assert.deepEqual(
    arranged.tracks[0].clips.slice(0, 3).map((c) => [c.start, c.offset, c.len]),
    [
      [0, 8, 8],
      [8, 8, 8],
      [16, 0, 8],
    ],
  )
  assert.equal(new Set(arranged.tracks[0].clips.map((c) => c.id)).size, arranged.tracks[0].clips.length)
  await btn('Loopa del 2')
  assert.deepEqual(decode(await save()).cycle, { start: 8, end: 16 })
  await btn('Upprepa loopområde')
  await btn('Till början')
  console.log('Låtdelar, delning av klipp, kopiering, loopar, redigering och textexport OK')
  const dry = await mix()
  await btn('Mastering')
  await page.locator('.profiles').getByText('Pop').click()
  await btn('Provlyssna')
  await by('Stoppa provlyssning').waitFor()
  await page.waitForTimeout(440)
  await btn('Före')
  await btn('Efter')
  await shot('mastering')
  await btn('Använd mastering')
  const wet = await mix()
  assert.equal(wet.length, dry.length)
  assert(!wet.equals(dry))
  let peak = 0
  for (let i = 44; i < wet.length; i += 2) peak = Math.max(peak, Math.abs(wet.readInt16LE(i)))
  console.log('Topp efter mastering', 20 * Math.log10(peak / 32767), 'dBFS')
  assert(Math.abs(20 * Math.log10(peak / 32767) + 1) < 0.01)
  await btn('Mastering')
  await btn('Stäng av mastering')
  compareAudio(await mix(), dry)
  await key('Control+z')
  await teacher()
  await field('Uppgiftens namn').fill('Gör en egen refräng')
  await page
    .getByRole('textbox', { name: 'Mål och instruktioner' })
    .fill('Öva på kontrasten mellan vers och refräng.')
  for (const [i, s] of [
    'Öppna textstudion och lyssna på versen.',
    'Skriv en egen refräng.',
    'Spela in en melodi med ett instrument.',
  ].entries())
    await field('Deluppgift ' + (i + 1)).fill(s)
  await btn('Lägg till steg')
  await field('Deluppgift 4').fill('Beskriv din idé och hämta ett elevsvar.')
  await shot('larare')
  const task = await getFile('Spara och hämta elevkopia')
  assert.equal(decode(task).mastering.profile, 1)
  await open(task)
  await page.locator('.lesson button').first().click()
  await field('Min reflektion').fill('Jag höjde melodin i refrängen.')
  await shot('uppgift')
  const answer = await getFile('Hämta elevsvar')
  assert.deepEqual(decode(answer).lesson.done, [0])
  for (const field of ['tracks', 'mastering', 'sections', 'notebook'])
    assert.deepEqual(decode(task)[field], decode(answer)[field])
  await btn('Till studion')
  await open(answer)
  await btn('Till studion')
  compareAudio(await mix(), wet)
  await teacher()
  await field('Kommentar till eleven').fill('Tydlig skillnad. Prova att lägga till en andrastämma.')
  const reply = await getFile('Spara och hämta med återkoppling')
  await open(reply)
  await page.getByText(/Tydlig skillnad/).waitFor()
  await btn('Till studion')
  await teacher()
  await btn('Skapa uppgift')
  const repeat = decode(await getFile('Spara och hämta elevkopia'))
  assert.deepEqual(repeat.lesson.done, [])
  assert(!repeat.lesson.feedback && !repeat.lesson.response)
  await page.setViewportSize({ width: 1024, height: 650 })
  await btn('Textstudio')
  await shot('small07')
  await btn('Spela')
  await by('Pausa').waitFor()
  await btn('Stoppa')
  await btn('Projektmallar')
  await page.locator('.templates').getByText('Vers och refräng', { exact: true }).click()
  await btn('Till studion')
  await btn('Låtstruktur')
  await btn('Vers')
  await btn('Duplicera del 1')
  await field('Namn på del 2').fill('Refräng')
  await btn('Byt färg på del 2')
  await btn('Klar')
  await btn('Textstudio')
  for (const index of [1, 2]) {
    await field('Text för låtdel').selectOption({ index })
    await field('Ackord för texten').fill('C   |   G   |   Am   |   F')
    if (index === 1) await field('Låttext').fill('Sista bussen lämnar stan\nVi går hem när solen vaknar')
  }
  await teacher()
  await field('Uppgiftens namn').fill('Sista bussen – gör en refräng')
  await page
    .getByRole('textbox', { name: 'Mål och instruktioner' })
    .fill(
      'Gör så att refrängen känns annorlunda än versen, trots att ackorden är samma. Arbeta i 30 minuter.',
    )
  await field('Deluppgift 1').fill(
    'Lyssna på de åtta takterna. Öppna Text och välj Vers. Läs texten i takt med musiken.',
  )
  await field('Deluppgift 2').fill(
    'Välj Refräng i Text. Skriv två rader och upprepa ett ord som du vill att lyssnaren ska minnas.',
  )
  await field('Deluppgift 3').fill(
    'Klicka på Refräng ovanför tidslinjen. Lägg till en egen melodi med rösten, skärmtangenterna eller MIDI.',
  )
  await btn('Lägg till steg')
  await field('Deluppgift 4').fill(
    'Jämför Före och Efter i Master. Beskriv vad som skiljer refrängen från versen. Hämta ditt elevsvar.',
  )
  const example = await getFile('Spara och hämta elevkopia')
  await open(example)
  await btn('Till studion')
  await btn('Textstudio')
  await field('Text för låtdel').selectOption({ index: 1 })
  assert.match(await field('Låttext').inputValue(), /Sista bussen/)
  assert.equal(await page.locator('.clip').count(), 6)
  await page.getByLabel('Följ låten').check()
  await btn('Gå till Refräng · del 2')
  await page.waitForFunction(() => document.querySelector('[aria-label="Låttext"]').value === '')
  await btn('Till början')
  await page.waitForFunction(() =>
    document.querySelector('[aria-label="Låttext"]').value.startsWith('Sista bussen'),
  )
  for (const width of [1366, 1280, 1152, 1024, 991, 950, 1024]) {
    await page.setViewportSize({ width, height: width > 1100 ? 768 : 650 })
    await page.waitForTimeout(100)
    const dimensions = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      window.scrollX,
      document.querySelector('.title').clientWidth,
      document.querySelector('.export').getBoundingClientRect().right,
    ])
    console.log(width, dimensions)
    assert.equal(dimensions[0], width)
    assert.equal(dimensions[1], 0)
    assert(dimensions[2] > 50 && dimensions[3] <= width)
  }
  await shot('sista-bussen')
  const demoMix = await mix()
  assert(demoMix.subarray(44).some((b) => b))
  fs.writeFileSync('checks/Sista-bussen.najad', example)
  const fixture = decode(example)
  fixture.tracks[0].automation = {
    Volym: {
      points: [
        [0, 0.1],
        [8, 0.3],
        [16, 0.7],
        [24, 0.8],
        [32, 0.9],
      ],
    },
  }
  const intro = Buffer.from(example.subarray(0, 8))
  const header = Buffer.from(JSON.stringify({ song: fixture, index: [] }))
  intro.writeUInt32LE(header.length, 4)
  await open(Buffer.concat([intro, header]))
  await btn('Till studion')
  await btn('Redigera låtdelar')
  await btn('Flytta upp del 2')
  await btn('Duplicera del 1')
  await btn('Klar')
  const remap = await save()
  const points = decode(remap).tracks[0].automation.Volym.points
  assert.deepEqual(
    [8, 24, 40].map((n) => points.find(([x]) => x === n)[1]),
    [0.8, 0.8, 0.3],
  )
  await open(remap)
  await btn('Till studion')
  assert.deepEqual(decode(await save()).tracks[0].automation.Volym.points, points)
  console.log('Automationskurvor följer flytt, kopiering och filöverföring.')
  assert.deepEqual(errors, [])
  console.log('Elevkopia, svar, återkoppling, återanvändning och WAV efter filöverföring OK')
} catch (err) {
  await shot('school-error')
  throw err
} finally {
  await browser.close()
  await server.close()
}
