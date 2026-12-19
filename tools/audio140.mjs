import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'

// Run the actual audio worker and its fallback against a known, synthetic A.
const input = 'virtual:test-audio140'
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  plugins: [
    {
      name: 'audio140',
      resolveId: (id) => (id === input ? id : null),
      load: (id) =>
        id === input
          ? "import { prepare, source, encodeWav, wav } from '/src/audio.ts'; window.engine = { prepare, source, encodeWav, wav }"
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
    const file = new URL(route.request().url()).pathname.slice(1)
    if (!file)
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>',
      })
    const part = output.find((o) => o.fileName === file)
    return part
      ? route.fulfill({ contentType: 'text/javascript', body: part.code ?? part.source })
      : route.abort()
  })
  await page.goto('http://127.0.0.1:4294/')
  await page.context().setOffline(true)
  const result = await page.evaluate(async () => {
    const { prepare, source, encodeWav, wav } = window.engine
    const rate = 44100
    const a = new AudioBuffer({ length: 2 * rate, numberOfChannels: 2, sampleRate: rate })
    for (let ch = 0; ch < 2; ch++) {
      const data = a.getChannelData(ch)
      for (let i = 0; i < data.length; i++)
        data[i] = Math.sin((i * 2 * Math.PI * 220) / rate) * (ch ? -0.5 : 0.5)
    }
    const file = encodeWav(a)
    window.fetch = async () => new Response(file)
    const wet = { kind: 3, bpm: 120, beats: 4, file: 'piano', key: 'C', fx: true }
    const sound = { ...wet, loopPitch: 'auto' }
    const clips = [
      sound,
      { ...wet, loopPitch: -5 },
      { ...wet, loopPitch: 5 },
      { ...wet, loopPitch: 0 },
      wet,
    ].map((sound, i) => ({ sound, start: 4 * i, offset: 0, len: 4 }))
    const song = {
      bpm: 100,
      tonality: 'D moll',
      master: 1,
      assets: {},
      tracks: [{ id: 't', clips, volume: 0.7, pan: 0 }],
    }
    const Native = window.Worker
    const entered = Promise.withResolvers()
    let stops = 0
    window.Worker = class {
      postMessage() {
        entered.resolve()
      }
      terminate() {
        stops++
      }
    }
    const controller = new AbortController()
    const pending = source(sound, song, controller.signal).then(
      () => false,
      (e) => e.name === 'AbortError',
    )
    await Promise.race([entered.promise, pending])
    controller.abort()
    const aborted = await pending
    window.Worker = class {
      constructor() {
        throw Error('Blockerad')
      }
    }
    const local = await source({ ...sound, file: 'fallback' }, song)
    let jobs = 0
    window.Worker = class extends Native {
      postMessage(...args) {
        this.addEventListener('message', () => jobs++, { once: true })
        super.postMessage(...args)
      }
    }
    const [up, down, copy, flat, legacy] = (await prepare(song)).map((task) => task.buf)
    const reused =
      up === copy &&
      up === (await source(sound, song)) &&
      flat === (await source(sound, { ...song, tonality: 'A moll' }))
    const drum = await source({ ...wet, kind: 0, fx: false }, song)
    const same = [0, 1].every((ch) => {
      const expected = local.getChannelData(ch)
      return up.getChannelData(ch).every((v, i) => v === expected[i])
    })
    const mixed = new Int16Array(await (await wav(song)).arrayBuffer(), 44)
    const frequencies = clips.map((_, n) => {
      let edges = 0
      const start = 2 * Math.round(rate * (n * 2.4 + 0.2))
      for (let i = start; i < start + 4 * rate; i += 2) if (mixed[i] <= 0 && mixed[i + 2] > 0) edges++
      return edges / 2
    })
    return {
      frequencies,
      same,
      reused,
      aborted,
      stops,
      jobs,
      drums: drum === legacy,
      seconds: [up, down, flat, legacy].map((b) => b.duration),
      frames: mixed.length / 2,
    }
  })
  console.log(result)
  assert.deepEqual(errors, [])
  assert(result.same && result.reused && result.aborted && result.drums)
  assert.equal(result.stops, 1)
  assert.equal(result.jobs, 3)
  assert.equal(result.frames, 44100 * 12)
  assert.deepEqual(result.seconds, [2.4, 2.4, 2.4, 2])
  // The legacy wet loop used speed to fit 120 BPM to 100 BPM.
  const expected = [293.66, 164.81, 293.66, 220, (220 * 100) / 120]
  result.frequencies.forEach((f, i) => assert(Math.abs(f - expected[i]) < 2))
  // An octave at exactly twice/half the source BPM bypasses the grain loop.
  // Use a sustained tone that ends near its peak, then measure the internal
  // repeat in the exported WAV (not just the clip's outer fade).
  const seams = await page.evaluate(async () => {
    const { source, encodeWav, wav } = window.engine
    const rate = 44100
    const a = new AudioBuffer({ length: 2 * rate, sampleRate: rate })
    const x = a.getChannelData(0)
    for (let i = 0; i < x.length; i++) x[i] = Math.sin((i * 2 * Math.PI * 220.125) / rate) * 0.6
    const file = encodeWav(a)
    window.fetch = async () => new Response(file)
    const base = { kind: 3, bpm: 120, beats: 4, file: 'edge', key: 'C' }
    const original = { bpm: 120, assets: {} }
    const native = await source(base, original)
    const flat = await source({ ...base, loopPitch: 0 }, original)
    const jumps = []
    for (const [bpm, loopPitch, beats] of [
      [60, -12, 4],
      [61, -12, 4],
      [180, 12, 3],
      [180, 7, 4],
    ]) {
      const sound = { ...base, bpm: beats * 30, beats, loopPitch }
      const clips = [{ sound, start: 0, offset: 0, len: 2 * beats }]
      const song = { bpm, master: 1, assets: {}, tracks: [{ id: 't', clips, volume: 1, pan: 0 }] }
      const sample = await source(sound, song)
      const pcm = new Int16Array(await (await wav(song)).arrayBuffer(), 44)
      const i = 2 * Math.round((rate * 60 * beats) / bpm)
      jumps.push(Math.abs(pcm[i] - pcm[i - 2]) / 32768)
      if (Math.abs(pcm[i - 2000]) + Math.abs(pcm[i + 2000]) < 5) throw Error('Tyst prov')
      if (sample.length !== i / 2) throw Error('Fel längd')
    }
    return { jumps, flat: flat === native && flat.getChannelData(0).at(-1) > 0.59 }
  })
  console.log(seams)
  assert(seams.flat && seams.jumps.every((jump) => jump < 0.0001))
} finally {
  await browser.close()
}
