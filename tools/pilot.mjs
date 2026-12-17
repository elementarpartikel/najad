import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const port = 4186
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
const decode = (b) => JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4))).song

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
try {
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await btn('Lägg till Norrsken · Melodi')
  await page.locator('.clip').waitFor()
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()

  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  page.setDefaultTimeout(5800)
  await by('Musikskola').waitFor()

  const noOverflow = async () =>
    assert(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await key('Tab')
  assert(await by('Hoppa till tidslinjen').evaluate((el) => el === document.activeElement))
  await key('Enter')
  assert(
    await page
      .locator('.clip')
      .first()
      .evaluate((el) => el === document.activeElement),
  )
  await key('Enter')
  await key('F2')
  await page.locator('dialog').waitFor()
  await key('Escape')
  await btn('Arkiv')
  await btn('Tillgänglighet')
  await shot('access10')
  for (const box of await page.locator('dialog input[type=checkbox]').all()) await box.check()
  await noOverflow()
  await page.reload()
  await page.locator('html.still.moreContrast.largeRead.visual').waitFor()
  // Reload starts a new service worker check. The pilot requires the
  // current page to be ready, even if the previous page already was.
  await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  await btn('Musikskola')
  await btn('Åk 1–3')
  await page.locator('.soundGuide').waitFor()
  await shot('contrast10')
  await noOverflow()
  await btn('Stäng')
  await btn('Arkiv')
  await btn('Tillgänglighet')
  for (const box of (await page.locator('dialog input[type=checkbox]').all()).slice(0, 3)) await box.uncheck()
  await btn('Stäng')
  console.log('Keyboard, access settings, persistence OK')
  await teacher()
  await btn('Pilot')
  await btn('Kör kontroll med ljud')
  await page.locator('dialog input[type=checkbox]').check({ timeout: 20000 })
  await page.getByText('Grundkontrollen är klar.', { exact: false }).waitFor()
  await shot('pilot10')
  const [guide] = await Promise.all([
    ctx.waitForEvent('page'),
    page.locator('a[href="./pilot.html"]').click(),
  ])
  await guide.locator('article').last().waitFor()
  assert.equal(await guide.locator('article').count(), 4)
  await guide.emulateMedia({ media: 'print' })
  await guide.setViewportSize({ width: 680, height: 1009 })
  const heights = await guide.locator('article').evaluateAll((nodes) => nodes.map((el) => el.offsetHeight))
  console.log('A4, höjd per sida med 15 mm marginal', heights)
  assert(heights.every((h) => h < 1009))
  await guide.close()
  await btn('Lektionsbank')
  await noOverflow()
  await shot('bank10')
  const files = []
  const output = process.argv.includes('--publish') ? 'pilot' : 'checks/pilot'
  fs.mkdirSync(output, { recursive: true })
  fs.copyFileSync('public/pilot.html', output + '/Pilotguide.html')
  const grades = ['Åk 1–3', 'Åk 4–6', 'Åk 7–9']
  for (const grade of grades) {
    await btn(grade)
    assert.equal(await page.locator('.planList article').count(), 2)
    for (const button of await by('Hämta lektionsfil').all()) {
      const [f] = await Promise.all([page.waitForEvent('download'), button.click()])
      const data = fs.readFileSync(await f.path()),
        song = decode(data)
      assert(song.tracks.length && song.lesson.task.exercise !== undefined)
      files.push(data)
      await f.saveAs(output + '/' + grade + ' - ' + f.suggestedFilename())
    }
  }
  await by('Öppna som nytt projekt').last().click()
  await page.locator('dialog').waitFor({ state: 'detached' })
  await btn('Lektionsuppgift')
  await by('Öva · Transponera').waitFor()
  await btn('Till studion')
  for (const file of files.slice(1)) {
    await open(file)
    await btn('Till studion')
  }
  await open(files[0])
  await btn('Öva · Två klappar')
  await btn('Rytmsteg 1')
  await btn('Rytmsteg 5')
  await btn('Kontrollera svar')
  await btn('Använd i låten')
  await btn('Lektionsuppgift')
  await by('Klar · Två klappar').waitFor()
  await field('Elevkod (valfri)').fill('B07')
  await field('Min reflektion').fill('Klapp på ett och tre.')
  await page.locator('.lesson button').first().click()
  const response = await getFile('Hämta elevsvar')
  const answer = decode(response)
  assert.equal(answer.lesson.code, 'B07')
  assert.equal(answer.tracks.length, 2)
  assert.equal(answer.lesson.done.length, 1)
  assert.equal(answer.tracks[1].clips[0].sound.notes[0][3], 1)
  const legacyNotes = decode(response)
  legacyNotes.tracks[1].clips[0].sound.notes[0][3] = null
  const body = Buffer.from(JSON.stringify({ song: legacyNotes, index: [] }))
  const legacy = Buffer.concat([response.subarray(0, 8), body])
  legacy.writeUInt32LE(body.length, 4)
  await btn('Till studion')
  await teacher()
  await btn('Elevsvar')
  const upload = (buffer, i) => ({
    name: 'Svar' + i + '.najad',
    mimeType: 'application/octet-stream',
    buffer,
  })
  await page
    .locator('.inbox input')
    .setInputFiles([response, Buffer.from('bad'), legacy, ...files].map(upload))
  await page.getByText(/Ogiltig fil eller/).waitFor()
  assert.equal(await page.locator('.inbox details').count(), 8)
  await page.locator('.inbox summary').first().click()
  await btn('Lyssna på början · upp till 30 s')
  await btn('Stoppa uppspelning')
  await field('Kommentar till svar 1').fill('Fin puls!')
  await shot('inbox10')
  const csv = (await getFile('Hämta översikt (CSV)')).toString()
  assert(csv.includes('Kod-B07;1;3;Ja;Ja;Ja') && !csv.includes('Klapp'))
  const feedback = await getFile('Hämta med återkoppling')
  assert.equal(decode(feedback).lesson.feedback, 'Fin puls!')
  await btn('Stäng')
  await open(feedback)
  await page.getByText('Fin puls!').waitFor()
  await btn('Till studion')
  console.log('Offline guide, preflight, six projects, linked practice, feedback, invalid file, CSV OK')
  await btn('Musikskola')
  await btn('Åk 4–6')
  await shot('academy10')
  const solutions = [
    [1, 5],
    'Andra',
    'Första',
    'Eko B',
    'Tre',
    [1, 2, 3, 5, 6, 7],
    'Samtidigt',
    'Två',
    [2, 5, 8],
    'Liten ters',
    'E',
    'ABBA',
    'D–E–F♯',
    'C-dur',
  ]
  for (const [i, s] of solutions.entries()) {
    if (i === 0 || i === 4 || i === 8) await btn(grades[i / 4])
    await page.locator('.schoolSteps button').nth([0, 2, 4, 7, 0, 1, 3, 5, 1, 2, 3, 5, 6, 7][i]).click()
    await btn('Lyssna på förebilden')
    if (Array.isArray(s)) for (const n of s) await btn('Rytmsteg ' + n)
    else await btn(s)
    await btn('Kontrollera svar')
    await page.locator('.classroom .correct').waitFor()
    await noOverflow()
  }
  await page.locator('.ageBar').getByRole('button', { name: 'Alla', exact: true }).click()
  await page.getByText('14 av 24 klara').waitFor()
  await btn('Stäng')
  await teacher()
  await btn('Skapa uppgift')
  await page.locator('.teacher select').selectOption({ label: 'Hitta pausen' })
  const taskCopy = decode(await getFile('Spara och hämta elevkopia'))
  assert.equal(taskCopy.lesson.task.exercise, 14)
  for (const k of ['code', 'feedback', 'response', 'practised']) assert(!Object.hasOwn(taskCopy.lesson, k))
  assert.deepEqual(taskCopy.lesson.done, [])
  await teacher()
  await btn('Elevsvar')
  const submissions = Array.from({ length: 41 }, (_, i) => {
    const song = decode(response)
    song.lesson.code = 'P' + String(i + 1).padStart(2, '0')
    song.tracks[0].volume = (i + 1) / 50
    const body = Buffer.from(JSON.stringify({ song, index: [] }))
    const buffer = Buffer.concat([response.subarray(0, 8), body])
    buffer.writeUInt32LE(body.length, 4)
    return upload(buffer, i)
  })
  await page.locator('.inbox input').setInputFiles(submissions)
  await page.getByText('Välj högst 40 filer åt gången.').waitFor()
  await page.locator('.inbox input').setInputFiles(submissions.slice(0, 40))
  await page.locator('.inbox details').nth(39).waitFor()
  assert.equal(await page.locator('.inbox summary').filter({ hasText: 'Dubblett' }).count(), 0)
  assert.equal(
    await page
      .locator('.inbox summary')
      .filter({ hasText: /P\d{2}/ })
      .count(),
    40,
  )
  await btn('Rensa listan')
  assert.equal(await page.locator('.inbox details').count(), 0)
  // Remove just the guide in this temporary browser context to simulate an incomplete install.
  assert(
    await page.evaluate(async () => {
      const [key] = await caches.keys()
      return (await caches.open(key)).delete('./pilot.html')
    }),
  )
  await btn('Pilot')
  await btn('Kör kontroll med ljud')
  await page.getByText(/Offlinepaketet kunde inte verifieras/).waitFor({ timeout: 120000 })
  assert.equal(await page.locator('.pilotPanel input[type=checkbox]').count(), 0)
  console.log('Clean copy, relinked assignment, 40 submissions and incomplete cache warning OK')
  assert.deepEqual(errors, [])
  console.log('14 new exercises in three levels OK')
} catch (err) {
  await shot('pilot-error')
  console.log((await page.locator('body').innerText()).slice(-790))
  throw err
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
