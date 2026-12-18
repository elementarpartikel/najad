import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const baseline = process.argv.includes('--baseline')
const old123 = process.argv.includes('--old123')
const src = baseline ? '/checks/review-0118/src' : old123 ? '/checks/base123/src' : '/src'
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
  await page.goto('http://127.0.0.1:4312/')
  if (!baseline) {
    await checkDevice(page, old123)
    await checkTransitions(page, old123)
    await checkKitPan(page)
    await checkMixedTrack(page)
    await checkRoomOrder(page)
  }
  const results = await page.evaluate(async (baseline) => {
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
    for (const [pan, stereo, extra, auto, amount = 0.0001, remove, kit, append] of [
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
      [0, false, '', false, 0.6, true, true],
      [0, false, 'Delay', false, 0.0001, true, true],
      [0, true, '', false, 0.6, true],
      [0, false, 'Delay', false, 0.0001, true, true, true],
      [0, false, '', false, 0.6, true, 'mixed'],
    ]) {
      if (baseline && kit) continue
      const sample = new AudioBuffer({ numberOfChannels: stereo ? 2 : 1, sampleRate: rate, length: rate })
      sample.getChannelData(0).fill(0.25)
      if (stereo) sample.getChannelData(1).fill(-0.125)
      const assets = { 'user-tone': encodeWav(sample) }
      const sound = kit
        ? {
            kind: 0,
            beats: 2,
            drums: Array(5).fill('user-tone'),
            drumPan: [0, 0, 0, 0, 0.2],
            notes: [[0, 4, 1]],
          }
        : { file: 'user-tone', seconds: 1 }
      const clips = [{ start: 0, offset: 0, len: 2, sound }]
      if (kit === 'mixed')
        clips.push({ start: 2, offset: 0, len: 1, sound: { file: 'user-tone', seconds: 1 } })
      const song = (on) => {
        // A very small non-zero amount isolates the change in pan law.
        const effects = [{ type: 'Reverb', amount, b: amount > 0.1 ? 1 : 0, bypass: !on && !auto }]
        if (remove && !on) effects.length = 0
        if (extra) effects.push({ type: extra, amount: 0.3, bypass: false })
        if (append) effects.reverse()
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
      const startDry = remove && (!extra || append)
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
        name:
          (append ? 'lägg till + ' : remove ? 'ta bort + ' : '') +
          (kit === 'mixed' ? 'blandat ' : kit ? 'kit ' : '') +
          (extra || (auto ? 'kurvor' : stereo ? 'stereo' : 'mono')),
        pan,
        amount,
        before: channels[0].before,
        after: channels[0].after,
        step: Math.max(...channels.map((c) => c.jump)),
        error: Math.max(...channels.map((c) => c.error)),
      })
    }
    return output
  }, baseline)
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

async function checkDevice(page, old) {
  const result = await page.evaluate(async () => {
    const { play, preview, quiet, resetDevice, encodeWav, halt } = window.engine
    let state = 'running'
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(2, 44100, 44100)
      }
      get state() {
        return state
      }
    }
    const sound = { file: 'user-test', seconds: 1 }
    const blob = encodeWav(new AudioBuffer({ numberOfChannels: 1, sampleRate: 44100, length: 44100 }))
    const p = {
      master: 1, bpm: 120, assets: { 'user-test': blob },
      tracks: [{ id: 'a', volume: 1, pan: 0, clips: [{ start: 0, len: 2, offset: 0, sound }] }],
    }
    // The device was running when the request began but suspended before decoding finished.
    const request = play(p, 0, false).then(() => 'started', (e) => e.message)
    state = 'suspended'
    const paused = await request
    halt()
    state = 'running'
    const late = preview({ sampler: { file: 'missing' } }, p, () => {}).catch(() => 'stale error')
    const current = await preview(sound, p, () => {})
    quiet()
    resetDevice()
    return { paused, late: await late, current: !!current }
  })
  assert.deepEqual(result, old
    ? { paused: 'started', late: 'stale error', current: false }
    : { paused: 'Ljudenheten är pausad.', late: false, current: true })
  console.log('Enhet pausad under förberedelse och sent fel från ersatt förlyssning', result)
}

async function checkTransitions(page, old) {
  const rows = await page.evaluate(async () => {
    const { play, unlock, halt, resetDevice, mixChange, encodeWav, wav } = window.engine
    const rate = 44100
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(2, 2 * rate, rate)
      }
      get state() {
        return 'running'
      }
    }
    function sample(channels, wave) {
      const buffer = new AudioBuffer({ numberOfChannels: channels, sampleRate: rate, length: rate })
      const d = buffer.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = wave(i)
      return encodeWav(buffer)
    }
    const assets = {
      'user-dc': sample(1, () => 0.25),
      'user-tone': sample(1, (i) => Math.sin(i / 25) * 0.18),
      'user-pulse': sample(1, (i) => (i < 3000 ? 0.2 : 0)),
      'user-stereo': sample(2, () => 0.05),
    }
    const mono = { file: 'user-dc', seconds: 1 }
    const pair = { file: 'user-stereo', seconds: 1 }
    const hit = (file, pan = 0) => ({
      kind: 0,
      beats: 2,
      drums: Array(5).fill(file),
      drumPan: [0, 0, 0, 0, pan],
      notes: [[0, 4, 1]],
    })
    const clip = (sound, start = 0) => ({ start, sound, offset: 0, len: 2 })
    const room = { type: 'Reverb', amount: 0.6, b: 1 }
    const delay = { type: 'Delay', amount: 0.75, a: 0.5, b: 0 }
    const comp = { type: 'Kompressor', amount: 0.5 }
    const drive = { type: 'Distortion', amount: 0.9 }
    const amp = { model: 2, pedal: 2, gain: 0.5, tone: 0.5, level: 0.58, echo: 0 }
    const song = (clips, pan, effects = [], extra = {}) => ({
      bpm: 120,
      master: 1,
      assets,
      tracks: [{ id: 'x', clips, volume: 1, pan, effects, ...extra }],
    })
    async function render(p, changes = []) {
      resetDevice()
      await play(p, 0, false)
      const ac = unlock()
      const holds = changes.map(([time]) => ac.suspend(time))
      const done = ac.startRendering()
      for (const [i, hold] of holds.entries()) {
        await hold
        mixChange(changes[i][1])
        await ac.resume()
      }
      const live = await done
      halt()
      return live.getChannelData(0)
    }
    const maxJump = (data) => {
      let peak = 0
      for (let i = Math.floor(rate * 0.12); i < Math.min(data.length, rate * 0.9); i++)
        peak = Math.max(peak, Math.abs(data[i] - data[i - 1]) / 0.6)
      return peak
    }
    const level = async (p, at) => {
      const d = new Int16Array(await (await wav(p, false)).arrayBuffer(), 44)
      let peak = 0
      for (let i = Math.round(at * rate) * 2; i < (at + 0.03) * rate * 2; i += 2)
        peak = Math.max(peak, Math.abs(d[i]))
      return peak
    }
    const jumps = [],
      peaks = [],
      echoes = []
    for (const pan of [0, -1]) {
      const dc = (effects) => song([clip(mono)], pan, effects)
      for (const remove of [true, false]) {
        const off = dc(remove ? [] : [{ ...comp, bypass: true }])
        const on = dc([comp])
        const d = await render(on, [
          [0.2, off],
          [0.44, on],
          [0.65, off],
        ])
        jumps.push({ name: remove ? 'Ta bort Kompressor' : 'Bypass Kompressor', pan, step: maxJump(d) })
        peaks.push({
          name: 'Kompressor torr',
          pan,
          expected: await level(off, 0.75),
          actual: Math.round(d[Math.round(0.82 * rate)] * 32767),
        })
      }
      const echo = { ...delay, a: 0.1 }
      const changes = [
        [0.22, dc([echo])],
        [0.46, dc([echo, room])],
      ]
      const d = await render(dc([room, echo]), changes)
      // Check the transition itself, before the next change of delay input arrives.
      jumps.push({
        name: 'Reverb sist efter Delay',
        pan,
        step: maxJump(d.subarray(0, Math.floor(rate * 0.55))),
      })
      const rapid = await render(dc([room, echo]), [
        [0.32, dc([echo])],
        [0.33, dc([echo, room])],
      ])
      jumps.push({
        name: 'Reverb sist efter 10 ms',
        pan,
        step: maxJump(rapid.subarray(0, Math.floor(rate * 0.55))),
      })
      const pulse = (effects) => song([clip({ file: 'user-pulse', seconds: 1 })], pan, effects)
      const after = await render(pulse([room, delay]), [
        [0.16, pulse([delay])],
        [0.28, pulse([delay, room])],
      ])
      echoes.push({ pan, echo: Math.round(after[Math.round(0.43 * rate)] * 32767) })
      for (const rowPan of [0, 0.22]) {
        const tone = hit('user-tone', rowPan)
        for (const [effects, extra] of [
          [[drive], {}],
          [[], { amp }],
        ]) {
          const expected = await level(song([clip(tone)], pan, effects, extra), 0.2)
          for (const other of [mono, pair]) {
            const actual = await level(song([clip(tone), clip(other, 2)], pan, effects, extra), 0.2)
            peaks.push({
              name: (effects.length ? 'Distortion ' : 'Amp ') + other.file,
              rowPan,
              pan,
              expected,
              actual,
            })
          }
        }
      }
    }
    const sweep = {
      automation: {
        Panorering: {
          points: [
            [0, 0.5],
            [0.25, 0.5],
            [0.5, 0],
          ],
        },
      },
    }
    for (const rowPan of [0, 0.22]) {
      const pulse = clip(hit('user-pulse', rowPan))
      const mixed = [pulse, clip(pair, 2)]
      const expected = await level(song([pulse], -1, [delay]), 0.39)
      const actual = await level(song(mixed, 0, [delay], sweep), 0.39)
      peaks.push({ name: 'Eko med panorering', rowPan, expected, actual })
      const echo = async (clips) => {
        const d = await render(song(clips, -1, [delay, room]), [[0.17, song(clips, -1, [delay])]])
        return Math.round(d[Math.round(rate * 0.43)] * 32767)
      }
      peaks.push({
        name: 'Eko efter bypass',
        rowPan,
        expected: await echo([pulse]),
        actual: await echo(mixed),
      })
    }
    return { peaks, jumps, echoes }
  })
  console.table(rows.jumps)
  console.table(rows.peaks)
  console.table(rows.echoes)
  if (old) {
    for (const row of rows.jumps) assert(row.step > 0.07, JSON.stringify(row))
    for (const row of rows.peaks)
      if (row.name !== 'Kompressor torr') assert(row.actual - row.expected > 200, JSON.stringify(row))
    for (const row of rows.echoes) assert(Math.abs(row.echo) < 5, JSON.stringify(row))
  } else {
    for (const row of rows.echoes) assert(row.echo > 400, JSON.stringify(row))
    for (const row of rows.jumps) assert(row.step < 0.003, JSON.stringify(row))
    for (const row of rows.peaks)
      assert(row.expected > 100 && Math.abs(row.actual - row.expected) <= 2, JSON.stringify(row))
  }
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

// Put a real two-channel source either side of the kit. Playing just the
// kit must agree with the same passage in the full arrangement and WAV.
async function checkMixedTrack(page) {
  const rows = await page.evaluate(async () => {
    const { encodeWav, wav, play, unlock, halt, resetDevice } = window.engine
    const rate = 44100
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(2, rate * 2, rate)
      }
      get state() {
        return 'running'
      }
    }
    const tone = new AudioBuffer({ numberOfChannels: 1, sampleRate: rate, length: rate / 4 })
    tone.getChannelData(0).fill(0.125)
    const pair = new AudioBuffer({ numberOfChannels: 2, sampleRate: rate, length: rate / 4 })
    pair.getChannelData(0).fill(0.125)
    pair.getChannelData(1).fill(-0.09)
    const assets = { 'user-tone': encodeWav(tone), 'user-pair': encodeWav(pair) }
    const clip = (start, sound) => ({ start, offset: 0, len: 1, sound })
    const stereo = { file: 'user-pair', seconds: 0.25 }
    const kit = (pan) => ({
      kind: 0,
      beats: 1,
      drums: Array(5).fill('user-tone'),
      drumPan: [pan, 0, 0, 0, 0],
      notes: [
        [0, 4, 1],
        [3, 0, 1],
      ],
    })
    const rows = []
    // Two different mono recordings must drive the same nonlinear
    // processor at exactly the same level as one recording repeated.
    assets['user-second'] = encodeWav(tone)
    for (const pan of [0, 1]) {
      const compare = async (file) => {
        const clips = [clip(0, { file: 'user-tone', seconds: 0.25 }), clip(1, { file, seconds: 0.25 })]
        const effects = [{ type: 'Distortion', amount: 0.9, bypass: false }]
        const song = {
          bpm: 120,
          master: 1,
          assets,
          tracks: [{ id: 'a', kind: 0, volume: 1, pan, clips, effects }],
        }
        const pcm = new Int16Array(await (await wav(song, false)).arrayBuffer(), 44)
        return pcm[rate / 5 + 1]
      }
      const a = await compare('user-tone'),
        b = await compare('user-second')
      if (Math.abs(a - b) > 1) throw Error('Distortion på två monofiler ' + JSON.stringify({ pan, a, b }))
    }
    for (const pan of [-1, 0, 0.5, 1]) {
      const song = (clips) => ({
        bpm: 120,
        master: 1,
        assets,
        tracks: [{ id: 'a', kind: 0, volume: 1, pan, clips }],
      })
      async function render(clips) {
        const pcm = new Int16Array(await (await wav(song(clips), false)).arrayBuffer(), 44)
        return [0, 1, 2].flatMap((beat) => [0, 1].map((side) => pcm[rate * beat + rate / 5 + side]))
      }
      const ref = await render([clip(0, stereo)])
      const mono = await render([clip(0, kit(0))])
      const simultaneous = await render([clip(0, stereo), clip(0, kit(0.01))])
      for (const i of [0, 1]) {
        if (Math.abs(simultaneous[i] - ref[i] - mono[i]) > 2)
          throw Error('Överlappande stereo och trummix ' + JSON.stringify({ pan, simultaneous, ref, mono }))
      }
      for (const at of [0, 2]) {
        const clips = [clip(1, kit(0.01)), clip(at, stereo)]
        const full = await render(clips)
        const noPan = await render([clip(1, kit(0)), clip(at, stereo)])
        resetDevice()
        await play(song(clips), 1, false, undefined, { start: 1, end: 2 })
        const live = await unlock().startRendering()
        halt()
        const loop = [0, 1].map((i) => Math.round(live.getChannelData(i)[Math.round(rate * 0.135)] * 32767))
        // A nonlinear effect exposes corrections placed on different
        // sides of the processor when earlier clips are skipped.
        const fx = song(clips)
        fx.tracks[0].effects = [{ type: 'Distortion', amount: 0.9, bypass: false }]
        const processed = new Int16Array(await (await wav(fx, false)).arrayBuffer(), 44)
        resetDevice()
        await play(fx, 1, false)
        const seek = await unlock().startRendering()
        halt()
        for (const i of [0, 1]) {
          const signal = Math.round(seek.getChannelData(i)[Math.round(rate * 0.135)] * 32767)
          const expected = processed[rate + rate / 5 + i]
          if (Math.abs(signal - expected) > 2)
            throw Error('Distortion från mitten av låten ' + JSON.stringify({ pan, at, signal, expected }))
        }
        rows.push({
          pan,
          at,
          ref: ref.slice(0, 2),
          mono: mono.slice(0, 2),
          stereo: full.slice(at * 2, at * 2 + 2),
          kit: full.slice(2, 4),
          noPan: noPan.slice(2, 4),
          loop,
        })
      }
    }
    return rows
  })
  for (const row of rows) {
    for (const i of [0, 1]) {
      assert(Math.abs(row.ref[i] - row.stereo[i]) <= 1, JSON.stringify(row))
      for (const actual of [row.kit, row.noPan, row.loop])
        assert(Math.abs(row.mono[i] - actual[i]) <= 1, JSON.stringify(row))
    }
  }
  console.log('Blandat monokomp, trummix och stereofil, WAV och loopstart OK')
}

// Rebuilding a rack changes its last AudioNode. Appending a room must
// disconnect exactly that tail even after reordering, undo and removal.
async function checkRoomOrder(page) {
  const level = await page.evaluate(async () => {
    const { play, unlock, halt, resetDevice, mixChange, encodeWav } = window.engine
    const sample = new AudioBuffer({ numberOfChannels: 1, sampleRate: 44100, length: 44100 })
    sample.getChannelData(0).fill(0.18)
    const assets = { 'user-tone': encodeWav(sample) }
    const song = (types) => ({
      assets,
      bpm: 120,
      master: 1,
      tracks: [
        {
          id: 'a',
          kind: 0,
          volume: 1,
          pan: 0,
          clips: [{ start: 0, offset: 0, len: 2, sound: { file: 'user-tone', seconds: 1 } }],
          effects: types.map((type) => ({ type, bypass: false, amount: 0.15 })),
        },
      ],
    })
    const changes = [
      ['EQ', 'Delay'],
      ['EQ', 'Delay', 'Reverb'],
      ['Reverb', 'EQ', 'Delay'],
      ['EQ', 'Delay'],
      ['Delay', 'EQ'],
      ['Delay', 'EQ', 'Reverb'],
      ['Delay', 'EQ'],
      ['Delay', 'EQ', 'Reverb'],
    ]
    resetDevice()
    await play(song(changes.shift()), 0, false)
    const ac = unlock()
    const holds = changes.map((_, i) => ac.suspend((i + 1) * 0.1))
    const done = ac.startRendering()
    for (const [i, pending] of holds.entries()) {
      await pending
      mixChange(song(changes[i]))
      await ac.resume()
    }
    const buffer = await done
    halt()
    return buffer
      .getChannelData(0)
      .slice(39000, 40000)
      .reduce((peak, v) => Math.max(peak, Math.abs(v)), 0)
  })
  assert(level > 0.01 && level < 0.2, 'Tyst eller dubblerad ljudväg efter omordning')
}
