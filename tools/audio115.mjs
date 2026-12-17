import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

// Exercise the actual Web Audio graph without exposing test hooks in the app.
const entry = 'virtual:test-audio'
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  plugins: [
    react(),
    {
      name: 'test-audio',
      resolveId(id) {
        if (id === entry) return id
      },
      load(id) {
        if (id === entry)
          return `
        import {createElement} from 'react'
        import {createRoot} from 'react-dom/client'
        import {Guitar} from '/src/guitar.tsx'
        import {prepare, waveform, wav, encodeWav} from '/src/audio.ts'
        window.engine={createElement,createRoot,Guitar,prepare,waveform,wav,encodeWav}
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
    const file = new URL(route.request().url()).pathname.slice(1)
    if (!file)
      return route.fulfill({
        contentType: 'text/html',
        body:
          '<main></main><script type="module" src="/' +
          output.find((o) => o.isEntry).fileName +
          '"></script>',
      })
    const part = output.find((o) => o.fileName === file)
    return part
      ? route.fulfill({ contentType: 'text/javascript', body: part.code ?? part.source })
      : route.abort()
  })
  await page.goto('http://127.0.0.1:4243/')
  const signals = await page.evaluate(async () => {
    const { createElement, createRoot, Guitar, encodeWav, wav, waveform } = window.engine
    const source = new AudioBuffer({ length: 44100, numberOfChannels: 2, sampleRate: 44100 })
    source.getChannelData(1)[2000] = 0.8
    const sound = { kind: 6, file: 'test', seconds: 1 }
    const track = {
      id: 'a',
      kind: 6,
      name: 'Test',
      volume: 0.3,
      pan: 0,
      clips: Array.from({ length: 4 }, (_, i) => ({ id: String(i), start: 0, len: 2, offset: 0, sound })),
    }
    const song = { assets: { test: encodeWav(source) }, master: 0.8, bpm: 120, tracks: [track] }
    async function render(effect, curve) {
      const t = {
        ...track,
        effects: effect ? [effect] : [],
        automation: curve ? { Distortion: { points: [[0, 0.5]] } } : undefined,
      }
      const blob = await wav({ ...song, tracks: [t] })
      const pcm = new Int16Array(await blob.arrayBuffer(), 44)
      const peak = Math.max(...pcm.subarray(0, 6000))
      return [pcm.indexOf(peak), peak]
    }
    const off = { type: 'Distortion', amount: 0.5, bypass: true }
    const on = { ...off, bypass: false }
    const zero = { ...on, amount: 0 }
    const results = {
      right: Math.max(...waveform(source, 512)),
      dry: await render(),
      off: await render(off, true),
      on: await render(on),
      zero: await render(zero),
      auto: await render(zero, true),
    }
    track.clips[2] = { ...track.clips[2], offset: 1, len: 0.5 }
    // The last half beat is silent. The cut crosses into the attack at beat zero.
    song.tracks.push({
      ...track,
      id: 'b',
      name: 'Slinga',
      clips: [
        { id: 'loop', start: 0, offset: 3.5, len: 1, sound: { kind: 2, beats: 4, notes: [[0, 60, 1]] } },
      ],
    })
    const original = AudioBufferSourceNode.prototype.start
    window.starts = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) {
        window.starts.push([args[1] ?? 0, this.loopStart, this.loopEnd])
        const samples = this.buffer.getChannelData(0)
        const audible = (part) => part.some((n) => Math.abs(n) > 0.01)
        window.loop = [samples.length, audible(samples.subarray(0, 11025)), audible(samples.subarray(11025))]
      }
      return original.apply(this, args)
    }
    createRoot(document.querySelector('main')).render(
      createElement(Guitar, { current: track, selected: '2', p: song }),
    )
    return results
  })
  assert(signals.right > 0.79)
  assert.equal(signals.dry[0], 4001)
  assert.deepEqual(signals.off, signals.dry)
  assert.deepEqual(signals.zero, signals.dry)
  assert.notDeepEqual(signals.on, signals.dry)
  assert.deepEqual(signals.auto, signals.on)
  await page.getByText('Provspela klipp', { exact: true }).click()
  await page.waitForFunction(() => window.starts.length > 0)
  await page.getByText('Fuzz', { exact: true }).click()
  await page.getByText('Stoppa prov', { exact: true }).click()
  assert.deepEqual(await page.evaluate(() => window.starts), [[0.5, 0.5, 0.75]])
  await page.getByLabel('Gitarrspår').selectOption('b')
  await page.getByText('Provspela klipp', { exact: true }).click()
  await page.waitForFunction(() => window.starts.length === 2)
  await page.getByText('Stoppa prov', { exact: true }).click()
  assert.deepEqual(await page.evaluate(() => window.loop), [22050, false, true])
  const count = await page.evaluate(async () => {
    let decoded = 0
    // Simulate 20 MiB per recording, enough to evict the first from both cache sizes.
    OfflineAudioContext.prototype.decodeAudioData = async () => ({
      length: 5 * 1024 * 1024,
      numberOfChannels: 1,
      id: ++decoded,
    })
    const names = [...'abcdefghijklmnop']
    const assets = Object.fromEntries(names.map((n) => [n, new Blob([n])]))
    const clips = [...names, ...names].map((file) => ({ start: 0, len: 5, sound: { file } }))
    const data = await window.engine.prepare({ assets, tracks: [{ id: 'a', clips }] })
    return data.map((d) => d.buf.id)
  })
  assert.equal(new Set(count).size, 16)
  assert.deepEqual(count.slice(0, 16), count.slice(16))
  assert.deepEqual(errors, [])
  console.log(
    'Stereo, distorsion i WAV med och utan automation, klippgränser i gitarrstudion och återanvändning av inspelningar OK',
  )
} finally {
  await browser.close()
}
