import { chromium } from 'playwright-core'
import { build } from 'vite'
import assert from 'node:assert/strict'

// Render the real scheduling, preview and WAV paths without speakers,
// microphone, server or wall-clock timing. Use the same synthetic signals on each version.
const old = process.argv.includes('--old')
const src = old ? '/checks/src-0210/src' : '/src'
const input = 'skarv211'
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
          ? `import * as audio from '${src}/audio.ts';import * as music from '${src}/music.ts';import * as comp from '${src}/comp.ts';import * as form from '${src}/arrange.ts';Object.assign(window,{audio,music,comp,form})`
          : null,
    },
  ],
  build: { write: false, outDir: 'checks/skarv211-dist', rollupOptions: { input } },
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
  await page.goto('http://127.0.0.1:4251/')
  await page.context().setOffline(true)
  const results = await page.evaluate(async (old) => {
    const rate = 44100
    const source = new AudioBuffer({ numberOfChannels: 2, sampleRate: rate, length: rate * 4 })
    source.getChannelData(0).fill(0.25, rate / 2)
    source.getChannelData(1).fill(-0.125, rate / 2)
    const p = { ...music.fresh(), master: 1, bpm: 80, sections: [form.newSection(1, 1)] }
    for (const file of ['user-a', 'user-b']) {
      p.assets[file] = audio.encodeWav(source)
      const sound = { file, seconds: 4, name: file, kind: 5, category: 'Eget ljud' }
      p.tracks.push(music.track(5, [music.clip(sound, 0, p.bpm)]))
    }
    const original = JSON.stringify(p)
    const [a, b] = comp.takeOptions(p)
    const pattern = (parts, overlap) => ({ ...p, tracks: [comp.assembleTakes(parts, p.bpm, overlap).result] })
    const bar = pattern(
      [
        { source: a, from: 1, to: 2.5 },
        { source: b, from: 1, to: 2.6 },
      ],
      0.1,
    )
    const part = p.sections[0],
      copy = { ...part, id: music.uid() }
    const copied = music.tempo(form.arrange(bar, [part, copy], true, { source: part.id, id: copy.id }), 60)
    const tiny = pattern(
      [
        { source: a, from: 1, to: 2 },
        { source: b, from: 1, to: 1.001 },
        { source: a, from: 1, to: 2 },
      ],
      0.25,
    )
    const render = async (mode, p, hz = rate) => {
      if (mode === 'wav') {
        const data = new DataView(await (await audio.wav(p, false)).arrayBuffer())
        return (t, ch = 0) => data.getInt16(44 + Math.round(t * rate) * 4 + ch * 2, true) / 32767
      }
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(2, 8 * hz, hz)
        }
        get state() {
          return this.done ? 'closed' : 'running'
        }
      }
      const ac = audio.unlock()
      if (mode === 'preview') await audio.previewHarmony(p.tracks[0].clips[1], undefined, p, () => {})
      else await audio.play(p, 0, false)
      const data = await ac.startRendering()
      ac.done = true
      audio.quiet()
      audio.halt()
      const origin = Math.round((mode === 'preview' ? 0.005 : 0.035) * hz)
      return (t, ch = 0) => data.getChannelData(ch)[origin + Math.round(t * hz)]
    }
    let checks = 0,
      error = 0
    const check = (v, target, label, tolerance = 0.0007) => {
      if (!(Math.abs(v - target) < tolerance)) throw Error(label + ' ' + v + ' ≠ ' + target)
      checks++
      error = Math.max(error, Math.abs(v - target))
    }
    for (const [mode, hz] of [
      ['wav', 44100],
      ['timeline', 44100],
      ['timeline', 48000],
    ]) {
      const signal = await render(mode, copied, hz)
      const amplitude = signal(0.4)
      if (!(amplitude > 0.1)) throw Error('Saknar referens')
      for (const ch of [0, 1]) {
        const ref = ch ? -0.5 * amplitude : amplitude
        check(signal(3.5, ch), old ? ref : 0, mode + ' mellanrum')
        check(signal(4.5, ch), ref, mode + ' kopia')
        for (const t of [1.4, 1.45, 1.5, 5.4, 5.45, 5.5]) check(signal(t, ch), ref, mode + ' skarv')
      }
      const short = await render(mode, tiny, hz)
      for (let i = -40; i <= 40; i++)
        check(short(1 + i / hz), amplitude, mode + ' kort mittdel ' + hz + ' ' + i)
    }
    const preview = await render('preview', copied)
    if (!(preview(0.5) > 0.1)) throw Error('Saknar klippförlyssning')
    check(preview(0.05), preview(0.5) * 0.5, 'intoning vid förlyssning')
    check(preview(1.61), 0, 'slut vid förlyssning')
    if (JSON.stringify(p) !== original) throw Error('Originalspåren har ändrats')
    return { old, checks, error }
  }, old)
  assert.deepEqual(errors, [])
  console.log('Skarvar, tempo, original och ljud offline', results)
} finally {
  await browser.close()
}
