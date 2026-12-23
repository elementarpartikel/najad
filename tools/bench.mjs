import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const old = process.argv.includes('--old')
const baseline = process.argv.includes('--baseline')
const production = process.argv.includes('--production') && !old
const previous = process.argv.find((arg) => arg.startsWith('--from='))?.slice(7)
if (previous)
  assert(
    production &&
      !baseline &&
      ['0.19.1', '0.20.0', '0.20.2', '0.21.0', '0.21.1', '0.22.0', '0.22.1', '0.23.0', '0.24.0'].includes(
        previous,
      ),
  )
const mixed = process.argv.includes('--mixed')
const buses = process.argv.includes('--buses')
assert(!buses || (production && !baseline && !previous), 'Använd --buses med --production på aktuellt bygge')
assert(!mixed || production, 'Använd --mixed tillsammans med --production')
const sweep = process.argv.includes('--sweep')
const instrument = sweep || process.argv.includes('--instrument')
assert(!sweep || !previous)
assert(
  !instrument ||
    (production && !mixed && !buses && !baseline && (!previous || ['0.23.0', '0.24.0'].includes(previous))),
)
const port = Number(process.env.NAJAD_BENCH_PORT ?? 4196)
const runs = Number(process.argv.find((arg) => arg.startsWith('--runs='))?.slice(7) ?? 1)
assert(Number.isSafeInteger(runs) && runs > 0, 'Ange antal försök med --runs=3')
const size = process.argv.includes('--large') ? 12 : 8
const server = await preview({
  build: {
    outDir: previous
      ? 'checks/version-' + previous.replaceAll('.', '')
      : old
        ? 'checks/version-05'
        : baseline
          ? 'checks/version-0130'
          : 'dist',
  },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })

// Textstudio reads the existing Web Audio master meters during this continuous
// test song. Time to the first non-silent reading includes waiting for a UI
// frame. It can miss isolated short attacks and is not speaker latency.
function observeAudio() {
  const compressor = AudioContext.prototype.createDynamicsCompressor
  window.compressors = 0
  AudioContext.prototype.createDynamicsCompressor = function () {
    window.compressors++
    return compressor.call(this)
  }
  let sample, context
  window.observePlay = (button) => {
    const start = performance.now()
    const elapsed = () => Math.round(performance.now() - start)
    const times = (window.playTimes = {
      contextMs: null,
      resumeMs: null,
      clickToRunningMs: context?.state === 'running' ? 0 : null,
    })
    sample = { times, elapsed }
    const change = new MutationObserver(() => {
      if (button.getAttribute('aria-label') !== 'Pausa') return
      times.clickToPauseMs = elapsed()
      change.disconnect()
    })
    change.observe(button, {
      attributes: true,
      attributeFilter: ['aria-label'],
    })
  }
  window.AudioContext = class extends AudioContext {
    constructor(...args) {
      const start = performance.now()
      super(...args)
      context = this
      if (!sample) return
      sample.times.contextMs = Math.round(performance.now() - start)
      if (this.state === 'running') sample.times.clickToRunningMs = sample.elapsed()
    }
    resume() {
      const start = performance.now()
      const current = sample
      const promise = super.resume()
      // unlock() and play() can both request resume before the context runs.
      if (current && !current.resuming) {
        current.resuming = true
        promise.then(
          () => {
            current.times.resumeMs = Math.round(performance.now() - start)
            current.times.clickToRunningMs ??= current.elapsed()
          },
          () => {},
        )
      }
      return promise
    }
  }
  // Count each shared clip buffer once. Don't retain a buffer between plays.
  const decode = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = function (...args) {
    const current = sample
    const result = decode.apply(this, args)
    if (current)
      result.then(
        (buffer) => {
          const t = current.times
          t.decodedBytes = (t.decodedBytes ?? 0) + buffer.length * buffer.numberOfChannels * 4
          t.lastDecodeMs = current.elapsed()
        },
        () => {},
      )
    return result
  }
  window.Worker = class extends Worker {
    constructor(...args) {
      super(...args)
      this.addEventListener('message', () => {
        if (sample) sample.times.lastResultMs = sample.elapsed()
      })
    }
    postMessage(...args) {
      if (sample) sample.times.firstJobMs ??= sample.elapsed()
      return super.postMessage(...args)
    }
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (sample && this.context === context) {
      const t = sample.times
      t.clickToStartMs ??= sample.elapsed()
      t.sources = (t.sources ?? 0) + 1
      const seen = (sample.seen ??= new WeakSet())
      if (this.buffer && !seen.has(this.buffer)) {
        seen.add(this.buffer)
        t.bufferBytes = (t.bufferBytes ?? 0) + this.buffer.length * this.buffer.numberOfChannels * 4
      }
    }
    return start.apply(this, args)
  }
  const read = AnalyserNode.prototype.getFloatTimeDomainData
  AnalyserNode.prototype.getFloatTimeDomainData = function (data) {
    read.call(this, data)
    if (sample && this.context === context && data.some((value) => Math.abs(value) > 0.0001)) {
      sample.times.clickToSignalMs = sample.elapsed()
      sample = undefined
    }
  }
}

async function run() {
  const ctx = await browser.newContext({
    viewport: { width: 1024, height: 690 },
  })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  if (production) {
    await cdp.send('Emulation.setHardwareConcurrencyOverride', {
      hardwareConcurrency: 2,
    })
    await page.addInitScript(observeAudio)
    if (instrument)
      await page.addInitScript(() => {
        window.pools = []
        window.AudioWorkletNode = class extends AudioWorkletNode {
          constructor(ctx, id, options) {
            super(ctx, id, options)
            if (id !== 'najad-n5') return
            const analyser = ctx.createAnalyser()
            this.connect(analyser)
            window.pools.push(analyser)
          }
        }
      })
    if (buses)
      await page.addInitScript(() => {
        window.processors = { createConvolver: 0, createDelay: 0 }
        for (const name of Object.keys(window.processors)) {
          const create = AudioContext.prototype[name]
          AudioContext.prototype[name] = function (...args) {
            window.processors[name]++
            return create.apply(this, args)
          }
        }
      })
  }
  page.setDefaultTimeout(90000)
  const by = (name) => page.getByRole('button', { name, exact: true })
  const btn = (name) => by(name).click()
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await ctx.setOffline(true)
  if (!old) {
    await btn('Arkiv')
    await btn('Öppna exempellåt')
    await btn('Öppna')
  }
  await btn('Exportera')
  const [f] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const b = fs.readFileSync(await f.path())
  const header = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)))
  const tracks = header.song.tracks
  header.song.tracks = Array.from({ length: size }, (_, i) => {
    const t = tracks[i % tracks.length]
    return {
      ...t,
      id: 't' + i,
      volume: 0.22,
      clips: Array.from({ length: size }, (_, j) => ({
        ...t.clips[j % t.clips.length],
        id: 'c' + i + '-' + j,
        start: j * 8,
        len: 8,
      })),
    }
  })
  if (production) {
    header.song.sections = Array.from({ length: size }, (_, i) => ({
      id: 's' + i,
      name: 'Del ' + i,
      color: i % 8,
      lyrics: 'Test med sångtext',
      chords: 'Am',
      bars: 2,
    }))
    header.song.mastering = { profile: 1, amount: 0.7, normalize: true }
  }
  if (mixed) {
    header.song.bpm = 90
    // Alternate mono patterns and the bundled two-channel FLAC on every track.
    // Give each effect path one compressor to make the graph size observable.
    const sounds = [
      {
        kind: 0,
        name: 'Komp',
        category: 'Test',
        beats: 8,
        notes: Array.from({ length: 16 }, (_, i) => [i * 2, i % 3, 1]),
      },
      { kind: 6, name: 'Stereo', category: 'Test', file: 'Boom Bap 90 BPM' },
    ]
    for (const [index, track] of header.song.tracks.entries()) {
      track.kind = 0
      track.volume = 0.06
      track.effects = ['Delay', 'Kompressor'].map((type) => ({
        type,
        amount: 0.25,
        bypass: false,
      }))
      track.clips.forEach((clip, i) => {
        clip.sound = sounds[(i + index) % 2]
      })
    }
  }
  if (buses) {
    header.song.version = 3
    for (const [i, t] of header.song.tracks.entries())
      t.sends = { room: (i + 1) / size, echo: (size - i) / size }
  }
  if (instrument) {
    const { n5Presets } = await import('../src/n5.ts')
    header.song.version = sweep ? 5 : 4
    for (const [i, index] of [1, 3].entries()) {
      const t = header.song.tracks[index]
      t.kind = 3
      t.instrument = n5Presets[i].patch
      if (sweep)
        t.automation = {
          ...t.automation,
          Filterfrekvens: {
            points: Array.from({ length: 4096 }, (_, j) => [j / 32, 0.5 + 0.4 * Math.sin(j / 64)]),
          },
        }
      for (const c of t.clips)
        c.sound = {
          name: n5Presets[i].name,
          category: 'Synth',
          kind: 3,
          beats: 8,
          notes: i
            ? Array.from({ length: 16 }, (_, j) => [j * 2, [60, 64, 67, 72][j % 4], 1.7, 0.7])
            : [48, 55, 60, 64, 67].flatMap((n) => [
                [0, n, 15, 0.6],
                [16, n + 2, 15, 0.6],
              ]),
        }
    }
  }
  const body = Buffer.from(JSON.stringify(header)),
    intro = b.subarray(0, 8)
  intro.writeUInt32LE(body.length, 4)

  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({
      name: 'stress.najad',
      mimeType: 'application/octet-stream',
      buffer: Buffer.concat([intro, body]),
    })
  await btn('Öppna')
  await page
    .locator('.clip')
    .nth(size * size - 1)
    .waitFor()
  if (production) {
    await btn('Textstudio')
    await page.getByLabel('Följ låten').check()
    await page.locator('.app.lean').waitFor()
  }
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  async function play() {
    if (production) await by('Spela').focus()
    await page.waitForTimeout(700)
    if (production)
      await by('Spela').evaluate((button) => {
        button.addEventListener('click', () => window.observePlay(button), {
          capture: true,
          once: true,
        })
      })
    if (buses)
      await page.evaluate(() => {
        window.processors.createConvolver = window.processors.createDelay = 0
      })
    if (instrument)
      await page.evaluate(() => {
        window.pools = []
      })
    const start = Date.now()
    await btn('Spela')
    await by('Pausa').waitFor()
    const playMs = Date.now() - start
    await page.waitForTimeout(1500)
    assert.notEqual(await page.locator('.timer').textContent(), '00:00:00')
    if (!production) return { playMs }
    const times = await page.evaluate(() => window.playTimes)
    if (instrument) {
      times.pools = await page.evaluate(() =>
        window.pools.map((a) => {
          const values = new Float32Array(a.fftSize)
          a.getFloatTimeDomainData(values)
          return values.reduce((x, v) => Math.max(x, Math.abs(v)), 0)
        }),
      )
      assert.equal(times.pools.length, 2)
      assert(times.pools.every((peak) => peak > 0.0001))
      assert.equal(times.sources, size * (size - 2))
    }
    if (buses) {
      times.processors = await page.evaluate(() => window.processors)
      assert.equal(times.processors.createConvolver, 1)
      assert.equal(times.processors.createDelay, (mixed ? size * 2 : 0) + 1)
      assert.equal(times.sources, size * size)
    }
    for (const key of ['clickToPauseMs', 'clickToRunningMs', 'clickToStartMs', 'clickToSignalMs'])
      assert(Number.isFinite(times[key]), 'Saknar ' + key)
    assert.equal(await page.getByLabel('Låttext', { exact: true }).inputValue(), 'Test med sångtext')
    assert((await page.locator('.levels i').first().getAttribute('style')).includes('scaleX('))
    return {
      playMs,
      ...times,
      heap: (await cdp.send('Runtime.getHeapUsage')).usedSize,
    }
  }
  const before = mixed && (await page.evaluate(() => window.compressors))
  const first = await play()
  const compressors = mixed && (await page.evaluate(() => window.compressors)) - before
  // One per path and one for the master. No missing or duplicated paths.
  if (mixed) assert.equal(compressors, size * 2 + 1)
  const result = {
    version:
      previous ?? (old ? '0.5' : baseline ? '0.13.0' : JSON.parse(fs.readFileSync('package.json')).version),
    production,
    ...(mixed && { mixed, compressors }),
    clips: await page.locator('.clip').count(),
    svgNotes: await page.locator('.clip svg rect').count(),
    nodes: await page.locator('*').count(),
    ...first,
  }
  if (production) {
    await btn('Stoppa')
    assert.equal(await page.locator('.timer').textContent(), '00:00:00')
    result.repeat = await play()
  }
  await ctx.close()
  return result
}

try {
  const results = []
  for (let i = 0; i < runs; i++) {
    const result = await run()
    console.log(result)
    results.push(result)
  }
  const [result] = results
  fs.mkdirSync('checks', { recursive: true })
  fs.writeFileSync(
    (sweep
      ? 'checks/sweep-bench-'
      : instrument
        ? 'checks/instrument-bench-'
        : process.argv.includes('--review231')
          ? 'checks/231-bench-'
          : baseline
            ? 'checks/baseline-'
            : process.argv.includes('--review')
              ? 'checks/review-bench-'
              : 'checks/bench-') +
      result.version +
      '-' +
      size +
      (mixed ? '-mixed' : '') +
      (buses ? '-buses' : '') +
      (production ? '-production' : '') +
      '.json',
    JSON.stringify(runs === 1 ? result : results),
  )
} finally {
  await browser.close()
  await server.close()
}
