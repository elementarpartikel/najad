import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const port = 4323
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
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const search = page.getByLabel('Sök loopar och ljud')
  await page.addInitScript(() => {
    window.previewLog = []
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    const playing = new WeakMap()
    AudioBufferSourceNode.prototype.start = function (...args) {
      // The four parts of a pack are rendered offline before the audible preview.
      if (this.context instanceof AudioContext && this.buffer?.duration > 1) {
        const ratio = this.playbackRate.value
        const event = {
          offset: (args[1] ?? 0) / ratio,
          length: (args[2] ?? this.buffer.duration) / ratio,
          loop: this.loop,
          stopped: false,
        }
        playing.set(this, event)
        window.previewLog.push(event)
      }
      return start.apply(this, args)
    }
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (playing.has(this)) playing.get(this).stopped = true
      return stop.apply(this, args)
    }
  })
  const latest = () => page.evaluate(() => window.previewLog.at(-1))
  async function hear(name) {
    const count = await page.evaluate(() => window.previewLog.length)
    await click(name)
    await page.waitForFunction((n) => window.previewLog.length > n, count)
    return latest()
  }
  await page.goto('http://127.0.0.1:' + port + '/')
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await search.fill('Rain Neon')
  await click('Lägg till Rain Neon')
  await search.fill('Marimba Groove')
  await hear('Lyssna på Marimba Groove')
  await search.fill('Marimba')
  await btn('Stoppa Marimba Groove').waitFor()
  assert.equal((await latest()).stopped, false)
  await search.fill('Rain Neon')
  await btn('Stoppa Marimba Groove').waitFor({ state: 'detached' })
  assert.equal((await latest()).stopped, !old)
  await click('Ljudpaket')
  await search.fill('Norrsken')
  await hear('Lyssna på paket Norrsken')
  await search.fill('Strandlinje')
  await btn('Stoppa paket Norrsken').waitFor({ state: 'detached' })
  assert.equal((await latest()).stopped, !old)
  await click('Ljud')
  const clips = page.locator('.clip')
  const first = clips.first()
  const box = await first.boundingBox()
  await page.mouse.click(box.x + (box.width + 2) / 16, box.y + 48)
  await page.keyboard.press('s')
  await clips.nth(1).waitFor()
  await click(old ? 'Elevläge' : 'Enkelt läge')
  await first.press('Enter')
  assert.equal(await first.getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('.clipKey').count(), 1)
  assert.equal(await btn('Transponera loop').isVisible(), !old)
  if (old) await click('Avsluta elevläge')
  async function checkRegion(button, offset, length) {
    await btn(button).press('Enter')
    const sound = await hear('Provlyssna')
    console.log(old ? '0.14.0' : 'Aktuell', { offset, length, sound })
    assert(Math.abs(sound.offset - (old ? 0 : offset)) < 0.001)
    assert(Math.abs(sound.length - (old ? 9.6 : length)) < 0.001)
    if (offset && length === 9.6) assert.equal(sound.loop, !old)
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor({ state: 'detached' })
    assert.equal((await latest()).stopped, true)
  }
  await checkRegion('Transponera loop', 0, 0.6)
  if (!old) await click('Avsluta enkelt läge')
  await checkRegion('Tonart för Rain Neon', 0.6, 9)
  const right = await clips.last().locator('.extend:not(.trim)').boundingBox()
  await page.mouse.move(right.x + 2, right.y + 33)
  await page.mouse.down()
  await page.mouse.move(right.x + 84, right.y + 33, { steps: 4 })
  await page.mouse.up()
  assert((await clips.last().boundingBox()).width > box.width)
  await checkRegion('Tonart för Rain Neon', 0.6, 9.6)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
