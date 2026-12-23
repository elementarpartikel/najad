import { chromium } from 'playwright-core'
import { build } from 'vite'
import assert from 'node:assert/strict'

// Render the real scheduling, preview and WAV paths without speakers,
// microphone, server or wall-clock timing. The old build ignores clip mix.
const old = process.argv.includes('--old')
const src = old ? '/checks/src-0202/src' : '/src'
const input = 'signal210'
const { output } = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  plugins: [
    {
      name: input,
      resolveId: (id) => (id === input ? id : null),
      load: (id) => (id === input ? `import * as audio from '${src}/audio.ts'; window.audio=audio` : null),
    },
  ],
  build: { write: false, outDir: 'checks/signal210-dist', rollupOptions: { input } },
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
  await page.goto('http://127.0.0.1:4241/')
  await page.context().setOffline(true)
  const results = await page.evaluate(async (old) => {
    const rate = 44100
    const source = new AudioBuffer({ numberOfChannels: 2, sampleRate: rate, length: rate * 3 })
    // The first half second is outside our test clip. It reveals a preview
    // which ignores the source offset or reads the wrong side of a trim.
    source.getChannelData(0).fill(0.25, rate / 2)
    source.getChannelData(1).fill(-0.125, rate / 2)
    const sound = { file: 'user-test', seconds: 3, kind: 5 }
    const assets = { 'user-test': audio.encodeWav(source) }
    const clip = { sound, start: 0, offset: 1, len: 4 }
    const song = (clips) => ({
      assets,
      master: 1,
      bpm: 120,
      tracks: [{ id: 'one', clips, volume: 1, pan: 0 }],
    })
    const db = 20 * Math.log10(0.5)
    const mix = { db, fadeIn: 0.5, fadeOut: 1 }
    const edited = { ...clip, mix }
    let checks = 0
    let error = 0
    const check = (v, target, label, tolerance = 0.0007) => {
      if (!(Math.abs(v - target) < tolerance)) throw Error(label + ' ' + v + ' ≠ ' + target)
      error = Math.max(error, Math.abs(v - target))
      checks++
    }
    const render = async (mode, clips, from = 0, region, hz = rate) => {
      const p = song(clips)
      if (mode === 'wav') {
        const wav = new DataView(await (await audio.wav(p, false)).arrayBuffer())
        return (t, ch = 0) => wav.getInt16(44 + Math.round(t * rate) * 4 + ch * 2, true) / 32767
      }
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(2, Math.ceil(hz * 2.2), hz)
        }
        get state() {
          return this.done ? 'closed' : 'running'
        }
      }
      const ac = audio.unlock()
      const done = () => {}
      if (mode === 'direct') await audio.preview(clips[0].sound, p, done, clips[0])
      else if (mode === 'preview') await audio.previewHarmony(clips[0], clips[1]?.sound, p, done)
      else await audio.play(p, from, false, undefined, region)
      const data = await ac.startRendering()
      ac.done = true
      audio.quiet()
      audio.halt()
      const origin = mode === 'timeline' ? 0.035 : mode === 'direct' && old ? 0 : 0.005
      return (t, ch = 0) => data.getChannelData(ch)[Math.round(hz * origin) + Math.round(t * hz)]
    }
    for (const mode of ['timeline', 'wav', 'preview', 'direct']) {
      const reference = await render(mode, [clip])
      const r = await render(mode, [edited])
      const amplitude = reference(1)
      if (!(amplitude > 0.1 && amplitude < 0.3)) throw Error('Saknar referens ' + mode)
      if (mode === 'direct' && old) {
        check(r(0.25), 0, mode)
        continue
      }
      for (const [t, curve] of [
        [0.1, 0.2],
        [0.25, 0.5],
        [0.8, 1],
        [1.5, 0.5],
        [1.9, 0.1],
      ]) {
        check(r(t) / amplitude, old ? 1 : curve * 0.5, mode + ' L ' + t)
        check(r(t, 1) / amplitude, old ? -0.5 : -curve * 0.25, mode + ' R ' + t)
      }
      if (mode !== 'wav') {
        check(r(0), 0, mode + ' start')
        check(r(2.01), 0, mode + ' slut')
      }
      if (old) continue
      const overlap = await render(mode, [{ ...clip, mix: { db: 0, fadeIn: 1, fadeOut: 3 } }])
      for (const [t, target] of [
        [0.25, 0.25],
        [0.5, 0.5],
        [0.8, 0.4],
      ])
        check(overlap(t) / amplitude, target, mode + ' topp')
      const crop = await render(mode, [{ ...edited, len: 3, mix: { ...mix, left: 0.25, right: 0.25 } }])
      for (const t of [0.1, 0.7, 1.4]) check(crop(t), r(t + 0.25), mode + ' snitt')
      if (mode === 'preview' || mode === 'direct') continue
      const cross = await render(mode, [
        { ...clip, len: 3, mix: { db: 0, fadeIn: 0, fadeOut: 0.5 } },
        { ...clip, start: 2, len: 2, mix: { db: 0, fadeIn: 0.5, fadeOut: 0 } },
      ])
      for (let i = 0; i <= 100; i++) check(cross(0.9 + 0.007 * i), amplitude, mode + ' övertoning')
      const short = await render(mode, [
        { ...clip, len: 2.002, mix: { db: 0, fadeIn: 0, fadeOut: 0.001 } },
        { ...clip, start: 2, len: 2, mix: { db: 0, fadeIn: 0.001, fadeOut: 0 } },
      ])
      check(short(1.0005), amplitude, mode + ' skarv 1 ms')
    }
    if (!old) {
      for (const hz of [44100, 48000]) {
        const timeline = await render('timeline', [edited], 0, undefined, hz)
        const partial = await render('timeline', [edited], 0.5, undefined, hz)
        const loop = await render('timeline', [edited], 0.5, { start: 0.5, end: 0.75 }, hz)
        for (const t of [0.02, 0.05, 0.1]) {
          check(loop(t), timeline(t + 0.25), 'varv 1')
          check(loop(t + 0.125), timeline(t + 0.25), 'varv 2')
          check(partial(t), timeline(t + 0.25), 'mitt i intoning')
          check(partial(1 + t), timeline(1.25 + t), 'mitt i uttoning')
        }
      }
      // The extra part starts at its own origin and must have no clip fade.
      const pair = await render('preview', [edited, clip])
      const solo = await render('preview', [edited])
      const other = await render('preview', [clip])
      check(pair(1.8) - solo(1.8), other(1.8), 'ackompanjemang')
    }
    const data = await audio.prepare(song([clip, edited, { ...clip, mix: { ...mix, db: 12 } }]))
    if (new Set(data.map((d) => d.buf)).size !== 1) throw Error('Mer än en källa avkodades')
    return { old, checks, error, bufferBytes: data[0].buf.length * data[0].buf.numberOfChannels * 4 }
  }, old)
  assert.deepEqual(errors, [])
  console.log('Klippnivå, kanaler, toningar och ljudkälla', results)
} finally {
  await browser.close()
}
