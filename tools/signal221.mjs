import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'

// --old runs the regressions against 0.22.0 (expect failures).
// --compare checks an old mix and takes dry reference stems from 0.21.1.
const old = process.argv.includes('--old')
const compare = process.argv.includes('--compare')
const input = 'signal221'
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
      import * as engine from '/${old ? 'checks/src-0220/' : ''}src/audio.ts'
      window.engine = engine
      ${compare ? "import * as legacy from '/checks/src-0211/src/audio.ts'; window.legacy=legacy" : ''}
    `
          : null,
    },
  ],
  build: {
    write: false,
    outDir: 'checks/signal221-dist',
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
  await page.goto('http://127.0.0.1:4271/')
  await page.context().setOffline(true)
  const result = await page.evaluate(async (old) => {
    const reference = window.legacy ?? engine
    const rate = 44100
    const frames = (seconds) => Math.round(seconds * rate)
    const failures = []
    let checks = 0
    function check(ok, label) {
      checks++
      if (!ok) failures.push(label)
    }
    const sample = new AudioBuffer({
      numberOfChannels: 1,
      sampleRate: rate,
      length: rate,
    })
    const data = sample.getChannelData(0)
    for (let i = frames(0.01); i < frames(0.12); i++) data[i] = 0.9 * Math.sin((2 * Math.PI * 350 * i) / rate)
    const assets = { 'user-test221': engine.encodeWav(sample) }
    const clip = {
      sound: { file: 'user-test221', seconds: 1, kind: 5 },
      start: 0,
      offset: 0,
      len: 0.25,
    }
    const song = (...tracks) => ({ bpm: 90, master: 1, assets, tracks })
    const echo = { room: 0, echo: 1 }
    const one = { id: 'a', pan: -1, volume: 1, clips: [clip], sends: echo }
    const two = { ...one, id: 'b', volume: 0.8 }
    const pair = { ...song(one, two), returns: echo }
    const peak = (values, start = 0, end = Infinity) => {
      let max = 0
      for (let i = frames(start); i < Math.min(frames(end), values.length); i++)
        max = Math.max(max, Math.abs(values[i]))
      return max
    }
    async function wav(p, audio = engine, tail = true) {
      const pcm = new Int16Array(await (await audio.wav(p, tail)).arrayBuffer(), 44)
      return [0, 1].map((ch) => {
        const out = new Float32Array(pcm.length / 2)
        for (let i = 0; i < out.length; i++) out[i] = pcm[2 * i + ch] / 32767
        return out
      })
    }
    async function timeline(p, audio = engine, change, duration = 6) {
      const Clock = window.OfflineAudioContext
      window.AudioContext = class extends Clock {
        constructor() {
          super(2, frames(duration), rate)
        }
        get state() {
          return this.done ? 'closed' : 'running'
        }
      }
      const ac = audio.unlock()
      window.OfflineAudioContext = class extends Clock {}
      try {
        await audio.play(p, 0, false)
        const pause = change && ac.suspend(change.at ?? 0.18)
        const rendered = ac.startRendering()
        if (pause) {
          await pause
          audio.mixChange(change.song)
          change.inspect?.(audio)
          if (change.stop) {
            // Model the main transport's end check after the live update.
            const last = Math.max(...change.song.tracks.flatMap((t) => t.clips.map((c) => c.start + c.len)))
            const stop =
              audio.playbackEnd?.(change.song) ??
              last + (audio.extraSeconds(change.song, true) * change.song.bpm) / 60
            if (stop < ((duration - 0.1) * change.song.bpm) / 60) {
              const tick = ac.suspend(0.035 + (stop * 60) / change.song.bpm + 0.03)
              await ac.resume()
              await tick
              if (audio.position() >= stop) audio.halt()
            }
          }
          await ac.resume()
        }
        const output = await rendered
        return [0, 1].map((ch) => output.getChannelData(ch).subarray(frames(0.035)))
      } finally {
        ac.done = true
        audio.halt()
        window.OfflineAudioContext = Clock
      }
    }
    // A silent marker extends the arrangement, independently of any estimate
    // of the extra time needed to render its echoes. No change to audible tracks.
    const marked = (p, start) => ({
      ...p,
      tracks: [...p.tracks, { ...one, id: 'marker', mute: true, clips: [{ ...clip, start }] }],
    })
    const [long] = await wav(marked(pair, 9), engine, false)
    const [short] = await wav(pair)
    const [live] = await timeline(pair)
    const tenth = peak(live, 5, 5.25)
    const length = short.length / rate
    check(
      tenth > 0.00003 && peak(live) < 1 && peak(long, 5, 5.25) > 0,
      'Tionde ekot ska finnas utan klippning i referensen',
    )
    check(peak(short, 5, 5.25) === peak(long, 5, 5.25), 'WAV saknar tionde ekot')
    check(1 / 6 + engine.extraSeconds(pair, true) > 5.12, 'Uppspelningen stannar före tionde ekot')
    const tailFrames = {}
    for (const [label, p] of [
      ['50', { ...pair, bpm: 50 }],
      ['90', pair],
      ['200', { ...pair, bpm: 200 }],
      ['half', { ...pair, master: 0.5 }],
      ['room', song({ ...one, sends: { room: 1, echo: 0 } })],
      [
        'insert',
        {
          ...pair,
          tracks: pair.tracks.map((t) => ({
            ...t,
            effects: [{ type: 'Delay', amount: 1, a: 0.5, b: 0 }],
          })),
        },
      ],
    ]) {
      // Measure the last above-threshold sample in the untrimmed live
      // graph. The export should preserve it and the 40 ms trim margin.
      const [raw] = await timeline(p, engine, undefined, 11)
      const expected = raw.findLastIndex((v) => Math.abs(v) > 0.00003) + 1 + frames(0.04)
      const [encoded] = await wav(p)
      tailFrames[label] = [encoded.length, expected]
      check(Math.abs(encoded.length - expected) <= 2, label + ' WAV saknar rätt slut')
    }
    const capped = {
      ...pair,
      bpm: 50,
      tracks: [{ ...one, effects: [{ type: 'Delay', amount: 1, a: 1, b: 1 }] }],
    }
    const [max] = await wav(capped)
    check(max.length === frames(10.3) && max.at(-1) === 0 && peak(max, 9) > 0.001, 'Tio sekunders tak')
    check((await wav(capped, engine, false))[0].length === frames(0.3), 'Samma låt helt utan svans')
    if (!old) {
      const next = { ...capped, master: 0.6 }
      await timeline(
        capped,
        engine,
        {
          song: next,
          at: 9.33,
          inspect: (audio) => {
            const finish = (audio.playbackEnd(next) * 60) / next.bpm
            check(finish <= 10.3001, 'Volymändring under svansen gav ' + finish + ' s trots taket')
          },
        },
        11,
      )
    }
    const dry = { ...two, pan: 1, sends: undefined }
    for (const [label, next] of [
      ['Tyst', song({ ...one, mute: true }, dry)],
      ['Solo', song(one, { ...dry, solo: true })],
      ['Sändning', song({ ...one, sends: undefined }, dry)],
      ['Volym', song({ ...one, volume: 0 }, dry)],
    ]) {
      const start = song(one, dry)
      const [free] = await timeline(start, engine, { song: next })
      const [stopped] = await timeline(start, engine, {
        song: next,
        stop: true,
      })
      check(peak(free, 0.5, 0.65) > 0.26, label + ' kontroll utan stopp')
      check(peak(stopped, 0.5, 0.65) > 0.26, label + ' kapade utskickat ljud')
    }
    // Independent bus reference. Use the original mixer only for dry
    // stems. Build the expected room from its seeded impulse and insert
    // delayed copies manually, without a Web Audio feedback loop.
    const left = {
      ...one,
      pan: -0.55,
      volume: 0.43,
      effects: [{ type: 'EQ', a: 0.44, b: 0.54, amount: 0.73 }],
      sends: { room: 0.34, echo: 0.51 },
    }
    const right = {
      ...two,
      pan: 0.78,
      volume: 0.64,
      effects: [{ type: 'Delay', amount: 0.75, a: 0.5, b: 0 }],
      sends: { room: 0.6, echo: 0.67 },
    }
    const returns = { room: 0.76, echo: 0.6 }
    const mix = (...tracks) => ({ ...song(...tracks), returns })
    const without = (t) => ({ ...t, sends: undefined })
    const stereo = [0, 1]
    function same(actual, expected, label, limit = 0, seconds = Infinity) {
      if (!Number.isFinite(seconds)) check(actual[0].length === expected[0].length, label + ' längd')
      for (const ch of stereo) {
        let diff = 0
        const n = Math.min(actual[ch].length, expected[ch].length, frames(seconds))
        check(n >= Math.min(frames(seconds), expected[ch].length), label + ' saknar slut')
        for (let i = 0; i < n; i++) diff = Math.max(diff, Math.abs(actual[ch][i] - expected[ch][i]))
        check(diff <= limit, label + ' kanal ' + ch + ' avvikelse ' + diff)
      }
    }
    const oldMix = {
      ...song(without(left), without(right)),
      mastering: { profile: 2, amount: 0.6, normalize: false },
    }
    const dryLeft = await timeline(song(without(left)), reference)
    const dryRight = await timeline(song(without(right)), reference)
    const n = dryLeft[0].length
    check(peak(dryLeft[0]) > 0.1 && peak(dryRight[1], 0.5, 0.65) > 0.1, 'Torra referenser och privat Delay')
    async function expected(a, b) {
      const ac = new OfflineAudioContext(2, n, rate)
      const src = ac.createBufferSource(),
        convolver = ac.createConvolver()
      const input = ac.createBuffer(2, n, rate)
      const ir = ac.createBuffer(2, frames(1.65), rate)
      let seed = 812
      for (const ch of stereo) {
        const samples = input.getChannelData(ch)
        const response = ir.getChannelData(ch)
        for (let i = 0; i < n; i++) samples[i] = a[ch][i] * left.sends.room + b[ch][i] * right.sends.room
        for (let i = 0; i < response.length; i++) {
          seed = (1664525 * seed + 1013904223) % 2 ** 32
          response[i] = (seed / 2 ** 31 - 1) * (1 - i / response.length) ** 3
        }
      }
      src.buffer = input
      convolver.buffer = ir
      src.connect(convolver).connect(ac.destination)
      src.start()
      const room = await ac.startRendering()
      return stereo.map((ch) => {
        const out = room.getChannelData(ch)
        for (let i = 0; i < n; i++) {
          out[i] = out[i] * returns.room + a[ch][i] + b[ch][i]
          for (
            let offset = rate / 2, level = returns.echo;
            offset <= i;
            offset += rate / 2 + 128, level *= 0.32
          ) {
            out[i] += level * (a[ch][i - offset] * left.sends.echo + b[ch][i - offset] * right.sends.echo)
          }
        }
        return out
      })
    }
    const scaled = (samples, gain) => samples.map((values) => values.map((v) => v * gain))
    const both = await expected(dryLeft, dryRight)
    const rightOnly = await expected(scaled(dryLeft, 0), dryRight)
    const lower = await expected(scaled(dryLeft, 0.5), dryRight)
    // At 145 ms the first pulse is already in both shared effects.
    // Removing the other track must leave all of the survivor's future
    // clips and echoes intact, but stop the removed track's future clip.
    const twice = (t) => ({ ...t, clips: [clip, { ...clip, start: 1 }] })
    const initial = mix(twice(left), twice(right))
    const firstOnly = await timeline(mix(left, twice(right)))
    for (const [label, next] of [
      // 0.22.0 stopped the transport on deletion instead of updating it.
      ...(old ? [] : [['borttaget', mix(twice(right))]]),
      ['tyst', mix({ ...twice(left), mute: true }, twice(right))],
      ['solo', mix(twice(left), { ...twice(right), solo: true })],
    ])
      same(await timeline(initial, engine, { song: next }), firstOnly, 'Under spel ' + label, 0.000003)
    for (const render of [timeline, wav]) {
      if (window.legacy) same(await render(oldMix), await render(oldMix, reference), render.name + ' 0.21.1')
      for (const [label, p, ref] of [
        ['båda', mix(left, right), both],
        ['tyst', mix({ ...left, mute: true }, right), rightOnly],
        ['solo', mix(left, { ...right, solo: true }), rightOnly],
        ['nivå', mix({ ...left, volume: left.volume / 2 }, right), lower],
        ['borttaget', mix(right), rightOnly],
      ])
        same(await render(p), ref, render.name + ' ' + label, render === wav ? 0.000018 : 0.000003, 3.8)
    }
    return {
      checks,
      failures,
      tenth,
      length,
      tailFrames,
      compare: !!window.legacy,
    }
  }, old)
  console.log(old ? '0.22.0' : 'Arbetskopia', result)
  assert.deepEqual(errors, [])
  assert.deepEqual(
    result.failures,
    old
      ? [
          'WAV saknar tionde ekot',
          'Uppspelningen stannar före tionde ekot',
          '50 WAV saknar rätt slut',
          '90 WAV saknar rätt slut',
          '200 WAV saknar rätt slut',
          'insert WAV saknar rätt slut',
          'Tyst kapade utskickat ljud',
          'Solo kapade utskickat ljud',
          'Sändning kapade utskickat ljud',
        ]
      : [],
  )
} finally {
  await browser.close()
}
