import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'

// Use the real play() and wav() graphs with a deterministic audio clock.
// --old also renders the same in-memory recordings with the archived engine.
const input = 'busSignal220'
const compare = process.argv.includes('--old')
const { output } = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  plugins: [
    {
      name: input,
      resolveId: (id) => (id === input ? id : null),
      load: (id) =>
        id === input
          ? `import * as audio from '/src/audio.ts'
             import {Pattern} from '/src/editor.tsx'
             import {createElement} from 'react'
             import {createRoot} from 'react-dom/client'
             import {flushSync} from 'react-dom'
             window.audio=audio
             window.flush=flushSync
             window.mount=props=>{
               const root=createRoot(document.body.appendChild(document.createElement('div')))
               flushSync(()=>root.render(createElement(Pattern,props)))
               return ()=>root.unmount()
             };` + (compare ? "import * as old from '/checks/src-0211/src/audio.ts'; window.old=old;" : '')
          : null,
    },
  ],
  build: { write: false, outDir: 'checks/signal220-dist', rollupOptions: { input } },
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
  await page.goto('http://127.0.0.1:4263/')
  await page.context().setOffline(true)
  const result = await page.evaluate(async (compare) => {
    const rate = 44100
    const frame = (time) => Math.round(time * rate)
    let checks = 0
    const check = (ok, label) => {
      if (!ok) throw Error(label)
      checks++
    }
    const near = (value, target, label, limit = 0.00005) =>
      check(Math.abs(value - target) <= limit, label + ': ' + value + ' ≠ ' + target)
    const peak = (data, start = 0, end = Infinity) => {
      let max = 0
      for (let i = frame(start); i < Math.min(frame(end), data.length); i++)
        max = Math.max(max, Math.abs(data[i]))
      return max
    }
    const same = (a, b, label, tolerance = 0) => {
      near(a[0].length, b[0].length, label + ' längd', 0)
      for (const ch of [0, 1]) {
        let diff = 0
        for (let i = 0; i < a[ch].length; i++) diff = Math.max(diff, Math.abs(a[ch][i] - b[ch][i]))
        near(diff, 0, label + ' kanal ' + ch, tolerance)
      }
    }
    const assets = {}
    function pulse(file, channels) {
      const buffer = new AudioBuffer({ numberOfChannels: channels, sampleRate: rate, length: rate })
      for (let ch = 0; ch < channels; ch++) {
        const samples = buffer.getChannelData(ch)
        for (let i = frame(0.01); i < frame(0.09); i++)
          samples[i] = (ch ? -0.2 : 0.4) * Math.sin((2 * Math.PI * (ch ? 500 : 300) * i) / rate)
      }
      assets[file] = audio.encodeWav(buffer)
      return { sound: { file, seconds: 1, kind: 5 }, start: 0, offset: 0, len: 0.25 }
    }
    const mono = pulse('user-mono', 1)
    const stereo = pulse('user-stereo', 2)
    const a = { id: 'a', volume: 1, pan: 0, clips: [mono] }
    const b = { id: 'b', volume: 0.6, pan: 0.3, clips: [stereo] }
    const song = (...tracks) => ({ assets, master: 1, bpm: 90, tracks })
    const both = { room: 1, echo: 1 }
    const off = { room: 0, echo: 0 }
    const echo = { room: 0, echo: 1 }
    const room = { room: 1, echo: 0 }
    const mastering = { profile: 1, amount: 0.8, normalize: false }
    const automation = {
      Volym: {
        points: [
          [0, 1],
          [0.15, 0],
        ],
      },
      Panorering: {
        points: [
          [0, 0],
          [0.15, 1],
        ],
      },
    }
    function clock(engine = audio, hz = rate) {
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(2, 3 * hz, hz)
        }
        get state() {
          return this.done ? 'closed' : 'running'
        }
      }
      return engine.unlock()
    }
    async function timeline(p, engine = audio, change, hz = rate) {
      const ac = clock(engine, hz)
      // When testing live updates, do not let an instanceof check route
      // newly enabled sends through the static export graph.
      const Clock = OfflineAudioContext
      if (change) window.OfflineAudioContext = class extends Clock {}
      try {
        await engine.play(p, 0, false)
        const pause = change && ac.suspend(0.22)
        const rendering = ac.startRendering()
        if (pause) {
          await pause
          engine.mixChange(change)
          await ac.resume()
        }
        const buffer = await rendering
        return [0, 1].map((ch) => buffer.getChannelData(ch).subarray(Math.round(0.035 * hz)))
      } finally {
        ac.done = true
        engine.halt()
        window.OfflineAudioContext = Clock
      }
    }
    async function wav(p, engine = audio, tail = true) {
      const data = new Int16Array(await (await engine.wav(p, tail)).arrayBuffer(), 44)
      return [0, 1].map((ch) => {
        const out = new Float32Array(data.length / 2)
        for (let i = 0; i < out.length; i++) out[i] = data[2 * i + ch] / 32767
        return out
      })
    }

    // Use Pattern itself so changing the session exercises its cleanup.
    // A cold drum hit belongs to the old session even after pad release.
    const ac = clock()
    const cold = assets['user-mono'].slice(0, undefined, 'audio/wav')
    const bytes = await cold.arrayBuffer()
    const gate = Promise.withResolvers()
    cold.arrayBuffer = async () => {
      await gate.promise
      return bytes
    }
    const target = { ...a, kind: 0, name: 'Trummor', clips: [], sends: echo }
    const p = { ...song(target), assets: { 'user-test': cold } }
    const noop = () => {}
    const unmount = window.mount({
      kind: 0,
      p,
      target,
      at: 0,
      dirty: noop,
      protect: noop,
      done: noop,
      initial: { kind: 0, name: 'Trummor', notes: [], beats: 4, drums: Array(5).fill('user-test') },
    })
    const click = (element) => window.flush(() => element.click())
    const key = (type) => window.flush(() => window.dispatchEvent(new KeyboardEvent(type, { key: 'a' })))
    click(document.querySelector('[aria-label="Metronom vid inspelning"]'))
    click(Array.from(document.querySelectorAll('button')).find((b) => b.textContent === 'Inräkning'))
    key('keydown')
    check(document.querySelector('.padBoard [aria-pressed=true]'), 'Trumma före inspelning')
    key('keyup')
    click(document.querySelector('[aria-label="Spela in instrument"]'))
    gate.resolve()
    await audio.decode(cold)
    await new Promise((ok) => setTimeout(ok, 0))
    check(document.querySelector('[aria-label="Avsluta tagning"]'), 'Pågående tagning')
    const suspended = ac.suspend(0.25)
    const rendering = ac.startRendering()
    await suspended
    key('keydown')
    key('keyup')
    await ac.resume()
    const hits = (await rendering).getChannelData(0)
    unmount()
    ac.done = true
    near(peak(hits, 0, 0.2), 0, 'Sent slag in i nästa tagning', 0)
    near(peak(hits, 0.5, 0.6), 0, 'Eko från gammalt slag', 0)
    check(peak(hits, 0.25, 0.35) > 0.1 && peak(hits, 0.75, 0.85) > 0.05, 'Nytt slag och eko under tagning')

    // A key can be pressed before the recording origin, e.g. during count-in.
    const sampler = {
      kind: 3,
      notes: [],
      sampler: { file: 'user-mono', root: 60, loop: false, name: 'Test' },
      beats: 4,
    }
    await audio.decode(assets['user-mono'])
    for (const mode of ['idle', 'play', 'record', 'lead']) {
      const clocked = clock()
      const track = {
        ...a,
        clips: [],
        sends: echo,
        automation: {
          Volym: {
            points: [
              [0, 0.4],
              [1, 0.4],
            ],
          },
        },
      }
      const project = song(track)
      const fail = () => {
        throw Error('Kunde inte spela ' + mode)
      }
      const idle = mode === 'idle' && audio.instrumentMonitor(project, track, 0, false)
      const session =
        !idle &&
        audio.editorTransport(
          project,
          () => sampler,
          0,
          mode !== 'play',
          mode === 'lead',
          false,
          fail,
          undefined,
          track,
        )
      await new Promise((ok) => setTimeout(ok, 0))
      audio.press(sampler, project, 60, fail, 1, () => (idle ? idle.input : session.input()))
      const live = (await clocked.startRendering()).getChannelData(0)
      if (idle) idle.close()
      else session.stop()
      audio.quiet()
      clocked.done = true
      const targetLevel = 0.4 * 0.8 * 0.6 * Math.SQRT1_2 * 0.4
      near(peak(live, 0.01, 0.04), targetLevel, mode + ' automation före start')
      near(peak(live, 0.51, 0.54), targetLevel * 0.5, mode + ' eko med automation')
    }

    const legacy = {
      ...song(
        {
          ...a,
          automation,
          effects: [
            { type: 'Distortion', amount: 0.7 },
            { type: 'EQ', amount: 1 },
          ],
        },
        {
          ...b,
          effects: [
            { type: 'Delay', amount: 0.35 },
            { type: 'Reverb', amount: 0.5 },
          ],
        },
        { ...a, id: 'c', clips: [mono, stereo], effects: [{ type: 'Kompressor', amount: 0.6 }] },
      ),
      mastering,
    }
    for (const render of [timeline, wav]) {
      const before = await render(legacy)
      check(peak(before[0]) > 0.05 && peak(before[1], 0.4) > 0.001, 'Äldre effektkedja')
      for (const [sends, returns] of [
        [off, both],
        [both, off],
      ]) {
        const p = { ...legacy, returns, tracks: legacy.tracks.map((t) => ({ ...t, sends })) }
        same(await render(p), before, render.name + ' avstängd')
      }
      if (compare) {
        same(await render(legacy, old), before, render.name + ' 0.21.1')
        const unknown = {
          ...legacy,
          returns: both,
          tracks: legacy.tracks.map((t) => ({ ...t, sends: both })),
        }
        same(await render(unknown, old), before, render.name + ' 0.21.1 okända fält')
      }
    }
    // Measure both sides of the delay against the original signal, including
    // equal-power mono, native stereo and two paths feeding the same channel.
    const echoed = { ...a, sends: echo }
    const fullEcho = { ...song(echoed), returns: echo }
    const left = { ...a, pan: -1, sends: { echo: 0.4, room: 0.8 } }
    const right = { ...a, id: 'b', pan: 1, volume: 0.65, sends: { echo: 0.8, room: 0.6 } }
    const pair = song(left, right)
    // Summing separate effects would produce a similar waveform at a much
    // higher cost. Count the processors as well as measuring their output.
    const graph = clock()
    let delays = 0,
      rooms = 0
    const createDelay = graph.createDelay.bind(graph)
    const createRoom = graph.createConvolver.bind(graph)
    graph.createDelay = (...args) => {
      delays++
      return createDelay(...args)
    }
    graph.createConvolver = () => {
      rooms++
      return createRoom()
    }
    await audio.play(song(a, b), 0, false)
    near(delays + rooms, 0, 'Oanvända bussar', 0)
    await audio.play(pair, 0, false)
    near(delays, 1, 'Gemensamt eko', 0)
    near(rooms, 1, 'Gemensamt rum', 0)
    audio.halt()
    graph.done = true
    const multi = {
      ...song(left, right, { ...b, id: 'c', sends: both }),
      mastering: { ...mastering, normalize: true },
    }
    const normalized = await wav(multi)
    same(await wav(multi), normalized, 'Upprepad mastering med tre sändningar')
    near(Math.max(...normalized.map((data) => peak(data))), 10 ** (-1 / 20), 'Normaliserad topp')
    const group = { tracks: ['a'], volume: 0.5 }
    const automated = {
      ...song({ ...echoed, volume: 0.7, automation, effects: [{ type: 'Distortion', amount: 0.5 }] }),
      groups: [group],
    }
    for (const render of [timeline, wav]) {
      const dry = await render(song(a))
      near(peak(dry[0]), 0.6 * 0.4 * Math.SQRT1_2, 'Mono i mitten', 0.0001)
      for (const p of [
        song(echoed),
        song({ ...b, pan: 0, sends: echo }),
        song({ ...echoed, clips: [mono, stereo] }),
        automated,
      ]) {
        const out = await render(p)
        const direct = await render({ ...p, returns: off })
        for (const ch of [0, 1]) {
          check(peak(out[ch], 0, 0.1) > 0.01, 'Saknar torr signal')
          near(peak(out[ch], 0.15, 0.5), 0, 'Tyst före ekot')
          near(peak(out[ch], 1, 1.1), peak(direct[ch], 0, 0.1) * 0.5 * 0.32, 'Återkoppling')
          for (const n of [0, 1]) {
            let diff = 0
            for (let i = 0; i < frame(0.1); i++) {
              const target = direct[ch][i] * (n ? 0.5 : 1)
              diff = Math.max(diff, Math.abs(out[ch][i + frame(n * 0.5)] - target))
            }
            near(diff, 0, render.name + ' postfader ' + p.tracks[0].id + '/' + ch + '/' + n)
          }
        }
      }
      const one = await render(song(left))
      for (const p of [
        song(left, { ...right, mute: true }),
        song({ ...left, solo: true }, right),
        song(left, { ...right, volume: 0 }),
        { ...pair, groups: [{ ...group, volume: 1, solo: true }] },
        { ...pair, groups: [{ tracks: ['b'], volume: 1, mute: true }] },
      ])
        same(await render(p), one, render.name + ' tyst, solo eller borttaget', 0.00004)
      const two = await render(pair)
      const other = await render(song(right))
      for (const ch of [0, 1]) {
        let diff = 0
        for (let i = 0; i < two[ch].length; i++) {
          const sum = (one[ch][i] ?? 0) + (other[ch][i] ?? 0)
          diff = Math.max(diff, Math.abs(two[ch][i] - sum))
        }
        near(diff, 0, render.name + ' två spår, samma ljud', 0.00006)
      }
      const half = await render({ ...pair, master: 0.5, groups: [group] })
      for (const ch of [0, 1])
        for (const t of [0, 0.25, 0.5]) {
          const original = peak(two[ch], t, t + 0.1)
          check(original > 0.0001, 'Saknar signal från båda spåren')
          near(peak(half[ch], t, t + 0.1), original * (ch ? 0.5 : 0.25), 'Grupp och master')
        }
      const silent = await render({ ...pair, master: 0 })
      for (const data of silent) near(peak(data), 0, 'Tyst master', 0)
    }

    const reverb = song({ ...a, sends: room })
    const wet = await wav(reverb)
    const fullRoom = await wav({ ...reverb, returns: room })
    for (const ch of [0, 1]) {
      const tail = peak(wet[ch], 0.18)
      check(tail > 0.001, 'Rumsklang i WAV')
      near(peak(fullRoom[ch], 0.18), 2 * tail, 'Standardretur för rum')
    }
    check(
      wet[0].some((v, i) => i > frame(0.18) && Math.abs(v - wet[1][i]) > 0.001),
      'Stereo i rummet',
    )
    const trimmed = await wav(fullEcho, audio, false)
    near(trimmed[0].length, Math.ceil(rate / 6), 'Ingen extra svans', 0)
    const withTail = await wav(fullEcho)
    check(peak(withTail[0], 3.5) > 0.00006, 'Sena repetitioner i WAV')
    for (const p of [song(a), song({ ...echoed, mute: true }), { ...fullEcho, returns: off }])
      near((await wav(p))[0].length, trimmed[0].length, 'Ingen tyst förlängning', 0)
    for (const bpm of [60, 120]) {
      const out = await wav({ ...fullEcho, bpm })
      const delay = 45 / bpm
      near(peak(out[0], 0.1, delay), 0, 'Tempo ' + bpm)
      near(peak(out[0], delay, delay + 0.1), peak(out[0], 0, 0.1), 'Ekotid ' + bpm, 0.0002)
    }
    // At full strength the Delay insert keeps 15% dry. Its own tail
    // must reach the shared return, and be included in the export window.
    const insert = { ...echoed, effects: [{ type: 'Delay', a: 0.5, b: 0, amount: 1 }] }
    const chain = await wav({ ...song(insert), returns: echo })
    near(peak(chain[0], 0, 0.5), 0.15 * peak(withTail[0], 0, 0.1), 'Torr del av spårets Delay')
    near(peak(chain[0], 0.5, 0.6), peak(withTail[0], 0, 0.1), 'Spårets Delay före buss')
    check(peak(chain[0], 4) > 0.00006, 'Sen repetition efter spårets Delay')

    // A feedback cycle in Chrome adds a render quantum after the first echo.
    const feedbackFrames = {}
    for (const hz of [44100, 48000]) {
      const [data] = await timeline(fullEcho, audio, undefined, hz)
      const start = (n) => data.findIndex((v, i) => i >= (n * hz) / 2 && Math.abs(v) > 0.001)
      const extra = start(2) - start(1) - hz / 2
      feedbackFrames[hz] = extra
      near(start(1) - start(0), hz / 2, 'Första eko ' + hz, 0)
      check(extra >= 0 && extra <= 128, 'Återkoppling ' + hz + ' ' + extra)
    }

    // Match the first echo to a manually placed copy before the compressor.
    // This also catches a duplicate mastering chain on the shared return.
    const copies = [a, { ...a, id: 'copy', volume: 0.5, clips: [{ ...mono, start: 0.75 }] }]
    for (const render of [timeline, wav]) {
      const mastered = await render({ ...song(echoed), mastering })
      const ref = await render({ ...song(...copies), mastering })
      const slice = (data) => data.map((ch) => ch.subarray(0, frame(0.65)))
      same(slice(mastered), slice(ref), render.name + ' genom samma mastering', 0.00008)
    }

    // Muting one fader after the first pulse should not cut the delay line.
    // The following pulse must still pass through the other channel alone.
    const repeat = (t) => ({ ...t, clips: [mono, { ...mono, start: 1 }] })
    const playing = song(repeat({ ...left, sends: echo }), repeat({ ...right, sends: echo }))
    const changed = await timeline(playing, audio, {
      ...playing,
      tracks: [playing.tracks[0], { ...playing.tracks[1], mute: true }],
    })
    for (const ch of [0, 1]) {
      const original = peak(changed[ch], 0, 0.1)
      near(peak(changed[ch], 0.5, 0.6), 0.5 * original, 'Bevarad svans vid tystning')
      near(peak(changed[ch], 1.16, 1.28), ch ? 0 : 0.5 * original, 'Tystning under uppspelning')
    }
    const activated = await timeline(song(repeat(a)), audio, song(repeat(echoed)))
    near(peak(activated[0], 0.5, 0.6), 0, 'Ingen gammal puls i ny buss')
    near(peak(activated[0], 1.16, 1.28), peak(activated[0], 0, 0.1) * 0.5, 'Ny sändning under uppspelning')
    const returned = await timeline(fullEcho, audio, { ...fullEcho, returns: { room: 0, echo: 0.25 } })
    near(peak(returned[0], 0.5, 0.6), peak(returned[0], 0, 0.1) * 0.25, 'Ändrad retur före första ekot')
    return { checks, compare, feedbackFrames, roomFrames: wet[0].length, echoFrames: withTail[0].length }
  }, compare)
  assert.deepEqual(errors, [])
  console.log('Effektbussar, tidslinje och WAV', result)
} finally {
  await browser.close()
}
