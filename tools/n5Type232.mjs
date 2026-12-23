import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseMidi } from 'midi-file'

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0231' : 'dist' },
  preview: { host: '127.0.0.1', port: 4294, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.keys = []
    const post = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (m, ...args) {
      if (m?.type === 'on' || m?.type === 'off') window.keys.push([m.type, m.id, performance.now()])
      return post.call(this, m, ...args)
    }
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const download = async (action) => {
    const [file] = await Promise.all([page.waitForEvent('download'), action()])
    return readFile(await file.path())
  }
  async function checkTrack(n5) {
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    const icon = await page.locator('.row.track .instrument svg').first().getAttribute('class')
    await click('Exportera')
    const bytes = await download(() => page.getByText('Najad-projekt', { exact: true }).click())
    const t = JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song.tracks[0]
    await click('Exportera')
    await page.getByText('MIDI-fil', { exact: true }).click()
    const data = parseMidi(await download(() => click('Hämta MIDI-fil'))).tracks.flat()
    const program = data.find((e) => e.type === 'programChange').programNumber
    const notes = data.filter((e) => e.type === 'noteOn').map((e) => e.noteNumber)
    console.log({ icon, kind: t.kind, voice: t.clips[0].sound.voice, program, notes })
    assert.equal(!!t.instrument, n5)
    assert.equal(t.kind, n5 && !old ? 3 : 2)
    assert.match(icon, n5 && !old ? /audio-lines/ : /piano/)
    assert.equal(program, n5 && !old ? 80 : 0)
    assert.equal(t.clips[0].sound.voice, 'Flygel')
    assert.deepEqual(
      notes,
      t.clips[0].sound.notes.map((n) => n[1]),
    )
    return t.clips[0].sound
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await click('Spela instrument')
  await click('N-5')
  await field('Förinställning N-5').selectOption({ label: 'Bas' })
  await field('Volymkurva Anslag').press('End')
  assert.equal(Number(await field('Volymkurva Anslag').inputValue()), 3)
  for (const key of ['Enter', 'Space']) {
    await page.evaluate(() => (window.keys = []))
    await page.locator('.keyboard button').first().press(key)
    await page.waitForFunction(() => window.keys.some((m) => m[0] === 'off'))
    const events = await page.evaluate(() => window.keys)
    assert.deepEqual(
      events.map((m) => m[0]),
      ['on', 'off'],
    )
    assert.equal(events[0][1], events[1][1])
    const duration = events[1][2] - events[0][2]
    console.log({ key, duration })
    assert(old ? duration < 1000 : duration >= 3000)
  }
  await click('Steginmatning')
  await page.keyboard.press('a')
  await click(/^Steginmatning/)
  await click('Lägg till i låten')
  const original = await checkTrack(true)
  await page.reload()
  await ready()
  await page.locator('.clip').first().press('F2')
  await click('Använd klippklanger')
  await click('Spara ändringar')
  assert.deepEqual(await checkTrack(false), original)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
