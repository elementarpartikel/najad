import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const server = await preview({ preview: { port: 4191, host: '127.0.0.1', strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err)
  })
  const by = (name) => page.getByRole('button', { name, exact: true })
  const btn = (name) => by(name).click()
  const shot = (name) => page.screenshot({ path: 'checks/' + name + '.png' })
  const save = async (name) => {
    await btn('Exportera')
    const [f] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText(name, { exact: true }).click(),
    ])
    return fs.readFileSync(await f.path())
  }
  const fresh = async () => {
    await btn('Arkiv')
    await btn('Nytt projekt')
    await btn('Skapa nytt')
  }
  const fx = ['Reverb', 'Delay', 'EQ', 'Distortion', 'Kompressor', 'Chorus']
  await page.goto('http://127.0.0.1:4191/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await ctx.setOffline(true)
  page.setDefaultTimeout(5000)
  try {
    await fresh()
    await shot('welcome')
    await btn('Tonart')
    await page.locator('select[name=key]').selectOption('D dur')
    await page.locator('select[name=meter]').selectOption('3/4')
    await btn('Spara')
    await btn('Lägg till spår')
    await shot('chooser')
    await page.getByText('Gitarr', { exact: true }).last().click()
    await btn('Steginmatning')
    await page.keyboard.press('a')
    await page.keyboard.press('w')
    await page.keyboard.press('s')
    await btn('Spela F4')
    await page.getByLabel('Klang', { exact: true }).press('ArrowLeft')
    await shot('keys')
    await btn('Lägg till i låten')
    const wav = 'WAV · färdig mix'
    const dry = await save(wav)
    assert(Math.abs(dry.length - 44 - 44100 * 4 * 3.6) < 6)
    assert(dry.subarray(44).some((b) => b))
    await btn('Effektbibliotek')
    await btn('Spela')
    for (const e of fx) {
      await btn('Lägg till ' + e)
      if (e === 'Delay') await shot('effects')
    }
    await page.getByLabel('Mängd Reverb').press('ArrowRight')
    await btn('Aktivera Delay')
    await btn('Stoppa')
    const project = await save('Najad-projekt')
    const header = JSON.parse(project.subarray(8, 8 + project.readUInt32LE(4)))
    const track = header.song.tracks[0]
    assert.equal(track.effects.length, 6)
    assert.equal(track.effects[0].amount, 0.41)
    assert.equal(track.effects[1].bypass, true)
    assert.equal(track.clips[0].sound.tone, 0.99)
    assert.deepEqual(track.clips[0].sound.notes, [
      [0, 46, 2],
      [2, 47, 2],
      [4, 48, 2],
      [6, 63, 2],
    ])
    console.log('Keyboard, halvtoner, steginmatning, klang, 3/4 och sex effekter OK')
    const wet = await save(wav)
    assert(!wet.equals(dry) && wet.subarray(44).some((b) => b))
    await fresh()
    await page
      .locator('input[type=file]')
      .last()
      .setInputFiles({ name: 'studio.najad', mimeType: 'application/octet-stream', buffer: project })
    await page.locator('.clip').waitFor()
    // A blank project now opens the loop library even if the previous song showed effects.
    await btn('Effektbibliotek')
    assert.equal(await page.locator('.processor').count(), 6)
    assert.equal(await by('Tonart').textContent(), 'TonartD dur')
    assert.equal(await by('Taktart').textContent(), '3/4')
    for (const e of fx) await btn('Ta bort ' + e)
    assert((await save(wav)).equals(dry))
    console.log('Effekter ändrar WAV. Originalmixen återställs exakt efter import och borttagning.')
    const handle = by('Flytta loopslut')
    const box = await handle.boundingBox()
    const len = (await page.locator('.region').boundingBox()).width
    await page.mouse.move(box.x + 6, box.y + 6)
    await page.mouse.down()
    await page.mouse.move(box.x + 6 - (len * 5) / 6, box.y + 6, { steps: 6 })
    await page.mouse.up()
    const size = (await page.locator('.region').boundingBox()).width
    assert(Math.abs(size - len / 6) < 1)
    await btn('Metronom')
    await btn('Spela')
    await by('Pausa').waitFor()
    await page.waitForTimeout(1370)
    const t = await page.locator('.timer').textContent()
    assert(t < '00:00:61' && t !== '00:00:00', t)
    await btn('Stoppa')
    await page.getByText('Sparat lokalt').waitFor()
    await page.reload()
    await page.getByText('Redo offline').waitFor()
    assert(Math.abs((await page.locator('.region').boundingBox()).width - size) < 1)
    console.log('Markerad loop upprepas med metronom och sparas lokalt.')
    await page.setViewportSize({ width: 1024, height: 690 })
    await btn('Spela instrument')
    await shot('smallKeys')
    await btn('Stäng')
    await btn('Öppna trummaskin')
    await btn('Steginmatning')
    await page.keyboard.press('a')
    await btn('Lägg till i låten')
    assert.equal(await page.locator('.clip').count(), 2)
    await btn('Ljudpaket')
    await btn('Lyssna på paket Norrsken')
    await btn('Stoppa paket Norrsken')
    await btn('Lägg till paket Norrsken')
    assert.equal(await page.locator('.clip').count(), 6)
    await btn('Ångra (Ctrl+Z)')
    assert.equal(await page.locator('.clip').count(), 2)
    await fresh()
    await btn('Hitta loopar')
    assert.equal(await by('Loopar').getAttribute('aria-pressed'), 'true')
    console.log('Trumplattor, paket med fyra spår, ångra och genväg till loopar OK')
    assert.deepEqual(errors, [])
  } catch (err) {
    await shot('studio-fail')
    throw err
  }
} finally {
  await browser.close()
  await server.close()
}
