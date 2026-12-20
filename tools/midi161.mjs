import { preview } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0160' : process.env.NAJAD_MIDI_BUILD || 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4461, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await page.evaluate(() => {
    window.closedInputs = []
    const inputs = ['Piano', 'Org'].map((name) =>
      Object.assign(new EventTarget(), {
        name,
        id: name,
        state: 'connected',
        close: async () => window.closedInputs.push(name),
      }),
    )
    const access = Object.assign(new EventTarget(), { inputs: new Map(inputs.map((i) => [i.id, i])) })
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => access })
    window.sendMidi = (events) => {
      for (const [status, n, v, unit = 0] of events) {
        const input = inputs[unit]
        if (typeof status === 'string') {
          input.state = status
          access.dispatchEvent(new Event('statechange'))
        } else
          input.dispatchEvent(Object.assign(new Event('midimessage'), { data: Uint8Array.of(status, n, v) }))
      }
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    }
  })
  page.setDefaultTimeout(5000)
  const send = (...events) => page.evaluate((events) => window.sendMidi(events), events)
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const key = async (name = 'C4') => (await btn('Spela ' + name).getAttribute('aria-pressed')) === 'true'
  const input = page.getByLabel('MIDI-ingång', { exact: true })
  const instrument = page.getByLabel('Instrument', { exact: true })
  await btn('Spela instrument').click()
  await btn('MIDI').click()
  await input.waitFor()
  assert.equal(await input.inputValue(), 'Piano')
  // A sustained note still belongs to channel one when channel two restrikes and releases it.
  await send([176, 64, 127], [144, 60, 80], [128, 60, 0])
  assert(await key())
  await send([145, 60, 110], [129, 60, 0])
  const sustained = await key()
  await send([176, 64, 0])
  assert(!(await key()))
  // A voice change stops sounding keys, but a pedal is still physically down.
  await send([176, 64, 127], [144, 62, 90])
  assert(await key('D4'))
  await instrument.selectOption('')
  assert(!(await key('D4')))
  await send([144, 60, 80], [128, 60, 0])
  const pedalAfterChange = await key()
  assert.deepEqual(await page.evaluate(() => window.closedInputs), [])
  await send([176, 64, 0])
  assert(!(await key()))
  // The other connected keyboard must not start sending input without being selected.
  await send([144, 60, 80], ['disconnected'])
  assert(!(await key()))
  await send([144, 62, 90, 1])
  const unselected = await key('D4')
  await send([128, 62, 0, 1], ['connected'])
  assert.equal(await input.inputValue(), 'Piano')
  await send([144, 60, 80])
  assert(await key())
  await send(['disconnected'])
  await input.selectOption('Org')
  await send([144, 62, 100, 1], ['connected'])
  const explicitChoice = await input.inputValue()
  console.log(outDir, { sustained, pedalAfterChange, unselected, explicitChoice })
  assert.equal(sustained, !old)
  assert.equal(pedalAfterChange, !old)
  assert.equal(unselected, old)
  assert.equal(explicitChoice, 'Org')
  assert(await key('D4'))
  await send([128, 62, 0, 1])
  assert(!(await key('D4')))
  // Connecting without a device must still accept the first one that appears.
  await btn('Koppla från MIDI').click()
  await input.waitFor({ state: 'detached' })
  assert.equal(await page.evaluate(() => window.closedInputs.at(-1)), old ? undefined : 'Org')
  await send(['disconnected'], ['disconnected', 0, 0, 1])
  await btn('MIDI').click()
  await input.waitFor()
  assert.equal(await input.inputValue(), '')
  await send(['connected'])
  assert.equal(await input.inputValue(), 'Piano')
  await send([144, 60, 101])
  assert(await key())
  await send([128, 60, 0])
  assert(!(await key()))
  // A latched voice on each channel must survive either pedal coming up first.
  await send(
    [176, 64, 127],
    [177, 64, 127],
    [144, 60, 83],
    [128, 60, 0],
    [145, 60, 108],
    [129, 60, 0],
    [177, 64, 0],
  )
  assert.equal(await key(), !old)
  await send([176, 64, 0])
  assert(!(await key()))
  // Changing the instrument created an unsaved draft.
  page.once('dialog', (dialog) => {
    assert.match(dialog.message(), /Stäng och släng/)
    return dialog.accept()
  })
  await btn('Stäng').click()
  await input.waitFor({ state: 'detached' })
  assert.equal(await page.evaluate(() => window.closedInputs.at(-1)), old ? undefined : 'Piano')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
