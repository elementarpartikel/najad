import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'

// Bundle the real engine and its workers in memory. All source material below is synthetic.
const input = 'virtual:test-preview170'
const old = process.argv.includes('--old')
const engine = old ? '/checks/src-0171/audio.ts' : '/src/audio.ts'
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  plugins: [
    {
      name: 'preview170',
      resolveId: (id) => (id === input ? id : null),
      load: (id) => (id === input ? `import * as engine from '${engine}'; window.engine = engine` : null),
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
  await page.goto('http://127.0.0.1:4493/')
  await page.context().setOffline(true)
  const result = await page.evaluate(async () => {
    const { preview, previewHarmony, quiet, encodeWav, play, halt, warmInstrument } = window.engine
    const rate = 44100
    const test = new AudioBuffer({ numberOfChannels: 1, length: rate / 4, sampleRate: rate })
    test.getChannelData(0).fill(0.5)
    const wav = encodeWav(test)
    const calls = []
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext)
        calls.push({ node: this, args, stopped: false, ratio: this.playbackRate.value })
      return start.apply(this, args)
    }
    AudioBufferSourceNode.prototype.stop = function (...args) {
      const call = calls.find((c) => c.node === this)
      if (call) call.stopped = true
      return stop.apply(this, args)
    }
    const gate = Promise.withResolvers()
    window.fetch = () => gate.promise
    const p = { bpm: 120, master: 0.8, assets: {}, tonality: 'D moll' }
    // The source is intentionally shorter than a beat, as in a legacy speed-adjusted loop.
    const sound = { file: 'tone', kind: 2, beats: 1 }
    const c = { sound, offset: 1.75, len: 1.5 }
    const comp = {
      kind: 2,
      beats: 4,
      notes: [
        [0, 60, 16],
        [0, 64, 16],
        [0, 67, 16],
      ],
    }
    const ended = Promise.withResolvers()
    let endings = 0
    const done = () => {
      endings++
      ended.resolve()
    }
    const pending = previewHarmony(c, comp, p, done)
    await new Promise((ok) => setTimeout(ok, 60))
    const early = calls.length
    gate.resolve(new Response(wav))
    const played = await pending
    await Promise.race([
      ended.promise,
      new Promise((_, fail) => setTimeout(() => fail(Error('Ingen avslutning')), 5000)),
    ])
    const [a, b] = calls
    const mix = calls.map(({ node, args, ratio }) => ({ args, ratio, loop: node.loop }))
    // Replay the exact start calls on an offline clock to check the actual signal after a wrap.
    async function audibleFrames(call) {
      const ac = new OfflineAudioContext(1, rate, rate)
      const node = ac.createBufferSource()
      node.loop = call.node.loop
      node.playbackRate.value = call.ratio
      node.buffer = call.node.buffer
      node.connect(ac.destination)
      node.start(0, ...call.args.slice(1))
      const samples = (await ac.startRendering()).getChannelData(0)
      return samples.findLastIndex((x) => Math.abs(x) > 1e-5) + 1
    }
    const durations = [await audibleFrames(a), await audibleFrames(b)]
    await previewHarmony(c, undefined, p, done)
    await previewHarmony(c, comp, p, done)
    quiet()
    const stopped = calls.slice(2).map((call) => call.stopped)
    const delayed = Promise.withResolvers()
    window.fetch = () => delayed.promise
    const stale = previewHarmony({ ...c, sound: { ...sound, file: 'waiting' } }, comp, p, done)
    await preview(sound, p, done, c)
    delayed.reject(Error('Gammalt val'))
    const dismissed = await stale
    const normal = calls.at(-1)
    const stillPlaying = !normal.stopped
    quiet()
    window.fetch = async () => new Response(null, { status: 404 })
    const failed = await previewHarmony(c, { ...sound, file: 'missing' }, p, done).then(
      () => false,
      () => true,
    )
    await preview(sound, p, done)
    const plain = calls.at(-1)
    quiet()
    // The existing library preview still mixes a pack as one eight-beat source.
    await preview([sound, comp], p, done)
    const pack = calls.at(-1)
    quiet()
    const count = calls.length
    // A retry of the same file must not inherit the previous request's delay
    // or failure. Deliberately ignore cancellation until both requests exist.
    async function retry(clip, accompaniment) {
      const old = Promise.withResolvers()
      const signals = []
      window.fetch = (_, options) => {
        signals.push(options?.signal)
        return signals.length === 1 ? old.promise : Promise.resolve(new Response(wav))
      }
      const first = previewHarmony(clip, accompaniment, p, done)
      quiet()
      const next = previewHarmony(clip, undefined, p, done).catch(() => false)
      const requests = signals.length
      old.reject(Error('Första hämtningen misslyckades'))
      const attempts = await Promise.all([first, next])
      const cancelled = signals.map((s) => s?.aborted)
      quiet()
      return { attempts, requests, cancelled }
    }
    const fresh = { ...c, sound: { ...sound, file: 'retry' } }
    const loop = await retry(fresh, comp)
    // Two different patterns using one piano sample share the active fetch.
    const piano = { ...comp, voice: 'Flygel', notes: [[0, 60, 4]] }
    const instrument = await retry({ ...c, sound: piano }, { ...piano, notes: [[0, 60, 8]] })

    // Compare the playback sources before track effects and mastering.
    // Neither the audition nor the timeline should need another fetch.
    window.fetch = async () => {
      throw Error('Ljudet borde finnas i minnet')
    }
    await previewHarmony(c, comp, p, done)
    const audition = calls.slice(-2)
    quiet()
    const tracks = [c, { ...c, sound: comp, offset: 0 }].map((clip, i) => ({
      id: String(i),
      volume: 1,
      pan: 0,
      clips: [{ ...clip, start: 5 }],
    }))
    await play({ ...p, tracks }, 5, false)
    const timeline = calls.slice(-2)
    halt()
    function matchesTimeline(test, actual) {
      return actual.every(
        ({ node, args, ratio }, i) =>
          node.buffer === test[i].node.buffer &&
          args[0] === actual[0].args[0] &&
          args[1] === test[i].args[1] &&
          ratio === test[i].ratio &&
          node.loop === test[i].node.loop,
      )
    }
    const same = matchesTimeline(audition, timeline)
    // At 96 BPM the selected recording starts at 100 ms and lasts only 50 ms.
    // Hold its first read open through cancellation and a second audition.
    const read = Promise.withResolvers()
    let reads = 0
    const blob = wav.slice()
    blob.arrayBuffer = () => {
      reads++
      return read.promise
    }
    const take = { sound: { file: 'take', kind: 2, seconds: 0.25 }, start: 5, offset: 0.16, len: 0.08 }
    const own = { ...p, bpm: 96, assets: { take: blob } }
    const before = calls.length
    const cancelled = previewHarmony(take, undefined, own, done)
    quiet()
    const together = previewHarmony(take, comp, own, done)
    read.resolve(await wav.arrayBuffer())
    const attempts = await Promise.all([cancelled, together])
    const pair = calls.slice(before)
    quiet()
    await play(
      {
        ...own,
        tracks: [
          { ...tracks[0], clips: [take] },
          { ...tracks[1], clips: [{ ...take, sound: comp, offset: 0 }] },
        ],
      },
      5,
      false,
    )
    const matches = matchesTimeline(pair, calls.slice(-2))
    halt()
    // Only 50 ms remain. Neither a wrap nor the whole recording is wanted.
    async function atEnd(offset) {
      const finished = Promise.withResolvers()
      await previewHarmony({ ...take, offset, len: 0.16 }, undefined, own, finished.resolve)
      await Promise.race([
        finished.promise,
        new Promise((_, fail) => setTimeout(() => fail(Error('Inspelningen avslutades inte')), 5000)),
      ])
      return calls.at(-1)
    }
    const tail = await atEnd(0.32)
    const eof = await atEnd(0.4)
    await preview(take.sound, own, done)
    const whole = calls.at(-1)
    quiet()
    const recording = {
      attempts,
      reads,
      matches,
      sharedStart: pair[0].args[0] === pair[1].args[0],
      offsets: [...pair, tail].map((c) => c.args[1] ?? null),
      frames: await Promise.all([...pair, tail, eof, whole].map(audibleFrames)),
      plain: whole.args,
    }
    // Warmup and the transport must still share a pending instrument sample.
    const warm = Promise.withResolvers()
    const files = []
    window.fetch = async (url) => {
      files.push(url)
      await warm.promise
      return new Response(wav)
    }
    const keyboard = { ...piano, voice: 'Elpiano' }
    const dispose = warmInstrument(keyboard, p, 48)
    await Promise.resolve()
    const warming = files.length
    const track = { ...tracks[0], clips: [{ ...c, sound: keyboard, start: 0 }] }
    const transport = play({ ...p, tracks: [track] }, 0, false)
    const pendingFiles = files.length
    dispose()
    warm.resolve()
    await transport
    halt()
    return {
      early,
      played,
      mix,
      durations,
      stopped,
      dismissed,
      stillPlaying,
      failed,
      endings,
      region: normal.args.slice(1),
      plain: plain.args,
      pack: pack.node.buffer.duration,
      count,
      loop,
      instrument,
      same,
      recording,
      warming,
      pendingFiles,
    }
  })
  console.log(result)
  assert.deepEqual(errors, [])
  assert.equal(result.early, 0)
  assert.equal(result.played, true)
  assert.equal(result.mix[0].args[0], result.mix[1].args[0])
  assert.equal(result.mix[0].args[1], 0.1875)
  assert.equal(result.mix[1].args[1], 0)
  for (const frames of result.durations) assert(Math.abs(frames - 33075) < 10)
  assert.deepEqual(result.stopped, [true, true, true])
  assert.equal(result.dismissed, false)
  assert.equal(result.stillPlaying, true)
  assert.equal(result.failed, true)
  assert.equal(result.endings, 1)
  assert.deepEqual(result.region, [0.1875, 0.25])
  assert.deepEqual(result.plain, [])
  assert.equal(result.pack, 4)
  assert.equal(result.count, 8)
  for (const attempt of [result.loop, result.instrument])
    assert.deepEqual(attempt, { attempts: [false, true], requests: 2, cancelled: [true, false] })
  assert.equal(result.same, true)
  const { recording } = result
  assert.deepEqual(recording.attempts, [false, true])
  assert.equal(recording.reads, 1)
  assert.deepEqual(recording.plain, [])
  if (old) {
    assert.equal(recording.matches, false)
    assert.equal(recording.sharedStart, false)
    assert.deepEqual(recording.offsets, [null, 0, null])
    assert.deepEqual(recording.frames, [11025, 2205, 11025, 11025, 11025])
  } else {
    assert.equal(recording.matches, true)
    assert.equal(recording.sharedStart, true)
    assert.deepEqual(recording.offsets, [0.1, 0, 0.2])
    assert.deepEqual(recording.frames, [2205, 2205, 2205, 0, 11025])
  }
  assert.equal(result.warming, 2)
  assert.equal(result.pendingFiles, result.warming)
} finally {
  await browser.close()
}
