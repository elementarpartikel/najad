import { openDevice } from './openDevice.mjs'
import { arrangeOffline, checkReturn } from './return191.mjs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

// Use a separate test profile without access to the user's normal browser data.
const profile = mkdtempSync(join(tmpdir(), 'najad-test-'))
const url = 'http://127.0.0.1:4189/'
const server = await preview({ preview: { host: '127.0.0.1', port: 4189, strictPort: true } })
const launch = () => chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true })
const motion = process.argv.includes('--motion')
const panel = motion || process.argv.includes('--panel')
const n5 = panel || process.argv.includes('--n5')
const mixer = n5 || process.argv.includes('--mixer')
const takes = mixer || process.argv.includes('--takes')
const synth = takes || process.argv.includes('--synth')
const harmony = synth || process.argv.includes('--harmony')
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
  await app.locator('.clip').last().click()
  await click('Ackordverktyg')
  await click('Variationer')
  assert.deepEqual(await app.locator('.variationBars strong').allTextContents(), ['Dm', 'B♭', 'Gm', 'A'])
  await click('Lägg till basspår')
  await app.getByText('Sparat lokalt', { exact: true }).waitFor()
  assert.equal(await app.locator('.clip').count(), 3)
  console.log('Bas från brutet Poly Pluck-komp efter omstart offline OK')
}

try {
  let ctx = await launch()
  try {
    const app = ctx.pages()[0]
    app.on('pageerror', (err) => errors.push(err.message))
    await app.goto(url)
    try {
      await app.getByText('Redo offline').waitFor({ timeout: 60000 })
    } catch (error) {
      console.error(
        'Installation i ny testprofil',
        errors,
        await app.evaluate(async () => {
          const reg = await navigator.serviceWorker?.getRegistration()
          return {
            status: document.querySelector('.offline')?.textContent,
            installing: reg?.installing?.state,
            active: reg?.active?.state,
            entries: await caches
              .keys()
              .then((keys) =>
                Promise.all(keys.map(async (key) => (await (await caches.open(key)).keys()).length)),
              )
              .catch((e) => e.message),
          }
        }),
      )
      throw error
    }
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
  let arranged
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
    if (harmony) {
      await app.getByRole('button', { name: 'Stoppa', exact: true }).click()
      arranged = await arrangeOffline(app)
    }
  } finally {
    await ctx.close()
  }
  if (arranged) {
    let shared, withN5, n5Clip
    async function render(page) {
      await page.getByRole('button', { name: 'Exportera', exact: true }).click()
      const [file] = await Promise.all([
        page.waitForEvent('download'),
        page.getByText('WAV · färdig mix', { exact: true }).click(),
      ])
      return readFileSync(await file.path())
    }
    ctx = await launch()
    try {
      await ctx.setOffline(true)
      const page = ctx.pages()[0]
      page.on('pageerror', (err) => errors.push(err.message))
      await page.goto(url)
      await checkReturn(page, arranged)
      if (synth) {
        await page.locator('.clip').nth(2).press('F2')
        const click = (name) => page.getByRole('button', { name, exact: true }).click()
        await click('Syntstudio')
        await page.getByLabel('Förinställning', { exact: true }).selectOption({ label: 'Elpiano · Kväll' })
        await page.getByLabel('Filter', { exact: true }).press('ArrowRight')
        await click('Mina klanger')
        await page.getByLabel('Favoritnamn').fill('Nattpiano')
        await click('Spara favorit')
        await page.getByText('Favoriten sparades.', { exact: true }).waitFor()
        await click('Spara ändringar')
        await page.getByText('Sparat lokalt', { exact: true }).waitFor()
        shared = await render(page)
      }
    } finally {
      await ctx.close()
    }
    let comp, clipId
    if (shared) {
      ctx = await launch()
      try {
        await ctx.setOffline(true)
        const page = ctx.pages()[0]
        page.on('pageerror', (err) => errors.push(err.message))
        await page.goto(url)
        await page.locator('.offline.ok').waitFor()
        await page.locator('.title').getByText(arranged.title, { exact: true }).waitFor()
        const wav = await render(page)
        assert.equal(wav.length, shared.length)
        let delta = 0
        for (let i = 44; i < wav.length; i += 2)
          delta = Math.max(delta, Math.abs(wav.readInt16LE(i) - shared.readInt16LE(i)))
        assert(delta <= 2)
        await page.locator('.clip').nth(2).press('F2')
        await page.getByRole('button', { name: 'Syntstudio', exact: true }).click()
        assert.equal(await page.getByLabel('Filter', { exact: true }).inputValue(), '3410')
        await page.getByRole('button', { name: 'Mina klanger', exact: true }).click()
        await page.getByLabel('Välj favorit').selectOption({ label: 'Nattpiano' })
        console.log('Syntklang, favorit och WAV efter tredje omstarten utan server eller nät OK', { delta })
        if (takes) {
          await page.reload()
          await page.locator('.offline.ok').waitFor()
          const click = (name) => page.getByRole('button', { name, exact: true }).click()
          // Take the first two seconds of this synthetic arrangement.
          const source = Buffer.from(shared.subarray(0, 44 + 2 * 44100 * 4))
          source.writeUInt32LE(source.length - 8, 4)
          source.writeUInt32LE(source.length - 44, 40)
          await page
            .locator('input[type=file]')
            .first()
            .setInputFiles({ name: 'Omstart.wav', mimeType: 'audio/wav', buffer: source })
          await page
            .locator('.clip.selected')
            .getByText(/Omstart/)
            .first()
            .waitFor()
          await click('Nivå och toningar')
          await page.getByLabel('Klippnivå i dB').fill('-6')
          await page.getByLabel('Intoning i millisekunder').fill('240')
          await click('Använd nivå och toningar')
          await click('Redigera')
          await click('Tagningar')
          await click('Hela A')
          await click('Lägg till A')
          await click('Lägg till A')
          await page.getByLabel('Övertoning', { exact: true }).selectOption('100')
          await page.getByLabel('Tysta källspår vid infogning').check()
          await click('Lägg till som nytt spår')
          await page.getByText('Sparat lokalt', { exact: true }).waitFor()
          clipId = await page.locator('.clip.selected').getAttribute('data-clip')
          const before = await render(page)
          if (mixer) {
            await click('Mixer')
            await click('Delade effekter')
            const sends = page.locator('.strips .strip').last().locator('.busLevels input')
            await sends.first().press('End')
            await sends.last().press('PageUp')
            await page.locator('.output .busLevels input').last().press('ArrowRight')
            await page.locator('.mixProfile').click()
            await page.locator('.profiles button').nth(1).click()
            await click('Använd mastering')
            await click('Stäng mixer')
            await page.getByText('Sparat lokalt', { exact: true }).waitFor()
            comp = await render(page)
            assert(!comp.equals(before))
          } else comp = before
        }
      } finally {
        await ctx.close()
      }
    }
    if (comp) {
      ctx = await launch()
      try {
        await ctx.setOffline(true)
        const page = ctx.pages()[0]
        page.on('pageerror', (err) => errors.push(err.message))
        await page.goto(url)
        await page.locator('.offline.ok').waitFor()
        const wav = await render(page)
        assert.equal(wav.length, comp.length)
        let diff = 0
        for (let i = 44; i < wav.length; i += 2)
          diff = Math.max(diff, Math.abs(wav.readInt16LE(i) - comp.readInt16LE(i)))
        assert(diff <= 2)
        if (mixer) {
          const click = (name) => page.getByRole('button', { name, exact: true }).click()
          await click('Mixer')
          await click('Delade effekter')
          const sends = page.locator('.strips .strip').last().locator('.busLevels input')
          assert.equal(await sends.first().inputValue(), '100')
          assert.equal(await sends.last().inputValue(), '10')
          assert.equal(await page.locator('.output .busLevels input').last().inputValue(), '51')
          await page.getByRole('button', { name: 'Mastering i mixern · Pop' }).waitFor()
          await click('Stäng mixer')
          console.log('Rum, eko, retur och mastering efter full omstart offline OK')
        }
        await page.locator('[data-clip="' + clipId + '"]').press('Enter')
        await page.getByRole('button', { name: 'Nivå och toningar', exact: true }).click()
        for (const [name, value] of [
          ['Klippnivå i dB', '-6'],
          ['Intoning i millisekunder', '240'],
          ['Uttoning i millisekunder', '100'],
        ])
          assert.equal(await page.getByLabel(name, { exact: true }).inputValue(), value)
        console.log('Tagningar, nivå, toningar och WAV efter fjärde omstarten offline OK', { diff })
        if (n5) {
          await page.keyboard.press('Escape')
          const click = (name) => page.getByRole('button', { name, exact: true }).click()
          await click('Spela instrument')
          await page.getByLabel('Klippets längd').selectOption({ label: '4 takter' })
          await click('N-5')
          await page.getByLabel('Förinställning N-5').selectOption({ label: 'Bas' })
          await page.getByLabel('Filterfrekvens', { exact: true }).press('ArrowUp')
          if (panel) {
            for (const [name, value] of [
              ['Filterform', '0.37'],
              ['Drift', '0.51'],
              ['Chorus', '0.22'],
              ['Rum', '0.3'],
            ])
              await page.getByRole('slider', { name, exact: true }).fill(value)
            await click('Mina N-5-klanger')
            const input = page.getByLabel('Namn på ny N-5-klang')
            await input.fill('Spårprov')
            await click('Spara ny klang')
            await page.getByText('Spårprov sparades.', { exact: true }).waitFor()
            await click('Stäng klanglistan')
          }
          await click('Steginmatning')
          for (const key of 'adgf') await page.keyboard.press(key)
          if (motion) {
            await click('Spela in filter')
            await click('Inräkning')
            await click('Spela in instrument')
            await page.locator('.redTime').filter({ hasText: 'Takt 1' }).waitFor()
            const hz = page.getByLabel('Filterfrekvens', { exact: true })
            await hz.press('End')
            await page.waitForTimeout(330)
            await hz.press('Home')
            await page.waitForTimeout(240)
            await click('Avsluta tagning')
            await page
              .locator('.n5History')
              .getByText(/Filterkurva · på/)
              .waitFor()
          }
          await click('Lägg till i låten')
          await page.getByText('Sparat lokalt', { exact: true }).waitFor()
          n5Clip = await page.locator('.clip.selected').getAttribute('data-clip')
          withN5 = await render(page)
          assert(!withN5.equals(wav))
        }
      } finally {
        await ctx.close()
      }
    }
    if (withN5) {
      ctx = await launch()
      try {
        await ctx.setOffline(true)
        const page = ctx.pages()[0]
        page.on('pageerror', (err) => errors.push(err.message))
        await page.goto(url)
        await page.locator('.offline.ok').waitFor()
        const wav = await render(page)
        assert.equal(wav.length, withN5.length)
        let diff = 0
        for (let i = 44; i < wav.length; i += 2)
          diff = Math.max(diff, Math.abs(wav.readInt16LE(i) - withN5.readInt16LE(i)))
        assert(diff <= 2)
        await page.locator('[data-clip="' + n5Clip + '"]').press('F2')
        const cutoff = page.getByLabel('Filterfrekvens', { exact: true })
        assert.equal(await cutoff.inputValue(), '420')
        if (motion) {
          await page
            .locator('.n5History')
            .getByText(/Filterkurva · på/)
            .waitFor()
          console.log('Inspelad filterrörelse och separat grundvärde efter omstart OK')
        }
        if (panel) {
          const click = (name) => page.getByRole('button', { name, exact: true }).click()
          await click('Mina N-5-klanger')
          await page.getByLabel('Sparade N-5-klanger').selectOption({ label: '1. Spårprov' })
          await click('Hämta klang')
          await click('Studie')
          assert.equal(await page.locator('.n5Graph').count(), 4)
          assert.equal(
            await page.getByRole('slider', { name: 'Filterform', exact: true }).inputValue(),
            '0.37',
          )
          await click('Avancerat')
          assert.equal(await page.getByRole('slider', { name: 'Drift', exact: true }).inputValue(), '0.51')
          console.log('Utökad N-5-klang, favorit och fyra diagram efter omstart OK')
        }
        await cutoff.focus()
        await page.keyboard.down('a')
        await page.locator('.n5Voices .lit').first().waitFor()
        await page.keyboard.up('a')
        await page.locator('.n5Voices .lit').first().waitFor({ state: 'hidden' })
        await page.getByRole('button', { name: 'N-5', exact: true }).click()
        assert.equal(await page.locator('.noteBlock').count(), 4)
        console.log('N-5, noter, livespel och WAV efter femte omstarten offline OK', { diff })
      } finally {
        await ctx.close()
      }
    }
  }
  assert.deepEqual(errors, [])
} finally {
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
