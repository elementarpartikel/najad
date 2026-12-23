import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { build } from 'vite'

// One note at the root of each sample. Compare the same sustain window,
// excluding the distinct live and sequenced attack and release envelopes.
const old = process.argv.includes('--old')
const src = old ? '/checks/src-0220/src' : '/src'
const input = 'spel221'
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
      import * as audio from '${src}/audio.ts'
      import { Pattern } from '${src}/editor.tsx'
      import { createElement } from 'react'
      import { createRoot } from 'react-dom/client'
      import { flushSync } from 'react-dom'
      window.audio = audio
      window.flush = flushSync
      window.mount = props => {
        const root = createRoot(document.getElementById('panel'))
        flushSync(() => root.render(createElement(Pattern, props)))
        return () => root.unmount()
      }
    `
          : null,
    },
  ],
  build: {
    write: false,
    outDir: 'checks/spel221-dist',
    rollupOptions: { input },
  },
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
        body:
          '<div id="panel"></div><script type="module" src="/' +
          output.find((o) => o.isEntry).fileName +
          '"></script>',
      })
    if (/^(sounds\/[a-f0-9]+\.ogg|timbres\/[0-9-]+\.wav)$/.test(file))
      return route.fulfill({ path: resolve('dist', file) })
    const part = output.find((o) => o.fileName === file)
    return part
      ? route.fulfill({
          contentType: 'text/javascript',
          body: part.code ?? part.source,
        })
      : route.abort()
  })
  await page.goto('http://127.0.0.1:4273/')
  const result = await page.evaluate(async () => {
    const rate = 44100
    const frame = (t) => Math.round(t * rate)
    const clock = () => {
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(2, rate, rate)
        }
        get state() {
          return this.done ? 'closed' : 'running'
        }
      }
      return audio.unlock()
    }
    function read(buffer, at = 0) {
      return [0, 1].map((ch) =>
        buffer.getChannelData(ch).slice(frame(at) + frame(0.04), frame(at) + frame(0.24)),
      )
    }
    const power = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length)
    const port = Object.assign(new EventTarget(), {
      id: 'midi',
      state: 'connected',
      name: 'Test',
    })
    const access = Object.assign(new EventTarget(), {
      inputs: new Map([[port.id, port]]),
    })
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      value: async () => access,
    })
    function hit(v) {
      const event = new Event('midimessage')
      // This synchronous injection has no queueing time on the simulated clock.
      Object.defineProperty(event, 'timeStamp', { value: 0 })
      event.data = Uint8Array.of(v ? 144 : 128, 60, v)
      flush(() => port.dispatchEvent(event))
    }
    const key = (type) => flush(() => window.dispatchEvent(new KeyboardEvent(type, { key: 'k' })))
    const click = (label) =>
      flush(() =>
        Array.from(document.querySelectorAll('button'))
          .find((b) => b.getAttribute('aria-label') === label || b.textContent === label)
          .click(),
      )
    const noop = () => {}
    const tick = () => new Promise((ok) => setTimeout(ok, 0))
    // Imported projects can reference stereo data as a sample. Use distinct
    // channels to distinguish channel zero from a fold-down or the right side.
    const source = new AudioBuffer({
      numberOfChannels: 2,
      length: rate,
      sampleRate: rate,
    })
    for (const ch of [0, 1]) {
      const channel = source.getChannelData(ch)
      for (let i = 0; i < rate; i++)
        channel[i] = (ch ? 0.1 : 0.4) * Math.sin((2 * Math.PI * (ch ? 880 : 440) * i) / rate)
    }
    const file = 'user-stereo'
    const assets = { [file]: audio.encodeWav(source) }
    const data = []
    for (const [voice, pan] of [
      ['Dagglimt', 0.5],
      ['Elpiano', 0.5],
      ['Elpiano', 0.75],
      ['Sampler', 0.5],
    ]) {
      const instrument =
        voice === 'Sampler'
          ? {
              kind: 3,
              category: voice,
              sampler: { file, root: 60, name: voice, loop: false },
            }
          : { kind: 2, voice, category: 'Tangenter' }
      const sound = { name: voice, ...instrument, notes: [], beats: 4 }
      const track = {
        id: 'a',
        name: voice,
        kind: sound.kind,
        volume: 0.8,
        pan: 1,
        mute: false,
        solo: false,
        automation: {
          Volym: {
            points: [
              [0, 0],
              [1, 0.7],
              [2, 0.7],
            ],
          },
          Panorering: {
            points: [
              [0, 0],
              [1, pan],
              [2, pan],
            ],
          },
        },
        clips: [],
      }
      const p = { bpm: 120, tracks: [track], assets, master: 0.9 }
      // Warm exactly the note under test before the offline clock advances.
      await audio.source({ ...sound, notes: [[0, 60, 4]] }, p)
      let saved
      function mountPanel(initial) {
        return mount({
          kind: sound.kind,
          initial,
          target: track,
          p,
          at: 1,
          dirty: noop,
          protect: noop,
          done: (s) => (saved = s),
        })
      }
      const idle = clock()
      const close = mountPanel(sound)
      key('keydown')
      const keys = read(await idle.startRendering())
      key('keyup')
      close()
      idle.done = true

      const ac = clock()
      const finish = mountPanel(sound)
      click('MIDI')
      for (let i = 0; i < 120 && !document.querySelector('[aria-label="MIDI-ingång"]')?.value; i++)
        await new Promise(requestAnimationFrame)
      if (!document.querySelector('[aria-label="MIDI-ingång"]')?.value) throw Error('Ingen MIDI-port')
      click('Inräkning')
      click('Metronom vid inspelning')
      click('Spela in instrument')
      await tick()
      // Strike just before the first beat to land on step zero.
      const attack = ac.suspend(0.04)
      const release = ac.suspend(0.46)
      const playing = ac.startRendering()
      await attack
      const at = ac.currentTime
      hit(96)
      await ac.resume()
      await release
      hit(0)
      await ac.resume()
      const midi = read(await playing, at)
      click('Avsluta tagning')
      click('Spara ändringar')
      finish()
      ac.done = true
      if (!saved) throw Error('Tagning saknas')
      track.clips = [{ id: 'c', start: 1, offset: 0, len: 4, sound: saved }]

      // Use the newly recorded note through both transports and WAV.
      await audio.source({ ...saved, tone: undefined, level: undefined }, p)
      const listen = clock()
      const stop = mountPanel(saved)
      click('Lyssna')
      await tick()
      const loop = read(await listen.startRendering(), 0.045)
      stop()
      listen.done = true
      const timeline = clock()
      await audio.play(p, 1, false)
      const song = read(await timeline.startRendering(), 0.035)
      audio.halt()
      timeline.done = true
      const wav = new Int16Array(await (await audio.wav(p, false)).arrayBuffer(), 44)
      const reference = [0, 1].map((ch) =>
        Float32Array.from({ length: frame(0.2) }, (_, i) => wav[(frame(0.54) + i) * 2 + ch] / 32767),
      )
      const rms = reference.map(power)
      const db = (channels, scale = 1) => channels.map((x, i) => 20 * Math.log10((power(x) * scale) / rms[i]))
      data.push({
        voice,
        pan,
        notes: saved.notes,
        rms,
        keys: db(keys, 96 / 127),
        midi: db(midi),
        listen: db(loop),
        timeline: db(song),
      })
    }
    // The sample buffer is also a valid stereo recording in the same project.
    const original = {
      id: 'orig',
      start: 0,
      offset: 0,
      len: 2,
      sound: { file, seconds: 1, kind: 5 },
    }
    const normal = {
      bpm: 120,
      master: 1,
      assets,
      tracks: [{ id: 'a', pan: 0, volume: 1, clips: [original] }],
    }
    const ordinary = new Int16Array(await (await audio.wav(normal, false)).arrayBuffer(), 44)
    const stereo = [0, 1].map((ch) =>
      power(
        Float32Array.from({ length: frame(0.2) }, (_, i) => ordinary[(frame(0.04) + i) * 2 + ch] / 32767),
      ),
    )
    return { data, stereo }
  })
  for (const row of result.data) {
    const { voice, pan, notes, rms, keys, midi, listen, timeline } = row
    const label = voice + ' pan ' + (2 * pan - 1)
    console.log(label, 'dB mot WAV', { keys, midi, listen, timeline })
    assert.equal(notes.length, 1)
    const [[x, pitch, length, velocity]] = notes
    assert(x === 0 && pitch === 60 && length > 2 && velocity === 96 / 127, JSON.stringify(notes))
    assert(rms.every((r) => r > 0.005))
    if (voice === 'Sampler') {
      const target = (0.4 * 0.8 * (96 / 127) * 0.8 * 0.7 * 0.9 * 0.6) / 2
      assert(
        rms.every((r) => Math.abs(r - target) < 0.00001),
        'Samplerns vänstra kanal',
      )
    }
    for (const db of [...listen, ...timeline]) assert(Math.abs(db) < 0.01, label)
    for (const db of [...keys, ...midi]) {
      if (old && voice === 'Elpiano') assert(Math.abs(db - (pan === 0.5 ? 3.01 : 5.33)) < 0.01, label)
      else if (old && voice === 'Sampler') assert(Math.abs(db) > 2, label)
      else assert(Math.abs(db) < 0.01, label)
    }
  }
  for (const ch of [0, 1])
    assert(Math.abs(result.stereo[ch] - (ch ? 0.1 : 0.4) * 0.6 * Math.SQRT1_2) < 0.00001)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
