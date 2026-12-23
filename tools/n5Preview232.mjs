import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { n5Presets } from '../src/n5.ts'

const old = process.argv.includes('--old')
const isolated = process.argv.includes('--isolated')
const outDir = old ? 'checks/version-0231' : isolated ? 'checks/preview232' : 'dist'

function project() {
  // A synthetic sampler shares the N-5 track. The other track has identical notes but no patch.
  const file = 'user-00000000-0000-0000-0000-000000000001'
  const wav = Buffer.alloc(44 + 16000)
  wav.write('RIFF')
  wav.write('WAVEfmt ', 8)
  wav.write('data', 36)
  for (const [at, value] of [
    [4, wav.length - 8],
    [16, 16],
    [24, 8000],
    [28, 16000],
    [40, 16000],
  ])
    wav.writeUInt32LE(value, at)
  for (const [at, value] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    wav.writeUInt16LE(value, at)
  for (let i = 0; i < 8000; i++) wav.writeInt16LE(12000 * Math.sin((i * Math.PI) / 10), 44 + 2 * i)
  const sampler = { file, root: 62, loop: true, name: '400 Hz' }
  const sound = {
    name: 'Ton',
    category: 'Synth',
    kind: 3,
    beats: 4,
    notes: [
      [0, 60, 8],
      [8, 67, 8],
    ],
  }
  const clip = { id: 'notes', start: 0, offset: 2, len: 8, sound }
  const track = { kind: 3, volume: 0.8, pan: 0, mute: false, solo: false }
  const song = {
    title: 'Provlyssning',
    version: 4,
    bpm: 120,
    master: 0.8,
    tonality: 'D dur',
    tracks: [
      {
        ...track,
        id: 'n5',
        name: 'N-5',
        instrument: n5Presets[2].patch,
        clips: [clip, { ...clip, start: 8, id: 'sample', sound: { ...sound, sampler } }],
      },
      {
        ...track,
        id: 'plain',
        name: 'Enkel',
        clips: [{ ...clip, id: 'original' }],
      },
    ],
  }
  const header = Buffer.from('NAJ1....')
  const payload = Buffer.from(JSON.stringify({ song, index: [[file, wav.length, 'audio/wav']] }))
  header.writeUInt32LE(payload.length, 4)
  return Buffer.concat([header, payload, wav])
}

const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4291, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  await page.addInitScript(() => {
    // Measure the actual output and observe scheduling without replacing the worklet.
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination && this.context instanceof AudioContext) {
        const meter = this.context.createAnalyser()
        connect.call(this, meter)
        window.meters.push(meter)
      }
      return connect.call(this, target, ...args)
    }
    const post = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (m, ...args) {
      if (m?.type === 'hits') window.hits.push(...m.hits)
      if (m?.type === 'stop') window.stops++
      return post.call(this, m, ...args)
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) window.buffers.push(args[0] ?? 0)
      return start.apply(this, args)
    }
    window.clearProbe = () => {
      window.meters = []
      window.hits = []
      window.buffers = []
      window.stops = 0
    }
    window.clearProbe()
  })
  async function hear(name, pitches, buffers) {
    await page.evaluate(() => clearProbe())
    await click(name)
    await page.waitForFunction(
      (count) => {
        const data = new Float32Array(2048)
        return (
          meters.filter((meter) => {
            meter.getFloatTimeDomainData(data)
            return data.some((v) => Math.abs(v) > 0.001)
          }).length >= count
        )
      },
      name === 'Lyssna tillsammans' ? 2 : 1,
    )
    const result = await page.evaluate(() => ({
      hits,
      buffers,
      rate: meters[0].context.sampleRate,
    }))
    const actual = result.hits.sort((a, b) => a.at - b.at).map((hit) => hit.pitch)
    console.log(name, 'N-5', actual, 'buffertar', result.buffers.length)
    assert.deepEqual(actual, old ? [] : pitches)
    assert.equal(result.buffers.length, old && pitches.length ? (name === 'D4' ? 0 : buffers + 1) : buffers)
    if (!old && pitches.length && buffers)
      assert.equal(Math.round(result.hits[0].at), Math.round(result.buffers[0] * result.rate))
  }
  async function stop(name, n5 = true) {
    await click(name)
    if (!old && n5) await page.waitForFunction(() => stops === 1)
  }
  await page.goto(server.resolvedUrls.local[0])
  if (!isolated) {
    await page.locator('.offline.ok').waitFor({ timeout: 90000 })
    await server.close()
    await page.context().setOffline(true)
    await page.reload()
  }
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Prov.najad',
    mimeType: 'application/octet-stream',
    buffer: project(),
  })
  await page.locator('.clip').nth(2).waitFor()
  await click('Noter – Noteditor')
  await field('Notklipp').selectOption('notes')
  if (!old) {
    // Cancel a cold preview before the worklet is ready. Resolving it must not start a note.
    await page.evaluate(() => {
      const addModule = AudioWorklet.prototype.addModule
      AudioWorklet.prototype.addModule = function (...args) {
        delete AudioWorklet.prototype.addModule
        const gate = new Promise((resolve) => (window.load = resolve))
        return (window.readyN5 = gate.then(() => addModule.apply(this, args)))
      }
    })
    await click('Lyssna på klipp')
    await page.waitForFunction(() => !!window.load)
    await click('Lyssna på klipp')
    await page.evaluate(async () => {
      window.load()
      await window.readyN5
      await new Promise(requestAnimationFrame)
    })
    assert.deepEqual(await page.evaluate(() => hits), [])
  }
  await hear('Lyssna på klipp', [62, 69], 0)
  await stop('Lyssna på klipp')
  for (const clip of ['sample', 'original']) {
    await field('Notklipp').selectOption(clip)
    await hear('Lyssna på klipp', [], 1)
    await stop('Lyssna på klipp', false)
    if (clip === 'sample') {
      await hear('D4', [], 1)
      page.once('dialog', (d) => d.accept())
    }
  }
  await field('Notklipp').selectOption('notes')
  await hear('D4', [62], 0)
  if (!old) await page.waitForFunction(() => stops === 1)
  await click('Spara noter')
  await click('Ackordverktyg')
  await click('Ackordassistent')
  await field('Spår för ackordanalys').selectOption('n5')
  await field('Ackord i takt 1').selectOption('D')
  await hear('Bara klippet', [69, 62], 0)
  await stop('Bara klippet')
  await hear('Lyssna tillsammans', [69, 62], 1)
  await stop('Lyssna tillsammans')
  await hear('Lyssna på takt 1', [69, 62], 1)
  await page.waitForFunction(
    () => document.querySelector('[aria-label="Lyssna på takt 1"]').ariaPressed === 'false',
  )
  if (!old) assert.equal(await page.evaluate(() => stops), 1)
  await field('Spår för ackordanalys').selectOption('plain')
  await hear('Bara klippet', [], 1)
  await stop('Bara klippet', false)
  await page.keyboard.press('Escape')
  await page.locator('[data-clip="sample"]').press('F2')
  await page.getByText('Sampler · pianorulle', { exact: true }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'N-5', exact: true }).count(), old ? 1 : 0)
  assert.deepEqual(errors, [])
  console.log(outDir, old ? 'Fel återgivet i Noteditor och Ackordassistent' : 'Provlyssning OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
