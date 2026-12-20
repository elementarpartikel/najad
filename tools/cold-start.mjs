import { openDevice } from './openDevice.mjs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

// Use a separate test profile without access to the user's normal browser data.
const profile = mkdtempSync(join(tmpdir(), 'najad-test-'))
const url = 'http://127.0.0.1:4189/'
const server = await preview({ preview: { host: '127.0.0.1', port: 4189, strictPort: true } })
const launch = () => chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true })
const harmony = process.argv.includes('--harmony')
const first = harmony ? 'Rain Neon' : 'Boom Bap'
const errors = []
async function pilot(app, afterRestart) {
  const click = (name) => app.getByRole('button', { name, exact: true }).click()
  await openDevice(app)
  await click('Kör kontroll med ljud')
  // Simulate the user's confirmation. The test does not measure headphones.
  await app.getByLabel('Jag hörde basen i hörlurarna').check({ timeout: 90000 })
  await click(afterRestart ? 'Bekräfta omstart utan wifi' : 'Förbered omstartsprov')
  await app.getByText(afterRestart ? 'Omstartsprovet är klart.' : 'Provmarkören är sparad.').waitFor()
  if (afterRestart) {
    await click('Rensa provmarkör')
    await app.getByText('Provmarkören är borttagen.').waitFor()
  }
  await app.keyboard.press('Escape')
  await app.locator('dialog').waitFor({ state: 'detached' })
}

// Use a synthesized D minor triad as the only microphone input.
async function checkRecording(app) {
  const button = (name) => app.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  await app.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext()
      await ctx.resume()
      const stream = ctx.createMediaStreamDestination()
      const gain = ctx.createGain()
      gain.gain.value = 0.12
      gain.connect(stream)
      for (const pitch of [62, 65, 69]) {
        const source = ctx.createOscillator()
        source.frequency.value = 440 * 2 ** ((pitch - 69) / 12)
        source.connect(gain)
        source.start()
      }
      window.inputTest = ctx
      return stream.stream
    }
  })
  await click('Spela in')
  await button('Avsluta inspelning').waitFor()
  await app.waitForTimeout(1400)
  await click('Avsluta inspelning')
  const clip = app.locator('.clip').filter({ hasText: 'Inspelning' })
  await clip.waitFor()
  await app.evaluate(() => window.inputTest.close())
  await app.getByText('Sparat lokalt', { exact: true }).waitFor()
  await clip.click()
  await click('Ackordverktyg')
  await click('Ackordassistent')
  await click('Analysera klipp')
  await app.locator('.scanSummary').waitFor()
  assert.equal(await app.getByLabel('Ackord i takt 1', { exact: true }).inputValue(), 'Dm')
  await app.keyboard.press('Escape')
  console.log('MediaRecorder med syntetisk mikrofon och analys av Dm offline efter omstart OK')
}

async function checkAssistant(app) {
  const cdp = await app.context().newCDPSession(app)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const btn = (name) => app.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  await click('Ackordverktyg')
  await app.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start
    window.starts = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) window.starts.push([performance.now(), ...args])
      return start.apply(this, args)
    }
  })
  for (let i = 0; i < 2; i++) {
    const measure = await btn('Ackordassistent').evaluate(
      (b) =>
        new Promise((resolve, reject) => {
          const guard = setTimeout(() => reject(Error('Ackordförslag saknas efter 15 sekunder')), 15000)
          const start = performance.now()
          let fallbackMs
          const observer = new MutationObserver(() => {
            if (!fallbackMs && document.querySelector('.chords [role=status]'))
              fallbackMs = performance.now() - start
            if (!document.querySelector('.barChoice')) return
            observer.disconnect()
            clearTimeout(guard)
            requestAnimationFrame(() =>
              resolve({
                ms: performance.now() - start,
                fallbackMs,
                fields: document.querySelectorAll('.barChoice').length,
              }),
            )
          })
          observer.observe(document.querySelector('dialog'), { childList: true, subtree: true })
          b.click()
        }),
    )
    console.log('Öppna', measure)
    assert.equal(measure.fields, 4)
    assert.deepEqual(
      await app.locator('.barChoice select').evaluateAll((fields) => fields.map((field) => field.value)),
      ['Dm', 'B♭', 'Gm', 'A'],
    )
    await app.getByLabel('Ackordinstrument').selectOption('Poly Pluck')
    await app.getByLabel('Spelsätt', { exact: true }).selectOption({ label: 'Brutet ackord' })
    const at = await btn('Lyssna tillsammans').evaluate((b) => {
      window.starts = []
      const t = performance.now()
      b.click()
      return t
    })
    await app.waitForFunction(() => window.starts.length === 2, undefined, { timeout: 15000 })
    const starts = await app.evaluate(() => window.starts)
    assert.equal(starts[0][1], starts[1][1])
    console.log('Klick till Web Audio', Math.round(starts[1][0] - at), 'ms')
    if (i === 0) {
      await app.keyboard.press('Escape')
      await click('Ackordverktyg')
    }
  }
  await click('Lägg till kompspår')
  await app.getByText('Sparat lokalt', { exact: true }).waitFor()
  await app.reload()
  await app.locator('.offline.ok').waitFor()
  assert.equal(await app.locator('.clip').count(), 2)
  assert.equal(await app.locator('.clipTitle span').last().innerText(), 'Dm · B♭ · Gm · A')
}

try {
  let ctx = await launch()
  try {
    const app = ctx.pages()[0]
    app.on('pageerror', (err) => errors.push(err.message))
    await app.goto(url)
    await app.getByText('Redo offline').waitFor({ timeout: 60000 })
    await app.locator('.startSurface').waitFor()
    assert.equal(await app.locator('.clip').count(), 0)
    if (harmony) await app.getByLabel('Sök loopar och ljud').fill(first)
    await app.getByRole('button', { name: 'Lägg till ' + first, exact: true }).click()
    await app.getByRole('button', { name: 'Byt projektnamn' }).click()
    await app.getByLabel('Värde').fill('Nattmusik')
    await app.getByRole('button', { name: 'Spara', exact: true }).click()
    await app.getByText('Sparat lokalt').waitFor()
    const cdp = await ctx.newCDPSession(app)
    const result = await cdp.send('Page.getAppManifest')
    assert.equal(result.errors.length, 0)
    console.log('Manifest', result.url, await cdp.send('Page.getInstallabilityErrors'))
    await pilot(app, false)
  } finally {
    await ctx.close()
    await server.close()
  }
  ctx = await launch()
  try {
    const app = ctx.pages()[0]
    await ctx.setOffline(true)
    app.on('pageerror', (err) => errors.push(err.message))
    await app.goto(url)
    await app.getByText('Nattmusik').waitFor({ timeout: 8000 })
    await app.getByText('Redo offline').waitFor({ timeout: 8000 })
    assert.equal(await app.locator('.clip').count(), 1)
    assert((await app.locator('.clip').innerText()).includes(first))
    await pilot(app, true)
    console.log('Omstartsprov med bevarad provmarkör och låt OK')
    if (harmony) {
      await checkAssistant(app)
      await checkRecording(app)
    } else {
      await app.getByRole('button', { name: 'Lägg till Night Drive', exact: true }).click()
      await app.getByRole('button', { name: 'Spela med Flygel', exact: true }).click()
      await app.getByRole('button', { name: 'Exempel', exact: true }).click()
      await app.getByRole('button', { name: 'Lägg till i låten', exact: true }).click()
    }
    await app.getByRole('button', { name: 'Spela', exact: true }).click()
    await app.getByRole('button', { name: 'Pausa' }).waitFor({ timeout: 5000 })
    await app.waitForTimeout(500)
    assert.notEqual(await app.locator('.timer').textContent(), '00:00:00')
    console.log(
      'Projekt och uppspelning fungerar efter full Chrome-omstart med avstängd server och avstängt nätverk.',
    )
  } finally {
    await ctx.close()
  }
  assert.deepEqual(errors, [])
} finally {
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
