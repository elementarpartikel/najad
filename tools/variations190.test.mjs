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
const { fresh, clip, track, meters, barLength, transpose } = await load('music')
const { sounding } = await load('sounding')
const { variation, instruments, wholePhrase } = await load('variations')
const { projectState, projectReducer } = await load('projectState')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive } = await load('storage')

const harmony = {
  kind: 2,
  name: 'C · G · Am · F',
  category: 'Ackord',
  beats: 16,
  notes: [
    [48, 52, 55],
    [55, 59, 62],
    [57, 60, 64],
    [53, 57, 60],
  ].flatMap((a, i) => a.map((n) => [16 * i, n, 15.8])),
}
const span = (start, len, symbol = 'C') => ({ start, len, symbol, status: 'verified' })

test('Bas följer höger del, upptakt, loop och byte av tonart exakt en gång', async () => {
  for (const tonality of ['Ingen tonart', 'D dur', 'F♯ dur', 'G moll']) {
    const source = { ...clip(harmony, 9.25, 120, 16), offset: 8 }
    const p = { ...fresh(), tonality, tracks: [track(2, [source])] }
    const spans = sounding(p, p.tracks[0].id, 9.25, 25.25)
    const result = variation(p, { start: 9.25, end: 25.25 }, spans, 'Bas', 'Kontrabas', [0, 0, 0, 0])
    const reopened = await openArchive(await archive(result.song))
    const [c] = reopened.tracks[1].clips
    assert.deepEqual(c, result.clips[0])
    assert.equal(c.start, 9.25)
    assert.deepEqual(
      c.sound.notes.filter(([x]) => x % 16 === 0).map(([, n]) => (n + transpose(p)) % 12),
      [9, 5, 0, 7].map((n) => (n + transpose(p) + 12) % 12),
    )
    assert.deepEqual(reopened.tracks[0].clips[0], source)
    assert.equal(wholePhrase(source), false)
  }
})

test('Alla taktarter, stämmor och klanger kan sparas, låsas över klippgränsen och ångras', async () => {
  for (const meter of meters) {
    const p = { ...fresh(), bpm: 120, meter }
    const bar = barLength(p),
      split = Math.floor(32 / bar),
      count = split + 2
    if (meter === '5/4') assert.equal(split, 6)
    if (meter === '6/8') assert.equal((4 * bar * 60) / p.bpm, 6)
    const range = { start: 1, end: 1 + count * bar }
    const spans = Array.from({ length: count }, (_, i) => span(1 + i * bar, bar, 'Bmaj7'))
    for (const [part, voices] of Object.entries(instruments))
      for (const voice of voices) {
        const make = (v) =>
          variation(
            p,
            range,
            spans,
            part,
            voice,
            Array.from({ length: count }, (_, i) => (i === split ? 0 : v)),
          )
        const first = make(0),
          next = make(1)
        assert.equal(first.clips.length, 2)
        assert.equal(next.clips[0].len, split * bar)
        assert.equal(next.clips[1].start, 1 + split * bar)
        assert.notDeepEqual(first.clips[0].sound.notes, next.clips[0].sound.notes)
        const locked = (r) => r.clips[1].sound.notes.filter(([x]) => x < bar * 4)
        assert.deepEqual(locked(first), locked(next))
        for (const v of [next, make(2), make(3)])
          for (const c of v.clips) {
            assert(c.sound.notes.length <= 512 && c.sound.beats <= 32)
            assert(
              c.sound.notes.every(([x, n, d]) => n >= 0 && n <= 127 && x >= 0 && x + d <= c.len * 4 + 1e-8),
            )
          }
        const state = projectReducer(projectState(p), { type: 'commit', song: next.song, at: 0, key: '' })
        const undo = projectReducer(state, { type: 'undo' })
        assert.equal(undo.song, p)
        assert.equal(projectReducer(undo, { type: 'redo' }).song, next.song)
        const saved = await openArchive(await archive(next.song))
        assert.deepEqual(saved.tracks[0].clips, next.clips)
      }
  }
})

test('Kopian kan varieras utan att påverka versen eller ersätta dolda toner', () => {
  const verse = clip(harmony, 0, 120),
    chorus = clip(harmony, 16, 120)
  const p = { ...fresh(), tracks: [track(2, [verse, chorus])] }
  const spans = sounding(p, p.tracks[0].id, 16, 32)
  const make = (c) => variation(p, { start: 16, end: 32 }, spans, 'Komp', 'Flygel', [1, 2, 3, 1], c)
  const result = make(chorus)
  assert.equal(result.song.tracks.length, 1)
  assert.equal(result.song.tracks[0].clips[0], verse)
  assert.notDeepEqual(result.clips[0].sound.notes, verse.sound.notes)
  assert.equal(p.tracks[0].clips[1], chorus)
  for (const partial of [
    { offset: 1 },
    { len: 12 },
    { len: 32 },
    { sound: { ...harmony, notes: [[62, 60, 4]] } },
  ])
    assert.throws(() => make({ ...chorus, ...partial }), /nytt spår/)
})
test('Pauser förblir tysta, överlapp, för täta takter och fulla projekt avvisas helt', () => {
  const p = fresh(),
    range = { start: 0, end: 8 }
  const create = (spans, song = p) => variation(song, range, spans, 'Komp', 'Flygel', [])
  assert.throws(() => create([{ status: 'overlap' }]), /överlappar/)
  const spans = [{ start: 0, len: 4, status: 'rest', symbol: '' }, span(4, 4)]
  assert(create(spans).clips[0].sound.notes.every(([x]) => x >= 16))
  const tracks = Array.from({ length: 128 }, () => track(2))
  assert.throws(() => create(spans, { ...p, tracks }), /128/)
  assert.equal(tracks.length, 128)
  const dense = Array.from({ length: 171 }, (_, i) => span(i * 0.02, 0.02))
  assert.throws(() => create(dense), /512/)
  assert.equal(create([...dense.slice(0, 170), span(4, 4)]).clips.length, 2)
  assert.throws(
    () =>
      create(spans, { ...p, tracks: [{ ...track(2), automation: { Volym: { points: [[100001, 1]] } } }] }),
    /automation/,
  )
})

test('Kortaste lagringsbara ackordet finns kvar även med förkortat anslag', () => {
  const notes = [48, 52, 55].map((n) => [0, n, 0.01]).concat([55, 59, 62].map((n) => [8, n, 4]))
  const c = clip({ ...harmony, beats: 4, notes, name: 'Kort C och G' }, 0, 120)
  const p = { ...fresh(), tracks: [track(2, [c])] }
  const spans = sounding(p, p.tracks[0].id, 0, 4)
  const proposal = variation(p, { start: 0, end: 4 }, spans, 'Komp', 'Poly Pluck', [0], c)
  const result = proposal.clips[0].sound.notes
  assert.deepEqual(
    result.slice(0, 3).map(([x, n, d]) => [x, n, d]),
    notes.slice(0, 3),
  )
  assert.equal(result.length, 6)
})

test('Ingen extra takt eller för kort ackorddel vid flyttalsbrus på gränsen', () => {
  const c = { ...clip(harmony, 0, 120, 8), offset: 4.00000004 }
  const p = { ...fresh(), tracks: [track(2, [c])] }
  const spans = sounding(p, p.tracks[0].id, 0, 8)
  const proposal = variation(p, { start: 0, end: 8 }, spans, 'Bas', 'Kontrabas', [0, 0])
  assert.deepEqual(
    proposal.clips[0].sound.notes.map(([x, n]) => [x, n]),
    [
      [0, 43],
      [8, 43],
      [16, 45],
      [24, 45],
    ],
  )
})
