import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const {
  barHits,
  drumColumn,
  makeBeat,
  maxBeats,
  parseBeat,
  readBeats,
  replaceBar,
  saveBeat,
  wholeBar,
  bankPrefix,
} = await server.ssrLoadModule('/src/beats.ts')

test('Rytmverktyg ger vanliga, redigerbara slag i samtliga taktarter', () => {
  for (const [meter, size] of Object.entries({ '4/4': 16, '3/4': 12, '6/8': 12, '2/4': 8, '5/4': 20 })) {
    for (let i = 0; i < 60; i++) {
      const seed = Math.imul(i, 0x9e3779b9) >>> 0
      const hits = makeBeat('create', [], meter, seed)
      assert.ok(hits.some(([x, n]) => x === 0 && n === 4))
      const original = JSON.stringify(hits)
      for (const action of ['create', 'vary', 'feel', 'fill']) {
        const density = (i % 6) + 1
        const next = makeBeat(action, hits, meter, seed, density)
        const label = [meter, action, seed].join(' ')
        assert.deepEqual(next, makeBeat(action, hits, meter, seed, density), label)
        assert.equal(JSON.stringify(hits), original, label)
        const beat = { name: label, meter, notes: next }
        assert.deepEqual(parseBeat(JSON.stringify(beat)), beat, label)
        assert.equal(new Set(next.map(([x, n]) => [x, Math.max(1, n)].join('-'))).size, next.length, label)
        if (action === 'create') assert.deepEqual(next, hits, label)
        if (action === 'feel') {
          const positions = (notes) => notes.map((hit) => hit.slice(0, 3))
          assert.deepEqual(positions(next), positions(hits), label)
          assert.notDeepEqual(next, hits, label)
        }
        if (action === 'vary' || action === 'fill') {
          assert.deepEqual(next.slice(0, hits.length), hits, label)
          if (action === 'vary') assert.equal(next.length, hits.length + density, label)
          else
            assert.ok(
              next.slice(hits.length).every(([x]) => x >= size - 4),
              label,
            )
        }
      }
    }
  }
})

test('Svaga MIDI-anslag förblir svaga och variation dubblerar inte sena slag', () => {
  const quiet = 1 / 127
  const hits = [
    [15.99, 4, 0.01, quiet],
    [15, 3, 1],
    [15, 2, 1],
    [15, 0, 1],
  ]
  const feel = makeBeat('feel', hits, '4/4', 123)
  assert.ok(feel[0][3] >= quiet && feel[0][3] <= 1.15 * quiet)
  const vary = makeBeat('vary', hits, '4/4', 123, 100)
  assert.ok(vary.slice(hits.length).every(([x]) => x < 15))
})

test('Hel takt krävs även i delade, korta och loopade klipp', () => {
  const allowed = (start, total, offset, length) => wholeBar(start, 16, total, { offset, length })
  assert.equal(allowed(0, 32, 0, 16), true)
  assert.equal(allowed(0, 32, 0, 15.99), false)
  assert.equal(allowed(0, 32, 0.1, 16), false)
  assert.equal(allowed(0, 32, 24, 24), true)
  assert.equal(allowed(16, 32, 24, 24), false)
  assert.equal(allowed(16, 32, 24, 32), true)
  assert.equal(allowed(16, 26, 0, 26), false)
})

test('Sena slag visas och kopieras i sin egen takt utan att spilla över', () => {
  const last = 15.999999999999998
  const notes = [
    [15.99, 3, 1],
    [last, 4, 1],
    [16, 1, 1],
    [32, 4, 1],
  ]
  assert.equal(drumColumn(15.99, 16, 48), 15)
  assert.equal(drumColumn(16, 16, 48), 16)
  const hits = barHits(notes, 0, 16)
  assert.deepEqual(hits, notes.slice(0, 2))
  assert.deepEqual(barHits(notes, 16, 16), [[0, 1, 1]])
  assert.deepEqual(replaceBar([], 0, 16, hits), hits)
  const copied = replaceBar(notes, 16, 16, hits)
  const dest = barHits(copied, 16, 16)
  assert.equal(dest.length, 2)
  assert.ok(dest[1][0] > 15.999999 && dest[1][0] < 16)
  assert.equal(copied[0], notes[0])
  assert.equal(copied[2], notes[3])
  assert.deepEqual(barHits(copied, 32, 16), [[0, 4, 1]])
})

const sample = {
  name: 'Min takt',
  meter: '4/4',
  notes: [
    [0, 4, 1, 1 / 127],
    [15.99, 0, 0.01, 1.5],
  ],
}
test('Trasiga eller manipulerade poster i Mina beats avvisas', () => {
  assert.deepEqual(parseBeat(JSON.stringify(sample)), sample)
  for (const raw of [null, '', 'null', 'x', '[]', '{', ' '.repeat(65536) + '{}'])
    assert.equal(parseBeat(raw), undefined)
  const invalid = (data) => assert.equal(parseBeat(JSON.stringify({ ...sample, ...data })), undefined)
  for (const name of [' ', 42, 'x'.repeat(37)]) invalid({ name })
  for (const meter of ['2/4', '7/8', '6/8', null]) invalid({ meter })
  for (const hit of [
    [16, 1, 1],
    [-1, 1, 1],
    [3, 5, 1],
    [0, 2.1, 1],
    [0, 2, 0],
    [0, 2, 1, 0],
    [0, 2, 1, 1.51],
    [0, 2, 1, null],
    [0, 2, 1, 1, 'file'],
    null,
  ])
    invalid({ notes: [hit] })
  invalid({ notes: [] })
  invalid({ notes: Array(513).fill([0, 2, 1]) })
})

test('Separata lokala rytmer, dubblettskydd och full lagring', () => {
  const entries = new Map([
    ['other', 'x'],
    [bankPrefix + 'x'.repeat(36), 'null'],
  ])
  const store = {
    get length() {
      return entries.size
    },
    key: (i) => [...entries.keys()][i],
    getItem: (k) => entries.get(k),
    setItem: (k, v) => entries.set(k, v),
  }
  assert.deepEqual(readBeats(store), [])
  const first = saveBeat(store, sample)
  assert.ok(first.id.startsWith(bankPrefix))
  assert.ok(saveBeat(store, { ...sample, name: 'MIN TAKT' }).error)
  assert.ok(saveBeat(store, { ...sample, name: ' Min takt ' }).error)
  assert.deepEqual(readBeats(store), [{ ...sample, id: first.id }])
  for (let i = 1; i < maxBeats; i++) assert.ok(saveBeat(store, { ...sample, name: 'Beat ' + i }).id)
  assert.ok(saveBeat(store, { ...sample, name: 'Fullt' }).error)
  entries.delete(first.id)
  assert.equal(readBeats(store).length, maxBeats - 1)
  store.setItem = () => {
    throw Error('QuotaExceededError')
  }
  assert.throws(() => saveBeat(store, sample), /QuotaExceededError/)
  assert.equal(readBeats(store).length, maxBeats - 1)
  assert.equal(entries.get('other'), 'x')
})
