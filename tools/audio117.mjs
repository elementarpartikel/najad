import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build } from 'vite'

// Isolated audio engine, generated input only. No timing thresholds or network.
const input = 'virtual:test-prepare'
const src = process.argv.includes('--baseline') ? '/checks/review-0116/src' : '/src'
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  plugins: [
    {
      name: 'test-prepare',
      resolveId: (id) => (id === input ? id : null),
      load(id) {
        if (id === input)
          return `import {prepare,play,halt,wav,encodeWav} from '${src}/audio.ts'
            window.engine={prepare,play,halt,wav,encodeWav}`
      },
    },
  ],
  build: { write: false, rollupOptions: { input } },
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
        body: '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>',
      })
    const part = output.find((o) => o.fileName === file)
    return part
      ? route.fulfill({ contentType: 'text/javascript', body: part.code ?? part.source })
      : route.abort()
  })
  await page.goto('http://127.0.0.1:4261/')
  const result = await page.evaluate(async () => {
    const { prepare, play, halt, wav, encodeWav } = window.engine
    const input = new AudioBuffer({ length: 22050, sampleRate: 44100 })
    input.getChannelData(0).fill(0.25)
    const files = ['a', 'b', 'c', 'd', 'e']
    const assets = Object.fromEntries(files.map((file) => [file, encodeWav(input)]))
    const sound = { kind: 1, notes: [[0, 48, 3]], beats: 1 }
    const clips = [...Array(12).fill('a'), ...files, sound, { ...sound }, { ...sound, tone: 0.1 }].map(
      (s, i) => ({ start: i, offset: 0, len: 1, sound: typeof s === 'string' ? { file: s } : s }),
    )
    const song = { bpm: 120, master: 1, assets, tracks: [{ id: 't', volume: 1, pan: 0, clips }] }

    // Hold each source until we can count how many unique jobs started.
    const gate = Promise.withResolvers()
    const reads = []
    for (const [file, blob] of Object.entries(assets)) {
      blob.arrayBuffer = async () => {
        reads.push(file)
        await gate.promise
        return Blob.prototype.arrayBuffer.call(blob)
      }
    }
    const post = Worker.prototype.postMessage
    let synth = 0
    Worker.prototype.postMessage = function (...args) {
      if (args[0]?.sound) synth++
      return post.apply(this, args)
    }
    const pending = prepare(song)
    // A worker reply requires a new task. Check the first batch before yielding to one.
    await Promise.resolve()
    const initial = { files: reads.slice(), synth }
    gate.resolve()
    const data = await pending
    const slice = await prepare(song, 11.5, 13)
    const rightOrder = data.every(({ c, id }, i) => c === clips[i] && id === 't')
    const distinct = new Set(data.map(({ buf }) => buf)).size
    const rendered = new Int16Array(await (await wav(song)).arrayBuffer(), 44)
    const mid = (i) => rendered[(i * 22050 + 1000) * 2]

    // The same library recording can request different loop lengths.
    const fetch = window.fetch
    window.fetch = async () => new Response(assets.a)
    const loops = [1, 2, 1].map((beats) => ({
      start: 0,
      len: 1,
      sound: { file: 'loop', kind: 2, bpm: 90, beats },
    }))
    const lengths = (await prepare({ ...song, tracks: [{ id: 'l', clips: loops }] })).map(
      ({ buf }) => buf.length,
    )
    window.fetch = fetch

    // Stop a pending play request, start a loop and then allow the old decode to finish.
    const blocked = Promise.withResolvers()
    const entered = Promise.withResolvers()
    const slow = encodeWav(input)
    slow.arrayBuffer = async () => {
      entered.resolve()
      await blocked.promise
      return Blob.prototype.arrayBuffer.call(slow)
    }
    const starts = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when, offset) {
      starts.push(offset)
      return start.call(this, when, offset)
    }
    const callbacks = []
    const old = play({ ...song, assets: { ...assets, a: slow } }, 0, false, () => callbacks.push('old'))
    await entered.promise
    halt()
    const current = await play(song, 11.25, false, (delay) => callbacks.push(delay), { start: 11, end: 13 })
    blocked.resolve()
    const stale = await old
    halt()
    return {
      initial,
      reads,
      synth,
      distinct,
      rightOrder,
      lengths,
      slice: slice.map(({ c }) => c.start),
      frames: rendered.length / 2,
      mid: [mid(0), mid(12)],
      starts: starts.slice(0, 2),
      callbacks,
      current,
      stale,
    }
  })
  assert.deepEqual(errors, [])
  assert.deepEqual(result.reads, [...'abcde'])
  assert.equal(result.synth, 2)
  assert.equal(result.distinct, 7)
  assert(result.rightOrder)
  assert.deepEqual(result.slice, [11, 12])
  assert.equal(result.frames, 20 * 22050)
  assert(result.mid[0] > 0 && result.mid[0] === result.mid[1])
  assert.deepEqual(result.starts, [0.125, 0])
  assert.equal(result.callbacks.length, 1)
  assert(Number.isFinite(result.callbacks[0]) && result.callbacks[0] >= 0)
  assert(result.current && !result.stale)
  assert.deepEqual(result.initial, { files: ['a', 'b', 'c'], synth: 1 })
  assert.deepEqual(result.lengths, [22050, 44100, 22050])
  console.log('Parallell avkodning och syntes, klippordning, WAV, avbrott och loopstart OK')
} finally {
  await browser.close()
}
