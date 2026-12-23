import { chromium } from 'playwright-core'
import { build } from 'vite'
import assert from 'node:assert/strict'

// Bundle the real worker and audio graph. No server, samples or user profile.
const input = 'virtual:test-synth200'
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  plugins: [
    {
      name: 'synth200',
      resolveId: (id) => (id === input ? id : null),
      load: (id) =>
        id === input
          ? "import * as audio from '/src/audio.ts'; import {renderPattern} from '/src/pattern.ts'; import {synthPresets, synthVoice} from '/src/synth.ts'; import {patchVoice} from '/src/live.ts'; window.engine = {audio, renderPattern, synthPresets, synthVoice, patchVoice}"
          : null,
    },
  ],
  build: { write: false, rollupOptions: { input } },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const cdp = await page.context().newCDPSession(page)
  if (process.argv.includes('--slow')) {
    await cdp.send('Emulation.setHardwareConcurrencyOverride', {
      hardwareConcurrency: 2,
    })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  }
  await page.route('**/*', (route) => {
    const file = new URL(route.request().url()).pathname.slice(1)
    if (!file)
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>',
      })
    const part = output.find((o) => o.fileName === file)
    return part
      ? route.fulfill({
          contentType: 'text/javascript',
          body: part.code ?? part.source,
        })
      : route.abort()
  })
  await page.goto('http://127.0.0.1:47201/')
  const result = await page.evaluate(async () => {
    const { audio, renderPattern, synthPresets, synthVoice } = window.engine
    const rate = 44100
    const song = { bpm: 120, master: 1, assets: {} }
    const patch = {
      ...synthPresets[0].patch,
      wave: 'sine',
      cutoff: 6000,
      detune: 0,
    }
    const instrument = {
      kind: 1,
      voice: synthVoice,
      beats: 4,
      notes: [[0, 69, 4, 0.8]],
      level: 0.7,
      tone: 0.8,
    }
    const signal = (synth, notes = instrument.notes) => ({
      ...instrument,
      synth,
      notes,
    })
    const render = (sound) => renderPattern({ sound, bpm: song.bpm, signals: [] })
    function check(ok, label) {
      if (!ok) throw Error(label)
    }
    function rms(data, from, to) {
      const start = Math.round(from * rate),
        end = Math.round(to * rate)
      let sum = 0
      for (let i = start; i < end; i++) sum += data[i] ** 2
      return Math.sqrt(sum / (end - start))
    }
    let position = 0
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(1, rate * 2, rate)
      }
      get state() {
        return this.done ? 'closed' : 'running'
      }
      get currentTime() {
        return position
      }
    }
    const fail = () => {
      throw Error('Synten startade inte')
    }
    const start = performance.now()
    const ac = audio.unlock()
    const first = performance.now()
    const off = audio.press({ ...signal(patch), tone: 1 }, song, 69, fail)
    const firstMs = performance.now() - first
    off()
    ac.done = true
    const measurements = []
    for (const [synth, gate] of [
      [patch, 0.5],
      [{ ...patch, attack: 800 }, 0.08],
      [{ ...patch, release: 80, decay: 1300 }, 0.2],
      ...synthPresets.map(({ patch }) => [patch, 0.5]),
    ]) {
      position = 0
      const device = audio.unlock()
      const sound = signal(synth, [[0, 69, gate * 8, 0.8]])
      const stop = audio.press(sound, song, 69, fail, 0.8)
      position = gate
      stop()
      const live = (await device.startRendering()).getChannelData(0)
      device.done = true
      const data = render(sound)
      const end = Math.min(1.95, gate + synth.release / 1000)
      const db = (a, b) => 20 * Math.log10((2 * rms(live, a, b)) / rms(data, a, b))
      const level = db(0, gate),
        release = db(gate, end)
      if (end < 1.94) check(rms(live, end + 0.04, 2) < 0.00001, 'Kvarhängande ton')
      measurements.push({ wave: synth.wave, gate, level, release })
    }
    const original = signal(patch)
    // A real render quantum can round note-off differently from a mock
    // currentTime. Release during attack and measure the following tail.
    for (const sampleRate of [44100, 48000]) {
      const context = new OfflineAudioContext(1, sampleRate, sampleRate)
      const synth = {
        ...patch,
        attack: 100,
        decay: 280,
        sustain: 0.35,
        release: 260,
      }
      const voice = window.engine.patchVoice(context, synth, 69, context.destination)
      const suspend = context.suspend(0.042)
      const rendering = context.startRendering()
      await suspend
      const gate = context.currentTime
      voice.release(gate)
      for (const src of voice.sources) src.stop(gate + voice.tail)
      await context.resume()
      const pcm = (await rendering).getChannelData(0)
      const expected = render({
        ...signal(synth, [[0, 69, gate * 8]]),
        tone: 1,
        level: 1,
      })
      const release =
        20 *
        Math.log10(
          rms(pcm, (0.06 * sampleRate) / rate, (0.25 * sampleRate) / rate) / rms(expected, 0.06, 0.25),
        )
      measurements.push({ wave: 'sine', sampleRate, gate, level: 0, release })
    }
    const buf = await audio.source(original, song)
    const data = buf.getChannelData(0)
    check(data.length === rate * 2 && data.every(Number.isFinite), 'Klipplängd')
    const hz = 2 * data.slice(0, rate / 2).filter((v, i) => v > 0 && data[i - 1] <= 0).length
    check(Math.abs(hz - 440) <= 2, 'Tonhöjd')
    const variations = {
      wave: 'square',
      cutoff: 400,
      resonance: 2,
      detune: 13,
      attack: 260,
      decay: 70,
      sustain: 0.2,
      release: 100,
      rate: 10,
      vibrato: 24,
      fm: 1.5,
      ratio: 4,
    }
    const base = { ...patch, fm: 0.9, vibrato: 7 }
    const standard = await audio.source(signal(base), song)
    for (const [key, value] of Object.entries(variations)) {
      const changed = signal({ ...base, [key]: value })
      const different = await audio.source(changed, song)
      const pcm = different.getChannelData(0)
      const local = render(changed)
      check(
        pcm.every((v, i) => v === local[i]),
        'Arbetstråd och reservväg ' + key,
      )
      const baseline = standard.getChannelData(0)
      check(different !== standard && pcm.some((v, i) => Math.abs(v - baseline[i]) > 1e-5), 'Ändring ' + key)
      check((await audio.source(signal({ ...base }), song)) === standard, 'Ångra ' + key)
    }
    const track = {
      id: 'a',
      volume: 1,
      pan: 0,
      clips: [original, signal(base)].map((sound, i) => ({
        sound,
        start: 4 * i,
        len: 4,
        offset: 0,
      })),
    }
    const project = { ...song, tracks: [track] }
    const prepared = await audio.prepare(project)
    check(prepared[0].buf === buf && prepared[1].buf === standard, 'Tidslinjens gruppering')
    const output = new DataView(await (await audio.wav(project, false)).arrayBuffer())
    check(output.byteLength === 44 + rate * 16, 'WAV-längd')
    for (const [i, { buf }] of prepared.entries()) {
      const pcm = buf.getChannelData(0)
      let xx = 0,
        xy = 0,
        yy = 0
      for (let j = 200; j < rate; j++) {
        const x = pcm[j],
          y = output.getInt16(44 + 4 * (2 * i * rate + j), true)
        xx += x * x
        xy += x * y
        yy += y * y
      }
      check(xy / Math.sqrt(xx * yy) > 0.999, 'WAV-klang ' + i)
    }
    let calls = []
    const begin = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      calls.push({ buffer: this.buffer, args })
      begin.apply(this, args)
    }
    position = 0
    check((await audio.preview(original, song, fail)) && calls[0].buffer === buf, 'Förlyssning')
    audio.quiet()
    calls = []
    const classic = { ...instrument, voice: undefined }
    let current = classic
    const session = audio.editorTransport(song, () => current, 0, false, false, false, fail, {
      offset: 14,
      length: 4,
    })
    async function wait(count) {
      for (let i = 0; i < 200 && calls.length < count; i++)
        await new Promise((resolve) => setTimeout(resolve, 10))
      check(calls.length === count, 'Byte under lyssning ' + count)
    }
    await wait(1)
    position = 0.39
    current = original
    await wait(2)
    current = signal(base)
    await wait(3)
    session.stop()
    for (const [i, s] of [classic, original, current].entries()) {
      const pcm = calls[i].buffer.getChannelData(0)
      const full = render({ ...s, tone: undefined, level: undefined })
      check(
        pcm.length === rate / 2 && pcm.every((v, j) => v === full[(j + (14 * rate) / 8) % full.length]),
        'Klipp över skarv',
      )
      if (i)
        check(
          Math.abs(calls[i].args[1] - (calls[i].args[0] - calls[0].args[0])) < 0.0001,
          'Position vid klangbyte',
        )
    }
    calls = []
    const dense = { ...signal({ ...base, detune: 8, release: 2500 }), tone: 1 }
    const before = performance.now()
    const held = Array.from({ length: 32 }, (_, i) => audio.press(dense, song, 40 + i, fail))
    const chordMs = performance.now() - before
    for (const stop of held) stop()
    for (let i = 0; i < 32; i++) {
      position += 0.018
      audio.press(dense, song, 69, fail)()
    }
    check(calls.length === 128, 'Omtag')
    audio.quiet()
    return {
      measurements,
      firstMs,
      chordMs,
      hz,
      elapsedMs: performance.now() - start,
    }
  })
  const { measurements, ...stats } = result
  console.log({
    ...stats,
    cases: measurements.length,
    maxDb: Math.max(...measurements.flatMap((r) => [Math.abs(r.level), Math.abs(r.release)])),
  })
  assert.deepEqual(errors, [])
  for (const row of result.measurements) {
    assert(Math.abs(row.level) < 0.5 && Math.abs(row.release) < 0.5, JSON.stringify(row))
  }
} finally {
  await browser.close()
}
