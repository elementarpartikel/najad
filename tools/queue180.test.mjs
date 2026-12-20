import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
  plugins: [
    {
      name: 'synthetic-audio',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('/audio.ts')) return 'export const decode = blob => globalThis.decodeStub(blob)'
      },
    },
  ],
})
after(() => server.close())
const { scanRecording, analysisLimit, maxStartMs, recordingBeats } =
  await server.ssrLoadModule('/src/recordingAnalysis.ts')
const { gridError } = await server.ssrLoadModule('/src/AnalysisPanel.tsx')
const rate = 44100

function source(seconds, bpm) {
  const song = { bpm, assets: { own: new Blob(['test']) } }
  const clip = { sound: { file: 'own', seconds }, offset: 0, len: (seconds * bpm) / 60 }
  return [song, clip]
}

test('Exakt 250 ms tillåts även vid 123 BPM. Ett sampel mindre är för kort.', () => {
  for (const bpm of [122, 123, 124]) {
    assert.equal(analysisLimit(...source(0.25, bpm)), undefined)
    assert.match(analysisLimit(...source(0.25 - 1 / rate, bpm)), /kvarts sekund/)
  }
})

test('Första slaget får ligga exakt 100 ms före slutet men inte närmare', () => {
  const check = (ms) => gridError({ bpm: '120', ms: String(ms), key: '' }, 0.3)
  assert.equal(check(199), undefined)
  assert.equal(check(200), undefined)
  assert.match(check(201), /100 ms/)
  assert.equal(maxStartMs(0.3), 200)
  assert.equal(maxStartMs(0.3 - 1 / rate), 199)
})

test('Sex snabba analyser delar avkodningskö. Bara sista valet får en arbetstråd.', async (t) => {
  const first = Promise.withResolvers()
  const sources = Array.from({ length: 6 }, () => source(0.25, 120))
  const started = []
  let active = 0,
    peak = 0,
    workers = 0,
    terminated = 0
  t.after(() => {
    delete globalThis.decodeStub
    delete globalThis.Worker
    delete globalThis.window
  })
  globalThis.window = globalThis
  globalThis.decodeStub = async (blob) => {
    started.push(sources.findIndex(([p]) => p.assets.own === blob))
    peak = Math.max(peak, ++active)
    await first.promise
    active--
    return {
      sampleRate: rate,
      length: rate / 4,
      duration: 0.25,
      numberOfChannels: 1,
      copyFromChannel() {},
    }
  }
  globalThis.Worker = class {
    constructor() {
      workers++
    }
    postMessage({ channels, rate }) {
      queueMicrotask(() => this.onmessage({ data: { duration: channels[0].length / rate } }))
    }
    terminate() {
      terminated++
    }
  }
  // Keep the first decoder busy, as Web Audio cannot interrupt a running
  // decode. Give each selection a full event-loop turn before cancelling it.
  const scans = []
  for (const [i, args] of sources.entries()) {
    const controller = new AbortController()
    scans.push(scanRecording(...args, controller.signal, () => {}).catch((error) => error.name))
    await setImmediate()
    if (i < sources.length - 1) controller.abort()
  }
  first.resolve()
  assert.deepEqual(await Promise.all(scans), [...Array(5).fill('AbortError'), { duration: 0.25 }])
  assert.equal(peak, 1)
  assert.deepEqual(started, [0, 5])
  assert.equal(workers, 1)
  assert.equal(terminated, 1)
})

test('Avrundning av en ljudruta skapar ingen extra sida. Ett riktigt avslut finns kvar.', () => {
  for (const bpm of [120, 121, 122, 123, 200]) {
    const duration = Math.round(((32 * 60) / bpm) * rate) / rate
    assert(recordingBeats(duration, 0, bpm, 4) <= 32)
    assert(recordingBeats(duration + 0.025, 0, bpm, 4) > 32)
  }
  const [p, c] = source(90, 120)
  assert.equal(analysisLimit(p, c), undefined)
  assert.match(analysisLimit(...source(90.1, 120)), /90 sekunder/)
  p.assets.own = { size: 24 * 1024 * 1024 + 1 }
  assert.match(analysisLimit(p, c), /24 MiB/)
})
