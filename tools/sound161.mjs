import { chromium } from 'playwright-core'
import { build } from 'vite'
import assert from 'node:assert/strict'

// Use the same Web Audio graph as the application, but hold the audio clock,
// network and completion of each decode independently. No wall clock timings.
const old = process.argv.includes('--old')
const before183 = process.argv.includes('--before183')
const engine = old ? '/checks/src-0160/audio.ts' : before183 ? '/checks/src-0182/audio.ts' : '/src/audio.ts'
const entry = 'virtual:test-voices'
const { output } = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'test-voices',
      resolveId(id) {
        if (id === entry) return id
      },
      load(id) {
        if (id === entry)
          return (
            "import {unlock,press,editorTransport,quiet,warmInstrument} from '" +
            engine +
            "';window.engine={unlock,press,editorTransport,quiet,warmInstrument}"
          )
      },
    },
  ],
  build: { write: false, rollupOptions: { input: entry } },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.context().setOffline(true)
  await page.route('**/*', (route) => {
    const f = new URL(route.request().url()).pathname.slice(1)
    if (!f)
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>',
      })
    const part = output.find((o) => o.fileName === f)
    if (part) return route.fulfill({ contentType: 'text/javascript', body: part.code ?? part.source })
    return route.abort()
  })
  await page.goto('http://127.0.0.1:4519/')
  const result = await page.evaluate(async () => {
    let time = 0,
      tick
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(2, 44100, 44100)
      }
      get currentTime() {
        return time
      }
      get state() {
        return 'running'
      }
    }
    const { unlock, press, editorTransport, quiet } = window.engine
    const ac = unlock()
    const sample = ac.createBuffer(1, 44100, 44100)
    sample.getChannelData(0).fill(0.5)
    let failures = 0,
      decodes = 0
    const fail = () => failures++
    const song = { assets: {}, tracks: [], master: 1, bpm: 100 }
    const kit = (file) => ({
      kind: 0,
      drums: [file, ...Array(4).fill('user-ok')],
      beats: 4,
      notes: [
        [0, 0, 1],
        [2, 0, 1],
      ],
    })
    const deferred = {}
    for (const name of ['ok', 'early', 'bad', 'late', 'current', 'swap', 'return', 'repeat']) {
      const file = 'user-' + name
      const asset = (song.assets[file] = new Blob([name], { type: 'audio/wav' }))
      const gate = (deferred[name] = Promise.withResolvers())
      asset.arrayBuffer = () => gate.promise
    }
    OfflineAudioContext.prototype.decodeAudioData = async () => {
      decodes++
      return sample
    }
    deferred.ok.resolve()
    const settle = () => new Promise((r) => setTimeout(r, 0))
    let selected = kit('user-ok')
    const starts = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      starts.push(args[0])
      return start.apply(this, args)
    }
    window.setInterval = (cb) => {
      tick = cb
      return 0
    }
    const session = editorTransport(song, () => selected, 0, false, false, false, fail)
    await settle()
    const first = starts.length
    // Switch rows while playing. The delayed decode cannot cancel another kit.
    time = 0.03
    selected = kit('user-bad')
    tick()
    selected = kit('user-ok')
    tick()
    deferred.bad.reject(Error('Bortvalt trumljud'))
    await settle()
    const staleErrors = failures
    time = 0.27
    selected = kit('user-late')
    tick()
    await Promise.resolve()
    selected = kit('user-ok')
    tick()
    deferred.late.resolve()
    await settle()
    const staleScheduled = starts.length - first
    // Repeated clicks on one selector preview the most recent choice.
    press(kit('user-early'), song, 0, fail)
    press(kit('user-ok'), song, 0, fail)
    const immediate = starts.length
    deferred.early.resolve()
    await settle()
    const stalePreview = starts.length - immediate
    time = 0.32
    selected = kit('user-current')
    tick()
    deferred.current.reject(Error('Aktuellt trumljud'))
    await settle()
    const activeErrors = failures - staleErrors
    session.stop()
    quiet()
    // Changing the entire kit without playing the new row also cancels
    // pending row auditions. Repeated notes on the new kit still sound.
    const beforeSwap = starts.length
    press(kit('user-swap'), song, 0, fail)
    const dispose = window.engine.warmInstrument(kit('user-ok'), song, 0)
    deferred.swap.resolve()
    await settle()
    dispose()
    const staleKit = starts.length - beforeSwap
    // A previous A must not come back when a row changes from A to B to A.
    // Two hits without a row change must both get the shared decode.
    async function burst(name, change) {
      const row = kit('user-' + name)
      press(row, song, 0, fail)
      if (change) press(kit('user-ok'), song, 0, fail)
      press(row, song, 0, fail)
      const before = starts.length
      deferred[name].resolve()
      await settle()
      return starts.length - before
    }
    const back = await burst('return', true)
    const repeat = await burst('repeat', false)
    // Let go before decoding finishes. A drum is a one-shot, but a melodic
    // sample still obeys note-off. Changing the selection or closing the
    // editor must invalidate old requests even when their pads were released.
    async function delayed(name, action) {
      const file = 'user-' + name
      song.assets[file] = new Blob([name], { type: 'audio/ogg' })
      const gate = Promise.withResolvers()
      const decode = OfflineAudioContext.prototype.decodeAudioData
      OfflineAudioContext.prototype.decodeAudioData = () => gate.promise
      const pad = kit(file)
      const hit = () => press(pad, song, 0, fail)()
      action({ file, hit })
      const before = starts.length
      await settle()
      gate.resolve(sample)
      await settle()
      OfflineAudioContext.prototype.decodeAudioData = decode
      return starts.length - before
    }
    const short = await delayed('short', ({ hit }) => hit())
    const note = await delayed('note', ({ file }) =>
      press({ kind: 3, sampler: { file, root: 60 } }, song, 60, fail)(),
    )
    const cancelled = await delayed('cancelled', ({ hit }) => {
      hit()
      quiet()
    })
    const reselected = await delayed('reselected', ({ hit }) => {
      hit()
      press(kit('user-ok'), song, 0, fail)()
      hit()
    })
    const retriggered = await delayed('retriggered', ({ hit }) => {
      hit()
      hit()
    })
    starts.length = 0
    // The backing track and the editor must start together and use the same
    // cached file, including the two notes at the start of the second bar.
    const clip = { start: 0, offset: 0, len: 4, sound: { file: 'user-ok', beats: 4, kind: 0 } }
    song.tracks = [{ id: 'one', clips: [clip], volume: 1, pan: 0 }]
    const eight = {
      ...kit('user-ok'),
      beats: 32,
      notes: [
        [0, 0, 1],
        [16, 1, 1],
        [16, 2, 1],
      ],
    }
    const take = editorTransport(song, () => eight, 0, true, false, false, fail)
    await settle()
    const firstPair = starts.length === 2 && starts[0] === starts[1]
    time += 2.4
    tick()
    take.stop()
    const secondPair = starts.length === 4 && starts[2] === starts[3]
    // One long held note should outlive the release tails of a trill.
    const stopped = []
    const stop = OscillatorNode.prototype.stop
    OscillatorNode.prototype.stop = function (at) {
      if (at <= time + 0.02) stopped.push(this.frequency.value)
      return stop.call(this, at)
    }
    for (const release of [true, false]) {
      const lead = press({ kind: 3 }, song, 69, fail)
      for (let i = 0; i < 32; i++) {
        const end = press({ kind: 3 }, song, 81, fail)
        if (release) end()
      }
      const stolen = stopped[0]
      if (release) window.tail = stolen
      else window.held = stolen
      lead()
      quiet()
      stopped.length = 0
    }
    return {
      first,
      staleErrors,
      stalePreview,
      staleScheduled,
      staleKit,
      back,
      repeat,
      short,
      note,
      cancelled,
      reselected,
      retriggered,
      firstPair,
      secondPair,
      activeErrors,
      tail: window.tail,
      held: window.held,
      decodes,
    }
  })
  console.log({ old, ...result })
  assert.equal(result.first, 1)
  assert.equal(result.activeErrors, 1)
  assert.equal(result.staleErrors, old ? 1 : 0)
  assert.equal(result.staleScheduled, old ? 1 : 0)
  assert.equal(result.stalePreview, old ? 1 : 0)
  assert.equal(result.tail, old ? 440 : 880)
  assert.equal(result.held, 440)
  assert.equal(result.staleKit, old ? 1 : 0)
  assert(result.firstPair && result.secondPair)
  assert.equal(result.decodes, 6)
  assert.equal(result.repeat, 2)
  assert.equal(result.back, old ? 2 : 1)
  assert.equal(result.short, old || before183 ? 0 : 1)
  assert.equal(result.note, 0)
  assert.equal(result.cancelled, 0)
  assert.equal(result.reselected, old || before183 ? 0 : 1)
  assert.equal(result.retriggered, old || before183 ? 0 : 2)
} finally {
  await browser.close()
}
