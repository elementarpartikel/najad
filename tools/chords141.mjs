import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const example = process.argv.includes('--example')
const port = 4330
const server = await preview({
  build: { outDir: old ? 'checks/version-0140' : 'dist' },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const key = async (name) => {
    await page.locator('.keyBtn').click()
    await page.locator('select[name=key]').selectOption(name)
    await click('Spara')
  }
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const title = page.locator('.clipTitle span').first()
  const download = async (label) => {
    await click('Exportera')
    const [file] = await Promise.all([
      page.waitForEvent('download', { timeout: 60000 }),
      page.getByText(label, { exact: true }).click(),
    ])
    return readFile(await file.path())
  }
  const openChords = async () => {
    await click('Ackordverktyg')
    await page.getByLabel('Ackordinstrument').selectOption('Poly Pluck')
    await page.getByLabel('Spelsätt', { exact: true }).selectOption({ label: 'Brutet ackord' })
  }
  await page.goto('http://127.0.0.1:' + port + '/')
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await openChords()
  await click('C – G – Am – F')
  for (const name of ['C', 'F', 'G', 'C']) await click('Lägg till ackord ' + name)
  await click('Lägg till ackordspår')
  const names = 'C · G · Am · F · C · F · G · C'
  const changed = 'F · C · Dm · B♭ · F · B♭ · C · F'
  assert.equal(await title.innerText(), names)
  await key('D moll')
  const current = await title.innerText()
  const bytes = await download('Najad-projekt')
  const song = JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
  const notes = song.tracks[0].clips[0].sound.notes
  assert.equal(song.tonality, 'D moll')
  assert.deepEqual(
    notes.slice(0, 3).map((n) => n[1] + 5),
    [53, 57, 60],
  )
  console.log('Poly Pluck efter tonartsbyte', current, 'första tre tonerna F A C')
  assert.equal(current, old ? names : changed)
  if (!old) {
    await page.reload()
    await ready()
    assert.equal(await title.innerText(), changed)
    await page.locator('.clip').first().press('F2')
    assert.equal(await page.getByLabel('Klippnamn').inputValue(), changed)
    await page.keyboard.press('Escape')
    await key('C dur')
    assert.equal(await title.innerText(), names)
    await click('Arkiv')
    await click('Nytt projekt')
    await click('Skapa nytt')
    await page.getByLabel('Sök loopar och ljud').fill('Rain Neon')
    await click('Lägg till Rain Neon')
    await openChords()
    await click('Dm – B♭ – Gm – A')
    await click('Lägg till ackordspår')
    await click('Byt projektnamn')
    await page.getByLabel('Värde', { exact: true }).fill('Poly Pluck och Rain Neon')
    await click('Spara')
    const archive = await download('Najad-projekt')
    const p = JSON.parse(archive.subarray(8, 8 + archive.readUInt32LE(4))).song
    assert.equal(p.title, 'Poly Pluck och Rain Neon')
    assert.equal(p.tracks[1].clips[0].len, p.tracks[0].clips[0].len)
    const pattern = p.tracks[1].clips[0].sound.notes
    const triads = Array.from({ length: 4 }, (_, i) =>
      pattern.slice(i * 8, i * 8 + 3).map((n) => (n[1] + 5) % 12),
    )
    assert.deepEqual(triads, [
      [2, 5, 9],
      [10, 2, 5],
      [7, 10, 2],
      [9, 1, 4],
    ])
    const wave = await download('WAV · färdig mix')
    assert.equal(wave.length, 44 + 176400 * 9.6)
    assert(wave.subarray(44).some((x) => x))
    if (example) {
      await writeFile('checks/Poly-Pluck-Rain-Neon.najad', archive)
      await writeFile('checks/Poly-Pluck-Rain-Neon.wav', wave)
    }
    await key('C dur')
    assert.equal(await page.locator('.clipTitle span').last().innerText(), 'Am · F · Dm · E')
    assert.equal(await page.locator('.clipKey').innerText(), 'Am')
    await click('Ångra (Ctrl+Z)')
    assert.equal(await page.locator('.clipTitle span').last().innerText(), 'Dm · B♭ · Gm · A')
    await key('C dur')
    await page.locator('input[accept=".najad"]').setInputFiles({
      name: 'Poly-Pluck-Rain-Neon.najad',
      mimeType: 'application/x-najad',
      buffer: archive,
    })
    await click('Öppna')
    await page.getByText('Dm · B♭ · Gm · A', { exact: true }).first().waitFor()
    assert.equal(await page.locator('.clipKey').innerText(), 'Dm')
    console.log('Poly Pluck och Rain Neon, tonartsbyte, ångra och WAV OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
