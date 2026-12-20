import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const old = process.env.NAJAD_COMPARE_0181 === '1'
const root = old ? '/checks/src-0181/' : '/src/'
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (file) => server.ssrLoadModule(root + file + '.ts')
const { clip, library, fresh, find, keyNames } = await load('music')
const { compatibleLoop, loopLabel, clipKeyLabel, legacySpeed } = await load('loopKey')
const { analyzeHarmony, harmonySource, recordedBar } = await load('harmony')
const { chroma, frameSeconds } = await load('chroma')
const p = fresh()
const notes = [60, 64, 67].map((n) => [0, n, 12])
const basic = { kind: 3, name: 'Treklang', category: 'Test', notes, beats: 4 }

test('Samplerns grundtangent säger inget säkert om det egna ljudets tonhöjd', () => {
  for (const root of [24, 53, 60, 96]) {
    const c = clip(
      { ...basic, sampler: { file: 'inspelning', root, name: 'Eget ljud', loop: false } },
      0,
      100,
    )
    const song = { ...p, assets: { inspelning: new Blob(['prov']) } }
    assert.equal(harmonySource(song, c), old ? 'notes' : undefined)
    assert.equal(analyzeHarmony(song, c)[0]?.best?.name, old ? 'C' : undefined)
    if (old) assert.equal(analyzeHarmony(song, c)[0].uncertain, false)
  }
  assert.equal(analyzeHarmony(p, clip(basic, 0, 100))[0].best.name, 'C')
})

test('Korta C-ackord bedöms i sekunder för inspelningar och slag för biblioteksprofiler', () => {
  const rate = 44100
  const samples = Float32Array.from({ length: rate * 3 }, (_, i) =>
    notes.reduce(
      (sum, [, n]) => sum + 0.12 * Math.sin((2 * Math.PI * 440 * 2 ** ((n - 69) / 12) * i) / rate),
      0,
    ),
  )
  const { rows } = chroma([samples], rate)
  for (const bpm of [50, 80, 100, 120, 200]) {
    for (const seconds of [0.099, 0.1, 0.25, 0.299, 0.5, 0.599, 0.6]) {
      const beats = (seconds * bpm) / 60
      for (const start of [0, 2]) {
        const bar = recordedBar(rows, frameSeconds, start, seconds, beats)
        assert.equal(bar.best?.name, seconds < 0.1 || (old && beats < 0.5) ? undefined : 'C')
        if (beats < 1) assert(bar.uncertain)
      }
    }
  }
  assert.equal(analyzeHarmony(p, clip(find('Rain Neon'), 0, 100, 0.49))[0].best, undefined)
  const half = analyzeHarmony(p, clip(find('Rain Neon'), 0, 100, 0.5))[0]
  assert(half.best && half.uncertain)
})

test('Alla melodiska notmönster följer låten oavsett paket. Ingen fördel av enskilda paketetiketter.', () => {
  const patterns = library.filter((s) => s.notes?.length && !s.preset && s.beats && s.kind !== 0)
  assert.equal(patterns.length, 120)
  for (const tonality of keyNames.slice(1)) {
    const song = { ...p, tonality }
    assert.equal(
      patterns.filter((s) => compatibleLoop(s, song)).length,
      old ? (['C dur', 'A moll'].includes(tonality) ? 72 : 0) : 120,
    )
    assert(!library.some((s) => (s.kind === 0 || s.preset) && compatibleLoop(s, song)))
  }
  if (!old)
    for (const tonality of [undefined, ...keyNames]) {
      const song = { ...p, tonality }
      for (const s of patterns) {
        assert.deepEqual(
          analyzeHarmony(song, clip({ ...s, key: 'Am' }, 0, 100)),
          analyzeHarmony(song, clip({ ...s, key: undefined }, 0, 100)),
        )
      }
    }
})

test('Tempoberoende original behåller stjärnan endast vid ändrat tempo', () => {
  const sound = find('Bell Motif · Cathedral')
  assert(legacySpeed(sound, 100))
  assert.equal(harmonySource(p, clip(sound, 0, 100)), undefined)
  if (!old) {
    assert.equal(clipKeyLabel(sound, p), loopLabel(sound, p) + '*')
    assert.equal(clipKeyLabel(sound, { ...p, bpm: sound.bpm }), loopLabel(sound, p))
    assert.equal(clipKeyLabel({ ...sound, loopPitch: 0 }, p), loopLabel(sound, p))
  }
})
