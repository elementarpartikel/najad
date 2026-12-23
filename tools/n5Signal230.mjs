import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { build } from 'vite'

// Bundle the real AudioWorklet, transport and WAV renderer without changing dist.
const input = 'n5Signal230'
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
      import * as engine from '/src/audio.ts'
      import {N5Core} from '/src/n5Core.ts'
      import {n5Presets} from '/src/n5.ts'
      Object.assign(window,{engine,N5Core,n5Presets})
    `
          : null,
    },
  ],
  build: { write: false, outDir: 'checks/motor230-memory', rollupOptions: { input } },
})
// Chrome loads worklet modules outside Playwright's page route. Give the
// in-memory bundle a local origin and cache it before disconnecting.
const files = new Map(output.map((o) => ['/' + o.fileName, o.code ?? o.source]))
const worker = `
  self.addEventListener('install', e=>e.waitUntil(caches.open('test').then(c=>c.addAll(${JSON.stringify([...files.keys()])}))))
  self.addEventListener('activate', e=>e.waitUntil(self.clients.claim()))
  self.addEventListener('fetch', e=>e.respondWith(caches.match(e.request)))
`
const server = createServer((req, res) => {
  const file = req.url
  const html = '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>'
  const body = file === '/' ? html : file === '/worker.js' ? worker : files.get(file)
  res.writeHead(body ? 200 : 404, { 'Content-Type': file === '/' ? 'text/html' : 'text/javascript' })
  res.end(body)
})
await new Promise((ok, fail) => server.once('error', fail).listen(4277, '127.0.0.1', ok))
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:4277/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/worker.js')
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise((ok) =>
        navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }),
      )
  })
  await page.context().setOffline(true)
  const result = await page.evaluate(async () => {
    const rate = 44100
    const frame = (t) => Math.round(t * rate)
    let checks = 0
    function check(ok, label) {
      if (!ok) throw Error(label)
      checks++
    }
    function peak(a, from = 0, to = Infinity) {
      let max = 0
      for (let i = frame(from); i < Math.min(a.length, frame(to)); i++) max = Math.max(max, Math.abs(a[i]))
      return max
    }
    function same(a, b, label, tolerance = 0.00004) {
      check(a.length === b.length, label + ' längd ' + a.length + ' / ' + b.length)
      const bad = a.findIndex((v, i) => !(Math.abs(v - b[i]) <= tolerance))
      check(
        bad < 0,
        label +
          ' ruta ' +
          bad +
          ' (' +
          a[bad] +
          ' / ' +
          b[bad] +
          ') första ' +
          b.findIndex((x) => Math.abs(x) > 0.00004) +
          ' topp ' +
          peak(b),
      )
    }
    async function wav(song) {
      const pcm = new Int16Array(await (await engine.wav(song)).arrayBuffer(), 44)
      const mono = Float32Array.from({ length: pcm.length / 2 }, (_, i) => pcm[2 * i] / 32767)
      return mono
    }
    // Keep play() on its real-time code path. Only advance the audio clock
    // when rendering and measure the output after the scheduled transport lead.
    async function timeline(song, from = 0, jam = false) {
      const Clock = window.OfflineAudioContext,
        Device = window.AudioContext
      window.AudioContext = class extends Clock {
        constructor() {
          super(2, rate * 6, rate)
        }
        get state() {
          return this.done ? 'closed' : 'running'
        }
      }
      const ac = engine.unlock()
      window.OfflineAudioContext = class extends Clock {}
      let editor
      try {
        if (jam) {
          const sound = { kind: 1, beats: 4, notes: [], level: 0.8 }
          let failed = false
          const fail = () => {
            failed = true
          }
          editor = engine.editorTransport(
            song,
            () => sound,
            0,
            true,
            false,
            false,
            fail,
            undefined,
            song.tracks[0],
            true,
          )
          for (let i = 0; i < 500 && !failed && !Number.isFinite(editor.time()); i++)
            await new Promise((ok) => setTimeout(ok, 10))
          check(!failed && Number.isFinite(editor.time()), 'Förbered livespel')
          const playAt = ac.suspend(0.01)
          const offAt = ac.suspend(0.3)
          const rendering = ac.startRendering()
          await playAt
          const attack = frame(ac.currentTime)
          const keys = [55, 59, 64].map((n) => engine.press(sound, song, n, fail, 0.9, editor.input))
          await new Promise((ok) => setTimeout(ok, 35))
          await ac.resume()
          await offAt
          const release = frame(ac.currentTime)
          for (const off of keys) off()
          await new Promise((ok) => setTimeout(ok, 35))
          await ac.resume()
          const out = (await rendering).getChannelData(0)
          check(!failed && peak(out, 0.015, 0.04) > 0.005, 'Livespel före ackordet')
          // A separate reference voice pool with the exact key and clip gates.
          const core = new N5Core(rate, song.tracks[0].instrument)
          const expected = new Float32Array(out.length)
          ;[55, 59, 64].forEach((n, i) => core.on(-i - 1, n, 0.9 * 0.8))
          core.render(expected, attack, frame(0.045))
          song.tracks[0].clips[0].sound.notes.forEach(([, n, , v], i) => core.on(i + 1, n, v))
          core.render(expected, frame(0.045), release)
          for (let i = 1; i <= 3; i++) core.off(-i)
          const stop = frame(0.045) + rate
          core.render(expected, release, stop)
          for (let i = 1; i <= 3; i++) core.off(i)
          core.render(expected, stop, out.length)
          same(
            out,
            expected.map((x) => 0.6 * x),
            'Livespel delar fem röster med tidslinjen',
          )
          return out
        }
        await engine.play(song, from, false)
        // The live node receives its events through a MessagePort. Give the
        // processor an event turn during the normal 35 ms scheduling lead.
        const preRoll = ac.suspend(0.01)
        const rendering = ac.startRendering()
        await preRoll
        await ac.resume()
        const out = await rendering
        return out.getChannelData(0).subarray(frame(0.035))
      } finally {
        editor?.stop()
        ac.done = true
        engine.halt()
        window.OfflineAudioContext = Clock
        window.AudioContext = Device
      }
    }
    const patch = n5Presets[1].patch
    const track = (id, clips) => ({ id, instrument: patch, volume: 1, pan: -1, clips })
    const song = (...tracks) => ({ bpm: 120, master: 1, assets: {}, tracks })
    const clip = (notes, start = 0, len = 4, offset = 0) => ({
      start,
      len,
      offset,
      sound: { kind: 1, notes, beats: 2 },
    })
    // Independent event list, expanded over the complete visible region.
    // Apply slot allocation in frame order, releases before new strikes.
    function expected(p, from, length, shift = 0) {
      const mixed = new Float32Array(length)
      const at = (t) => Math.round(((t - from) * 60 * rate) / p.bpm)
      for (const t of p.tracks) {
        const synth = new N5Core(rate, t.instrument)
        const events = []
        let id = 0
        for (const c of t.clips) {
          const s = c.sound
          for (const [x, n, d, v = 1] of s.notes) {
            for (let origin = c.start - c.offset; origin < c.start + c.len; origin += s.beats) {
              const a = at(Math.max(origin + x / 4, c.start, from))
              const b = at(Math.min(origin + (x + d) / 4, origin + s.beats, c.start + c.len))
              if (a >= b) continue
              id++
              events.push({ time: a, id, pitch: n + shift, power: v * (s.level ?? 1) }, { time: b, id })
            }
          }
        }
        events.sort((a, b) => a.time - b.time || Number('pitch' in a) - Number('pitch' in b))
        const out = new Float32Array(length)
        let i = 0
        for (const e of events) {
          synth.render(out, i, e.time)
          if ('pitch' in e) synth.on(e.id, e.pitch, e.power)
          else synth.off(e.id)
          i = e.time
        }
        synth.render(out, i, length)
        for (let i = 0; i < length; i++) mixed[i] += out[i] * 0.6 * t.volume
      }
      return mixed
    }
    const first = clip([
      [0, 60, 8, 0.7],
      [0, 62, 8, 0.6],
      [0, 68, 8, 0.65],
    ])
    const second = clip(
      [
        [0, 63, 8, 0.4],
        [0, 65, 8, 0.5],
        [0, 67, 8, 0.6],
      ],
      0.25,
      3.75,
    )
    const both = song(track('a', [first, second]))
    const split = song(track('a', [first]), track('b', [second]))
    const one = await wav(both),
      two = await wav(split)
    same(one, expected(both, 0, one.length), 'Två treklanger på samma spår')
    same(two, expected(split, 0, two.length), 'Två spår med varsin treklang')
    check(
      peak(one) > 0.01 &&
        peak(two) > 0.01 &&
        peak(
          one.map((v, i) => v - two[i]),
          0.15,
          0.85,
        ) > 0.001,
      'Röststöld på samma spår',
    )
    same(one, await wav(both), 'Upprepad export', 0)
    same(one, (await timeline(both)).subarray(0, one.length), 'Tidslinje och WAV')
    await timeline(song(track('keys', [{ ...first, len: 2 }])), 0, true)
    const shifted = { ...both, tonality: 'D dur' }
    const up = await wav(shifted)
    same(up, expected(shifted, 0, up.length, 2), 'D dur')
    check(peak(up.map((v, i) => v - one[i])) > 0.01, 'Transponering hörs')
    const silent = structuredClone(both)
    for (const c of silent.tracks[0].clips) c.sound.level = 0
    check(peak(await wav(silent)) === 0, 'Nollad instrumentnivå')
    const cut = song(
      track('a', [
        clip(
          [
            [0, 60, 2, 1],
            [0, 62, 7, 0.6],
            [5, 68, 4, 0.65],
          ],
          0,
          5,
        ),
        clip(
          [
            [0, 63, 5, 0.4],
            [1, 65, 6, 0.5],
            [3, 67, 2, 0.6],
          ],
          0.25,
          4,
          0.5,
        ),
      ]),
    )
    cut.bpm = 137
    const from = 1.3,
      live = await timeline(cut, from)
    same(live, expected(cut, from, live.length), 'Insteg och samtidiga släpp vid 137 bpm')
    check(peak(live, 0, 0.03) > 0.01 && peak(live, 1.3, 1.5) > 0.001, 'Insteg och upprepning hörs')
    const end = song(track('a', [clip([[0, 69, 8]], 0, 0.5)]))
    end.tracks[0].instrument = { ...patch, amp: { ...patch.amp, sustain: 0.8, release: 1.2 } }
    const tail = await wav(end)
    same(tail, expected(end, 0, tail.length), 'Släpp vid klippslut')
    check(peak(tail, 1.32, 1.4) > 0.0005 && peak(tail, 1.46) === 0, 'Sista tonen och dess utsläpp')
    const modern = structuredClone(end)
    modern.tracks[0].instrument = {
      ...n5Presets[4].patch,
      amp: { ...patch.amp, sustain: 0.8, release: 0.3 },
      drift: 0.87,
      room: 0.75,
      chorus: 0.6,
    }
    const space = await wav(modern)
    check(peak(space, 0.6) > 0.0001, 'N-5 rum fortsätter efter utsläpp')
    same(space, await wav(modern), 'Utökad N-5 med drift upprepas exakt', 0)
    same(space, (await timeline(modern)).subarray(0, space.length), 'Utökad N-5 i tidslinje och WAV')
    modern.tracks[0].instrument.drift = 0
    const fixed = await wav(modern)
    check(peak(space.map((x, i) => x - (fixed[i] ?? 0))) > 0.0001, 'Avstängd drift hörs i exporten')
    const wet = structuredClone(split)
    for (const t of wet.tracks) t.sends = { room: 0.5, echo: 0.5 }
    const effect = await wav(wet)
    check(peak(effect, 2.25) > 0.0001 && peak(two, 2.25) === 0, 'Delad efterklang')
    same(effect, await wav(wet), 'Upprepad export med eko och rum', 0)
    same(
      effect,
      (await timeline(wet)).subarray(0, effect.length),
      'Delade effekter på tidslinje och i WAV',
      0.0001,
    )
    return { checks, one: peak(one), two: peak(two), tail: tail.length / rate, effect: effect.length / rate }
  })
  assert.deepEqual(errors, [])
  console.log(result)
} finally {
  await browser.close()
  server.close()
}
