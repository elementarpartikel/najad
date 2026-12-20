import { chromium } from 'playwright-core'
import { build } from 'vite'
import assert from 'node:assert/strict'
// Build the live and sequenced paths from the same source. The offline
// rendering clock schedules note-off at 0.5 s without depending on CPU load.
const entry = 'virtual:test-live'
const { output } = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'test-live',
      resolveId(id) {
        if (id === entry) return id
      },
      load(id) {
        if (id === entry)
          return "import {unlock,press,warmInstrument} from '/src/audio.ts';import {renderPattern} from '/src/pattern.ts'; window.engine={unlock,press,warmInstrument,renderPattern}"
      },
    },
  ],
  build: { write: false, rollupOptions: { input: entry } },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage()
  await p.route('**/*', (route) => {
    const file = decodeURIComponent(new URL(route.request().url()).pathname.slice(1))
    if (!file)
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>',
      })
    const part = output.find((o) => o.fileName === file)
    if (part) return route.fulfill({ contentType: 'text/javascript', body: part.code ?? part.source })
    return route.abort()
  })
  for (const kind of [1, 2, 3]) {
    await p.goto('http://127.0.0.1:4451/')
    const result = await p.evaluate(async (kind) => {
      const rate = 44100
      let position = 0
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(1, rate, rate)
        }
        get state() {
          return 'running'
        }
        get currentTime() {
          return position
        }
      }
      const { unlock, press, renderPattern } = window.engine
      const ac = unlock()
      const n = kind === 1 ? 45 : 69
      const sound = { kind, tone: 0.6, level: 0.8, notes: [[0, n, 4, 0.8]], beats: 2 }
      const song = { bpm: 120, master: 1, assets: {} }
      const stop = press(
        sound,
        song,
        n,
        () => {
          throw Error('voice failed')
        },
        0.8,
      )
      position = 0.5
      stop()
      const live = (await ac.startRendering()).getChannelData(0)
      const pattern = renderPattern({ sound, bpm: 120, signals: [] })
      function power(signal, start, end) {
        return Math.sqrt(
          signal.slice(Math.floor(start * rate), Math.floor(end * rate)).reduce((acc, v) => acc + v * v, 0) /
            ((end - start) * rate),
        )
      }
      const rms = power(live, 0.03, 0.43)
      const compare = power(pattern, 0.03, 0.43)
      const decay = power(live, 0.51, 0.55)
      const end = power(live, 0.96, 1)
      let best = 0,
        hz
      const f = kind === 1 ? 110 : 440
      for (let test = f - 8; test < f + 8; test++) {
        let a = 0,
          b = 0
        for (let i = 1000; i < 20000; i++) {
          a += Math.sin((i * 2 * Math.PI * test) / rate) * live[i]
          b += Math.cos((i * 2 * Math.PI * test) / rate) * live[i]
        }
        if (a * a + b * b > best) {
          best = a * a + b * b
          hz = test
        }
      }
      // Normalize out the fixed 0.5 live bus gain.
      return { kind, rms, compare, ratio: 20 * Math.log10((2 * rms) / compare), decay, end, hz, f }
    }, kind)
    console.log(result)
    assert(Math.abs(result.ratio) < 1, 'Nivån i livespel skiljer sig minst 1 dB från den renderade tonen')
    assert(result.decay > 0 && result.decay < result.rms)
    assert.equal(result.end, 0)
    assert(Math.abs(result.hz - result.f) <= 1)
  }
  // The same warmed hit should respond immediately at any slider position.
  await p.goto('http://127.0.0.1:4451/')
  const hits = await p.evaluate(async () => {
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(1, 4410, 44100)
      }
      get state() {
        return 'running'
      }
    }
    const { unlock, press, warmInstrument } = window.engine
    const ac = unlock()
    const samples = ac.createBuffer(1, 4410, 44100)
    const data = samples.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.sin((i * 2 * Math.PI * 5000) / 44100)
    let decoded = 0
    Blob.prototype.arrayBuffer = async () => new ArrayBuffer(4)
    OfflineAudioContext.prototype.decodeAudioData = async () => {
      decoded++
      return samples
    }
    const song = {
      master: 1,
      assets: {
        'user-hit': new Blob(['wav'], { type: 'audio/wav' }),
        'user-other': new Blob(['long'], { type: 'audio/mpeg' }),
      },
    }
    const sound = { kind: 0, tone: 1, drums: ['user-other', ...Array(4).fill('user-hit')] }
    warmInstrument(sound, song, 0)
    await new Promise((resolve) => setTimeout(resolve, 0))
    const buffers = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function () {
      buffers.push(this.buffer)
      start.call(this)
    }
    for (const tone of [0.2, 0.4, 0.6]) {
      press({ ...sound, tone }, song, 1, () => {
        throw Error('drum failed')
      })
    }
    const starts = buffers.length
    const unique = new Set(buffers).size
    const rendered = (await ac.startRendering()).getChannelData(0)
    const rms = Math.sqrt(rendered.reduce((sum, v) => sum + v * v, 0) / rendered.length)
    return { decoded, starts, unique, rms }
  })
  console.log(hits)
  assert.equal(hits.decoded, 1)
  assert.equal(hits.starts, 3)
  assert.equal(hits.unique, 1)
  assert(hits.rms > 0.08 && hits.rms < 0.3)
} finally {
  await browser.close()
}
