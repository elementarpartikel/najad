import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const server = await preview({
  build: {
    outDir: old
      ? 'checks/version-0230'
      : process.argv.includes('--isolated')
        ? 'checks/spel231/dist'
        : 'dist',
  },
  preview: { host: '127.0.0.1', port: 4284, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(5000)
  await page.addInitScript(() => {
    const port = Object.assign(new EventTarget(), {
      id: 'm',
      name: 'Prov',
      state: 'connected',
    })
    const midi = Object.assign(new EventTarget(), {
      inputs: new Map([[port.id, port]]),
    })
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      value: async () => midi,
    })
    window.send = (data) =>
      port.dispatchEvent(
        Object.assign(new Event('midimessage'), {
          data: Uint8Array.from(data),
        }),
      )
    window.setPort = (connected) => {
      port.state = connected ? 'connected' : 'disconnected'
      if (connected) midi.inputs.set(port.id, port)
      else midi.inputs.delete(port.id)
      midi.dispatchEvent(new Event('statechange'))
    }
    const post = MessagePort.prototype.postMessage
    window.eventsN5 = []
    MessagePort.prototype.postMessage = function (...args) {
      const { type, id, pitch } = args[0] ?? {}
      if (['on', 'off', 'stop'].includes(type)) eventsN5.push([type, id, pitch])
      return post.apply(this, args)
    }
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const send = (...messages) => page.evaluate((rows) => rows.forEach(window.send), messages)
  const pressed = (n) =>
    page.waitForFunction(
      (count) => document.querySelectorAll('.keyboard [aria-pressed=true]').length === count,
      n,
    )
  const lit = (n) =>
    page.waitForFunction((count) => document.querySelectorAll('.n5Voices .lit').length === count, n)
  const events = () => page.evaluate(() => eventsN5.splice(0).map(([type, id]) => type + id))
  const blur = () => page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const cdp = await page.context().newCDPSession(page)
  await page.goto(server.resolvedUrls.local[0])
  await click('Spela instrument')
  await click('MIDI')
  await field('MIDI-ingång').waitFor()
  const down = [144, 60, 95],
    up = [128, 60, 0],
    pedal = [176, 64, 127],
    release = [176, 64, 0]
  await send(pedal, down, up)
  await pressed(1)
  await send(release)
  await pressed(0)
  await click('N-5')
  const cutoff = field('Filterfrekvens')
  await cutoff.press('ArrowUp')
  await events()
  await send(pedal, down, up, down, [145, 60, 100], up, release)
  await pressed(1)
  await send([145, 60, 0])
  await pressed(0)
  await lit(0)
  assert.deepEqual(await events(), ['on-1', 'off-1', 'on-2', 'off-2'])
  await send(pedal, down, up, [144, 64, 100])
  await lit(2)
  await page.evaluate(() => setPort(false))
  await lit(0)
  await pressed(0)
  await page.evaluate(() => setPort(true))
  await page.waitForFunction(() => document.querySelector('[aria-label="MIDI-ingång"]').value === 'm')
  await send(down)
  await lit(1)
  await send(up)
  await lit(0)
  await page.keyboard.down('d')
  await send(pedal, down, up)
  await lit(2)
  await blur()
  await pressed(0)
  await lit(0)
  await page.keyboard.up('d')
  await send(down, up)
  await pressed(0)
  await lit(0)
  console.log('Pedal, omtag, två kanaler, urkoppling, återanslutning och fokusförlust OK')
  await events()
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const point = async (control, id) => {
    const { x, y, width, height } = await control.boundingBox()
    return { x: x + width / 2, y: y + height - 10, id }
  }
  const white = page.locator('.keyboard button:not(.black)')
  const keys = [await point(white.nth(0), 1), await point(white.nth(3), 2)]
  await page.keyboard.down('a')
  await touch('touchStart', keys)
  await lit(2)
  const slider = field('Volymkurva Hållnivå')
  const initial = await slider.inputValue()
  const third = await point(slider, 3)
  await touch('touchStart', [...keys, third])
  await touch('touchMove', [...keys, { ...third, y: third.y - 28 }])
  await touch('touchCancel', [])
  await pressed(1)
  await page.keyboard.up('a')
  await lit(0)
  const after = await slider.inputValue()
  const trace = await events()
  console.log({ initial, after, trace })
  assert.deepEqual(
    trace.map((s) => s.split('-')[0]),
    ['on', 'on', 'off', 'off'],
  )
  const withoutCode = (type) =>
    page.evaluate((type) => window.dispatchEvent(new KeyboardEvent(type, { key: 'g', bubbles: true })), type)
  await withoutCode('keydown')
  await lit(1)
  await withoutCode('keyup')
  await lit(0)
  const plain = await events()
  assert.equal(plain.length, 2)
  assert.equal(plain[1], plain[0].replace('on', 'off'))
  // Match a normal release after the dial has taken focus.
  await page.keyboard.down('e')
  await lit(1)
  await cutoff.press('ArrowUp')
  await page.keyboard.up('e')
  await lit(0)
  const normal = await events()
  assert.equal(normal.length, 2)
  assert.equal(normal[1], normal[0].replace('on', 'off'))
  // Simulate a change in character (AltGr+E) on the same physical key.
  await page.keyboard.down('e')
  await lit(1)
  await cutoff.press('ArrowUp')
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    code: 'KeyE',
    key: '€',
    modifiers: 3,
    windowsVirtualKeyCode: 69,
  })
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  const stuck = await page.locator('.keyboard [aria-pressed=true]').count()
  const eTrace = await events()
  console.log({ stuck, eTrace, errors })
  await page.keyboard.up('e')
  await lit(0)
  assert.deepEqual(errors, [])
  assert.equal(stuck, old ? 1 : 0)
  assert.equal(eTrace.length, old ? 1 : 2)
  if (!old) assert.equal(eTrace[1], eTrace[0].replace('on', 'off'))
  assert.notEqual(after, initial)
} finally {
  await browser.close()
  await server.close()
}
