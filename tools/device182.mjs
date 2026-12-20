import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0181'
  : process.argv.includes('--local')
    ? 'checks/enhet182/build'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4511, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })

function tone() {
  const rate = 22050
  const frames = 2 * rate
  const wav = Buffer.alloc(44 + frames * 2)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(frames * 2, 40)
  for (let i = 0; i < frames; i++)
    wav.writeInt16LE(Math.round(1800 * Math.sin((i * 440 * Math.PI) / rate)), 44 + 2 * i)
  return wav
}

try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const close = async () => {
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'hidden' })
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(12000)
  await page
    .locator('input[accept^="audio/"]')
    .setInputFiles({ name: 'Prov.wav', mimeType: 'audio/wav', buffer: tone() })
  await page.locator('.clip').first().waitFor()
  await page.evaluate(() => {
    const resume = AudioContext.prototype.resume
    const read = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get
    window.count = 0
    window.waiting = []
    window.mode = 'ok'
    Object.defineProperty(AudioContext.prototype, 'state', {
      get() {
        return window.mode === 'ok' ? read.call(this) : 'suspended'
      },
    })
    AudioContext.prototype.resume = function () {
      if (window.mode === 'ok') return resume.call(this)
      if (window.mode === 'reject') return Promise.reject(new Error('Nekad'))
      if (window.mode === 'pending') return new Promise((resolve) => window.waiting.push(resolve))
      return Promise.resolve()
    }
    for (const proto of [AudioBufferSourceNode.prototype, OscillatorNode.prototype]) {
      const start = proto.start
      proto.start = function (...args) {
        if (this.context instanceof AudioContext) window.count++
        return start.apply(this, args)
      }
    }
  })
  const mode = (value) =>
    page.evaluate((value) => {
      window.mode = value
      window.count = 0
    }, value)
  const release = () =>
    page.evaluate(async () => {
      window.mode = 'ok'
      window.waiting.splice(0).forEach((f) => f())
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      return window.count
    })
  const msg = page.locator('dialog [role="alert"]').filter({ hasText: /Ljudenheten/ })
  const open = async (name) => {
    if (name === 'Provlyssna') await page.locator('.clip').first().dblclick()
    else await click(name === 'Före' ? 'Sångstudio' : 'Gitarrstudio')
    await button(name).waitFor()
  }
  for (const [name, stop] of [
    ['Provlyssna', 'Stoppa ljud'],
    ['Före', 'Före'],
    ['Provspela klipp', 'Stoppa prov'],
    ['E2'],
  ]) {
    await open(name)
    await mode('silent')
    await click(name)
    if (old) {
      await page.waitForFunction(() => window.count > 0)
      assert.equal(await msg.count(), 0)
    } else {
      await msg.waitFor()
      assert.equal(await page.evaluate(() => window.count), 0)
      await mode('ok')
      await click(name)
      await page.waitForFunction(() => window.count === 1)
      assert.equal(await msg.count(), 0)
      if (stop) await click(stop)
      await mode('reject')
      await click(name)
      await msg.waitFor()
      assert.equal(await page.evaluate(() => window.count), 0)
      await mode('pending')
      await click(name)
      await page.waitForFunction(() => window.waiting.length > 0)
      if (stop) {
        await button(stop).press('Enter')
        assert.equal(await release(), 0)
        await mode('pending')
        await click(name)
        await page.waitForFunction(() => window.waiting.length > 0)
      }
    }
    await close()
    assert.equal(await release(), old ? 1 : 0, name)
    console.log(name, old ? 'Start utan fungerande enhet' : 'Fel, nytt försök och stängning OK')
  }
  if (!old) {
    await open('Provspela klipp')
    await page.evaluate(() => {
      // The audio clock can stop while waiting for microphone permission.
      // Only a synthetic Web Audio stream is used.
      navigator.mediaDevices.getUserMedia = async () => {
        window.micDevice ??= new AudioContext()
        window.stream = window.micDevice.createMediaStreamDestination().stream
        if (window.suspendAfterPrompt) window.mode = 'silent'
        return window.stream
      }
      window.suspendAfterPrompt = true
    })
    await click('Starta stämapparat')
    await msg.waitFor()
    assert.equal(await page.evaluate(() => window.stream.getTracks()[0].readyState), 'ended')
    await mode('ok')
    await page.evaluate(() => (window.suspendAfterPrompt = false))
    await click('Starta stämapparat')
    await button('Medhörning').waitFor()
    await mode('reject')
    await click('Medhörning')
    await msg.waitFor()
    assert.equal(await page.evaluate(() => window.stream.getTracks()[0].readyState), 'ended')
    await page.evaluate(() => window.micDevice.close())
    await close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
