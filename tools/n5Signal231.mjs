import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const old = process.argv.includes('--old')
const compare = process.argv.includes('--compare')
const src = old ? '/checks/src-0230/src' : '/src'
const input = 'n5Signal231'
const { output } = await build({
  publicDir: false,
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      name: input,
      resolveId: (id) => (id === input ? id : null),
      load: (id) =>
        id === input
          ? `
      import * as engine from '${src}/audio.ts'
      ${compare ? "import * as earlier from '/checks/src-0221/src/audio.ts';window.earlier = earlier" : ''}
      import {synthPresets, synthVoice} from '${src}/synth.ts'
      import {n5Presets} from '${src}/n5.ts'
      Object.assign(window,{engine,n5Presets,synthPresets,synthVoice})
    `
          : null,
    },
  ],
  build: { write: false, outDir: 'checks/signal231', rollupOptions: { input } },
})
const files = new Map(output.map((o) => ['/' + o.fileName, o.code ?? o.source]))
const server = createServer((req, res) => {
  const html = '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>'
  const body = req.url === '/' ? html : files.get(req.url)
  res.writeHead(body ? 200 : 404, { 'Content-Type': req.url === '/' ? 'text/html' : 'text/javascript' })
  res.end(body)
})
await new Promise((ok, fail) => server.once('error', fail).listen(4283, '127.0.0.1', ok))
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:4283/')
  const result = await page.evaluate(async () => {
    let checks = 0
    const failures = []
    const check = (ok, label) => {
      checks++
      if (!ok) failures.push(label)
    }
    const rate = 44100
    const frames = (seconds) => Math.round(seconds * rate)
    const base = n5Presets[0].patch
    const patch = {
      ...base,
      a: { wave: 'sine', octave: 0, fine: 0, level: 1 },
      b: { ...base.b, level: 0 },
      sub: 0,
      noise: 0,
      amp: { attack: 0.002, decay: 0.01, sustain: 1, release: 4 },
      cutoff: 16000,
      resonance: 0,
      envAmount: 0,
      lfoDepth: 0,
    }
    const clip = (notes, start = 0, len = 4, offset = 0) => ({
      sound: { kind: 3, beats: 4, notes },
      start,
      len,
      offset,
    })
    const track = (id, ...clips) => ({ id, clips, instrument: patch, pan: -1, volume: 1 })
    const song = (...tracks) => ({ bpm: 120, tracks, master: 1, assets: {} })
    async function wav(p, tail = true, audio = engine) {
      const pcm = new Int16Array(await (await audio.wav(p, tail)).arrayBuffer(), 44)
      return Float32Array.from({ length: pcm.length / 2 }, (_, i) => pcm[i * 2] / 32767)
    }
    // Keep the live transport and worklet port. Advance a synthetic device's
    // audio clock in fixed increments so a delayed wall timer cannot skip loops.
    async function timeline(p, from = 0, region, duration = 2, audio = engine) {
      const { AudioContext, OfflineAudioContext, setInterval } = window
      let tick
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(2, frames(duration) + frames(0.035), rate)
        }
        get state() {
          return this.done ? 'closed' : 'running'
        }
      }
      const ac = audio.unlock()
      window.OfflineAudioContext = class extends OfflineAudioContext {}
      if (region)
        window.setInterval = (fn) => {
          tick = fn
        }
      try {
        await audio.play(p, from, false, undefined, region)
        const pauses = [ac.suspend(0.01)]
        if (region) for (let t = 0.1; t < duration; t += 0.1) pauses.push(ac.suspend(t))
        const rendering = ac.startRendering()
        for (const pause of pauses) {
          await pause
          tick?.()
          await ac.resume()
        }
        return (await rendering).getChannelData(0).subarray(frames(0.035))
      } finally {
        ac.done = true
        audio.halt()
        Object.assign(window, { AudioContext, OfflineAudioContext, setInterval })
      }
    }
    // Identify individual voices from PCM alone. A Hann window suppresses
    // leakage between the six chosen pitches, even while amplitudes decay.
    const pitches = [45, 52, 59, 64, 69, 76]
    function magnitude(data, pitch, start, duration = 0.2) {
      const phase = (2 * Math.PI * 440 * 2 ** ((pitch - 69) / 12)) / rate
      const n = frames(duration)
      let a = 0,
        b = 0
      for (let i = 0; i < n; i++) {
        const x = data[frames(start) + i] * (1 - Math.cos((2 * Math.PI * i) / n))
        a += x * Math.cos(i * phase)
        b += x * Math.sin(i * phase)
      }
      return (2 * Math.hypot(a, b)) / n
    }
    const spectrum = (data, start) => pitches.map((n) => magnitude(data, n, start))
    function same(a, b, label, tolerance = 0.00004) {
      check(a.length === b.length, label + ' längd')
      const bad = a.findIndex((v, i) => !(Math.abs(v - b[i]) <= tolerance))
      check(bad === -1, label + ' sampel ' + bad)
    }
    function voices(data, start, expected, label) {
      const levels = spectrum(data, start)
      const actual = pitches.filter((_, i) => levels[i] > 0.002)
      check(String(actual) === String(expected), label + ' ' + actual + ' i stället för ' + expected)
      return actual
    }
    const first = clip(pitches.slice(0, 3).map((n) => [0, n, 16]))
    const second = clip(
      pitches.slice(3).map((n) => [0, n, 16]),
      1,
      3,
    )
    const both = song(track('a', second, first))
    const split = song(track('a', first), track('b', second))
    const held = pitches.slice(1)
    const full = await wav(both)
    voices(full, 0.1, pitches.slice(0, 3), 'Första treklangen')
    voices(full, 0.7, held, 'Två treklanger på samma spår i WAV')
    voices(await timeline(both), 0.7, held, 'Två treklanger på samma spår i uppspelning')
    voices(await wav(split), 0.7, pitches, 'Två spår i WAV')
    voices(await timeline(split, 1.5), 0.1, pitches, 'Två spår vid insteg')
    const seek = voices(await timeline(both, 1.5), 0.1, held, 'Insteg med omvänd klippordning')
    voices(await timeline(both, 1), 0.1, held, 'Insteg precis vid andra ackordet')
    voices(
      await timeline(song(track('a', first, second)), 1.5),
      0.1,
      held,
      'Insteg med klippen i tidsordning',
    )
    // The second chord really begins at beat one, even though its hidden
    // attack inside the trimmed pattern precedes the whole first clip.
    const trimmed = song(track('a', { ...second, offset: 2 }, first))
    voices(await timeline(trimmed, 1.5), 0.1, held, 'Trim före insteg')
    voices(await wav(trimmed), 0.7, held, 'Trim i WAV')
    const cycle = { start: 1.5, end: 2.5 }
    const looped = await timeline(both, cycle.start, cycle)
    voices(looped, 0.6, held, 'Omtag vid loopgräns')
    // Repeated attacks tied with a new clip must use their current cycle
    // onset. Clip order must still decide a genuine tie.
    const repeat = { ...second, start: 0, sound: { ...second.sound, beats: 1 } }
    const tied = song(track('a', { ...first, start: 1 }, repeat))
    voices(await wav(tied), 0.7, held, 'Upprepning och nytt klipp samtidigt')
    voices(await timeline(tied, 0.5), 0.45, held, 'Upprepning efter insteg')

    // Sixth strike: steal the quiet released B, not the older, louder E
    // release, the oldest held A, or the quietest held E.
    const notes = [
      [0, 45, 16],
      [0, 52, 2],
      [0, 59, 3, 0.25],
      [0, 64, 16, 0.1],
      [0, 69, 16],
      [4, 76, 12],
    ]
    const releasing = song(track('a', clip(notes)))
    const remaining = [45, 52, 64, 69, 76]
    voices(await wav(releasing), 0.7, remaining, 'Svagaste släppta rösten i WAV')
    voices(await timeline(releasing), 0.7, remaining, 'Svagaste släppta rösten i uppspelning')
    const simultaneous = structuredClone(notes)
    simultaneous[2][2] = 4
    voices(
      await wav(song(track('a', clip(simultaneous)))),
      0.7,
      remaining,
      'Samtidigt släpp och sjätte anslag',
    )

    // Compare actual transport loops with four independent clips ending at
    // the same boundaries. The next attack starts during the previous tail.
    const wrap = song(track('a', clip([[8, 69, 8]])))
    const expanded = song(track('a', ...[0, 1, 2, 3].map((x) => clip([[0, 69, 8]], x + 0.5, 0.5))))
    const wrapped = await timeline(wrap, cycle.start, cycle)
    same(wrapped, await wav(expanded, false), 'Fyra loopvarv med klippslut mitt i sista tonen')
    const last = song(track('a', clip([[0, 69, 16]], 0, 1)))
    const tail = await wav(last)
    const dry = await wav(last, false)
    const long = song(last.tracks[0], { ...track('silent', clip([[0, 45, 16]], 9)), mute: true })
    const reference = await wav(long, false)
    same(tail, reference.subarray(0, tail.length), 'Långt utsläpp mot tyst förlängning', 0)
    same(dry, reference.subarray(0, frames(0.5)), 'Utan efterklang', 0)
    const live = await timeline(last, 0, undefined, 5)
    same(live, reference.subarray(0, live.length), 'Utsläpp i uppspelning')
    check(engine.playbackEnd(last) >= 9, 'Stopp efter sista tonen')
    check(tail.length > frames(4.5) && tail.length <= frames(4.54), 'Fyra sekunders utsläpp och tyst slut')
    check(
      tail.subarray(frames(4.5)).every((x) => !x),
      'Tyst efter utsläppet',
    )
    // A held sine has amplitude 0.175 * master 0.6. After 3.8 of four
    // seconds of linear release, only one twentieth should remain.
    const level = magnitude(tail, 69, 4.2)
    check(Math.abs(level - (0.175 * 0.6) / 20) < 0.0001, 'Nivå vid sista tonens slut')
    for (const synth of [false, true]) {
      const c = clip([[0, 60, 16]], 0, 1)
      if (synth) Object.assign(c.sound, { voice: synthVoice, synth: synthPresets[0].patch })
      const p = song({ ...track('vintage', c), instrument: undefined })
      const output = await wav(p)
      const label = synth ? synthVoice : 'Klassisk klang'
      check(output.length === frames(0.5) && output.some((x) => x > 0.001), label + ' klippslut')
      const playback = await timeline(p)
      check(
        playback.subarray(frames(0.51)).every((x) => !x),
        label + ' tyst efter klippslut',
      )
      if (window.earlier) {
        same(output, await wav(p, true, earlier), label + ' WAV mot 0.22.1', 0)
        same(playback, await timeline(p, 0, undefined, 2, earlier), label + ' uppspelning mot 0.22.1', 0)
      }
    }
    return { checks, failures, seek, level, seconds: tail.length / rate }
  })
  assert.deepEqual(errors, [])
  console.log({ old, compare, ...result })
  const wrong = ' 45,52,59,69,76 i stället för 52,59,64,69,76'
  assert.deepEqual(
    result.failures,
    old
      ? [
          'Insteg med omvänd klippordning',
          'Insteg precis vid andra ackordet',
          'Trim före insteg',
          'Omtag vid loopgräns',
        ].map((label) => label + wrong)
      : [],
  )
} finally {
  await browser?.close()
  server.close()
}
