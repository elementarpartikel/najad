import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

export async function takeTest(run, outDir = 'dist') {
  const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1024, height: 650 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const btn = (name) => page.getByRole('button', { name, exact: true })
    const click = (name) => btn(name).click()
    const field = (name) => page.getByLabel(name, { exact: true })
    const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
    const length = field('Klippets längd')
    const mode = field('Inspelningssätt')
    await page.goto(server.resolvedUrls.local[0])
    await ready()
    await server.close()
    await page.context().setOffline(true)
    await page.reload()
    await ready()
    page.setDefaultTimeout(10000)
    await page.evaluate(() => {
      const input = Object.assign(new EventTarget(), {
        id: 'micro',
        name: 'Testkeyboard',
        state: 'connected',
      })
      const access = Object.assign(new EventTarget(), {
        inputs: new Map([[input.id, input]]),
      })
      Object.defineProperty(navigator, 'requestMIDIAccess', {
        value: async () => access,
      })
      // Anchor the simulated clock to the first real metronome click. This measures
      // recorded positions, independently of Web Audio start calls and device lag.
      const start = OscillatorNode.prototype.start
      OscillatorNode.prototype.start = function (when) {
        if (window.arm) {
          window.arm = false
          const ac = this.context
          let simulated = ac.outputLatency
          window.changeDelay = (delta) => {
            simulated += delta
          }
          Object.defineProperty(ac, 'outputLatency', {
            get: () => simulated,
            configurable: true,
          })
          const origin = when + ac.baseLatency + ac.outputLatency
          window.step = 0
          Object.defineProperty(ac, 'currentTime', {
            configurable: true,
            get: () => origin + window.step * 0.15,
          })
          window.reset = () => {
            delete ac.currentTime
            delete ac.outputLatency
            delete window.changeDelay
            delete window.reset
          }
        }
        return start.call(this, when)
      }
      const play = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.loop) window.loops++
        return play.apply(this, args)
      }
      window.perform = (events) => {
        const now = performance.now()
        performance.now = () => now
        try {
          for (const [at, n, v] of events) {
            window.step = at
            if (n === undefined) continue
            const midi = typeof n === 'number'
            const e = midi
              ? Object.assign(new Event('midimessage'), {
                  data: Uint8Array.from([144, n, v]),
                })
              : new KeyboardEvent(v ? 'keydown' : 'keyup', { key: n })
            Object.defineProperty(e, 'timeStamp', { value: now })
            ;(midi ? input : window).dispatchEvent(e)
          }
        } finally {
          delete performance.now
        }
      }
    })
    async function begin() {
      await page.evaluate(() => {
        window.arm = true
        window.loops = 0
      })
      await click('Spela in instrument')
      await page.waitForFunction(() => !!window.reset)
      assert(await btn('MIDI-inställningar').isDisabled())
    }
    async function finish(automatic = false) {
      if (!automatic) await click('Avsluta tagning')
      await btn('Spela in instrument').waitFor()
      await page.evaluate(() => window.reset())
    }
    const play = (events) => page.evaluate((events) => window.perform(events), events)
    const exportSong = async () => {
      await click('Exportera')
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByText('Najad-projekt', { exact: true }).click(),
      ])
      const data = await readFile(await download.path())
      return JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4))).song
    }
    const setOffset = async (value) => {
      await click('MIDI-inställningar')
      await field('MIDI-justering i millisekunder').fill(String(value))
      await page.locator('.midiSettings').getByText('Klar', { exact: true }).click()
    }
    const screenshot = async (name) => {
      if (process.argv.includes('--screens')) await page.screenshot({ path: 'checks/160-' + name + '.png' })
    }
    await run({
      page,
      btn,
      click,
      field,
      length,
      mode,
      begin,
      finish,
      play,
      exportSong,
      setOffset,
      screenshot,
      errors,
    })
  } finally {
    await browser.close()
    if (server.httpServer.listening) await server.close()
  }
}
