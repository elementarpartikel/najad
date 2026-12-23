import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'

// A shared file must stay playable while its first owner disappears. Exercise
// removal between prepare and start, then within an already scheduled loop.
const old = process.argv.includes('--old')
const input = 'drop221'
const { output } = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  plugins: [
    {
      name: input,
      resolveId: (id) => (id === input ? id : null),
      load: (id) =>
        id === input
          ? "import * as audio from '/" + (old ? 'checks/src-0220/' : '') + "src/audio.ts';window.audio=audio"
          : null,
    },
  ],
  build: { write: false, rollupOptions: { input } },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', (route) => {
    const f = new URL(route.request().url()).pathname.slice(1)
    if (!f)
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>',
      })
    const part = output.find((o) => o.fileName === f)
    return part
      ? route.fulfill({ contentType: 'text/javascript', body: part.code ?? part.source })
      : route.abort()
  })
  await page.goto('http://127.0.0.1:4274/')
  await page.context().setOffline(true)
  const result = await page.evaluate(async () => {
    const hz = 44100
    const sample = new AudioBuffer({ length: hz, numberOfChannels: 1, sampleRate: hz })
    const data = sample.getChannelData(0)
    for (let i = 0; i < hz; i++) data[i] = 0.5 * Math.sin((2 * Math.PI * 320 * i) / hz)
    const assets = { 'user-tone': audio.encodeWav(sample) }
    const clip = { start: 0, offset: 0, len: 0.5, sound: { file: 'user-tone', seconds: 1, kind: 5 } }
    const a = { id: 'a', volume: 1, pan: -1, solo: true, clips: [clip] }
    const b = { id: 'b', volume: 0.5, pan: 1, clips: [{ ...clip }] }
    const song = { bpm: 120, master: 1, tracks: [a, b], assets }
    const next = { ...song, tracks: [b] }
    const clock = OfflineAudioContext
    window.OfflineAudioContext = class extends clock {}
    window.AudioContext = class extends clock {
      constructor() {
        super(2, hz, hz)
      }
      get state() {
        return this.done ? 'closed' : 'running'
      }
    }
    let tick
    const realInterval = window.setInterval
    window.setInterval = (callback, delay, ...args) => {
      if (delay !== 85) return realInterval(callback, delay, ...args)
      tick = callback
      return 0
    }
    async function run(early) {
      const ac = audio.unlock()
      try {
        const start = audio.play(song, 0, false, undefined, { start: 0, end: 0.5 })
        if (early) audio.mixChange(next)
        try {
          await start
        } catch (e) {
          if (early && e instanceof TypeError) return 'saknad kanal'
          throw e
        }
        const pauses = [0.13, 0.35, 0.62].map((t) => ac.suspend(t))
        const rendering = ac.startRendering()
        for (const [i, pause] of pauses.entries()) {
          await pause
          if (!early && !i) audio.mixChange(next)
          tick()
          await ac.resume()
        }
        const buffer = await rendering
        return [0.07, 0.19, 0.35, 0.6, 0.85].map((t) =>
          [0, 1].map((ch) => {
            const values = buffer.getChannelData(ch).subarray(Math.round(t * hz), Math.round((t + 0.03) * hz))
            return +Math.max(...values).toFixed(3)
          }),
        )
      } finally {
        audio.halt()
        ac.done = true
      }
    }
    return { early: await run(true), during: await run(false) }
  })
  console.log(old ? '0.22.0' : 'Arbetskopia', result)
  assert.deepEqual(errors, [])
  const onlyB = [0, 0.15],
    onlyA = [0.3, 0]
  assert.deepEqual(result.early, old ? 'saknad kanal' : Array(5).fill(onlyB))
  assert.deepEqual(result.during, [onlyA, ...Array(4).fill(old ? [0.3, 0.15] : onlyB)])
} finally {
  await browser.close()
}
