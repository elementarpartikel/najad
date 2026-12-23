import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

const prior = process.argv.includes('--prior')
const input = 'n5Audio241'
const { output } = await build({
  publicDir: false,
  configFile: false,
  logLevel: 'error',
  plugins: [
    react(),
    {
      name: input,
      resolveId: (id) => (id === input ? id : null),
      load: (id) =>
        id === input
          ? `
      import * as engine from '/src/audio.ts'
      import {N5Core} from '/src/n5Core.ts'
      import {warm} from '/src/n5Presets.ts'
      import {Pattern} from '/src/editor.tsx'
      import {fresh, track} from '/src/music.ts'
      import {createRoot} from 'react-dom/client'
      import {createElement} from 'react'
      window.showPattern = () => {
        const initial = { kind: 3, beats: 4, name: 'Test', category: 'Synt', notes: [[0, 64, 16]] }
        const c = { id: 'm', start: 5, len: 2, offset: 3, sound: initial }
        const target = { ...track(3,[c]), instrument: warm, automation: { Filterfrekvens: { points: [[0, 0.25], [7, 0.5], [8, 1]] } } }
        const p = { ...fresh(), tracks:[target] }
        const root = document.createElement('main')
        document.body.appendChild(root)
        const noop = () => {}
        createRoot(root).render(createElement(Pattern,{p,kind:3,at:5,omit:c.id,initial,segment:c,target,
          dirty:noop,protect:noop,done:(sound,patch,automation)=>window.saved={sound,patch,automation}}))
      }
      ${prior ? "import * as old from '/checks/src-0240/src/audio.ts';window.old=old" : ''}
      Object.assign(window,{engine,N5Core,warm})
    `
          : null,
    },
  ],
  build: {
    write: false,
    outDir: 'checks/n5Audio241',
    rollupOptions: { input },
  },
})
const files = new Map(output.map((o) => ['/' + o.fileName, o.code ?? o.source]))
const server = createServer((req, res) => {
  const html = '<script type="module" src="/' + output.find((o) => o.isEntry).fileName + '"></script>'
  const body = req.url === '/' ? html : files.get(req.url)
  res.writeHead(body ? 200 : 404, {
    'Content-Type': req.url === '/' ? 'text/html' : 'text/javascript',
  })
  res.end(body)
})
await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok))
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:' + server.address().port)
  const result = await page.evaluate(async () => {
    let checks = 0
    const failures = []
    function same(a, b, label, tolerance = 0.00004) {
      checks++
      let peak = 0
      let bad = -1
      for (let i = 0; i < a.length; i++) {
        const diff = Math.abs(a[i] - b[i])
        if (!(diff <= tolerance) && bad < 0) bad = i
        peak = Math.max(peak, diff)
      }
      if (bad >= 0 || a.length !== b.length || !a.some((x) => Math.abs(x) > 0.00001))
        failures.push({ label, bad, peak, n: a.length, expected: b.length })
    }
    const patch = {
      ...warm,
      amp: { attack: 0.002, decay: 0.01, sustain: 1, release: 0.01 },
      cutoff: 2500,
      lfoTarget: 'filter',
      lfoDepth: 0.24,
    }
    const sound = { notes: [[0, 64, 64]], kind: 3, beats: 16 }
    const clip = { id: 'a', start: 0, len: 16, offset: 0, sound }
    const sweep = {
      points: [
        [2, 0],
        [14, 1],
      ],
    }
    const song = (curve, instrument = patch, c = clip) => ({
      bpm: 120,
      master: 1,
      assets: {},
      tracks: [
        {
          id: 'n',
          clips: [c],
          instrument,
          volume: 1,
          pan: -1,
          automation: curve && { Filterfrekvens: curve },
        },
      ],
    })
    const p = song(sweep)
    async function wav(p, audio = engine) {
      const pcm = new Int16Array(await (await audio.wav(p, false)).arrayBuffer(), 44)
      return Float32Array.from({ length: pcm.length / 2 }, (_, i) => pcm[2 * i] / 32767)
    }
    const exported = await wav(p)
    const addModule = Worklet.prototype.addModule
    const render = OfflineAudioContext.prototype.startRendering
    let rendered = false
    Worklet.prototype.addModule = async () => {
      throw Error('Saknas')
    }
    OfflineAudioContext.prototype.startRendering = function () {
      rendered = true
      return render.call(this)
    }
    try {
      await wav(p)
      failures.push('Tillät WAV utan ljudmodul')
    } catch (e) {
      checks++
      if (rendered || !e.message.includes('N-5')) failures.push('Otydligt fel eller partiell WAV')
    } finally {
      Worklet.prototype.addModule = addModule
      OfflineAudioContext.prototype.startRendering = render
    }
    const plain = await wav(song())
    same(await wav(song({ ...sweep, disabled: true })), plain, 'Avstängd kurva', 0)
    same(
      await wav(song({ points: [[5, 0.5]] })),
      await wav(song(undefined, { ...patch, cutoff: 800 })),
      'Mittvärde 800 Hz med LFO och filterenvelopp',
      0,
    )
    if (window.old) same(plain, await wav(song(), old), 'WAV utan kurva mot 0.24.0', 0)
    for (const rate of [44100, 48000]) {
      const frames = (seconds) => Math.round(seconds * rate)
      // One held gate, with an independent control sequence in Hz. No mixer,
      // curve scheduler, AudioParam or worklet is used by this reference.
      function reference(from, duration) {
        const out = new Float32Array(frames(duration))
        const core = new N5Core(rate, patch)
        core.on(1, 64, 1)
        for (let i = 0; i < out.length; i += 16) {
          const x = Math.min(1, Math.max(0, (from + (2 * i) / rate - 2) / 12))
          core.update({ ...patch, cutoff: 40 * 400 ** x })
          core.render(out, i, Math.min(i + 16, out.length))
        }
        return out.map((x) => x * 0.6)
      }
      // Keep the live player and message port but advance one deterministic
      // device clock. A long wall-clock pause cannot miss a loop iteration.
      async function live(song, from, duration, mode = 'timeline', region, change, audio = engine) {
        const { AudioContext, OfflineAudioContext, setInterval } = window
        const lead = frames(mode === 'timeline' ? 0.035 : 0.045)
        window.AudioContext = class extends OfflineAudioContext {
          constructor() {
            super(2, frames(duration) + lead, rate)
          }
          get state() {
            return this.done ? 'closed' : 'running'
          }
        }
        const ac = audio.unlock()
        window.OfflineAudioContext = class extends OfflineAudioContext {}
        let tick, editor
        window.setInterval = (fn) => {
          tick = fn
        }
        try {
          if (mode === 'timeline') await audio.play(song, from, false, undefined, region)
          else {
            let failed = false
            const target = song.tracks[0]
            const jam = mode === 'jam'
            const backing = mode === 'take' ? { ...song, tracks: [{ ...target, clips: [] }] } : song
            editor = audio.editorTransport(
              backing,
              () => target.clips[0].sound,
              from,
              mode !== 'editor',
              false,
              false,
              () => {
                failed = true
              },
              region ?? { offset: from * 4, length: duration * 8 },
              target,
              jam,
              'a',
            )
            for (let i = 0; i < 500 && !failed && !Number.isFinite(editor.time()); i++)
              await new Promise((ok) => setTimeout(ok, 10))
            if (failed || !Number.isFinite(editor.time())) throw Error('Kunde inte starta editorn')
          }
          const pauses = [ac.suspend(0.01)]
          if (region || change) for (let t = 0.05; t < duration; t += 0.05) pauses.push(ac.suspend(t))
          const rendering = ac.startRendering()
          for (const pause of pauses) {
            await pause
            tick?.()
            change?.(ac.currentTime, audio, editor)
            await ac.resume()
          }
          return (await rendering).getChannelData(0).subarray(lead)
        } finally {
          editor?.stop()
          ac.done = true
          audio.halt()
          Object.assign(window, {
            AudioContext,
            OfflineAudioContext,
            setInterval,
          })
        }
      }
      const full = await live(p, 0, 8)
      same(full, reference(0, 8), rate + ' Fyra takter, första och sista värdet hålls')
      if (rate === 44100) same(full, exported, 'Uppspelning mot WAV')
      if (rate === 44100) {
        const x = (2 * (16 * 555 + 1)) / rate
        const punch = song(
          {
            points: [
              [x - 0.0001, 0],
              [x, 1],
            ],
          },
          patch,
          { ...clip, len: 1 },
        )
        same(await live(punch, 0, 0.5), await wav(punch), 'Snabb övergång vid inspelningsstart')
      }
      if (window.old)
        same(
          await live(song(), 0, 1),
          await live(song(), 0, 1, 'timeline', undefined, undefined, old),
          rate + ' Ingen kurva mot 0.24.0',
          0,
        )
      const seek = reference(8, 2)
      for (const mode of ['timeline', 'editor', 'take', 'jam'])
        same(await live(p, 8, 2, mode), seek, rate + ' Insteg utan dubbla anslag, ' + mode)
      const repeated = song(
        {
          points: [
            [3, 0],
            [4, 1],
          ],
        },
        patch,
        {
          ...clip,
          start: 3,
          len: 1,
          sound: { ...sound, notes: [[0, 64, 2]], beats: 1 },
        },
      )
      for (const mode of ['timeline', 'editor']) {
        const region = mode === 'timeline' ? { start: 3, end: 4 } : { offset: 0, length: 4 }
        const loop = await live(repeated, 3, 1.5, mode, region)
        for (const t of [0.5, 1])
          same(
            loop.slice(frames(t), frames(t + 0.5)),
            loop.slice(0, frames(0.5)),
            rate + ' Återgång till första värdet i ' + mode + ' ' + t,
          )
      }
      // Enabling and removing automation must preserve oscillator phase.
      const fixed = song({ points: [[0, 1]] })
      let step = 0
      const changed = await live(song(), 0, 1.5, 'timeline', undefined, (time, audio) => {
        if (!step && time >= 0.4) {
          audio.mixChange(fixed)
          step++
        } else if (step === 1 && time >= 0.9) {
          audio.mixChange(song())
          step++
        }
      })
      same(
        changed.slice(frames(0.6), frames(0.8)),
        (await live(fixed, 0, 1)).slice(frames(0.6), frames(0.8)),
        rate + ' Aktivera mitt i en ton',
      )
      same(
        changed.slice(frames(1.2)),
        (await live(song(), 0, 1.5)).slice(frames(1.2)),
        rate + ' Radera mitt i en ton',
      )
    }
    return { checks, failures }
  })
  console.log({ prior, ...result })
  assert.deepEqual(errors, [])
  assert.deepEqual(result.failures, [])
  await page.evaluate(() => {
    const start = OscillatorNode.prototype.start
    window.hits = []
    window.moves = []
    const post = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (data, ...args) {
      if (data?.type === 'hits') window.hits.push(...data.hits)
      if (data?.type === 'patch') window.moves.push(data.patch.cutoff)
      return post.call(this, data, ...args)
    }
    OscillatorNode.prototype.start = function (when) {
      if (window.step === undefined) {
        const ac = this.context
        Object.defineProperty(ac, 'outputLatency', { value: ac.outputLatency })
        const origin = when + 2.4 + ac.baseLatency + ac.outputLatency
        window.step = -16
        Object.defineProperty(ac, 'currentTime', { get: () => origin + window.step * 0.15 })
      }
      return start.call(this, when)
    }
    window.showPattern()
  })
  page.setDefaultTimeout(5000)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await click('Spela in filter')
  await click('Spela in instrument')
  await page.waitForFunction(() => window.step === -16)
  const dial = page.getByRole('slider', { name: 'Filterfrekvens', exact: true })
  await dial.press('End')
  assert.equal(await dial.inputValue(), '1600')
  await page.evaluate(() => (window.step = 2))
  const box = await dial.boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 10, y)
  await page.waitForFunction(() => window.moves.length)
  await page.evaluate(() => (window.step = 7))
  await page.mouse.move(x + 25, y)
  await page.waitForFunction(() => window.moves.length >= 2)
  await page.evaluate(() => (window.step = 8.1))
  await page.getByRole('button', { name: 'Spela in instrument', exact: true }).waitFor()
  await page.mouse.move(x + 50, y)
  await page.mouse.up()
  await click('Spara ändringar')
  const take = await page.evaluate(() => ({ ...window.saved, hits: window.hits, moves: window.moves }))
  assert.deepEqual(take.sound.notes, [[0, 64, 16]])
  assert.equal(take.hits.length, 1)
  assert.equal(take.hits[0].monitor, true)
  assert.deepEqual(take.moves, [2660, 4260])
  const points = take.automation.Filterfrekvens.points
  for (const [at, hz] of [
    [5.5, 2660],
    [6.75, 4260],
  ]) {
    const change = points.find(([x]) => Math.abs(x - at) < 1e-8)
    assert.ok(change && Math.abs(40 * 400 ** change[1] - hz) < 1e-8)
  }
  assert.deepEqual(points.slice(-2), [
    [7, 0.5],
    [8, 1],
  ])
  assert.equal(take.patch.cutoff, 1600)
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.close()
}
