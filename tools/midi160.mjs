import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0151' : process.env.NAJAD_MIDI_BUILD || 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(() => {
    const access = new EventTarget()
    const inputs = ['Piano', 'Keyboard 2'].map((name, i) =>
      Object.assign(new EventTarget(), { id: name, name, state: i ? 'disconnected' : 'connected' }),
    )
    access.inputs = new Map(inputs.map((i) => [i.id, i]))
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      value: async () => access,
    })
    window.dispatchMidi = (events) => {
      for (const data of events) {
        const input = inputs[0]
        if (typeof data === 'string') {
          if (data === 'blur') window.dispatchEvent(new FocusEvent('blur'))
          else {
            if (data === 'second') inputs[1].state = 'connected'
            else input.state = data
            access.dispatchEvent(new Event('statechange'))
          }
        } else {
          const message = Object.assign(new Event('midimessage'), { data: Uint8Array.from(data.slice(0, 3)) })
          inputs[data[3] ?? 0].dispatchEvent(message)
        }
      }
    }
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const input = page.getByLabel('MIDI-ingång', { exact: true })
  const connect = async () => {
    await button('Spela instrument').click()
    await button('MIDI').click()
    await input.waitFor()
  }
  const checkKey = (name, pressed) =>
    page.getByRole('button', { name: 'Spela ' + name, exact: true, pressed }).waitFor()
  const send = async (...events) => {
    await page.evaluate((events) => {
      window.dispatchMidi(events)
      return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())))
    }, events)
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(10000)
  await connect()

  // Two channels can share a pitch. Releasing either must preserve the other.
  await send([144, 60, 101], [145, 60, 66], [145, 60, 0])
  await checkKey('C4', !old)
  if (!old) await page.getByText('C4 · 101/127', { exact: true }).waitFor()
  await send([128, 60, 0])
  await checkKey('C4', false)
  if (!old) await page.getByText('C4 · 101/127', { exact: true }).waitFor()
  // All Notes Off and All Sound Off are channel messages.
  for (const control of [120, 123]) {
    await send([144, 60, 81], [145, 62, 99], [176, control, 0])
    await checkKey('C4', false)
    await checkKey('D4', !old)
    await send([129, 62, 0])
  }
  // Reset All Controllers releases latched keys without cutting held notes.
  await send([176, 64, 127], [144, 60, 45], [144, 62, 127], [128, 60, 0], [176, 121, 0])
  await checkKey('C4', old)
  await checkKey('D4', true)
  await send([176, 64, 0], [144, 62, 0])
  await send([144, 60, 45], 'disconnected', 'connected')
  await checkKey('C4', old)
  console.log(outDir, 'Kanaler, pedalåterställning och direkt återanslutning kontrollerade')

  // Normal cases, including re-attack while the pedal is down and a stale port.
  await send('blur', 'second')
  await checkKey('C4', false)
  await send([144, 60, 80], [176, 64, 127], [128, 60, 0], [144, 60, 37], [176, 64, 0])
  await checkKey('C4', true)
  await send('disconnected', 'connected')
  if (!old) {
    assert.equal(await input.inputValue(), 'Piano')
    await send([144, 60, 110])
    await page.getByText('C4 · 110/127', { exact: true }).waitFor()
  }
  await input.selectOption('Keyboard 2')
  if (!old) await page.locator('.midiHit:empty').waitFor({ state: 'attached' })
  await send([144, 60, 125], [145, 62, 5, 1])
  await checkKey('C4', false)
  await checkKey('D4', true)
  await send('blur')
  await checkKey('D4', false)
  if (!old) {
    await button('MIDI-inställningar').click()
    const slider = page.getByRole('slider', { name: 'MIDI-justering i millisekunder' })
    await slider.press('Home')
    assert.equal(await slider.inputValue(), '-250')
    await slider.press('End')
    assert.equal(await slider.inputValue(), '250')
    assert.equal(await slider.evaluate((e) => e.style.getPropertyValue('--value')), '100%')
    if (process.argv.includes('--screens')) {
      for (const [width, height] of [
        [1024, 650],
        [683, 384],
        [512, 325],
      ]) {
        await slider.press('Escape')
        await page.setViewportSize({ width, height })
        await button('MIDI-inställningar').click()
        await slider.waitFor()
        await page.screenshot({ path: 'checks/midi160-' + width + '.png' })
      }
      await page.setViewportSize({ width: 1024, height: 650 })
    }
    await slider.press('Escape')
    await slider.waitFor({ state: 'hidden' })
    assert(await button('MIDI-inställningar').evaluate((b) => b === document.activeElement))
    await page.reload()
    await ready()
    await connect()
    await button('MIDI-inställningar').click()
    assert.equal(await slider.inputValue(), '250')
    await button('Återställ till 0 ms').click()
    assert.equal(await slider.inputValue(), '0')
    await page.locator('.midiSettings').getByText('Klar', { exact: true }).click()
    await button('Steginmatning').click()
    // Layered channel duplicates create one note. Re-striking it creates a fresh note.
    await send([144, 60, 87], [145, 60, 44], [128, 60, 0], [129, 60, 0], [144, 60, 35], [128, 60, 0])
    assert.equal(await page.locator('.noteBlock').count(), 2)
    await send([144, 62, 90])
    await checkKey('D4', true)
    await page.getByText('D4 · 90/127', { exact: true }).waitFor()
    await send([255])
    await page.locator('.midiHit:empty').waitFor({ state: 'attached' })
    await checkKey('D4', false)
    await send([144, 60, 125])
    await button('Koppla från MIDI').click()
    await send([144, 60, 125])
    await checkKey('C4', false)
    console.log('Separat MIDI-justering, återställning och frånkoppling offline OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
