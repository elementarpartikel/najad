import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const old = process.argv.includes('--old')
const baseline = process.argv.includes('--baseline')
const production = process.argv.includes('--production') && !old
const mixed = process.argv.includes('--mixed')
assert(!mixed || production, 'Använd --mixed tillsammans med --production')
const port = Number(process.env.NAJAD_BENCH_PORT ?? 4196)
const runs = Number(process.argv.find((arg) => arg.startsWith('--runs='))?.slice(7) ?? 1)
assert(Number.isSafeInteger(runs) && runs > 0, 'Ange antal försök med --runs=3')
const size = process.argv.includes('--large') ? 12 : 8
const server = await preview({
  build: { outDir: old ? 'checks/version-05' : baseline ? 'checks/version-0130' : 'dist' },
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
    change.observe(button, { attributes: true, attributeFilter: ['aria-label'] })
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
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (sample && this.context === context) sample.times.clickToStartMs ??= sample.elapsed()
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
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 690 } })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  if (production) {
    await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
    await page.addInitScript(observeAudio)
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
    header.song.lesson = {
      id: 'test',
      done: [],
      task: { title: 'Test', focus: 'Spela', minutes: 10, steps: ['Spela'] },
    }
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
      track.effects = ['Delay', 'Kompressor'].map((type) => ({ type, amount: 0.25, bypass: false }))
      track.clips.forEach((clip, i) => {
        clip.sound = sounds[(i + index) % 2]
      })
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
    await btn('Till studion')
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
        button.addEventListener('click', () => window.observePlay(button), { capture: true, once: true })
      })
    const start = Date.now()
    await btn('Spela')
    await by('Pausa').waitFor()
    const playMs = Date.now() - start
    await page.waitForTimeout(1500)
    assert.notEqual(await page.locator('.timer').textContent(), '00:00:00')
    if (!production) return { playMs }
    const times = await page.evaluate(() => window.playTimes)
    for (const key of ['clickToPauseMs', 'clickToRunningMs', 'clickToStartMs', 'clickToSignalMs'])
      assert(Number.isFinite(times[key]), 'Saknar ' + key)
    assert.equal(await page.getByLabel('Låttext', { exact: true }).inputValue(), 'Test med sångtext')
    assert((await page.locator('.levels i').first().getAttribute('style')).includes('scaleX('))
    return { playMs, ...times }
  }
  const before = mixed && (await page.evaluate(() => window.compressors))
  const first = await play()
  const compressors = mixed && (await page.evaluate(() => window.compressors)) - before
  // One per path and one for the master. No missing or duplicated paths.
  if (mixed) assert.equal(compressors, size * 2 + 1)
  const result = {
    version: old ? '0.5' : baseline ? '0.13.0' : JSON.parse(fs.readFileSync('package.json')).version,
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
    (baseline ? 'checks/baseline-' : 'checks/bench-') +
      result.version +
      '-' +
      size +
      (mixed ? '-mixed' : '') +
      (production ? '-production' : '') +
      '.json',
    JSON.stringify(runs === 1 ? result : results),
  )
} finally {
  await browser.close()
  await server.close()
}
