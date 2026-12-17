import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'

// Use a private page with in-memory modules, synthetic stereo audio and no external files.
const baseline = process.argv.includes('--baseline')
const src = baseline ? '/checks/review-0117/src' : '/src'
const input = 'virtual:test-audio118'
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  plugins: [
    {
      name: 'audio118',
      resolveId: (id) => (id === input ? id : null),
      load(id) {
        if (id === input)
          return `
        import { play, halt, source, wav, encodeWav } from '${src}/audio.ts'
        import { matchTempo } from '${src}/stretch.ts'
        import { rack } from '${src}/effects.ts'
        window.engine={play, halt, source, wav, encodeWav, matchTempo, rack}`
      },
    },
  ],
  build: { write: false, rollupOptions: { input } },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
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
  await page.goto('http://127.0.0.1:4271/')
  const result = await page.evaluate(async () => {
    const { source, play, halt, wav, encodeWav, matchTempo, rack } = window.engine
    const rate = 44100
    const input = new AudioBuffer({
      length: Math.round((480 * rate) / 110),
      numberOfChannels: 2,
      sampleRate: rate,
    })
    const left = input.getChannelData(0),
      right = input.getChannelData(1)
    for (let i = 0; i < input.length; i++) {
      left[i] = Math.sin((i * 2 * Math.PI * 220) / rate) * 0.4
      right[i] = Math.sin((i * 2 * Math.PI * 330) / rate) * 0.3
    }
    const blob = encodeWav(input)
    window.fetch = async () => new Response(blob)
    const sound = { kind: 4, bpm: 110, beats: 8, file: 'loop' }
    const track = { id: 't', volume: 0.6, pan: 0, clips: [{ start: 0, offset: 0, len: 8, sound }] }
    const song = { bpm: 100, master: 1, assets: {}, tracks: [track] }
    const raw = await source(sound, { ...song, bpm: 110 })
    const reference = matchTempo(raw, 4.8)
    function same(buffer, expected) {
      return (
        buffer.length === expected.length &&
        [0, 1].every((ch) => {
          const channel = expected.getChannelData(ch)
          return buffer.getChannelData(ch).every((v, i) => v === channel[i])
        })
      )
    }

    // Hold the device and the first tempo job separately. Stopping must kill
    // this worker and must never start an old arrangement when resume resolves.
    const NativeWorker = window.Worker
    const device = Promise.withResolvers()
    const entered = Promise.withResolvers()
    const Context = window.AudioContext
    window.AudioContext = class extends Context {
      get state() {
        return 'suspended'
      }
      resume() {
        return device.promise
      }
    }
    let stopped = 0,
      started = 0,
      posted = 0,
      replies = 0
    window.Worker = class {
      postMessage() {
        entered.resolve()
      }
      terminate() {
        stopped++
      }
    }
    const old = play(song, 0, false, () => started++)
    const overlap = await Promise.race([
      entered.promise.then(() => true),
      new Promise((resolve) => setTimeout(() => resolve(false), 3000)),
    ])
    halt()
    device.resolve()
    const stale = await old
    window.AudioContext = Context

    // A worker startup error uses the local implementation. A subsequent
    // request for a different file must use a real worker and reuse its result.
    window.Worker = class {
      constructor() {
        throw Error('Blockerad arbetare')
      }
    }
    const fallback = await source({ ...sound, file: 'fallback' }, song)
    window.Worker = class extends NativeWorker {
      postMessage(...args) {
        posted++
        this.addEventListener('message', () => replies++, { once: true })
        super.postMessage(...args)
      }
    }
    const actual = await source(sound, song)
    const reused = actual === (await source(sound, song))
    const rendered = new Int16Array(await (await wav(song)).arrayBuffer(), 44)
    const local = new Int16Array(
      await (
        await wav({
          ...song,
          tracks: [{ ...track, clips: [{ ...track.clips[0], sound: { ...sound, file: 'fallback' } }] }],
        })
      ).arrayBuffer(),
      44,
    )
    const exported =
      rendered.length === 2 * reference.length &&
      rendered.some((v) => v !== 0) &&
      rendered.every((v, i) => v === local[i])
    const jobs = posted
    // 14 different raw buffers exceed the 20 MiB library budget.
    for (let i = 0; i < 14; i++) await source({ ...sound, file: 'raw' + i }, { ...song, bpm: 110 })
    const evicted = actual !== (await source(sound, song))

    // Intercept only disconnection of the wet branch. An audio-clock marker
    // gives the fade time to complete even on a heavily throttled page.
    const ac = new AudioContext()
    await ac.resume()
    const fx = rack(ac, ac.createGain(), ac.destination, 100)
    const wet = { type: 'Reverb', amount: 1, bypass: false }
    const dry = { ...wet, amount: 0 }
    const off = { ...wet, bypass: true }
    const cuts = []
    const disconnect = GainNode.prototype.disconnect
    GainNode.prototype.disconnect = function (...args) {
      if (args.length) cuts.push(ac.currentTime)
      return disconnect.apply(this, args)
    }
    const wait = () =>
      new Promise((resolve) => {
        const clock = ac.createConstantSource()
        clock.onended = () => resolve()
        clock.start()
        clock.stop(ac.currentTime + 0.15)
      })
    fx.update([wet])
    const now = ac.currentTime
    fx.update([dry], now)
    const immediate = cuts.length
    await wait()
    fx.update([wet])
    fx.update([off])
    fx.update([wet])
    await wait()
    const afterRestart = cuts.length
    fx.update([off])
    await wait()
    fx.clear()
    await ac.close()
    return {
      overlap,
      stopped,
      started,
      stale,
      jobs,
      reused,
      evicted,
      posted,
      replies,
      exported,
      exact: same(actual, reference) && same(fallback, reference),
      immediate,
      afterRestart,
      cuts: cuts.length,
      fade: cuts[0] - now,
    }
  })
  console.log(result)
  assert.deepEqual(errors, [])
  assert(!result.stale && !result.started)
  assert(result.exact && result.exported && result.reused && result.evicted)
  assert.equal(result.replies, result.posted)
  if (baseline) {
    assert(!result.overlap && !result.posted && result.immediate === 1)
    console.log('0.11.7 körde tempoanpassningen lokalt och kopplade bort reverbet direkt')
  } else {
    assert(result.overlap && result.stopped === 1)
    assert.equal(result.jobs, 1)
    assert.equal(result.posted, 2)
    assert.equal(result.immediate, 0)
    assert.equal(result.afterRestart, 1)
    assert.equal(result.cuts, 2)
    assert(result.fade >= 0.075)
    console.log('Tempoarbetare, avbrott, återanvändning, stereoklang, WAV och reverb OK')
  }
} finally {
  await browser.close()
}
