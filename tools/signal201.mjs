import { chromium } from 'playwright-core'
import { build } from 'vite'
import assert from 'node:assert/strict'

// Both 0.20.0's archived sources and the current sources run through a real
// Web Audio graph with no audio device or wall clock involved.
const input = 'signal201'
const baseline = process.argv.includes('--baseline')
const src = baseline ? '/checks/src-0200/src' : '/src'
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
          ? `
  import * as audio from '${src}/audio.ts'
  import {renderQueued} from '${src}/patternQueue.ts'
  import {renderPattern} from '${src}/pattern.ts'
  import {synthPresets, synthVoice} from '${src}/synth.ts'
  Object.assign(window,{audio,renderQueued,renderPattern,synthPresets,synthVoice})
  `
          : null,
    },
  ],
  build: { write: false, outDir: 'checks/signal201-dist', rollupOptions: { input } },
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
        body: '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>',
      })
    const part = output.find((o) => o.fileName === file)
    return part
      ? route.fulfill({ contentType: 'text/javascript', body: part.code ?? part.source })
      : route.abort()
  })
  await page.goto('http://127.0.0.1:4211/')
  // Observe actual postMessage order. Reject a running and a waiting job
  // separately, then simulate a worker that cannot accept the next job.
  const queue = await page.evaluate(async () => {
    const posted = []
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (job, ...rest) {
      posted.push(job.sound.notes[0][1])
      if (posted.at(-1) === 64) throw Error('Avsiktligt fel i provet')
      return post.call(this, job, ...rest)
    }
    const running = new AbortController()
    const waiting = new AbortController()
    async function check(key, signal) {
      const job = { sound: { kind: 3, notes: [[0, key, 1]], beats: 1 }, bpm: 120, signals: [] }
      const data = await renderQueued(job, signal)
      const ref = renderPattern(job)
      if (!data.some(Boolean) || data.length !== ref.length || data.some((v, i) => v !== ref[i]))
        throw Error('Fel mönster')
      return key
    }
    const first = check(60, running.signal)
    const immediate = posted.length
    const pending = Promise.allSettled([first, check(61), check(62, waiting.signal), check(63)])
    await Promise.resolve()
    const during = posted.slice()
    running.abort()
    waiting.abort()
    const completed = (await pending).map((r) => (r.status === 'fulfilled' ? r.value : r.reason.name))
    completed.push(await check(64), await check(65))
    Worker.prototype.postMessage = post
    return { immediate, during, posted, completed }
  })
  assert.deepEqual(queue, {
    immediate: baseline ? 0 : 1,
    during: [60],
    posted: [60, 61, 63, 64, 65],
    completed: ['AbortError', 61, 'AbortError', 63, 64, 65],
  })
  console.log('Arbetstråd, avbrott, reservväg och omstart OK', queue)
  // A test tone which is already nonzero on frame zero exposes a click
  // hidden by the synth's own attack. Inspect the first 3 ms, before effects.
  const edges = await page.evaluate(async () => {
    const source = new AudioBuffer({ numberOfChannels: 1, sampleRate: 44100, length: 22050 })
    source.getChannelData(0).fill(0.25)
    const assets = { 'user-edge': audio.encodeWav(source) }
    const sound = { file: 'user-edge', seconds: 0.5 }
    const clip = { sound, start: 0, offset: 0, len: 1 }
    const song = { assets, master: 1, bpm: 120, tracks: [{ id: 'one', clips: [clip], volume: 1, pan: -1 }] }
    const results = []
    for (const rate of [44100, 48000])
      for (const preview of [false, true]) {
        window.AudioContext = class extends OfflineAudioContext {
          constructor() {
            super(2, 8192, rate)
          }
          get state() {
            return this.done ? 'closed' : 'running'
          }
        }
        const ac = audio.unlock()
        if (preview) await audio.previewHarmony(clip, undefined, song, () => {})
        else await audio.play(song, 0, false)
        const data = (await ac.startRendering()).getChannelData(0)
        const start = Math.round((preview ? 0.005 : 0.035) * rate)
        const peak = data[start + 200]
        let jump = 0
        for (let i = start - 1; i < start + 180; i++) jump = Math.max(jump, Math.abs(data[i] - data[i - 1]))
        results.push({ rate, preview, peak, first: data[start], jump })
        ac.done = true
        audio.quiet()
        audio.halt()
      }
    return results
  })
  console.log('Klippstart före effekter', edges)
  for (const row of edges) {
    assert(row.peak > 0.1)
    if (!baseline) assert(row.first === 0 && row.jump < 0.002, JSON.stringify(row))
  }
  const stats = await page.evaluate(async () => {
    function compare(x, y, from, to, offset = 0, ratio = 1) {
      let xx = 0,
        yy = 0,
        xy = 0
      for (let j = from; j < to; j++) {
        const a = x[j + offset]
        const b = y[j] * ratio
        xx += a * a
        yy += b * b
        xy += a * b
      }
      return { db: 10 * Math.log10(xx / yy), corr: xy / Math.sqrt(xx * yy) }
    }
    const fail = () => {
      throw Error('Kunde inte spela')
    }
    let rate = 44100,
      seconds = 2.1
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(2, Math.round(seconds * rate), rate)
      }
      get state() {
        return this.done ? 'closed' : 'running'
      }
    }
    // Note-on and note-off at known render quanta. Keep the 128-frame quantum
    // alignment, even when comparing a 48 kHz device with the 44.1 kHz mix.
    async function perform(sound, song, events) {
      const ac = audio.unlock()
      const queue = new Map()
      function at(block, callback) {
        if (!queue.has(block)) queue.set(block, [])
        queue.get(block).push(callback)
      }
      for (const [block, key, len, v] of events) {
        let off
        at(block, () => {
          off = audio.press(sound, song, key, fail, v)
        })
        at(block + len, () => off())
      }
      const waits = [...queue.keys()]
        .sort((a, b) => a - b)
        .map((block) => ({
          block,
          ready: ac.suspend(((block - 0.5) * 128) / rate),
        }))
      const render = ac.startRendering()
      for (const { block, ready } of waits) {
        await ready
        if (Math.round(ac.currentTime * rate) !== block * 128) throw Error('Fel mätposition')
        queue.get(block).forEach((f) => f())
        await ac.resume()
      }
      const data = (await render).getChannelData(0)
      ac.done = true
      audio.quiet()
      return data
    }
    const sine = {
      ...synthPresets[0].patch,
      wave: 'sine',
      detune: 0,
      cutoff: 16000,
      resonance: 1,
      attack: 30,
      release: 220,
    }
    const chord = [
      [7, 60, 130, 0.4],
      [7, 64, 130, 0.65],
      [7, 67, 130, 0.8],
    ]
    const repeated = Array.from({ length: 16 }, (_, i) => [7 + i * 14, 69, 11, (80 + i * 3) / 127])
    const rows = []
    for (rate of [44100, 48000]) {
      for (const [name, synth, events, tone] of [
        ['A4', sine, [[7, 69, 168, 0.8]], 1],
        ['ackord', { ...synthPresets[4].patch, release: 440 }, chord, 0.67],
        ['omtag', { ...synthPresets[0].patch, vibrato: 12, release: 270 }, repeated, 0.48],
        ['hållnivå', { ...sine, attack: 3, decay: 10, sustain: 1 }, chord, 0.35],
        ['anslag', { ...sine, attack: 1500, release: 900 }, chord, 0.72],
        ['resonans', { ...sine, resonance: 6, cutoff: 80 }, [[7, 40, 130, 0.75]], 0.91],
        ['G9', { ...sine, cutoff: 8000 }, [[7, 127, 168, 0.8]], 1],
      ]) {
        const notes = events.map(([x, key, l, v]) => [(x * 128 * 8) / rate, key, (l * 128 * 8) / rate, v])
        const sound = { kind: 3, voice: synthVoice, synth, notes, beats: 4, level: 0.61, tone }
        const song = {
          bpm: 120,
          master: 0.72,
          assets: {},
          tracks: [
            {
              id: 'a',
              volume: 0.8,
              pan: 0,
              clips: [{ sound, start: 0, len: 4, offset: 0 }],
            },
          ],
        }
        const live = await perform(sound, song, events)
        const preview = audio.unlock()
        if (!(await audio.preview(sound, song, () => {}))) fail()
        const heard = (await preview.startRendering()).getChannelData(0)
        preview.done = true
        audio.quiet()
        const end = (events.at(-1)[0] + events.at(-1)[2]) * 128
        const tail = Math.round(end + (rate * synth.release) / 1000)
        const row = {
          rate,
          name,
          held: compare(live, heard, 0, end),
          release: compare(live, heard, end, tail),
        }
        if (name === 'A4') {
          const hz = (arr) => {
            const crossings = []
            for (let i = 1; i < end; i++) if (arr[i] > 0 && arr[i - 1] <= 0) crossings.push(i)
            return (rate * (crossings.length - 1)) / (crossings.at(-1) - crossings[0])
          }
          row.hz = [hz(live), hz(heard)]
        }
        if (rate === 44100) {
          const expected = renderPattern({ sound, bpm: 120, signals: [] })
          row.pattern = compare(heard, expected, 0, rate * 2, 0, 0.5 * song.master)
          const line = audio.unlock()
          if (!(await audio.play(song, 0, false))) fail()
          const onTrack = (await line.startRendering()).getChannelData(0)
          line.done = true
          audio.halt()
          const wav = new DataView(await (await audio.wav(song, false)).arrayBuffer())
          const mix = Float32Array.from(
            { length: 2 * rate },
            (_, i) => wav.getInt16(44 + 4 * i, true) / 32767,
          )
          const scale = 0.6 * song.master * 0.8 * Math.SQRT1_2
          row.wav = compare(mix, expected, 0, 2 * rate, 0, scale)
          row.track = compare(onTrack, mix, 0, 2 * rate, Math.ceil(rate * 0.035))
          const bounded = audio.unlock()
          if (!(await audio.preview(sound, song, () => {}, { offset: 0, len: 4 }))) fail()
          const heardClip = (await bounded.startRendering()).getChannelData(0)
          bounded.done = true
          audio.quiet()
          row.clip = compare(heardClip, heard, 0, rate * 2, Math.round(rate * 0.005))
          const editor = audio.unlock()
          const transport = audio.editorTransport(song, () => sound, 0, false, false, false, fail)
          for (let i = 0; i < 300 && !Number.isFinite(transport.time()); i++)
            await new Promise((resolve) => setTimeout(resolve, 5))
          if (!Number.isFinite(transport.time())) fail()
          const piano = (await editor.startRendering()).getChannelData(0)
          transport.stop()
          editor.done = true
          row.piano = compare(piano, heard, 0, rate * 2, Math.round(rate * 0.045))
        }
        rows.push(row)
      }
    }
    // The release belongs to the note, not to the track effects. Verify
    // both a trimmed clip and the same pattern with room for its full tail.
    rate = 44100
    seconds = 4.2
    const events = [[7, 69, 160, 1]]
    const sound = {
      kind: 3,
      voice: synthVoice,
      synth: { ...sine, sustain: 1, release: 2500 },
      beats: 8,
      notes: [[(7 * 128 * 8) / rate, 69, (160 * 128 * 8) / rate]],
    }
    const base = { bpm: 120, master: 1, assets: {} }
    const live = await perform(sound, base, events)
    function checkTail(data, offset, trimmed) {
      function peak(start, end) {
        let max = 0
        for (let i = offset + Math.round(rate * start); i < offset + Math.round(rate * end); i++)
          max = Math.max(max, Math.abs(data[i]))
        return max
      }
      if (!(peak(0.94, 0.99) > 0.01 && peak(3.02, 3.8) === 0)) throw Error('Fel nivå eller för långt utsläpp')
      if (trimmed ? peak(1, 3) !== 0 : !(peak(2.7, 2.85) > 0.001))
        throw Error('Felaktigt utsläpp vid klippgränsen')
    }
    checkTail(live, 0, false)
    for (const len of [2, 8]) {
      const silence = { ...sound, notes: [] }
      const song = {
        ...base,
        tracks: [
          {
            id: 'one',
            volume: 1,
            pan: 0,
            clips: [
              { sound, start: 0, offset: 0, len },
              { sound: silence, start: 0, offset: 0, len: 8 },
            ],
          },
        ],
      }
      const line = audio.unlock()
      if (!(await audio.play(song, 0, false))) fail()
      const track = (await line.startRendering()).getChannelData(0)
      line.done = true
      audio.halt()
      const wav = new DataView(await (await audio.wav(song, false)).arrayBuffer())
      const pcm = Float32Array.from({ length: 4 * rate }, (_, i) => wav.getInt16(44 + 4 * i, true) / 32767)
      checkTail(track, Math.round(rate * 0.035), len === 2)
      checkTail(pcm, 0, len === 2)
    }
    return rows
  })
  function agrees(value, label, db = 0.01, corr = 0.9999) {
    assert(Math.abs(value.db) < db && value.corr > corr, label + ' ' + JSON.stringify(value))
  }
  for (const s of stats) {
    const label = s.rate + ' ' + s.name + ' '
    if (s.hz) for (const hz of s.hz) assert(Math.abs(hz - 440) < 0.1, label + 'tonhöjd')
    for (const phase of ['held', 'release']) {
      // On a 48 kHz device the preview resamples a 44.1 kHz buffer.
      // Report MIDI 127 separately to expose the resampler's attenuation.
      if (s.rate === 48000) {
        if (s.name === 'G9') agrees(s[phase], label + phase, 3.2, 0.92)
        else agrees(s[phase], label + phase, 0.1, 0.995)
      } else agrees(s[phase], label + phase)
    }
    if (s.rate === 44100) {
      for (const path of ['pattern', 'piano', 'wav']) agrees(s[path], label + path)
      for (const path of ['track', 'clip']) {
        if (!baseline) agrees(s[path], label + path)
        else if (s.name === 'G9') {
          assert(Math.abs(s[path].db + 4.06) < 0.01 && s[path].corr < 0.63, label + path)
        }
      }
    }
  }
  const ordinary = stats.filter((s) => s.name !== 'G9')
  const maxDb = (rows) => Math.max(...rows.flatMap((s) => [Math.abs(s.held.db), Math.abs(s.release.db)]))
  console.log('Ton, ackord, 16 omtag, nivå och klang OK', {
    hz: stats.filter((s) => s.hz).map((s) => s.hz),
    maxDb44100: maxDb(ordinary.filter((s) => s.rate === 44100)),
    maxDb48000: maxDb(ordinary.filter((s) => s.rate === 48000)),
    midi127: stats
      .filter((s) => s.name === 'G9')
      .map((s) => ({ rate: s.rate, liveDb: s.held.db, trackDb: s.track?.db, clipDb: s.clip?.db })),
  })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
