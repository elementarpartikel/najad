import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const { Take, addNotes, keptNotes, quantizeNotes, recordingBars, localStep } =
  await server.ssrLoadModule('/src/take.ts')
const span = { offset: 0, length: 16 }

test('MIDI-förskjutning gäller enbart MIDI, även vid samma ton från tangentbordet', () => {
  for (const shift of [-1, 0, 1]) {
    const take = new Take(span, 16, [], shift, false)
    assert(!take.down(61, 1, -Infinity, true))
    assert(take.down(60, 0.5, 4, true))
    assert(take.down(60, 1, 4, false))
    take.up(60, 6, false)
    take.finish(6)
    assert.deepEqual(take.notes, [
      [4, 60, 2, 1],
      [4 - shift, 60, 2, 0.5],
    ])
  }
  const take = new Take(span, 16, [], 1, false)
  assert(take.down(60, 1, 0, true))
  take.up(60, 2, true)
  assert(take.limited)
  assert.deepEqual(take.notes, [[0, 60, 2, 1]])
  const late = new Take(span, 16, [], 1, false)
  assert(late.down(61, 0.4, 16.75, true))
  assert(!late.down(62, 1, 17, true))
  late.finish(17)
  assert.deepEqual(late.notes, [[15.75, 61, 0.25, 0.4]])
})

test('Snabba omtag och löpningar behåller tid och styrka, täta ackord samlas', () => {
  const rapid = [
    [1.8, 60, 0.15, 0.1],
    [2.12, 60, 0.2, 0.8],
    [3.75, 62, 0.2, 0.5],
    [4.25, 64, 0.3, 1],
  ]
  const notes = [...rapid, [5.9, 67, 0.8, 0.3], [6.1, 69, 1.1, 0.9]]
  const out = quantizeNotes(notes, 16, 1, 100, span, true)
  assert.equal(out.kept, 4)
  assert.deepEqual(out.notes, [...rapid, [6, 67, 1, 0.3], [6, 69, 1, 0.9]])
  assert.deepEqual(quantizeNotes(out.notes, 16, 1, 100).notes, out.notes)
  assert.equal(addNotes([[6, 67, 1]], out.notes).length, 6)
  assert.equal(
    quantizeNotes(
      [
        [1.1, 3, 1],
        [1.3, 3, 1],
      ],
      16,
      1,
      100,
      span,
      true,
      true,
    ).kept,
    2,
  )
})

test('Ny tagning i delat och loopat klipp berör bara hörbara anslag', () => {
  const region = { offset: 14.5, length: 4 }
  const notes = [
    [0, 60, 1],
    [2.5, 61, 1],
    [14, 62, 1],
    [15, 63, 1],
  ]
  const keep = keptNotes(notes, true, region, 16)
  assert.deepEqual(keep, [notes[1], notes[2]])
  assert.equal(keptNotes(notes, false, region, 16), notes)
  const take = new Take(region, 16, keep, 0, false)
  for (const time of [0, 1.6, 3.8]) {
    take.down(48, 1, time, false)
    take.up(48, time + 1, false)
  }
  const result = quantizeNotes(take.notes, 16, 1, 100, region, true)
  assert.deepEqual(
    result.notes.map((n) => n[0]),
    [15, 0, 2],
  )
  for (const [x, , l] of result.notes) assert(localStep(x, region, 16) + l <= 4)
  assert.equal(addNotes(keep, result.notes).length, 5)
})

test('Följ spelet stannar inom filformatets gränser och respekterar 512 toner', () => {
  for (const beats of [2, 3, 4, 5]) assert(recordingBars(beats) * beats <= 32)
  assert.equal(recordingBars(5), 6)
  assert.equal(recordingBars(4), 8)
  const take = new Take(span, 16, Array(511).fill([0, 44, 1]), 0, false)
  take.down(55, 0.7, 1, false)
  take.down(62, 1, 1.5, true)
  take.finish(3)
  assert.equal(take.notes.length, 1)
  assert(take.full)
})

test('Två anslag nära start och ett ackord mitt mellan två steg', () => {
  const take = new Take(span, 16, [], 250 / 150, false)
  for (const time of [0.1, 0.5]) {
    take.down(60, 0.8, time, true)
    take.up(60, time + 0.15, true)
  }
  assert.deepEqual(
    quantizeNotes(take.notes, 16, 1, 100).notes.map((n) => n[0]),
    [0, 0.4],
  )
  const chord = [
    [1.49, 60, 1, 1],
    [1.51, 64, 1, 0.5],
    [1.53, 67, 1, 0.8],
  ]
  assert.deepEqual(
    quantizeNotes(chord, 16, 1, 100).notes.map((n) => n[0]),
    [2, 2, 2],
  )
  assert.equal(quantizeNotes([[0.35, 60, 1]], 16, 1, 100, { offset: 0.33, length: 2 }).notes[0][0], 1)
})

test('Två trettiotvådelar förblir två även i högt tempo', () => {
  for (const bpm of [180, 188, 200]) {
    const notes = [
      [1, 60, 0.25, 1],
      [1.5, 64, 0.25, 1],
    ]
    assert.deepEqual(quantizeNotes(notes, 16, 0.5, bpm).notes, notes)
  }
})
test('Avbruten inräkning ger ingen ersättning och tidiga provtoner ändrar inte MIDI-justeringen', () => {
  for (const shift of [0, 250 / 150, -250 / 150]) {
    const take = new Take(span, 16, [], shift, false)
    for (const t of [-0.4, -0.15]) {
      take.down(60, 0.8, t, true)
      take.up(60, t + 0.1, true)
    }
    take.finish(-0.02)
    assert.equal(take.notes.length, 0)
    assert.equal(take.shift, shift)
  }
  const take = new Take(span, 16, [], 1, false)
  take.down(60, 1, -0.2, true)
  take.up(60, -0.1, true)
  take.down(62, 1, 2, true)
  take.finish(3)
  assert.deepEqual(take.notes, [[1, 62, 1, 1]])
})

test('Klippta mönster behåller anslag och håller sig inom den hörbara delen', () => {
  const seed = 20261220
  let value = seed
  const random = () => (value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 2 ** 32
  for (let trial = 0; trial < 10000; trial++) {
    const total = 4 * (1 + Math.floor(random() * 32))
    const offset = random() * total
    const length = 0.25 + random() * (total - 0.25)
    const slice = { offset, length }
    const grid = [0.5, 1, 2, 4][Math.floor(random() * 4)]
    const bpm = 50 + Math.floor(random() * 151)
    const notes = Array.from({ length: 6 }, () => {
      const time = random() * (length - 0.01)
      const x = (offset + time) % total
      return [x, 60 + Math.floor(random() * 3), Math.min(1, length - time, total - x), random()]
    })
    const { notes: out } = quantizeNotes(notes, total, grid, bpm, slice, true)
    const message = () => JSON.stringify({ seed, trial, total, slice, grid, bpm, notes, out })
    if (new Set(out.map(([x, n]) => x + '-' + n)).size !== notes.length) assert.fail(message())
    for (const [i, [x, p, len, v]] of out.entries()) {
      if (
        x < 0 ||
        x >= total ||
        localStep(x, slice, total) >= length ||
        p !== notes[i][1] ||
        len <= 0 ||
        v !== notes[i][3]
      )
        assert.fail(message())
    }
  }
})

test('Både anslag och släpp följer vald justering. Stopp under inräkning avbryter alltid.', () => {
  const take = new Take(span, 16, [], -2.5, false)
  assert(!take.down(61, 1, -3.1, true))
  assert(take.down(60, 1, -2.5, true))
  assert(take.down(64, 1, -0.4, true))
  take.up(64, -0.05, true)
  take.finish(4)
  assert.deepEqual(
    take.notes.map(([x, n, l, v]) => [x, n, +l.toFixed(2), v]),
    [
      [2.1, 64, 0.35, 1],
      [0, 60, 6.5, 1],
    ],
  )
  const early = new Take(span, 16, [], -1, false)
  early.down(60, 1, -1.3, true)
  early.up(60, -1.1, true)
  early.finish(2)
  assert.deepEqual(early.notes, [])
  const held = new Take(span, 16, [], -1, false)
  assert(held.down(60, 1, -0.25, true))
  held.finish(0.75)
  assert.deepEqual(held.notes, [[0.75, 60, 1, 1]])
  const aborted = new Take(span, 16, [], -1, false)
  aborted.down(60, 1, -0.25, true)
  aborted.up(60, -0.1, true)
  aborted.finish(-0.02)
  assert.deepEqual(aborted.notes, [])
})

test('Första tonen klipps vid noll utan att hela tagningen flyttas', () => {
  const take = new Take(span, 16, [], 1, false)
  for (const x of [0.1, 0.5, 1.1, 4, 16.75]) {
    assert(take.down(60, 1, x, true))
    take.up(60, x + 0.25, true)
  }
  assert.equal(take.shift, 1)
  assert.deepEqual(
    take.notes.map(([x]) => +x.toFixed(2)),
    [0, 0.4, 0.41, 3, 15.75],
  )
  for (const [, , len] of take.notes) assert(Math.abs(len - 0.25) < 1e-6)
})
