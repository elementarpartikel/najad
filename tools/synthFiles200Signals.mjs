import { chromium } from 'playwright-core'
import { build } from 'vite'
import assert from 'node:assert/strict'

// Suspend a running graph, so note-off really interrupts the current automation
// ramp. Scheduling it before startRendering() misses some Web Audio boundaries.
const input = 'signals'
const old = process.argv.includes('--old')
const code =
  `
  import { classicVoice, patchVoice } from '/src/live.ts'
  import { renderPattern } from '/src/pattern.ts'
  import { synthPresets } from '/src/synth.ts'
  Object.assign(window, { classicVoice, patchVoice, renderPattern, synthPresets })
` +
  (old
    ? `
  import { classicVoice as classicOld } from '/checks/src-0191/src/live.ts'
  import { renderPattern as oldPattern } from '/checks/src-0191/src/pattern.ts'
  Object.assign(window, { classicOld, oldPattern })
`
    : '')

const { output } = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  plugins: [
    {
      name: input,
      resolveId: (id) => (id === input ? id : null),
      load: (id) => (id === input ? code : null),
    },
  ],
  build: { write: false, outDir: 'checks/lagring200', rollupOptions: { input } },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: output[0].code })
  const results = await page.evaluate(async (old) => {
    const rms = (arr, rate, t1, t2) => {
      const a = arr.subarray(Math.round(rate * t1), Math.round(rate * t2))
      return Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length)
    }
    const patch = {
      ...synthPresets[0].patch,
      attack: 100,
      decay: 280,
      release: 260,
      sustain: 0.35,
      wave: 'sine',
      cutoff: 6000,
      detune: 0,
      vibrato: 0,
      fm: 0,
      resonance: 0.9,
    }
    const measurements = []
    for (const rate of [44100, 48000]) {
      let maxDb = 0,
        maxOld = 0
      const failures = []
      for (let block = 1; block <= 145; block++) {
        const ac = new OfflineAudioContext(1, rate, rate)
        const voice = patchVoice(ac, patch, 69, ac.destination)
        const suspended = ac.suspend(((block - 0.5) * 128) / rate)
        const rendered = ac.startRendering()
        await suspended
        const t = ac.currentTime
        if (Math.round(t * rate) !== block * 128) throw Error('Fel mätposition')
        voice.release(t)
        for (const src of voice.sources) src.stop(t + voice.tail)
        await ac.resume()
        const live = (await rendered).getChannelData(0)
        const worker = renderPattern({
          sound: { kind: 1, synth: patch, beats: 2, notes: [[0, 69, t * 8]] },
          bpm: 120,
          signals: [],
        })
        const windows = [
          [0, t],
          [t, t + 0.04],
          [t + 0.11, t + 0.15],
          [t + 0.2, t + 0.24],
        ]
        const db = windows.map(([a, b]) =>
          Math.abs(20 * Math.log10(rms(live, rate, a, b) / rms(worker, 44100, a, b))),
        )
        maxDb = Math.max(maxDb, ...db)
        // Independent expected RMS halfway through a 260 ms linear release of a sine.
        const held = t <= 0.1 ? t / 0.1 : t <= 0.38 ? 1 - (0.65 * (t - 0.1)) / 0.28 : 0.35
        const expected = (held * 0.25 * 0.5) / Math.SQRT2
        const ratio = rms(live, rate, t + 0.11, t + 0.15) / expected
        if (!(
          db.every((v) => v < 0.15) &&
          Math.abs(1 - ratio) < 0.04 &&
          rms(live, rate, t + 0.28, t + 0.5) < 0.00001
        ))
          failures.push(block)
      }

      for (const kind of [1, 2]) {
        const pcm = async (fn) => {
          const ac = new OfflineAudioContext(1, rate, rate)
          const voice = fn(ac, kind, kind === 1 ? 36 : 72, ac.destination)
          voice.sources.forEach((node) => node.stop(0.8))
          return (await ac.startRendering()).getChannelData(0)
        }
        const job = {
          sound: {
            kind,
            beats: 4,
            notes: [
              [0, 36, 2],
              [4, 72, 3, 0.8],
            ],
          },
          bpm: 120,
          signals: [],
        }
        const live = await pcm(classicVoice),
          rendered = renderPattern(job)
        if (!(rms(live, rate, 0, 0.25) > 0.01 && rms(rendered, 44100, 0, 0.25) > 0.01))
          throw Error('Tyst instrument ' + kind)
        if (old) {
          const previous = await pcm(classicOld),
            previousRender = oldPattern(job)
          if (!rendered.every((v, i) => v === previousRender[i])) throw Error('Ändrad klang ' + kind)
          for (let i = 0; i < live.length; i++) maxOld = Math.max(maxOld, Math.abs(live[i] - previous[i]))
        }
      }
      measurements.push({ rate, maxDb, failures, ...(old && { maxOld }) })
    }
    return measurements
  }, old)
  console.log('145 avbrott per frekvens och klassisk bas och klaviatur', results)
  for (const entry of results) {
    assert.deepEqual(entry.failures, [])
    if (old) assert(entry.maxOld < 1e-6)
  }
} finally {
  await browser.close()
}
