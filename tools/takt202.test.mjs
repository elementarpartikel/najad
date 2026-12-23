import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const old = process.env.NAJAD_COMPARE_0201 === '1'
const load = (name) => server.ssrLoadModule((old ? '/checks/src-0201/src/' : '/src/') + name + '.ts')
const { fresh, clip, track, meters, barLength } = await load('music')
const { sounding } = await load('sounding')
const { barCount, variation, instruments } = await load('variations')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive } = await load('storage')
const symbols = ['C', 'G', 'Am', 'F']
const keys = [
  [48, 52, 55],
  [55, 59, 62],
  [57, 60, 64],
  [53, 57, 60],
]
const chord = (i, start, duration) => keys[i].map((n) => [start, n, duration])
const sound = (bar) => ({
  name: symbols.join(' · '),
  category: 'Ackord',
  kind: 2,
  beats: 4 * bar,
  notes: keys.flatMap((_, i) => chord(i, i * bar * 4, bar * 4)),
})
const project = (
  meter,
  at,
  offset = 0,
  len = 4 * barLength({ meter }),
  pattern = sound(barLength({ meter })),
) => ({
  ...fresh(),
  meter,
  tracks: [track(2, [{ ...clip(pattern, at, 100, len), offset }])],
})
const read = (p, range) => sounding(p, p.tracks[0].id, range.start, range.end)
const shown = (spans) => spans.filter((s) => !s.barFragment).map((s) => s.symbol || s.status)
const propose = (p, range, spans, part) => variation(p, range, spans, part, instruments[part][0], [])

test('Fri flytt åt båda håll ger samma ackord, utan extra anslag eller tom sluttakt', async () => {
  for (const meter of meters) {
    const bar = barLength({ meter })
    for (const drift of [0.001, 0.002, 0.05, 0.0625, -0.001, -0.002, -0.05, -0.0625]) {
      const start = drift < 0 ? bar : 0
      const end = start + 4 * bar
      const p = project(meter, start + drift)
      const source = structuredClone(p)
      for (const range of [
        { start, end },
        { start, end: end + Math.max(0, drift) },
      ]) {
        const spans = read(p, range)
        // The raw map still covers every beat exactly where it sounded.
        assert(Math.abs(spans.reduce((sum, s) => sum + s.len, 0) - (range.end - start)) < 1e-8)
        if (drift > 0) {
          assert.equal(spans[0].status, 'rest')
          assert.equal(spans[1].start, drift)
          assert.equal(spans[2].symbol, 'C')
          assert.equal(spans[2].start, bar)
        }
        if (old) assert(shown(spans).length > 4)
        else {
          assert.deepEqual(shown(spans), symbols)
          assert.equal(barCount(p, range, spans), 4)
        }
        for (const part of Object.keys(instruments)) {
          if (old && Math.abs(drift) < 0.0025) {
            assert.throws(() => propose(p, range, spans, part), /för kort ackord/)
            continue
          }
          const result = propose(p, range, spans, part)
          const { notes } = result.clips[0].sound
          const pulse = meter === '6/8' ? 1.5 : 1
          const perBar = part === 'Komp' ? 3 : Math.ceil(bar / (part === 'Bas' ? 2 * pulse : pulse))
          if (old) assert(notes.length > 4 * perBar)
          else {
            assert.equal(result.clips.length, 1)
            assert.equal(result.clips[0].len, 4 * bar)
            assert.equal(notes.length, 4 * perBar)
            assert(notes.every(([, , d]) => d > 0.25))
            for (let i = 0; i < 4; i++) {
              assert(Math.abs(notes[i * perBar][0] / 4 - i * bar - Math.max(0, drift)) < 1e-8)
              if (part === 'Bas') assert.equal(notes[i * perBar][1], [36, 43, 45, 41][i])
            }
            if (drift === 0.05 && range.end === end) {
              const reopened = await openArchive(await archive(result.song))
              assert.deepEqual(reopened.tracks[0], source.tracks[0])
              assert.deepEqual(reopened.tracks[1].clips, result.clips)
            }
          }
        }
      }
      assert.deepEqual(p, source)
    }
  }
})

test('Avsnitt mitt i upprepningen och förskjutet mönster får inte en lös ackordbit i kanten', () => {
  for (const [at, offset, start, end, want] of [
    [0.001, 0, 4, 16, ['G', 'Am', 'F']],
    [3.999, 0, 4, 20, symbols],
    [0, 0.001, 0, 16, symbols],
    [0, 3.999, 0, 16, ['G', 'Am', 'F', 'C']],
    [0, 0, 0, 16.001, symbols],
    [0.002, 0, 0, 32.002, [...symbols, ...symbols]],
  ]) {
    const p = project('4/4', at, offset, 32)
    const range = { start, end }
    const spans = read(p, range)
    if (old) assert.throws(() => propose(p, range, spans, 'Bas'), /för kort ackord/)
    else {
      assert.deepEqual(shown(spans), want)
      assert.equal(propose(p, range, spans, 'Bas').clips[0].sound.notes.length, 2 * want.length)
    }
  }
})

test('Ett klippsnitt på taktstrecket ger samma läsning som före delning', () => {
  for (const drift of [-0.001, 0.001]) {
    const range = { start: 4, end: 20 }
    const p = project('4/4', range.start + drift)
    const [source] = p.tracks[0].clips
    const at = 8 - source.start
    p.tracks[0].clips = [
      { ...source, len: at },
      { ...clip(source.sound, 8, 100, source.len - at), offset: at },
    ]
    const spans = read(p, range)
    if (old) assert.throws(() => propose(p, range, spans, 'Bas'), /för kort ackord/)
    else {
      assert.deepEqual(shown(spans), symbols)
      assert.equal(propose(p, range, spans, 'Bas').clips[0].sound.notes.length, 8)
    }
  }
})

test('Lång tystnad fram till eller från en förskjuten takt ger bara hela pausen', () => {
  for (const [at, expected] of [
    [4.05, ['rest', ...symbols]],
    [0, ['C', 'G', 'Am', 'F', 'rest']],
  ]) {
    const p = project('4/4', at, 0, at ? 16 : 15.95)
    const range = { start: 0, end: at ? 20.05 : 20 }
    const spans = read(p, range)
    if (old) assert(shown(spans).length > 5)
    else {
      assert.deepEqual(shown(spans), expected)
      assert.equal(barCount(p, range, spans), 5)
      assert.equal(propose(p, range, spans, 'Bas').clips[0].sound.notes.length, 8)
    }
  }
})

test('Fritt spelade ackord som hålls över taktstrecket skiljs från nya anslag', () => {
  const range = { start: 0, end: 8 }
  for (const [at, len] of [
    [3.998, 0.2],
    [3.999, 0.01],
    [3.991, 0.01],
    [4.002, 0.0025],
    [4, 0.0025],
  ]) {
    const pattern = {
      ...sound(2),
      name: 'Prov',
      notes: [
        ...chord(0, 0, at * 4),
        ...chord(1, at * 4, len * 4),
        ...chord(3, (at + len) * 4, (8 - at - len) * 4),
      ],
    }
    const p = project('4/4', 0, 0, 8, pattern)
    const spans = read(p, range)
    if (old && at !== 4) assert.throws(() => propose(p, range, spans, 'Bas'), /för kort ackord/)
    else {
      assert.deepEqual(shown(spans), ['C', 'G', 'F'])
      const comp = propose(p, range, spans, 'Komp').clips[0].sound.notes
      assert.equal(comp.length, 9)
      assert.equal(comp[3][1], 55)
      if (len === 0.0025) assert.equal(comp[3][2], 0.01)
    }
  }
  const replay = {
    ...sound(2),
    name: 'Omspel',
    notes: [...chord(0, 0, 16), ...chord(0, 16, 0.01), ...chord(3, 16.01, 15.99)],
  }
  const p = project('4/4', 0, 0, 8, replay)
  assert.deepEqual(shown(read(p, range)), ['C', 'C', 'F'])
})

test('Verkliga korta ackord, pauser, överlapp och större upptakter bevaras', () => {
  const range = { start: 0, end: 8 }
  const pattern = {
    ...sound(2),
    name: 'Egen',
    notes: [
      ...chord(0, 0, 15.98),
      ...chord(1, 15.99, 0.01),
      ...chord(2, 16, 0.01),
      ...chord(3, 16.02, 15.98),
    ],
  }
  const p = project('4/4', 0, 0, 8, pattern)
  const spans = read(p, range)
  assert.deepEqual(shown(spans), ['C', 'rest', 'G', 'Am', 'rest', 'F'])
  const notes = propose(p, range, spans, 'Komp').clips[0].sound.notes
  assert.equal(notes.length, 12)
  assert.deepEqual(
    notes.slice(3, 9).map((n) => n[2]),
    Array(6).fill(0.01),
  )
  const early = project('4/4', 0.0626)
  assert.deepEqual(shown(read(early, range)), ['rest', 'C', 'C', 'G'])
  p.tracks[0].clips.push(clip(sound(4), 7.999, 100))
  const overlap = read(p, range)
  assert.equal(shown(overlap).at(-1), 'overlap')
  assert.throws(() => propose(p, range, overlap, 'Bas'), /överlappar/)
})
