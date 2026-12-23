import assert from 'node:assert/strict'
import { writeFileSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { n5Presets } from '../src/n5.ts'

// The probe reads each N-5 output before the rack. It never feeds the mix.
// Count frames from key dispatch to the first non-silent sample. This excludes
// hardware latency. A second clock includes delivery of the report to the UI.
const probe = `
registerProcessor('measure-n5',class extends AudioWorkletProcessor{
  constructor(){super();this.enabled=false;this.peak=0;this.next=currentFrame+sampleRate;this.port.onmessage=e=>this.enabled=e.data}
  process([channels]){
    const a=channels[0]
    if(a)for(let i=0;i<a.length;i++){
      const v=Math.abs(a[i])
      if(v>this.peak)this.peak=v
      if(this.enabled&&v>0.0001){this.enabled=false;this.port.postMessage({at:(currentFrame+i)/sampleRate})}
    }
    if(currentFrame>=this.next){
      this.port.postMessage({peak:this.peak});this.peak=0;this.next+=sampleRate
    }
    return true
  }
})`
const old = process.argv.includes('--old')
const curve = process.argv.includes('--curve')
const panel = curve || process.argv.includes('--panel')
const slow = process.argv.includes('--slow')
const long = process.argv.includes('--long')
const version = old ? '0.23.0' : JSON.parse(readFileSync('package.json')).version
const file =
  'checks/live-' +
  version +
  (slow ? '-slow' : '') +
  (panel ? '-panel' : '') +
  (curve ? '-curve' : '') +
  (long ? '-long' : '') +
  (process.argv.includes('--repeat') ? '-repeat' : '') +
  '.json'
const host = await preview({
  build: { outDir: old ? 'checks/version-0230' : 'dist' },
  preview: { host: '127.0.0.1', port: 4286, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 690 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const ctx = page.context(),
    cdp = await ctx.newCDPSession(page)
  if (slow) await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  await page.addInitScript(() => {
    window.nodes = []
    window.AudioWorkletNode = class extends AudioWorkletNode {
      constructor(ac, name, options) {
        super(ac, name, options)
        if (name !== 'najad-n5') return
        const messages = {}
        const send = this.port.postMessage.bind(this.port)
        this.port.postMessage = (data, ...args) => {
          messages[data.type] = (messages[data.type] ?? 0) + 1
          return send(data, ...args)
        }
        nodes.push({ node: this, live: options.processorOptions.report, peaks: [], messages })
      }
    }
  })
  await page.goto(host.resolvedUrls.local[0])
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await ready()
  await host.close()
  await ctx.setOffline(true)
  await page.reload()
  await ready()
  if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const key = page.keyboard
  const lit = (n) =>
    page.waitForFunction((count) => document.querySelectorAll('.n5Voices .lit').length === count, n, {
      timeout: 5000,
    })
  const base = { volume: 0.7, mute: false, solo: false, pan: 0, kind: 3 }
  const clip = (id, kind, notes) => ({
    id,
    start: 0,
    offset: 0,
    len: 1100,
    sound: { name: id, kind, category: 'Test', beats: 4, notes },
  })
  const song = {
    title: 'Spelprov',
    version: curve ? 5 : 4,
    bpm: 100,
    master: 0.76,
    tracks: [
      {
        ...base,
        id: 'a',
        name: 'Spel',
        automation: curve
          ? {
              Filterfrekvens: {
                points: Array.from({ length: 551 }, (_, i) => [i * 2, i % 2 ? 0.9 : 0.3]),
              },
            }
          : undefined,
        clips: [],
        instrument: panel
          ? {
              ...n5Presets[1].patch,
              version: 2,
              morph: 0.21,
              bandpass: false,
              drift: 0.5,
              chorus: 0.41,
              room: 0.3,
            }
          : n5Presets[1].patch,
        effects: [{ type: 'Chorus', amount: 0.4, bypass: false }],
        sends: { room: 0.35, echo: 0 },
      },
      {
        ...base,
        id: 'b',
        name: 'Komp',
        instrument: panel ? n5Presets[3].patch : n5Presets[2].patch,
        clips: [
          clip('bas', 1, [
            [0, 36, 6],
            [8, 43, 6],
          ]),
        ],
      },
      {
        ...base,
        id: 'c',
        name: 'Puls',
        kind: 0,
        clips: [
          clip('puls', 0, [
            [0, 0, 1],
            [4, 2, 1],
            [8, 0, 1],
            [12, 2, 1],
          ]),
        ],
      },
    ],
  }
  const data = Buffer.from(JSON.stringify({ appVersion: version, song, index: [] }))
  const h = Buffer.from('NAJ1....')
  h.writeUInt32LE(data.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Test.najad',
    mimeType: 'application/octet-stream',
    buffer: Buffer.concat([h, data]),
  })
  await click('Spela N-5 på Spel')
  await click('Spela med låten')
  await page.waitForFunction(() => nodes.length === 2)
  const cutoff = field('Filterfrekvens')
  await cutoff.focus()
  const info = await page.evaluate(async (code) => {
    const live = nodes.find((x) => x.live)
    const ac = live.node.context
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
    try {
      await ac.audioWorklet.addModule(url)
    } finally {
      URL.revokeObjectURL(url)
    }
    window.delays = []
    window.capture = true
    let when, stamp, queuedMs
    for (const pool of nodes) {
      const observer = (pool.observer = new AudioWorkletNode(ac, 'measure-n5', { numberOfOutputs: 0 }))
      pool.node.connect(observer)
      observer.port.onmessage = ({ data }) => {
        if ('peak' in data) pool.peaks.push(data.peak)
        else delays.push({ queuedMs, audioMs: 1000 * (data.at - when), reportMs: performance.now() - stamp })
      }
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code !== 'KeyA' || !capture) return
        when = ac.currentTime
        stamp = e.timeStamp
        queuedMs = Math.max(0, performance.now() - stamp)
        live.observer.port.postMessage(true)
      },
      true,
    )
    return { rate: ac.sampleRate, cores: navigator.hardwareConcurrency }
  }, probe)
  for (let i = 0; i < 32; i++) {
    await key.down('a')
    await page.waitForFunction((n) => delays.length > n, i, { timeout: 5000 })
    await key.up('a')
    await lit(0)
  }
  const delays = await page.evaluate(() => {
    window.capture = false
    return window.delays
  })
  assert.equal(delays.length, 32)
  const summary = { version, slow, ...info, delays }
  for (const k of ['queuedMs', 'audioMs', 'reportMs']) {
    const a = delays.map((x) => x[k]).sort((a, b) => a - b)
    assert(a.every((t) => Number.isFinite(t) && t >= 0))
    summary[k] = {
      min: a[0],
      median: (a[15] + a[16]) / 2,
      p95: a[Math.ceil(0.95 * a.length) - 1],
      max: a.at(-1),
    }
    console.log(k, summary[k])
  }
  await field('Förinställning N-5').selectOption({ label: panel ? 'Norrsken' : 'Varm stråkklang' })
  if (panel) await click('Studie')
  await field('Volymkurva Utsläpp').press('End')
  assert.equal(await field('Volymkurva Utsläpp').inputValue(), '4')
  await cutoff.focus()
  const initial = await page.evaluate(() => nodes[0].node.context.currentTime)
  const heap = []
  const filterValues = []
  const duration = long ? 600 : 6
  let pass = 0,
    next = 0,
    elapsed = 0
  const start = Date.now()
  while (elapsed < duration || Date.now() - start < duration * 1000) {
    const keys = ['adgjl', 'sfhko', 'dgjuo'][pass % 3]
    for (const k of keys) await key.down(k)
    await lit(5)
    for (let j = 0; j < 6; j++) {
      await key.press(pass % 2 ? 'PageDown' : 'PageUp')
      await page.waitForTimeout(210)
    }
    for (const k of keys) await key.up(k)
    await page.waitForTimeout(270)
    pass++
    elapsed = (await page.evaluate(() => nodes[0].node.context.currentTime)) - initial
    if (curve)
      filterValues.push(
        await page.evaluate(() => nodes.find((x) => x.live).node.parameters.get('cutoff').value),
      )
    if (elapsed >= next) {
      assert(await page.getByRole('button', { name: 'Stoppa låten', exact: true }).isVisible())
      heap.push((await cdp.send('Runtime.getHeapUsage')).usedSize)
      console.log({ pass, elapsed, heap: heap.at(-1) })
      next += 60
    }
    assert(Date.now() - start < (duration + 60) * 1000)
  }
  await lit(0)
  if (curve) {
    assert(filterValues.every((value) => value >= 0.29 && value <= 0.91))
    const range = Math.max(...filterValues) - Math.min(...filterValues)
    console.log('Skillnad i aktiv filterkurva', range)
    assert(range > 0.2)
  }
  const pools = await page.evaluate(() =>
    nodes.map(({ live, peaks, messages }) => ({ live, peaks, messages })),
  )
  assert.equal(pools.length, 2)
  // No retrigger while changing the filter. The other track only receives its score.
  assert.deepEqual(pools.find((p) => !p.live).messages, { hits: 1 })
  const liveMessages = pools.find((p) => p.live).messages
  assert.equal(liveMessages.on, 32 + pass * 5)
  assert.equal(liveMessages.off, liveMessages.on)
  assert(liveMessages.patch >= pass * 5)
  for (const { live, peaks } of pools) {
    assert(peaks.length >= duration)
    assert(peaks.every(Number.isFinite))
    if (!live) assert(peaks.slice(1).every((v) => v > 0.0001))
    else assert(peaks.slice(-Math.floor(duration), -5).every((v) => v > 0.0001))
  }
  await click('Stoppa låten')
  assert.deepEqual(errors, [])
  writeFileSync(file, JSON.stringify({ ...summary, elapsed, heap, pass, pools }, null, 2))
  console.log('Offline, klaviatur, chorus, 4 s utsläpp, filter, två N-5 och trumkomp OK', {
    version,
    slow,
    ...info,
    pass,
    elapsed,
  })
} finally {
  await browser.close()
  if (host.httpServer.listening) await host.close()
}
