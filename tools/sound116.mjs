import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'

// Use the original local audio modules for comparison, never a user's saved song.
const version = process.argv[2]
if (version) assert(['0114', '0115'].includes(version))
const src = (version ? '/checks/review-' + version : '') + '/src'
const entry = 'virtual:test-sound'
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  plugins: [
    {
      name: 'test-sound',
      resolveId(id) {
        if (id === entry) return id
      },
      load(id) {
        if (id === entry)
          return `
        import {editorTransport, unlock, source, encodeWav, wav} from '${src}/audio.ts'
        import {library} from '${src}/music.ts'
        window.engine={editorTransport, unlock, source, encodeWav, wav, library}
      `
      },
    },
  ],
  build: { write: false, rollupOptions: { input: entry } },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.route('**/*', (route) => {
    const file = decodeURIComponent(new URL(route.request().url()).pathname.slice(1))
    if (!file)
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>',
      })
    if (/^(pack\/[a-zA-Z0-9 ]+\.flac|sounds\/[a-f0-9]+\.ogg)$/.test(file))
      return route.fulfill({ path: 'public/' + file })
    const part = output.find((o) => o.fileName === file)
    return part
      ? route.fulfill({ contentType: 'text/javascript', body: part.code ?? part.source })
      : route.abort()
  })
  await page.goto('http://127.0.0.1:4252/')
  const results = await page.evaluate(async () => {
    const { editorTransport, unlock, source, encodeWav, wav, library } = window.engine
    const sampleRate = 44100
    const sample = new AudioBuffer({ length: sampleRate, numberOfChannels: 1, sampleRate })
    sample.getChannelData(0).fill(0.75, 2000, 10000)
    const sound = { kind: 6, file: 'test', seconds: 1 }
    const track = {
      id: 'a',
      volume: 0.1,
      pan: 0,
      clips: Array.from({ length: 8 }, () => ({ sound, start: 0, len: 2, offset: 0 })),
    }
    const song = { assets: { test: encodeWav(sample) }, bpm: 120, master: 1 }
    async function run(effect, values) {
      const effects = effect ? [effect] : []
      const automation = values && { [effect.type]: { points: values.map((y, i) => [i, y]) } }
      const blob = await wav({ ...song, tracks: [{ ...track, effects, automation }] })
      const pcm = new Int16Array(await blob.arrayBuffer(), 44)
      return [pcm.findIndex((n) => n !== 0), pcm[10000]]
    }
    const dist = { type: 'Distortion', bypass: false, amount: 0.01 }
    const comp = { type: 'Kompressor', bypass: false, amount: 0 }
    const effects = {
      dry: await run(),
      flat: await run(dist, [0, 0]),
      ramp: await run(dist, [0, 1]),
      low: await run(dist),
      full: await run({ ...dist, amount: 1 }),
      comp: await run(comp),
      compAuto: await run(comp, [1]),
      compOff: await run({ ...comp, amount: 1, bypass: true }),
      roomOff: await run({ type: 'Reverb', amount: 1, bypass: true }),
      roomZero: await run({ type: 'Reverb', amount: 0, bypass: false }),
      roomAuto: await run({ type: 'Reverb', amount: 0, bypass: false }, [1]),
    }
    const pad = library.find((s) => s.name === 'Glass Pad' && s.bpm === 70)
    async function seam(bpm) {
      const buf = await source(pad, { ...song, bpm })
      const channels = []
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const x = buf.getChannelData(ch)
        const jump = Math.abs(x.at(-1) - x[0])
        let edge = 0
        for (let i = x.length - 1024; i < x.length; i++) edge = Math.max(edge, Math.abs(x[i] - x[i - 1]))
        channels.push({ first: x[0], last: x.at(-1), jump, edge })
      }
      return { bpm, length: buf.length, channels }
    }
    const seams = await Promise.all([70, 95, 55, 121].map(seam))
    // Render the live editor graph on a deterministic clock with no sound output.
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(1, sampleRate / 2, sampleRate)
      }
      get state() {
        return 'running'
      }
    }
    const ac = unlock()
    const hat = { kind: 0, beats: 1, notes: [[0, 1, 1]], tone: 0.5 }
    const preview = editorTransport(
      song,
      () => hat,
      0,
      false,
      false,
      false,
      () => {
        throw Error('Förlyssning')
      },
    )
    for (let i = 0; i < 200 && !Number.isFinite(preview.time()); i++)
      await new Promise((r) => setTimeout(r, 10))
    if (!Number.isFinite(preview.time())) throw Error('Ingen ljudstart')
    const live = (await ac.startRendering()).getChannelData(0)
    preview.stop()
    const blob = await wav({
      ...song,
      tracks: [{ ...track, volume: 1, clips: [{ sound: hat, start: 0, offset: 0, len: 1 }] }],
    })
    const pcm = new Int16Array(await blob.arrayBuffer(), 44)
    let a = 0,
      b = 0
    for (let i = 250; i < 8000; i++) {
      a += (live[i + Math.round(0.045 * sampleRate)] / 0.5) ** 2
      // The centre panner sends half the mono signal power to each channel.
      b += 2 * (pcm[i * 2] / 32767 / 0.6) ** 2
    }
    return { effects, seams, differenceDb: 10 * Math.log10(a / b) }
  })
  await page.reload()
  const cut = await page.evaluate(async () => {
    const { editorTransport, unlock, source } = window.engine
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(1, 15000, 44100)
      }
      get state() {
        return 'running'
      }
    }
    const ac = unlock()
    const kick = { kind: 0, beats: 4, notes: [[0, 4, 1]] }
    const song = { bpm: 120, master: 1, tracks: [], assets: {} }
    const full = (await source(kick, song)).getChannelData(0)
    const session = editorTransport(
      song,
      () => kick,
      0,
      true,
      false,
      false,
      () => {
        throw Error('Trumklipp')
      },
      { offset: 0.5, length: 0.5 },
    )
    for (let i = 0; i < 200 && !Number.isFinite(session.time()); i++)
      await new Promise((r) => setTimeout(r, 10))
    if (!Number.isFinite(session.time())) throw Error('Ingen trumstart')
    const data = (await ac.startRendering()).getChannelData(0).subarray(Math.round(44100 * 0.045))
    session.stop()
    const peak = (x) => Math.max(...x.map(Math.abs))
    return {
      reference: peak(full.subarray(3000, 5000)),
      inside: 2 * peak(data.subarray(244, 2244)),
      after: peak(data.subarray(3000)),
    }
  })
  console.log(version ?? 'aktuell', JSON.stringify({ ...results, cut }))
  assert.deepEqual(errors, [])
  if (!version) {
    const { effects: f, seams, differenceDb } = results
    assert.deepEqual(f.flat, f.dry)
    for (const x of [f.comp, f.compOff, f.roomOff, f.roomZero]) assert.deepEqual(x, f.dry)
    assert.notDeepEqual(f.compAuto, f.dry)
    assert.notDeepEqual(f.roomAuto, f.dry)
    assert(f.low[1] > 0.98 * f.dry[1] && f.low[1] < f.dry[1])
    assert(f.full[1] < f.ramp[1] && f.ramp[1] < f.low[1] && f.ramp[1] > 0.7 * f.dry[1])
    assert(Math.abs(differenceDb) < 0.5)
    assert(cut.reference > 0.01 && Math.abs(cut.inside - cut.reference) < 0.002 && cut.after === 0)
    for (const { bpm, length, channels } of seams.slice(1)) {
      assert.equal(length, Math.round((44100 * 16 * 60) / bpm))
      for (const { jump, edge } of channels) assert(jump < 0.03 && edge < 0.04)
    }
  }
} finally {
  await browser.close()
}
