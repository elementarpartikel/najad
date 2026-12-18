import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const baseline = process.argv.includes('--baseline')
const src = baseline ? '/checks/review-0118/src' : '/src'
const input = 'virtual:test-reverb119'
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  plugins: [
    {
      name: 'reverb119',
      resolveId: (id) => (id === input ? id : null),
      load(id) {
        if (id === input)
          return `import * as engine from '${src}/audio.ts'
            window.engine = engine`
      },
      // Give each run a fresh device without changing the app API.
      transform(code, id) {
        if (id.endsWith('/audio.ts')) return code + '\nexport function resetDevice() { context = undefined }'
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
  await page.goto('http://127.0.0.1:4281/')
  if (!baseline) await checkKitPan(page)
  const results = await page.evaluate(async () => {
    const { play, halt, unlock, mixChange, resetDevice, encodeWav, wav } = window.engine
    const rate = 44100
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(2, rate, rate)
      }
      get state() {
        return 'running'
      }
    }
    const output = []
    for (const [pan, stereo, extra, auto, amount = 0.0001, remove] of [
      [0],
      [-1],
      [1],
      [-0.5],
      [0.7],
      [0, true],
      [-0.5, true],
      [0, false, 'EQ'],
      [0, false, 'Kompressor'],
      [0, false, 'Delay'],
      [0, false, '', true],
      [0, false, '', false, 0.6],
      [-1, false, '', false, 0.0001, true],
      [0, false, '', false, 0.6, true],
      [0, false, 'Delay', false, 0.0001, true],
      [0, false, 'Kompressor', false, 0.0001, true],
      [0, false, 'EQ', true, 0.0001, true],
    ]) {
      const sample = new AudioBuffer({ numberOfChannels: stereo ? 2 : 1, sampleRate: rate, length: rate })
      sample.getChannelData(0).fill(0.25)
      if (stereo) sample.getChannelData(1).fill(-0.125)
      const assets = { tone: encodeWav(sample) }
      const clips = [{ start: 0, offset: 0, len: 2, sound: { file: 'tone', seconds: 1 } }]
      const song = (on) => {
        // A very small non-zero amount isolates the change in pan law.
        const effects = [{ type: 'Reverb', amount, b: amount > 0.1 ? 1 : 0, bypass: !on && !auto }]
        if (remove && !on) effects.length = 0
        if (extra) effects.push({ type: extra, amount: 0.3, bypass: false })
        const automation = auto
          ? {
              Panorering: {
                points: [
                  [0, 0.2],
                  [2, 0.8],
                ],
              },
              Reverb: { points: [[0, on ? 0.0001 : 0]] },
              EQ: {
                points: [
                  [0, 0.1],
                  [2, 0.5],
                ],
              },
            }
          : undefined
        return {
          assets,
          bpm: 120,
          master: 1,
          tracks: [{ id: 'a', volume: 1, clips, pan, effects, automation }],
        }
      }
      const on = song(true),
        off = song(false)
      const dry = new Int16Array(await (await wav(off, false)).arrayBuffer(), 44)
      const wet = new Int16Array(await (await wav(on, false)).arrayBuffer(), 44)
      resetDevice()
      const startDry = remove && !extra
      await play(startDry ? off : on, 0, false)
      const ac = unlock()
      const switches = [
        ...(startDry ? [[0.11, on]] : []),
        [0.15, off],
        [0.4, on],
        [0.6, off],
        [0.61, on],
        [0.72, off],
      ]
      const holds = switches.map(([time]) => ac.suspend(time))
      const done = ac.startRendering()
      for (const [i, hold] of holds.entries()) {
        await hold
        mixChange(switches[i][1])
        await ac.resume()
      }
      const live = await done
      halt()
      const channels = [0, 1].map((c) => {
        const data = live.getChannelData(c)
        const at = (t) => data[Math.round(t * rate)] / 0.6
        let jump = 0
        for (let i = rate * 0.1; i < rate * 0.95; i++)
          jump = Math.max(jump, Math.abs(data[i] - data[i - 1]) / 0.6)
        // A disconnected room loses its history. Compare a strong wet signal
        // before switching and both dry endpoints after the transitions.
        const checks = [
          [0.35, dry],
          ...(amount > 0.1
            ? startDry
              ? []
              : [[0.12, wet]]
            : [
                [0.55, wet],
                [0.7, wet],
              ]),
          [0.92, dry],
        ]
        const error = Math.max(
          ...checks.map(([t, pcm]) =>
            Math.abs(at(t) - pcm[Math.round((t - 0.035) * rate) * 2 + c] / 32767 / 0.6),
          ),
        )
        return { before: at(0.12), after: at(0.35), jump, error }
      })
      output.push({
        name: (remove ? 'ta bort + ' : '') + (extra || (auto ? 'kurvor' : stereo ? 'stereo' : 'mono')),
        pan,
        amount,
        before: channels[0].before,
        after: channels[0].after,
        step: Math.max(...channels.map((c) => c.jump)),
        error: Math.max(...channels.map((c) => c.error)),
      })
    }
    return output
  })
  console.table(results)
  assert.deepEqual(errors, [])
  if (baseline) assert(results[0].step > 0.07)
  else
    for (const test of results) {
      assert(test.step < 0.003, 'Nivåsteg ' + JSON.stringify(test))
      assert(test.error < 0.001, 'Avvikelse från WAV ' + JSON.stringify(test))
    }
} finally {
  await browser.close()
}

// A mono track must not change level when one drum hit gains a stereo image.
// Test the actual Web Audio graph, including clips AFTER the stereo source stops.
async function checkKitPan(page) {
  const rows = await page.evaluate(async () => {
    const { encodeWav, wav } = window.engine
    const sample = new AudioBuffer({ numberOfChannels: 1, sampleRate: 44100, length: 4410 })
    const data = sample.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = 0.15 * Math.sin(i / 15)
    const assets = { 'user-tone': encodeWav(sample) }
    const levels = []
    for (const fx of ['dry', 'Reverb', 'Kompressor'])
      for (const pan of [-1, -0.5, 0, 0.5, 1, 'auto']) {
        const group = []
        for (const amount of [0, 0.01, -1, 1]) {
          const sound = {
            kind: 0,
            name: 'T',
            category: 'T',
            beats: 4,
            drums: Array(5).fill('user-tone'),
            drumPan: [amount, 0, 0, 0, 0],
            notes: [
              [0, 4, 1],
              [4, 0, 1],
            ],
          }
          const effects = fx === 'dry' ? [] : [{ type: fx, bypass: false, amount: 0.0001 }]
          const mono = { ...sound, notes: [[0, 4, 1]], drumPan: undefined }
          const automation =
            pan === 'auto'
              ? {
                  Panorering: {
                    points: [
                      [0, 0],
                      [1, 0.5],
                      [2, 1],
                      [3, 0],
                    ],
                  },
                }
              : undefined
          const song = {
            assets,
            bpm: 120,
            master: 1,
            tracks: [
              {
                id: 'a',
                kind: 0,
                volume: 1,
                pan: automation ? 0 : pan,
                automation,
                effects,
                clips: [
                  { start: 0, offset: 0, len: 1, sound: mono },
                  { start: 1, offset: 1, len: 1, sound },
                  { start: 2, offset: 0, len: 1, sound: mono },
                ],
              },
            ],
          }
          const pcm = new Int16Array(await (await wav(song, false)).arrayBuffer(), 44)
          const peak = (start, chan) =>
            pcm
              .slice(start, start + 18000)
              .filter((_, i) => i % 2 === chan)
              .reduce((acc, v) => Math.max(acc, Math.abs(v)), 0)
          group.push({
            L1: peak(0, 0),
            R1: peak(0, 1),
            L2: peak(44100, 0),
            R2: peak(44100, 1),
            L3: peak(88200, 0),
            R3: peak(88200, 1),
          })
        }
        levels.push({ pan, fx, group })
      }
    return levels
  })
  for (const row of rows) {
    const {
      pan,
      fx,
      group: [ref, slight, left, right],
    } = row
    assert(Math.max(ref.L1, ref.R1) > 500)
    for (const hit of [slight, left, right]) {
      for (const key of ['L1', 'R1', 'L3', 'R3'])
        assert(Math.abs(ref[key] - hit[key]) <= 2, JSON.stringify(row))
    }
    for (const key of ['L2', 'R2']) assert(Math.abs(ref[key] - slight[key]) < 45, JSON.stringify(row))
    if (fx === 'dry' && pan <= 0) assert(left.R2 === 0 && left.L2 > 500, JSON.stringify(row))
    if (fx === 'dry' && pan >= 0) assert(right.L2 === 0 && right.R2 > 500, JSON.stringify(row))
  }
  console.log('Trummix före och efter panorerat klipp, automation, kompressor och reverb OK')
}
