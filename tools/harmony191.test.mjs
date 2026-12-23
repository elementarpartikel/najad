import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const old = process.env.NAJAD_COMPARE_0190 === '1'
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (name) => server.ssrLoadModule((old ? '/checks/src-0190/src/' : '/src/') + name + '.ts')
const { fresh, clip, track, find, meters, barLength } = await load('music')
const { sounding, sources } = await load('sounding')
const { editedPattern, patternTitle } = await load('patternTitle')
const { variation } = await load('variations')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive } = await load('storage')

const chord = (name, notes, beats = 4) => ({ kind: 2, category: 'Ackord', name, notes, beats })
const play = (sound, start, len = sound.beats, offset = 0) => ({ ...clip(sound, start, 120, len), offset })
const song = (...clips) => ({ ...fresh(), bpm: 120, tracks: [track(2, clips)] })
const read = (p, start = 0, end = 8, id) => sounding(p, p.tracks[0].id, start, end, id)
const symbols = (spans) => spans.map((s) => s.symbol || s.status)
const bass = (p) =>
  variation(p, { start: 0, end: 8 }, read(p), 'Bas', 'Funkbas', []).clips[0].sound.notes.map((n) => n[1])
const arpeggio = (name, keys, beats = 4) =>
  chord(
    name,
    Array.from({ length: beats * 2 }, (_, i) => [i * 2, keys[i % keys.length], 1.9]),
    beats,
  )
const c = arpeggio('C', [48, 52, 55, 52])

test('Ett taktstreck i ett brutet C får inte byta sista basslaget till E', async () => {
  const p = song(play(c, 1))
  assert.deepEqual(symbols(read(p, 1, 5)), ['C'])
  assert.deepEqual(symbols(read(p, 1, 1.4)), ['unknown'])
  assert.deepEqual(symbols(read(p, 4.975, 5)), ['rest'])
  const spans = read(p)
  assert.deepEqual(
    spans.map((s) => [s.start, s.len]),
    [
      [0, 1],
      [1, 3],
      [4, 1],
      [5, 3],
    ],
  )
  assert.deepEqual(symbols(spans), ['rest', 'C', old ? 'Em' : 'C', 'rest'])
  assert.equal(spans[2].status, old ? 'suggested' : 'verified')
  assert.deepEqual(bass(p), [36, 36, old ? 40 : 36])
  p.tonality = 'D dur'
  const reopened = await openArchive(await archive(p))
  assert.deepEqual(symbols(read(reopened)), ['rest', 'D', 'D', 'rest'])
  assert.equal(read(reopened)[2].status, old ? 'suggested' : 'verified')
  assert.deepEqual(bass(reopened), [36, 36, 36])
})

test('Två växlande treklanger får inte tillsammans verifiera ett tidigare septimackord', async () => {
  const initial = chord(
    'Am7',
    [0, 4, 8, 12].flatMap((x) => [57, 60, 64, 67].map((n) => [x, n, 3.1])),
  )
  const p = song(play(initial, 0))
  assert.deepEqual(symbols(read(p, 0, 4)), ['Am7'])
  const changed = { ...initial, notes: initial.notes.filter(([x, n]) => n !== (x < 8 ? 57 : 67)) }
  const saved = editedPattern(initial, changed, p)
  assert.equal(saved.name, old ? 'Am7' : 'Redigerade ackord')
  assert.equal(editedPattern(initial, { ...changed, name: 'Eget' }, p).name, 'Eget')
  for (const s of [changed, saved]) {
    const reopened = await openArchive(await archive(song(play(s, 0))))
    const chords = read(reopened, 0, 4).filter((s) => s.symbol)
    assert.deepEqual(symbols(chords), old ? ['Am7'] : ['C', 'C', 'Am', 'Am'])
    assert.deepEqual(bass(reopened), old ? [45, 45] : [36, 36, 45, 45])
    reopened.tonality = 'D dur'
    assert.equal(patternTitle(reopened.tracks[0].clips[0].sound, reopened), old ? 'Bm7' : 'Redigerade ackord')
    assert.equal(patternTitle({ ...s, name: 'Am7 · mitt solo' }, reopened), 'Am7 · mitt solo')
    assert.equal(patternTitle({ ...s, name: 'Am9' }, reopened), 'Am9')
  }
})

test('Helt tysta delar vid taktstrecket ger inga extra basanslag', () => {
  for (const s of [
    c,
    { ...c, name: 'Melodi' },
    chord(
      'C',
      [48, 52, 55].map((n) => [0, n, 15.8]),
    ),
  ]) {
    const tail = song(play(s, 0.02))
    assert.deepEqual(symbols(read(tail)), ['rest', 'C', 'rest', 'rest'])
    assert.deepEqual(bass(tail), [36, 36])
    const lead = song(play({ ...s, notes: s.notes.map(([x, n, d]) => [x + 1, n, d]) }, 3.8))
    assert.deepEqual(symbols(read(lead)), ['rest', 'rest', 'C', 'rest'])
    assert.deepEqual(bass(lead), [36, 36])
  }
})

test('Upptakt, loop och omvändning i alla taktarter följer den hörbara figuren', () => {
  for (const meter of meters) {
    const bar = barLength({ meter })
    const inversion = arpeggio('Cmaj7/E', [52, 55, 59, 60, 59, 55], bar)
    const p = { ...song(play(inversion, 0.25, 2 * bar)), meter, tonality: 'D dur' }
    const aligned = read(p, 0.25, 2 * bar + 0.25)
    assert.deepEqual(symbols(aligned), ['Dmaj7/F♯', 'Dmaj7/F♯'])
    const spans = read(p, 0, 3 * bar)
    if (old) assert(spans.some((s) => s.status === 'unknown'))
    else {
      assert.deepEqual(symbols(spans), ['rest', ...Array(4).fill('Dmaj7/F♯'), 'rest'])
      assert(spans.every((s) => !s.symbol || s.status === 'verified'))
    }
  }
})

test('Överlapp och klippgränser avgränsar alltid underlaget, även vid fri delning', () => {
  const a = play(c, 0.25, 4)
  const b = play(c, 0.65, 3.6, 0.4)
  const p = song(a, b)
  assert.deepEqual(
    sources(p, 0, 4).map((s) => s.clipId),
    [undefined, a.id, b.id],
  )
  assert.deepEqual(symbols(read(p, 0, 4)), ['rest', 'unknown', 'overlap'])
  assert.deepEqual(symbols(read(p, 0, 4, a.id)), ['rest', 'C'])
  assert.deepEqual(symbols(read(song(play(c, 0, 0.25, 3.5)), 0, 0.25)), ['unknown'])
  const loop = song(play({ ...find('Rain Neon'), loopPitch: 'auto' }, 0, 8, 12))
  loop.tonality = 'E moll'
  const spans = read(loop)
  assert.deepEqual(symbols(spans), ['B', 'Em'])
  assert(spans.every((s) => s.status === 'suggested'))
})
