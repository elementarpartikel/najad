import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const bass = {
  kind: 1,
  name: 'Testbas',
  category: 'Bas',
  voice: 'Pulsbas',
  beats: 4,
  notes: [
    [0, 40, 3, 0.8],
    [4, 43, 2, 0.6],
    [8, 41, 5, 0.9],
  ],
}
const original = {
  version: 1,
  title: 'Klangprovet',
  bpm: 105,
  master: 0.8,
  tracks: [
    {
      id: 'bas',
      name: 'Bas',
      kind: 1,
      volume: 0.75,
      mute: false,
      solo: false,
      pan: 0,
      clips: [{ id: 'a', start: 0, offset: 0, len: 4, sound: bass }],
    },
  ],
}
const server = await preview({
  build: { outDir: process.argv.includes('--isolated') ? 'checks/panel200/dist' : 'dist' },
  preview: { host: '127.0.0.1', port: 47203, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const normal = { width: 1024, height: 650 }
  const context = await browser.newContext({ viewport: normal, hasTouch: true })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  if (process.argv.includes('--slow')) {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  }
  page.setDefaultTimeout(15000)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const control = (name) => page.getByLabel(name, { exact: true })
  const open = async () => {
    await page.locator('[data-clip="a"]').press('F2')
    await button('Syntstudio').press('Enter')
    assert(await button('Prova ton').evaluate((b) => document.activeElement === b))
  }
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const screen = async (id) => {
    if (process.argv.includes('--screens'))
      await page.screenshot({ path: 'checks/synthPanel200-' + id + '.png' })
  }
  const body = Buffer.from(JSON.stringify({ song: original, index: [] }))
  const header = Buffer.from('NAJ1....')
  header.writeUInt32LE(body.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Testbas.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([header, body]),
  })
  await page.locator('.title').getByText(original.title, { exact: true }).waitFor()
  await saved()
  await click('Enkelt läge')
  const instrument = control('Instrument')
  const preset = control('Förinställning')
  const cutoff = control('Filter')
  const attack = control('Anslag')
  const favorite = control('Välj favorit')
  const name = control('Favoritnamn')
  const panel = page.getByRole('region', { name: 'Syntstudio' })
  await open()
  await screen('open')
  await button('Prova ton').tap()
  assert.equal(await instrument.inputValue(), bass.voice)
  assert(await button('Ångra toner').isDisabled())
  await button('Fäll ihop Syntstudio').press('Enter')
  assert(await button('Syntstudio').evaluate((b) => document.activeElement === b))
  await button('Syntstudio').tap()
  await attack.press('ArrowRight')
  assert.equal(await instrument.inputValue(), 'Najad Synth 1')
  await attack.press('Control+z')
  assert.equal(await instrument.inputValue(), bass.voice)
  await attack.press('Control+y')
  assert.equal(await instrument.inputValue(), 'Najad Synth 1')
  await preset.selectOption({ label: 'Bas · Syra' })
  await click('Lyssna')
  const stop = page.locator('.edTransport').getByRole('button', { name: 'Stoppa', exact: true })
  await stop.waitFor()
  const before = await cutoff.inputValue()
  const box = await cutoff.boundingBox()
  const drag = (fraction, steps) =>
    page.mouse.move(box.x + box.width * fraction, box.y + box.height / 2, { steps })
  await drag(0.1, 1)
  await page.mouse.down()
  await drag(0.6, 8)
  await page.mouse.up()
  const after = await cutoff.inputValue()
  assert.notEqual(after, before)
  await attack.press('ArrowRight')
  assert.equal(await attack.inputValue(), '5')
  await stop.click()
  await click('Ångra toner')
  assert.equal(await attack.inputValue(), '4')
  await click('Ångra toner')
  assert.equal(await cutoff.inputValue(), before)
  await click('Gör om toner')
  assert.equal(await cutoff.inputValue(), after)
  await button('Fördjupning').tap()
  await screen('all')
  assert.equal(await panel.getByRole('slider').count(), 11)
  await control('Vågform').selectOption({ label: 'Fyrkant' })
  await control('FM-djup').press('ArrowRight')
  await page.setViewportSize({ width: 512, height: 400 })
  await page.evaluate(() => document.documentElement.classList.add('largeRead', 'moreContrast'))
  await button('Mina klanger').tap()
  await name.fill('Mjuk bas')
  await name.press('Enter')
  await panel.getByText('Favoriten sparades.').waitFor()
  await favorite.selectOption({ label: 'Mjuk bas' })
  await favorite.scrollIntoViewIfNeeded()
  await screen('small')
  assert(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  page.once('dialog', (d) => d.accept())
  await page.keyboard.press('Escape')
  await panel.waitFor({ state: 'hidden' })
  await page.setViewportSize(normal)
  await page.reload()
  await ready()
  await open()
  assert.equal(await instrument.inputValue(), bass.voice)
  await click('Mina klanger')
  await favorite.selectOption({ label: 'Mjuk bas' })
  await click('Prova favorit')
  assert.equal(await instrument.inputValue(), bass.voice)
  // Keep the first tab open on a removal prompt while the other one edits the favorite.
  await click('Ta bort favorit')
  const other = await context.newPage()
  other.on('pageerror', (err) => errors.push(err.message))
  await other.goto(page.url())
  await other.locator('[data-clip="a"]').press('F2')
  const press = (label) => other.getByRole('button', { name: label, exact: true }).click()
  await press('Syntstudio')
  await press('Mina klanger')
  await other.getByLabel('Välj favorit').selectOption({ label: 'Mjuk bas' })
  await other.getByLabel('Favoritnamn').fill('Egen bas')
  await press('Byt namn')
  await other.getByText('Favoriten har bytt namn.').waitFor()
  await panel.getByText(/Favoriten ändrades i en annan flik/).waitFor()
  assert.equal(await button('Ja, ta bort').count(), 0)
  await other.close()
  await favorite.selectOption({ label: 'Egen bas' })
  assert.equal(await instrument.inputValue(), bass.voice)
  await click('Använd favorit')
  assert.equal(await cutoff.inputValue(), after)
  await click('Ta bort favorit')
  await panel.getByRole('button', { name: 'Avbryt' }).press('Enter')
  assert.equal(await favorite.locator('option:checked').textContent(), 'Egen bas')
  await click('Ta bort favorit')
  await click('Ja, ta bort')
  await panel.getByText('Favoriten togs bort.').waitFor()
  await favorite.locator('option').filter({ hasText: 'Egen bas' }).waitFor({ state: 'detached' })
  assert.equal(await favorite.locator('option').count(), 1)
  assert.equal(await cutoff.inputValue(), after)
  await click('Spara ändringar')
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
  const { sound } = song.tracks[0].clips[0]
  assert.deepEqual(sound.notes, bass.notes)
  assert.equal(sound.kind, 1)
  assert.equal(sound.synth.cutoff, +after)
  assert.equal(sound.synth.wave, 'square')
  assert.equal(sound.synth.fm, 0.05)
  assert(!JSON.stringify(song).includes('Egen bas'))
  assert.deepEqual(errors, [])
  console.log('Syntstudio offline, bas, historik, favorit i två flikar, avbrott, pekning och export OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
