import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

const old = process.argv.includes('--old')
const prior = process.argv.includes('--prior')
const src = old ? '/checks/src-0242/src' : '/src'
const input = 'n5Short243'
const { output } = await build({
  publicDir: false,
  configFile: false,
  logLevel: 'error',
  plugins: [
    react(),
    {
      name: input,
      resolveId: (id) => (id === input ? id : null),
      load: (id) =>
        id === input
          ? `
            import * as audio from '${src}/audio.ts'
            import {N5Player, loadN5} from '${src}/n5Audio.ts'
            import {N5Core} from '${src}/n5Core.ts'
            import '${src}/n5Worklet.ts'
            import {n5Presets} from '${src}/n5Presets.ts'
            import {useMidi} from '${src}/midi.tsx'
            import {createRoot} from 'react-dom/client'
            import {createElement} from 'react'
            Object.assign(window, {audio, N5Player, loadN5, N5Core, n5Presets, useMidi, createRoot, createElement})
            ${prior ? "import * as previous from '/checks/src-0242/src/audio.ts';window.previous=previous" : ''}
          `
          : null,
    },
  ],
  build: { write: false, outDir: 'checks/ton243', rollupOptions: { input } },
})
const files = new Map(output.map((o) => ['/' + o.fileName, o.code ?? o.source]))
const server = createServer((req, res) => {
  const html = '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>'
  const body = req.url === '/' ? html : files.get(req.url)
  res.writeHead(body ? 200 : 404, {
    'Content-Type': req.url === '/' ? 'text/html' : 'text/javascript',
  })
  res.end(body)
})
await new Promise((ok, fail) => server.once('error', fail).listen(4381, '127.0.0.1', ok))
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.AudioWorkletProcessor = class {
      port = { close() {}, postMessage() {} }
    }
    window.registerProcessor = (_, Processor) => (window.Processor = Processor)
  })
  await page.goto('http://127.0.0.1:4381/')
  const result = await page.evaluate(async (old) => {
    const Offline = OfflineAudioContext
    const Node = AudioWorkletNode
    // Let the editor use the live player and worklet on a controlled clock.
    window.OfflineAudioContext = class extends Offline {}
    let tick
    window.setInterval = (fn) => {
      tick = fn
    }
    const checks = []
    function check(condition, name) {
      if (!condition) throw Error(name)
      checks.push(name)
    }
    const peak = (pcm) => pcm.reduce((v, x) => Math.max(v, Math.abs(x)), 0)
    const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
    const wait = async (ready) => {
      for (let i = 0; i < 500 && !ready(); i++) await new Promise((ok) => setTimeout(ok, 10))
      if (!ready()) throw Error('Start saknas')
    }
    const fail = () => {
      throw Error('Ljudfel')
    }
    const sound = { kind: 3, beats: 1, notes: [[0, 60, 0.5]] }
    const patch = { ...n5Presets[1].patch, amp: { ...n5Presets[1].patch.amp, release: 0.01 } }
    const target = {
      id: 's',
      volume: 1,
      pan: -1,
      instrument: patch,
      clips: [{ id: 'm', start: 0, len: 1, offset: 0, sound }],
    }
    const song = { bpm: 120, master: 1, assets: {}, tracks: [target] }
    const measures = []
    for (const rate of [44100, 48000]) {
      const frames = (seconds) => Math.round(rate * seconds)
      // Offline rendering can outrun real port delivery. Drive the actual
      // listener and process() at fixed frame numbers for both tests.
      let processor, passes
      window.sampleRate = rate
      window.AudioWorkletNode = class {
        constructor(_, name, options) {
          processor = new Processor(options)
        }
        parameters = new Map()
        port = {
          postMessage(data) {
            if (data.type === 'hits') passes.push(data.hits[0].at)
            processor.port.onmessage({ data })
          },
          close() {},
        }
        connect() {}
        disconnect() {}
      }
      function device() {
        processor = undefined
        passes = []
        window.currentFrame = 0
        window.AudioContext = class extends Offline {
          constructor() {
            super(2, 128, rate)
          }
          get currentTime() {
            return window.currentFrame / rate
          }
          get state() {
            return this.done ? 'closed' : 'running'
          }
          get audioWorklet() {
            return { addModule: async () => {} }
          }
        }
        return audio.device()
      }
      function render(ac, events = []) {
        const pcm = new Float32Array(frames(1.3))
        const params = { cutoff: Float32Array.of(-1) }
        for (let i = 0; processor && i < pcm.length; i += 128) {
          window.currentFrame = i
          for (const [t, action] of events) if (Math.round(frames(t) / 128) * 128 === i) action()
          if (!processor.process([], [[pcm.subarray(i, i + 128)]], params)) break
        }
        ac.done = true
        return pcm
      }
      async function keys(instrument, setup) {
        const ac = device()
        const player = new N5Player(ac, ac.destination, instrument, fail)
        const events = await setup((n = 60) => audio.press(sound, song, n, fail, 1, () => player), player)
        await loadN5(ac)
        const pcm = render(ac, events)
        player.close()
        check(!peak(pcm.subarray(frames(1.25))), rate + ' släppt')
        return pcm
      }
      function reference(instrument, duration, count = 1) {
        const data = new Float32Array(frames(1.3))
        const core = new N5Core(rate, instrument)
        for (let i = 1; i <= count; i++) core.on(i, 60, 1)
        core.render(data, 0, duration)
        for (let i = 1; i <= count; i++) core.off(i)
        core.render(data, duration, data.length)
        return data
      }
      for (const { name, patch } of n5Presets.filter((p) => ['Bas', 'Varm stråkklang'].includes(p.name))) {
        const tap = await keys(patch, (press) => press()())
        const oneBlock = await keys(patch, (press) => [[128 / rate, press()]])
        const normal = await keys(patch, (press) => [[2048 / rate, press()]])
        const gate = reference(patch, frames(0.005))
        check(peak(gate) > 0.001, name + ' referens')
        check(old ? !peak(tap) : same(tap, gate), name + ' direkt släpp')
        check(same(oneBlock, old ? reference(patch, 128) : gate), name + ' efter ett block')
        check(same(normal, reference(patch, 2048)), name + ' vanligt anslag')
        measures.push({ rate, name, peak: peak(tap) })
      }
      const repeats = await keys(patch, (press) => {
        for (let i = 0; i < 5; i++) press()()
      })
      check(old ? !peak(repeats) : same(repeats, reference(patch, frames(0.005), 5)), 'fem snabba anslag')
      const chord = (extra) => keys(patch, (press) => {
        const releases = [48, 52, 55, 59].map(press)
        if (extra) {
          const release = press(60)
          release()
          releases.push(release)
        }
        releases.push(press(62))
        return [[4096 / rate, () => releases.forEach((f) => f())]]
      })
      check(same(await chord(true), await chord(false)), 'sjätte tonen tar den släppta rösten')
      const stopped = await keys(patch, (press, player) => {
        press()()
        player.close()
      })
      check(!peak(stopped), 'stopp före första ljudblocket')
      const changed = await keys(patch, (press, player) => {
        press()()
        player.update({ ...patch, cutoff: 7500 })
      })
      check(old ? !peak(changed) : same(changed, reference({ ...patch, cutoff: 7500 }, frames(0.005))), 'klangbyte')

      const midi = await keys(patch, async (_, player) => {
        const port = Object.assign(new EventTarget(), { id: 'usb', state: 'connected' })
        const access = Object.assign(new EventTarget(), { inputs: new Map([[port.id, port]]) })
        Object.defineProperty(navigator, 'requestMIDIAccess', { configurable: true, value: async () => access })
        const noop = () => {}
        function Midi() {
          return useMidi(sound, song, noop, noop, noop, fail, false, () => player).controls
        }
        const root = createRoot(document.body.appendChild(document.createElement('div')))
        root.render(createElement(Midi))
        await wait(() => document.querySelector('button'))
        document.querySelector('button').click()
        await wait(() => document.querySelector('select')?.value === port.id)
        for (const data of [[144, 60, 127], [128, 60, 0]])
          port.dispatchEvent(Object.assign(new Event('midimessage'), { data: Uint8Array.from(data) }))
        root.unmount()
      })
      check(old ? !peak(midi) : same(midi, reference(patch, frames(0.005))), 'MIDI på och av i samma block')

      async function listen(times, stop = false) {
        const ac = device()
        tick = undefined
        const session = audio.editorTransport(song, () => sound, 0, false, false, false, fail, undefined, target)
        await wait(() => tick)
        const pcm = render(ac, times.map((t, i) => [t, stop && i === 0 ? session.stop : tick]))
        if (!stop) session.stop()
        return pcm
      }
      const regular = await listen([0.49, 0.99])
      // 250 ms without a timer callback. The first note ends 62.5 ms into the loop.
      const blocked = await listen([0.39, 0.64, 0.99])
      const second = (pcm) => peak(pcm.subarray(frames(0.545), frames(0.64)))
      check(second(regular) > 0.001, 'ordinarie omtag')
      check(old ? !second(blocked) : same(blocked, regular), '250 ms uppehåll i Lyssna')
      check(!second(await listen([0.49, 0.64], true)), 'stopp med köat omtag')
      measures.push({ rate, second: second(blocked), regular: second(regular) })
      if (rate === 48000) {
        const ac = device()
        tick = undefined
        const tiny = { offset: 0, length: 0.0004 }
        const session = audio.editorTransport(song, () => sound, 0, false, false, false, fail, tiny, target)
        await wait(() => tick)
        const first = passes.length
        check(old ? first >= 1399 : first > 1 && first <= 65, 'begränsat antal omtag för 0,0001 slag')
        window.currentFrame = 4096
        tick()
        const after = passes.slice(first)
        check(after.length && (old || after.length <= 66), 'begränsad återgång efter uppehåll')
        const step = tiny.length * rate * 15 / song.bpm
        check(after.slice(1).every((x) => {
          const phase = (x - frames(0.045)) / step
          return x > window.currentFrame && Math.abs(phase - Math.round(phase)) < 1e-6
        }), 'omtag i fas med ljudklockan')
        measures.push({ tiny: first, after: after.length })
        session.stop()
        ac.done = true
      }
    }
    if (window.previous) {
      window.AudioWorkletNode = Node
      window.OfflineAudioContext = Offline
      // Include a scheduled note shorter than the minimum live gate.
      sound.notes.push([1, 69, 0.01])
      const wav = async (engine) => new Int16Array(await (await engine.wav(song, false)).arrayBuffer(), 44)
      const current = await wav(audio)
      check(peak(current) > 1 && same(current, await wav(previous)), 'samma PCM som 0.24.2')
    }
    return { checks: checks.length, measures }
  }, old)
  console.log({ old, prior, ...result })
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.close()
}
