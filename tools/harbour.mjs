import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const port = 4182
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
const page = await ctx.newPage()
const cdp = await ctx.newCDPSession(page)
await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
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
const power = (b, at) => {
  let sum = 0
  for (let i = at; i < at + 2000; i++) sum += Math.abs(b.readInt16LE(44 + 4 * i))
  return sum / 2000
}
const fresh = async () => {
  await btn('Arkiv')
  await btn('Nytt projekt')
  await btn('Skapa nytt')
}
function wave() {
  const b = Buffer.alloc(44 + 44100 * 4)
  b.write('RIFF')
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(44100, 24)
  b.writeUInt32LE(88200, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(b.length - 44, 40)
  for (let i = 0; i < 88200; i++)
    b.writeInt16LE(
      Math.round((i < 65000 ? 10000 : 40) * Math.sin((i * 2 * Math.PI * 228) / 44100)),
      44 + i * 2,
    )
  return { name: 'Testton.wav', mimeType: 'audio/wav', buffer: b }
}
try {
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })

  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  page.setDefaultTimeout(5800)
  await by('Musikskola').waitFor()
  await shot('studio09-small')
  await page.setViewportSize({ width: 1366, height: 768 })
  await shot('studio09')
  await page.setViewportSize({ width: 1024, height: 650 })
  await fresh()
  await by('Lägg till Boom Bap').waitFor()
  assert.equal(await by('Loopar').getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('.clip, .sketch, dialog').count(), 0)
  await shot('start10-small')
  await page.setViewportSize({ width: 1366, height: 768 })
  await shot('start10')
  await btn('Lyssna på Boom Bap')
  await btn('Stoppa Boom Bap')
  await btn('Lägg till Boom Bap')
  assert.equal(decode(await save()).tracks[0].clips[0].sound.name, 'Boom Bap')
  assert.equal(await page.locator('.startSurface').count(), 0)
  await btn('Ångra (Ctrl+Z)')
  await btn('Stäng ljudbibliotek')
  await page.setViewportSize({ width: 800, height: 600 })
  await shot('start10-narrow')
  await btn('Hitta loopar')
  await field('Sök loopar och ljud').waitFor()
  await page.waitForFunction(() => document.activeElement?.matches('.libTop .search input'))
  await btn('Lägg till Boom Bap')
  assert.equal(await page.locator('.clip').count(), 1)
  await page.setViewportSize({ width: 1366, height: 768 })
  await fresh()
  await btn('Instrument')
  await field('Sök loopar och ljud').fill('Flygel')
  await btn('Hitta loopar')
  assert.equal(await by('Loopar').getAttribute('aria-pressed'), 'true')
  assert.equal(await field('Sök loopar och ljud').inputValue(), '')
  await btn('Spela synth')
  await by('Steginmatning').waitFor()
  await btn('Stäng')
  await btn('Öppna trummaskin')
  await by('Steginmatning').waitFor()
  await btn('Stäng')
  await page
    .locator('.sound')
    .filter({ has: by('Lägg till Boom Bap') })
    .dragTo(page.locator('.startSurface h2'))
  await page.locator('.clip').waitFor()
  await btn('Musikskola')
  await btn('Lyssna på förebilden')
  await btn('Rytmsteg 1')
  await btn('Kontrollera svar')
  await page.getByText(/hoppa över/).waitFor()
  await shot('school09')
  const solutions = [
    [1, 3, 5, 7],
    'Uppåt',
    'Klockor',
    'Starkare',
    [2, 4, 6, 8],
    'Moll',
    'Oktav',
    'Bas',
    [1, 4, 7],
    'Fras C',
  ]
  for (const [i, s] of solutions.entries()) {
    if (i) await btn('Fortsätt')
    if (Array.isArray(s)) {
      for (const n of s) if (i || n !== 1) await btn('Rytmsteg ' + n)
      await btn('Lyssna på din rytm')
    } else {
      await btn('Jämför ' + s)
      await btn(s)
    }
    await btn('Kontrollera svar')
    await page.locator('.classroom .correct').waitFor()
  }
  await btn('Använd i låten')
  assert.equal(decode(await save()).tracks.length, 2)
  await page.reload()
  await btn('Musikskola')
  await page.getByText('10 av 24 klara').waitFor()
  await btn('Stäng')
  console.log('Direktstart med bibliotek, tio övningar, fel och rätt svar, lokal progression OK')
  await fresh()
  await btn('Ljudpaket')
  assert.equal(await page.locator('.bundle').count(), 36)
  await field('Sök loopar och ljud').fill('House')
  await btn('Lyssna på paket Strandlinje')
  await btn('Stoppa paket Strandlinje')
  await btn('Lägg till paket Strandlinje')
  await shot('coast09')
  const pack = decode(await save())
  assert.equal(pack.tracks.length, 4)
  assert(power(await mix(), 7000) > 1)
  await field('Sök loopar och ljud').fill('')
  const names = await page
    .locator('.packName b')
    .evaluateAll((nodes) => nodes.slice(12).map((n) => n.firstChild.textContent))
  for (const name of names.slice(1)) await btn('Lägg till paket ' + name)
  const all = decode(await save())
  assert.equal(all.tracks.length, 96)
  assert.equal(new Set(all.tracks.map((t) => t.clips[0].sound.name)).size, 96)
  assert(
    all.tracks.every((t) =>
      t.clips[0].sound.notes.every(([x, n, l]) => x >= 0 && x + l <= 32 && l > 0 && n >= 0 && n <= 127),
    ),
  )
  console.log('24 fyrspårspaket, sökning, förhandslyssning och ljudrendering OK')
  await btn('Visa versionshistorik')
  assert.equal(await page.locator('.revisionList>div').count(), 12)
  await btn('Stäng')
  await fresh()
  await page.locator('input[type=file]').first().setInputFiles(wave())
  await page.locator('.clip').first().waitFor()
  const original = await save()
  await btn('Sångstudio')
  await page.locator('.voiceShape').waitFor()
  await field('Skala för tonhöjd').selectOption({ label: 'C dur' })
  await field('Tonhöjdskorrigering').press('End')
  await field('Körstämma').selectOption('2')
  await page.getByLabel('Eget körspår').check()
  await btn('Bearbeta röst')
  await page.getByText(/Tonhöjd hittades/).waitFor()
  await shot('choir09')
  await btn('Lägg till körspår')
  const duet = await save()
  const duetSong = decode(duet)
  assert.equal(duetSong.tracks.length, 2)
  const raw = duet.subarray(8 + duet.readUInt32LE(4) + wave().buffer.length)
  const step = raw.readUInt16LE(22) * 2
  const val = (i) => raw.readInt16LE(44 + step * i)
  let crossings = 0
  for (let i = 9000; i < 53100; i++) if (val(i) > 0 && val(i - 1) <= 0) crossings++
  console.log('Körstämma', crossings, 'Hz')
  assert(Math.abs(crossings - 262) < 4)
  await btn('Visa versionshistorik')
  await field('Versionsnamn').fill('Två röster')
  await btn('Spara version')
  await page.getByText('Två röster', { exact: true }).waitFor()
  await shot('history09')
  await btn('Stäng')
  await btn('Ta bort klipp')
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.reload()
  await btn('Visa versionshistorik')
  const named = page.locator('.revisionList>div').filter({ hasText: 'Två röster' })
  page.once('dialog', (d) => d.accept())
  const automatic = page.locator('.revisionList>div').first()
  assert.match(await automatic.innerText(), /Före ändring av klipp/)
  await automatic.getByText('Återställ').click()
  const restored = await save()
  assert.deepEqual(restored, duet)
  await btn('Ångra (Ctrl+Z)')
  assert.equal(await page.locator('.clip').count(), 1)
  await btn('Visa versionshistorik')
  await named.getByText('Öppna kopia').click()
  await page
    .getByText(/Namnlöst projekt \(återställd\)/)
    .first()
    .waitFor()
  assert.equal(await page.locator('.clip').count(), 2)
  await btn('Mina projekt')
  await shot('projects09')
  await btn('Stäng')
  await btn('Visa versionshistorik')
  assert.equal(await page.locator('.revisionList>div').count(), 0)
  await btn('Spara version')
  await by('Rensa historiken').waitFor()
  page.once('dialog', (d) => d.accept())
  await btn('Rensa historiken')
  await by('Rensa historiken').waitFor({ state: 'detached' })
  await btn('Stäng')
  assert.deepEqual(decode(await save()).tracks, duetSong.tracks)
  console.log('Återställning med två ljudfiler byte för byte, ångra och separat kopia OK')
  assert.deepEqual(errors, [])
} catch (e) {
  await shot('harbour-error')
  console.log((await page.locator('dialog').allTextContents()).join('').slice(0, 320))
  throw e
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
