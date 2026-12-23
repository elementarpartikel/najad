import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const { fresh, clip, track, find, meters, barLength } = await load('music')
const { sounding, sources, chordTones } = await load('sounding')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive } = await load('storage')

const triad = (pitches, at = 0, len = 16) => pitches.map((n) => [at, n, len])
const sound = (notes, beats = 4, name = 'Eget') => ({
  kind: 2,
  name,
  category: 'Ackord',
  notes,
  beats,
})
const four = sound(
  [
    [48, 52, 55],
    [55, 59, 62],
    [57, 60, 64],
    [53, 57, 60],
  ].flatMap((keys, i) => triad(keys, i * 16, 15.8)),
  16,
  'C · G · Am · F',
)
const part = (s, at = 0, offset = 0, len = s.beats) => ({
  ...clip(s, at, 120, len),
  offset,
})
const song = (...clips) => ({
  ...fresh(),
  bpm: 120,
  tracks: [track(2, clips)],
})
const read = (p, start = 0, end = 4, id) => sounding(p, p.tracks[0].id, start, end, id)
const symbols = (spans) => spans.map((s) => s.symbol || s.status)

test('Delat komp, upprepning, tonartsbyte och NAJ1 följer klingande del av mönstret', async () => {
  const p = song(part(four, 2, 0, 8), part(four, 10, 8, 24))
  assert.deepEqual(symbols(read(p, 10, 18)), ['Am', 'F'])
  assert.deepEqual(symbols(read(p, 10, 34)), ['Am', 'F', 'C', 'G', 'Am', 'F'])
  p.tonality = 'D dur'
  const reopened = await openArchive(await archive(p))
  assert.deepEqual(symbols(read(reopened, 10, 34)), ['Bm', 'G', 'D', 'A', 'Bm', 'G'])
  reopened.tonality = 'Ingen tonart'
  assert.deepEqual(symbols(read(reopened, 10, 18)), ['Am', 'F'])
})

test('Fri delning mitt i takt tar med redan klingande toner, upptakt och förskjutning', () => {
  const p = song(part(four, 0.125, 9.375, 6.625))
  assert.deepEqual(
    read(p, 0, 8).map((s) => [s.start, s.len, s.symbol || s.status]),
    [
      [0, 0.125, 'rest'],
      [0.125, 2.625, 'Am'],
      [2.75, 1.25, 'F'],
      [4, 2.75, 'F'],
      [6.75, 1.25, 'rest'],
    ],
  )
  for (const residue of [-4e-8, -1e-10, 0, 1e-10, 4e-8]) {
    const spans = read(song(part(four, 0, 8 + residue)), 0, 8)
    assert.deepEqual(symbols(spans), ['Am', 'F'])
    assert.deepEqual(
      spans.map((s) => [s.start, s.len]),
      [
        [0, 4],
        [4, 4],
      ],
    )
  }
  const held = sound([...triad([48, 52, 55], 0, 20)], 8, 'C · –')
  assert.deepEqual(symbols(read(song(part(held)), 4, 8)), ['C', 'rest'])
  const single = sound([...triad([48, 52]), [0, 55, 20]], 8, 'C · –')
  assert.deepEqual(symbols(read(song(part(single)), 4, 8)), ['unknown', 'rest'])
})

test('Verifierad omvändning och brutet komp skiljs från lös melodi, förslag och paus', () => {
  const arpeggio = [
    [0, 52, 1.9],
    [2, 55, 1.9],
    [4, 60, 1.9],
    [6, 55, 1.9],
    [8, 52, 1.9],
    [10, 55, 1.9],
    [12, 60, 1.9],
    [14, 55, 1.9],
  ]
  const p = song(part(sound(arpeggio, 8, 'C/E · –')))
  p.tonality = 'F dur'
  assert.deepEqual(read(p, 0, 8), [
    { start: 0, len: 4, symbol: 'F/A', status: 'verified' },
    { start: 4, len: 4, symbol: '', status: 'rest' },
  ])
  assert.deepEqual(chordTones('F/A'), [5, 9, 0])
  assert.deepEqual(chordTones('Bm7♭5'), [11, 2, 5, 9])
  assert.deepEqual(chordTones('–'), [])
  assert.deepEqual(symbols(read(p, 0, 0.4)), ['unknown'])
  const [guess] = read(song(part(sound(arpeggio))))
  assert.equal(guess.status, 'suggested')
  assert.equal(guess.symbol, 'C')
  const changed = sound([...triad([48, 52, 55], 0, 8), ...triad([55, 59, 62], 8, 8)], 4, 'C')
  assert.deepEqual(symbols(read(song(part(changed)))), ['C', 'G'])
})

test('Spårval, överlapp och tomrum blandar inte källor', () => {
  const a = part(four, 0, 0, 4)
  const b = part(four, 2, 8, 4)
  const p = song(a, b)
  p.tracks.push(track(2, [part(four, 0, 12, 4)]))
  const options = sources(p, 0, 6)
  assert.deepEqual(
    options.map((s) => s.clipId),
    [undefined, a.id, b.id, undefined],
  )
  assert.deepEqual(symbols(read(p)), ['C', 'overlap'])
  assert.deepEqual(symbols(read(p, 0, 4, a.id)), ['C'])
  assert.deepEqual(symbols(read(p, 0, 4, b.id)), ['rest', 'Am'])
  assert.deepEqual(symbols(sounding(p, options.at(-1).trackId, 0, 4)), ['F'])
  assert.equal(sources(p, 0, 2).length, 2)
})

test('Ljudloopar får förslag med en förskjutning. Sampler, trummor och egna ljud saknar underlag.', () => {
  const rain = find('Rain Neon')
  const p = song(part({ ...rain, loopPitch: 'auto' }, 0, 12, 8))
  p.tonality = 'E moll'
  const auto = read(p, 0, 8)
  assert.deepEqual(symbols(auto), ['B', 'Em'])
  assert(auto.every((s) => s.status === 'suggested'))
  p.tracks[0].clips[0].sound.loopPitch = 0
  assert.deepEqual(symbols(read(p, 0, 8)), ['A', 'Dm'])
  for (const s of [
    { ...four, sampler: { file: 'test' } },
    { ...four, kind: 0 },
    { ...rain, file: 'user-test' },
  ]) {
    const other = song(part(s))
    assert.deepEqual(sources(other, 0, 4), [])
    assert.deepEqual(symbols(read(other)), ['unknown'])
  }
})

test('Alla taktarter läser 64 takter och respekterar mönstrets ursprungliga takt efter byte', () => {
  for (const meter of meters) {
    const bar = barLength({ meter })
    const p = song(part(sound(triad([48, 52, 55], 0, bar * 4), bar, 'C'), 0, 0, bar * 64))
    p.meter = meter
    const result = read(p, 0, bar * 64)
    assert.equal(result.length, 64)
    assert(result.every((s, i) => s.start === i * bar && s.len === bar && s.symbol === 'C'))
  }
  assert.deepEqual(symbols(read({ ...song(part(four)), meter: '5/4' }, 0, 5)), ['C', 'G'])
})

test('Motrytm ger ett verifierat ackord i varje taktart, enbart tyst utsnitt ger paus', () => {
  for (const meter of meters) {
    const bar = barLength({ meter })
    const notes = []
    for (let x = 2; x < bar * 4; x += meter === '6/8' ? 6 : 4) notes.push(...triad([48, 52, 55], x, 1.45))
    const p = { ...song(part(sound(notes, bar, 'C'))), meter }
    assert.deepEqual(read(p, 0, bar), [{ start: 0, len: bar, symbol: 'C', status: 'verified' }])
    assert.deepEqual(symbols(read(p, 0, 0.5)), ['rest'])
  }
})

test('Extremt tät upprepning begränsas som helhet och ensam bas ger inget ackord', () => {
  const notes = Array.from({ length: 512 }, (_, i) => [(i % 256) / 64, 36, 0.01])
  const p = song(part(sound(notes, 1), 0, 0, 320))
  const first = read(p, 0, 1)
  assert.equal(first.length, 512)
  assert(first.every((s) => !s.symbol && !s.limited))
  assert.equal(read(p, 0, 64).length, 32768)
  assert.deepEqual(read(p, 0, 320), [{ start: 0, len: 320, symbol: '', status: 'unknown', limited: true }])
  assert.deepEqual(symbols(read(song(part(sound([[0, 36, 16]]))))), ['unknown'])
  assert.deepEqual(symbols(read(song(part(sound([]))))), ['rest'])
})
