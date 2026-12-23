import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0231' : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4293, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
  })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Measure the actual output after the mixer. Keep the worklet, gain and filters intact.
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (...args) {
      const result = connect.apply(this, args)
      const ac = this.context
      if (ac instanceof AudioContext && args[0] === ac.destination) {
        if (window.probe?.context !== ac) {
          window.probe = ac.createAnalyser()
          probe.fftSize = 2048
        }
        connect.call(this, probe)
      }
      return result
    }
    window.rms = () => {
      const samples = new Float32Array(probe.fftSize)
      probe.getFloatTimeDomainData(samples)
      return Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length)
    }
  })
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const volume = field('Instrumentvolym')
  const open = () => click('Spela N-5 på N-5')
  const edit = () => page.locator('.clip').press('F2')
  const stop = () => page.locator('.edTransport').getByText('Stoppa', { exact: true }).click()
  async function archive() {
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const bytes = await readFile(await download.path())
    return JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song.tracks[0]
  }
  async function output() {
    await page.waitForFunction(() => window.probe && rms() > 0.0001)
    return page.evaluate(() => probe.context.currentTime)
  }
  async function sample(seconds = 0.2) {
    const until = await page.evaluate((s) => probe.context.currentTime + s, seconds)
    await page.waitForFunction((t) => probe.context.currentTime >= t, until)
    return page.evaluate(() => rms())
  }
  async function lowerAndRaise(label, remainsAudible) {
    const start = await output()
    const before = await sample()
    await volume.press('Home')
    const muted = await sample()
    await volume.press('End')
    const after = await sample()
    const elapsed = (await page.evaluate(() => probe.context.currentTime)) - start
    console.log(label, { before, muted, after, elapsed })
    assert(elapsed < 2.4, 'Mätningen måste rymmas i mönstrets första takt')
    assert(before > 0.0001 && after > 0.0001)
    assert(remainsAudible ? muted > 0.0001 : muted < 0.000001)
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await click('Spela instrument')
  await click('N-5')
  await volume.fill('37')
  await click('Skapa N-5-spår')
  const blank = await archive()
  await page.reload()
  await ready()
  await open()
  console.log(outDir, 'Tomt spår, 37 %', blank.instrumentLevel, await volume.inputValue())
  assert.equal(blank.clips.length, 0)
  assert.equal(blank.instrumentLevel, old ? undefined : 0.37)
  assert.equal(await volume.inputValue(), old ? '100' : '37')
  await page.keyboard.down('a')
  await lowerAndRaise('Hållen tangent', old)
  await page.keyboard.up('a')
  await volume.fill('65')
  await click('Spara spårklang')
  await open()
  assert.equal(await volume.inputValue(), old ? '100' : '65')
  if (old) await volume.fill('65')
  await click('N-5')
  await field('Notlängd').selectOption('8')
  for (const step of [0, 8]) await page.locator('[data-note="60"] [data-pos="' + step + '"]').click()
  await click('Lägg till på N-5')
  const track = await archive()
  const clip = track.clips[0]
  assert.equal(clip.sound.level, 0.65)
  assert.deepEqual(
    clip.sound.notes.map((n) => n.slice(0, 3)),
    [
      [0, 60, 8],
      [8, 60, 8],
    ],
  )
  await open()
  await click('Spela med låten')
  await lowerAndRaise('Komp på samma spår', true)
  await click('Stoppa låten')
  await volume.press('Home')
  await click('Spara spårklang')
  const saved = await archive()
  assert.deepEqual(saved.clips, track.clips)
  await page.reload()
  await ready()
  await open()
  console.log('Spår med klipp, 0 %', saved.instrumentLevel, await volume.inputValue())
  assert.equal(saved.instrumentLevel, old ? undefined : 0)
  assert.equal(await volume.inputValue(), old ? '100' : '0')
  await volume.press('Home')
  await page.keyboard.down('d')
  await page.waitForFunction(() => !!window.probe)
  assert((await sample()) < 0.000001)
  await volume.press('End')
  const raised = await sample()
  await page.keyboard.up('d')
  console.log('Hållen tangent från noll', raised)
  assert(old ? raised < 0.000001 : raised > 0.0001)
  await volume.press('Home')
  await click('Spara spårklang')
  await edit()
  assert.equal(await volume.inputValue(), '65')
  await click('Lyssna')
  await lowerAndRaise('N-5, Lyssna', old)
  await stop()
  await volume.fill('65')
  await click('Spela med låten')
  await lowerAndRaise('Redigerat klipp med låten', old)
  await click('Stoppa låten')
  await click('Använd klippklanger')
  await volume.fill('65')
  await click('Lyssna')
  await lowerAndRaise('Äldre klippklang, Lyssna', false)
  await stop()
  await volume.fill('65')
  await click('Spara ändringar')
  const restored = await archive()
  assert(!restored.instrument && !Object.hasOwn(restored, 'instrumentLevel'))
  assert.deepEqual(restored.clips[0].sound, clip.sound)
  assert.deepEqual(errors, [])
  console.log(old ? '0.23.1 reproducerat' : 'N-5 och klippklang OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
