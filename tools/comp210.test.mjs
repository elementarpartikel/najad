import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
globalThis.indexedDB = { open: () => ({}) }
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const { fresh, track, clip, uid } = await load('music')
const { archive, openArchive } = await load('storage')
const { assembleTakes, takeOptions, validPart } = await load('comp')
const { mixAt } = await load('clipMix')

function project() {
  const p = { ...fresh(), bpm: 120 }
  for (const [start, kind] of [
    [4, 5],
    [24, 6],
  ]) {
    const file = 'user-' + uid()
    p.assets[file] = new Blob(['Ljud ' + kind], { type: 'audio/wav' })
    const c = clip({ name: 'Tagning', category: 'Eget ljud', kind, seconds: 10, file }, start, p.bpm, 8)
    c.offset = kind === 5 ? 2 : 4
    p.tracks.push(track(kind, [c]))
  }
  return p
}
const part = (source, from = 0, to = source.seconds) => ({ source, from, to })
const near = (a, b) => assert(Math.abs(a - b) < 1e-8, a + ' != ' + b)

test('Klipp från olika spår får samma referenstid och nya id utan dubblerade ljud', async () => {
  const p = project()
  const original = JSON.stringify(p)
  assert.deepEqual(takeOptions(fresh(true)), [])
  const [a, b] = takeOptions(p)
  assert.notEqual(a.label, b.label)
  const { result, seconds, sources } = assembleTakes(
    [part(a, 0.5, 2), part(b, 2, 3.75), part(a, 3.75, 4)],
    120,
    0,
  )
  assert.deepEqual(
    sources,
    p.tracks.map((t) => t.id),
  )
  assert.equal(seconds, 3.5)
  assert.deepEqual(
    result.clips.map((c) => [c.start, c.offset, c.len]),
    [
      [4, 3, 3],
      [7, 8, 3.5],
      [10.5, 9.5, 0.5],
    ],
  )
  assert.equal(result.clips[0].sound, a.clip.sound)
  assert.equal(result.clips[2].sound, a.clip.sound)
  assert.equal(new Set([...result.clips, a.clip, b.clip].map((c) => c.id)).size, 5)
  assert.equal(JSON.stringify(p), original)
  const combined = { ...p, tracks: [...p.tracks, result] }
  const restored = await openArchive(await archive(combined))
  assert.deepEqual(restored.tracks, combined.tracks)
  assert.deepEqual(Object.keys(restored.assets).sort(), Object.keys(p.assets).sort())
  for (const [key, blob] of Object.entries(restored.assets))
    assert.equal(await blob.text(), await p.assets[key].text())
  const onlyNew = await openArchive(await archive({ ...p, tracks: [result] }))
  assert.equal(Object.keys(onlyNew.assets).length, 2)
  assert.deepEqual(onlyNew.tracks, [result])
})

test('Snitt i tidigare toningar bevarar nivån i utsnittet, övertoning byter bara angränsande sidor', async () => {
  const p = project()
  const [a, b] = takeOptions(p)
  a.clip.mix = { db: -6, fadeIn: 2, fadeOut: 1.75, left: 0.1, right: 0.2 }
  b.clip.mix = { db: 3, fadeIn: 1, fadeOut: 2, left: 0.2, right: 0.1 }
  const original = JSON.stringify(p)
  const parts = [part(a, 0.5, 3.5), part(b, 0.4, 3.8)]
  const plain = assembleTakes(parts, p.bpm, 0)
  for (const [i, c] of plain.result.clips.entries()) {
    for (const seconds of [0, 0.1, 1.5, 2.95])
      near(mixAt(c, seconds, p.bpm), mixAt(parts[i].source.clip, parts[i].from + seconds, p.bpm))
  }
  const { result, seconds, joined } = assembleTakes(parts, p.bpm, 0.05)
  const [left, right] = result.clips
  near(seconds, 6.35)
  near(joined, 0.05)
  near(left.start + left.len - right.start, 0.1)
  near(mixAt(left, 0, p.bpm), mixAt(a.clip, 0.5, p.bpm))
  near(mixAt(right, 3.4, p.bpm), mixAt(b.clip, 3.8, p.bpm))
  for (const frac of [0, 0.5, 1]) {
    near(mixAt(left, 2.95 + 0.05 * frac, p.bpm), 10 ** (-6 / 20) * (1 - frac))
    near(mixAt(right, 0.05 * frac, p.bpm), 10 ** (3 / 20) * frac)
  }
  assert.equal(JSON.stringify(p), original)
  const restored = await openArchive(await archive({ ...p, tracks: [result] }))
  assert.deepEqual(restored.tracks, [result])
})

test('Övertoningar möts utan trippelöverlapp även i en mycket kort del', () => {
  const [a, b] = takeOptions(project())
  const { result, seconds } = assembleTakes([part(a), part(b, 0.7, 0.702), part(a)], 120, 0.25)
  const [first, short, last] = result.clips
  near(first.start + first.len, last.start)
  near(short.mix.fadeIn, 0.001)
  near(short.mix.fadeOut, 0.001)
  near(seconds, 8)
})

test('Tomt, omvänt, ogiltigt, för långt och alltför kort avsnitt avvisas innan projektet ändras', () => {
  const [a] = takeOptions(project())
  for (const [from, to] of [
    [0, 0],
    [1, 0],
    [0, 4.01],
    [-1, 1],
    [NaN, 4],
    [0, Infinity],
    [0, 0.0009],
  ]) {
    assert(!validPart(part(a, from, to)))
    assert.throws(() => assembleTakes([part(a, from, to)], 120, 0), /Markera/)
  }
  assert.throws(() => assembleTakes([], 120, 0), /Välj/)
  assert.throws(() => assembleTakes([part(a)], 120, NaN), /övertoning/)
  assert.throws(() => assembleTakes(Array(2001).fill(part(a)), 120, 0), /2 000/)
  assert.equal(assembleTakes(Array(2000).fill(part(a)), 120, 0).result.clips.length, 2000)
  a.clip.start = 99990
  assert.throws(() => assembleTakes([part(a), part(a)], 120, 0), /100 000/)
})

test('Tempo och återöppning bevarar sammanfogade tagningar även vid snitt inne i en övertoning', async () => {
  const { tempo } = await load('music')
  const { sliceMix } = await load('clipMix')
  const p = project()
  const [a, b] = takeOptions(p)
  for (const ms of [0, 20, 250]) {
    const parts = [part(a, 0.2, 2), part(b, 2, 3.8), part(a, 0.1, 1)]
    const { result } = assembleTakes(parts, p.bpm, ms / 1000)
    const [first, second, third] = result.clips
    assert(first.comp && first.comp === second.comp && first.comp === third.comp)
    assert.notEqual(first.comp, assembleTakes(parts, p.bpm, 0).result.clips[0].comp)
    const cut = ms ? first.len - ms / 1000 : first.len / 2
    const split = [
      { ...first, len: cut, mix: sliceMix(first, 0, cut, p.bpm) },
      {
        ...first,
        id: uid(),
        start: first.start + cut,
        offset: first.offset + cut,
        len: first.len - cut,
        mix: sliceMix(first, cut, first.len - cut, p.bpm),
      },
      second,
      third,
      { ...first, id: uid(), start: 32 },
    ]
    const saved = await openArchive(await archive({ ...p, tracks: [{ ...result, clips: split }] }))
    const fast = tempo(saved, 180)
    const slow = tempo(fast, 75)
    for (const q of [fast, slow, tempo(slow, p.bpm)]) {
      const adjusted = q.tracks[0].clips
      for (const [i, c] of adjusted.entries()) {
        near(c.start, i === 4 ? 32 : first.start + ((split[i].start - first.start) * q.bpm) / p.bpm)
        near(c.len, (split[i].len * q.bpm) / p.bpm)
        near(c.offset, (split[i].offset * q.bpm) / p.bpm)
        assert.deepEqual(c.mix, split[i].mix)
      }
    }
  }
})

test('Äldre fristående ljud utan tagning ligger kvar på rutnätet vid tempobyte', async () => {
  const { tempo } = await load('music')
  const p = project()
  const [a, b] = takeOptions(p)
  b.clip.start = a.clip.start + a.clip.len
  const loaded = await openArchive(await archive(p))
  assert.equal(tempo(loaded, 160).tracks[1].clips[0].start, b.clip.start)
})

test('B väljer föregående inspelning vid samma start före ett fristående ljud', async () => {
  const { secondTake } = await load('comp')
  const [a, b] = takeOptions(project())
  assert.equal(secondTake([], undefined), undefined)
  assert.equal(secondTake([a], a), undefined)
  assert.equal(secondTake([a, b], b), a)
  const c = { ...a, clip: { ...a.clip, start: b.clip.start } }
  const take = { ...c, clip: { ...c.clip, sound: { ...c.clip.sound, category: 'Tagning' } } }
  assert.equal(secondTake([a, c, b], b), c)
  assert.equal(secondTake([a, c, take, b], b), take)
})
