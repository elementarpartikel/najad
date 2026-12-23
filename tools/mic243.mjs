import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { waitUntil } from './waitUntil.mjs'

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0242' : 'dist' },
  preview: { host: '127.0.0.1', port: 4385, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const context = await browser.newContext()
  const errors = []
  await context.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ac = new AudioContext()
      const osc = ac.createOscillator(),
        out = ac.createMediaStreamDestination()
      osc.connect(out)
      osc.start()
      return out.stream
    }
    window.chunks = 0
    const start = MediaRecorder.prototype.start
    MediaRecorder.prototype.start = function (...args) {
      this.addEventListener('dataavailable', (e) => {
        if (e.data.size) window.chunks++
      })
      return start.apply(this, args)
    }
    window.draftCounts = () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('najad-studio')
        request.onsuccess = () => {
          const db = request.result
          const keys = db.transaction('session').objectStore('session').getAllKeys()
          keys.onsuccess = () => {
            db.close()
            resolve(
              ['mic-info', 'mic-part'].map((prefix) => keys.result.filter((k) => k[0] === prefix).length),
            )
          }
          keys.onerror = request.onerror = reject
        }
      })
  })
  const url = server.resolvedUrls.local[0]
  async function open() {
    const page = await context.newPage()
    page.on('pageerror', (err) => errors.push(err.message))
    await page.goto(url)
    await page.locator('.offline.ok').waitFor({ timeout: 90000 })
    return page
  }
  let page = await open()
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await server.close()
  await context.setOffline(true)
  await page.reload()
  await click('Spela in')
  await page.waitForFunction(() => window.chunks >= 2)
  if (!old) await waitUntil(page, async () => (await draftCounts())[1] >= 2)
  console.log('Före avbrott', await page.evaluate(() => draftCounts()))
  await page.close({ runBeforeUnload: false })
  page = await open()
  assert.equal(await page.locator('.clip').count(), 0)
  if (old) {
    assert.deepEqual(await page.evaluate(() => draftCounts()), [0, 0])
    console.log('0.24.2 saknar räddningskopia')
  } else {
    const show = async () => {
      await click('Arkiv')
      await click('Avbrutna inspelningar')
    }
    await show()
    const [download] = await Promise.all([page.waitForEvent('download'), click('Hämta inspelning')])
    const bytes = await readFile(await download.path())
    const result = await page.evaluate(async (data) => {
      const ctx = new AudioContext()
      const audio = await ctx.decodeAudioData(Uint8Array.from(data).buffer)
      const signal = audio.getChannelData(0).some((v) => Math.abs(v) > 0.01)
      await ctx.close()
      return [audio.duration, signal]
    }, Array.from(bytes))
    assert(result[0] > 1 && result[1])
    assert.equal((await page.evaluate(() => draftCounts()))[0], 1)
    page.once('dialog', (d) => d.dismiss())
    await click('Ta bort kopian')
    assert.equal((await page.evaluate(() => draftCounts()))[0], 1)
    page.once('dialog', (d) => d.accept())
    await click('Ta bort kopian')
    await page.getByText('Inga avbrutna inspelningar finns här.').waitFor()
    await click('Klar')
    assert.deepEqual(await page.evaluate(() => draftCounts()), [0, 0])
    await click('Spela in')
    await waitUntil(page, async () => (await draftCounts())[1] > 0)
    await click('Stoppa')
    await page.locator('.clip').first().waitFor()
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    assert.deepEqual(await page.evaluate(() => draftCounts()), [0, 0])
    await page.reload()
    await page.locator('.clip').first().waitFor()
    await show()
    await page.getByText('Inga avbrutna inspelningar finns här.').waitFor()
    console.log('Ljud efter avbrott utan nät, sekunder', result[0], 'och vanlig sparning utan restkopia OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
